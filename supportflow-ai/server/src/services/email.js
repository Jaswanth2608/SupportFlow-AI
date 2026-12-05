/**
 * Email Notification Service
 *
 * Sends transactional emails for ticket events.
 * Supports Resend (preferred) and Nodemailer (fallback).
 * Email failures never block ticket operations.
 */

import Notification from '../models/Notification.js';
import User from '../models/User.js';

// Email provider configuration
const EMAIL_PROVIDER = process.env.EMAIL_PROVIDER || 'console'; // 'resend', 'nodemailer', 'console'
const RESEND_API_KEY = process.env.RESEND_API_KEY;
const EMAIL_FROM = process.env.EMAIL_FROM || 'SupportFlow AI <noreply@supportflow-ai.com>';

// Resend client (lazy loaded)
let resendClient = null;

async function getResendClient() {
  if (!resendClient && RESEND_API_KEY) {
    const { Resend } = await import('resend');
    resendClient = new Resend(RESEND_API_KEY);
  }
  return resendClient;
}

/**
 * Send email with provider fallback.
 * Never throws - logs errors and returns success status.
 */
async function sendEmail({ to, subject, html, text, ticketId, notificationType }) {
  // Skip if no provider configured
  if (EMAIL_PROVIDER === 'console') {
    console.log('[Email] Would send:', { to, subject, ticketId });
    return { success: true, provider: 'console' };
  }

  // Try Resend first
  if (EMAIL_PROVIDER === 'resend' && RESEND_API_KEY) {
    try {
      const resend = await getResendClient();
      const result = await resend.emails.send({
        from: EMAIL_FROM,
        to,
        subject,
        html,
        text,
      });
      console.log('[Email] Sent via Resend:', result.data?.id);
      return { success: true, provider: 'resend', id: result.data?.id };
    } catch (err) {
      console.error('[Email] Resend failed:', err.message);
      // Fall through to nodemailer
    }
  }

  // Try Nodemailer
  if (EMAIL_PROVIDER === 'nodemailer' || EMAIL_PROVIDER === 'auto') {
    try {
      return await sendViaNodemailer({ to, subject, html, text });
    } catch (err) {
      console.error('[Email] Nodemailer failed:', err.message);
    }
  }

  // All providers failed
  console.error('[Email] All providers failed for:', to);
  return { success: false, error: 'All email providers failed' };
}

async function sendViaNodemailer({ to, subject, html, text }) {
  const nodemailer = await import('nodemailer');

  const host = process.env.SMTP_HOST;
  const port = parseInt(process.env.SMTP_PORT || '587');
  const user = process.env.SMTP_USER;
  const pass = process.env.SMTP_PASS;

  if (!host || !user || !pass) {
    throw new Error('SMTP credentials not configured');
  }

  const transporter = nodemailer.createTransport({
    host,
    port,
    secure: port === 465,
    auth: { user, pass },
  });

  const result = await transporter.sendMail({
    from: EMAIL_FROM,
    to,
    subject,
    html,
    text,
  });

  console.log('[Email] Sent via Nodemailer:', result.messageId);
  return { success: true, provider: 'nodemailer', id: result.messageId };
}

/**
 * Create in-app notification (always succeeds).
 */
async function createNotification({ recipientId, type, title, message, ticketId, metadata = {} }) {
  try {
    const notification = await Notification.create({
      recipient_id: recipientId,
      type,
      title,
      message,
      ticket_id: ticketId ? String(ticketId) : null,
      read: false,
      metadata: { ...metadata, dedupeKey: `${type}:${ticketId || ''}` },
    });
    return notification;
  } catch (err) {
    console.error('[Email] Failed to create notification:', err.message);
    return null;
  }
}

/**
 * Send ticket creation notifications (customer + agents).
 */
export async function notifyTicketCreated(ticket) {
  const customerId = ticket.customer_id;

  // Notify customer
  await Promise.all([
    createNotification({
      recipientId: customerId,
      type: 'ticket_created',
      title: 'Ticket Submitted',
      message: `Your ticket "${ticket.subject}" has been submitted. Our team will review it shortly.`,
      ticketId: ticket._id.toString(),
    }),
    sendEmail({
      to: ticket.customer_email,
      subject: `Ticket Created: ${ticket.subject}`,
      html: ticketCreatedEmailHtml(ticket, 'customer'),
      text: ticketCreatedEmailText(ticket, 'customer'),
      ticketId: ticket._id.toString(),
      notificationType: 'ticket_created_customer',
    }),
  ]);

  // Notify agents
  const agents = await User.find({
    role: { $in: ['agent', 'admin'] },
    needsRoleSelection: { $ne: true },
  }).select('_id email name').lean();

  const agentNotifications = agents
    .filter(a => a._id.toString() !== customerId)
    .map(agent => [
      createNotification({
        recipientId: agent._id.toString(),
        type: 'ticket_created',
        title: 'New Ticket Available',
        message: `A new ticket has been submitted: ${ticket.subject}`,
        ticketId: ticket._id.toString(),
        metadata: { assigned: false },
      }),
      sendEmail({
        to: agent.email,
        subject: `New Ticket: ${ticket.subject}`,
        html: ticketCreatedEmailHtml(ticket, 'agent'),
        text: ticketCreatedEmailText(ticket, 'agent'),
        ticketId: ticket._id.toString(),
        notificationType: 'ticket_created_agent',
      }),
    ]);

  await Promise.all(agentNotifications.flat());
}

/**
 * Send ticket assignment notification.
 */
export async function notifyTicketAssigned(ticket, agentId) {
  const agent = await User.findById(agentId).lean();
  if (!agent) return;

  await Promise.all([
    createNotification({
      recipientId: agent._id.toString(),
      type: 'ticket_assigned',
      title: 'Ticket Assigned',
      message: `You have been assigned to ticket: ${ticket.subject}`,
      ticketId: ticket._id.toString(),
      metadata: { assigned: true },
    }),
    sendEmail({
      to: agent.email,
      subject: `Ticket Assigned: ${ticket.subject}`,
      html: ticketAssignedEmailHtml(ticket, agent),
      text: ticketAssignedEmailText(ticket, agent),
      ticketId: ticket._id.toString(),
      notificationType: 'ticket_assigned',
    }),
  ]);

  // Also notify customer
  await Promise.all([
    createNotification({
      recipientId: ticket.customer_id,
      type: 'ticket_assigned',
      title: 'Agent Assigned',
      message: `An agent (${agent.name}) has been assigned to your ticket: ${ticket.subject}`,
      ticketId: ticket._id.toString(),
    }),
    sendEmail({
      to: ticket.customer_email,
      subject: `Agent Assigned: ${ticket.subject}`,
      html: ticketAssignedEmailHtml(ticket, agent, true),
      text: ticketAssignedEmailText(ticket, agent, true),
      ticketId: ticket._id.toString(),
      notificationType: 'ticket_assigned_customer',
    }),
  ]);
}

/**
 * Send status change notification.
 */
export async function notifyStatusChanged(ticket, fromStatus, toStatus, actor) {
  const isAgent = actor.role === 'agent' || actor.role === 'admin';

  if (isAgent) {
    // Notify customer
    await Promise.all([
      createNotification({
        recipientId: ticket.customer_id,
        type: 'status_changed',
        title: 'Ticket Updated',
        message: `Your ticket is now ${formatStatus(toStatus)}.`,
        ticketId: ticket._id.toString(),
        metadata: { fromStatus, toStatus },
      }),
      sendEmail({
        to: ticket.customer_email,
        subject: `Ticket Update: ${ticket.subject}`,
        html: statusChangedEmailHtml(ticket, fromStatus, toStatus, 'customer'),
        text: statusChangedEmailText(ticket, fromStatus, toStatus, 'customer'),
        ticketId: ticket._id.toString(),
        notificationType: 'status_changed_customer',
      }),
    ]);
  }
}

/**
 * Send resolution notification with feedback request.
 */
export async function notifyTicketResolved(ticket) {
  await Promise.all([
    createNotification({
      recipientId: ticket.customer_id,
      type: 'ticket_resolved',
      title: 'Ticket Resolved',
      message: `Your ticket "${ticket.subject}" has been resolved. Please review and rate your experience.`,
      ticketId: ticket._id.toString(),
      metadata: { resolutionNote: ticket.resolution_note },
    }),
    sendEmail({
      to: ticket.customer_email,
      subject: `Ticket Resolved: ${ticket.subject}`,
      html: ticketResolvedEmailHtml(ticket),
      text: ticketResolvedEmailText(ticket),
      ticketId: ticket._id.toString(),
      notificationType: 'ticket_resolved',
    }),
  ]);
}

/**
 * Send SLA warning notification to agents.
 */
export async function notifySLAWarning(ticket, type) {
  const agents = await User.find({
    role: { $in: ['agent', 'admin'] },
    needsRoleSelection: { $ne: true },
  }).select('_id email name').lean();

  const subject = type === 'response'
    ? `SLA Warning: Response due soon - ${ticket.subject}`
    : `SLA Warning: Resolution due soon - ${ticket.subject}`;

  const message = type === 'response'
    ? `Response SLA for ticket "${ticket.subject}" is approaching breach (80% elapsed).`
    : `Resolution SLA for ticket "${ticket.subject}" is approaching breach (80% elapsed).`;

  const notifications = agents.map(agent => [
    createNotification({
      recipientId: agent._id.toString(),
      type: 'sla_warning',
      title: subject,
      message,
      ticketId: ticket._id.toString(),
      metadata: { warningType: type },
    }),
    sendEmail({
      to: agent.email,
      subject,
      html: slaWarningEmailHtml(ticket, type, agent.name),
      text: slaWarningEmailText(ticket, type, agent.name),
      ticketId: ticket._id.toString(),
      notificationType: `sla_warning_${type}`,
    }),
  ]);

  await Promise.all(notifications.flat());
}

/**
 * Send SLA breach notification.
 */
export async function notifySLABreach(ticket, type) {
  const agents = await User.find({
    role: { $in: ['agent', 'admin'] },
    needsRoleSelection: { $ne: true },
  }).select('_id email name').lean();

  const subject = `SLA BREACH: ${type === 'response' ? 'Response' : 'Resolution'} - ${ticket.subject}`;

  const notifications = agents.map(agent => [
    createNotification({
      recipientId: agent._id.toString(),
      type: 'sla_breach',
      title: subject,
      message: `${type === 'response' ? 'Response' : 'Resolution'} SLA has been breached for ticket "${ticket.subject}".`,
      ticketId: ticket._id.toString(),
      metadata: { breachType: type },
    }),
    sendEmail({
      to: agent.email,
      subject,
      html: slaBreachEmailHtml(ticket, type, agent.name),
      text: slaBreachEmailText(ticket, type, agent.name),
      ticketId: ticket._id.toString(),
      notificationType: `sla_breach_${type}`,
    }),
  ]);

  await Promise.all(notifications.flat());

  // Also notify customer if resolution breached
  if (type === 'resolution') {
    await Promise.all([
      createNotification({
        recipientId: ticket.customer_id,
        type: 'sla_breach',
        title: `SLA Update: ${ticket.subject}`,
        message: `The resolution time for your ticket has exceeded our target. We apologize for the delay.`,
        ticketId: ticket._id.toString(),
      }),
      sendEmail({
        to: ticket.customer_email,
        subject: `Update on your ticket: ${ticket.subject}`,
        html: slaBreachEmailHtml(ticket, type, ticket.customer_name, true),
        text: slaBreachEmailText(ticket, type, ticket.customer_name, true),
        ticketId: ticket._id.toString(),
        notificationType: 'sla_breach_customer',
      }),
    ]);
  }
}

/**
 * Send feedback submitted notification to agents.
 */
export async function notifyFeedbackSubmitted(ticket, rating, comment) {
  const agents = await User.find({
    role: { $in: ['agent', 'admin'] },
    needsRoleSelection: { $ne: true },
  }).select('_id email name').lean();

  const subject = `New Feedback: ${rating}/5 stars - ${ticket.subject}`;

  const notifications = agents.map(agent => [
    createNotification({
      recipientId: agent._id.toString(),
      type: 'feedback_received',
      title: subject,
      message: `Customer rated ${rating}/5 stars for "${ticket.subject}". ${comment ? `Comment: "${comment}"` : ''}`,
      ticketId: ticket._id.toString(),
      metadata: { rating, comment },
    }),
    sendEmail({
      to: agent.email,
      subject,
      html: feedbackEmailHtml(ticket, rating, comment),
      text: feedbackEmailText(ticket, rating, comment),
      ticketId: ticket._id.toString(),
      notificationType: 'feedback_received',
    }),
  ]);

  await Promise.all(notifications.flat());
}

/**
 * Safe wrapper that never throws.
 */
export async function safeNotify(fn) {
  try {
    return await fn();
  } catch (err) {
    console.error('[Email] Notification failed:', err.message);
    return null;
  }
}

// ── Email Templates ──

function formatStatus(status) {
  return String(status || '').replace(/_/g, ' ');
}

function ticketCreatedEmailHtml(ticket, role) {
  const isCustomer = role === 'customer';
  return `
    <div style="font-family: system-ui, sans-serif; max-width: 600px; margin: 0 auto; padding: 20px;">
      <h2 style="color: #1e40af;">${isCustomer ? 'Ticket Submitted' : 'New Ticket Created'}</h2>
      <p>${isCustomer ? 'Thank you for contacting support.' : 'A new ticket has been submitted.'}</p>
      <div style="background: #f8fafc; border-radius: 8px; padding: 16px; margin: 16px 0;">
        <p style="margin: 0 0 8px;"><strong>Subject:</strong> ${ticket.subject}</p>
        <p style="margin: 0 0 8px;"><strong>Priority:</strong> ${ticket.priority}</p>
        <p style="margin: 0 0 8px;"><strong>Category:</strong> ${ticket.category}</p>
        <p style="margin: 0;"><strong>Ticket ID:</strong> ${ticket._id.toString().slice(0, 8)}</p>
      </div>
      ${isCustomer ? '<p>We\'ll review your ticket and get back to you soon.</p>' : '<p>Please review and claim this ticket.</p>'}
    </div>
  `;
}

function ticketCreatedEmailText(ticket, role) {
  const isCustomer = role === 'customer';
  return `${isCustomer ? 'Ticket Submitted' : 'New Ticket Created'}\n\nSubject: ${ticket.subject}\nPriority: ${ticket.priority}\nCategory: ${ticket.category}\nTicket ID: ${ticket._id.toString().slice(0, 8)}\n\n${isCustomer ? 'We\'ll review your ticket and get back to you soon.' : 'Please review and claim this ticket.'}`;
}

function ticketAssignedEmailHtml(ticket, agent, isCustomer = false) {
  return `
    <div style="font-family: system-ui, sans-serif; max-width: 600px; margin: 0 auto; padding: 20px;">
      <h2 style="color: #1e40af;">${isCustomer ? 'Agent Assigned to Your Ticket' : 'Ticket Assigned to You'}</h2>
      <p>${isCustomer
        ? `An agent (${agent.name}) has been assigned to your ticket.`
        : `You have been assigned to the following ticket.`}</p>
      <div style="background: #f8fafc; border-radius: 8px; padding: 16px; margin: 16px 0;">
        <p style="margin: 0 0 8px;"><strong>Subject:</strong> ${ticket.subject}</p>
        <p style="margin: 0 0 8px;"><strong>Priority:</strong> ${ticket.priority}</p>
        <p style="margin: 0 0 8px;"><strong>Assigned Agent:</strong> ${agent.name}</p>
        <p style="margin: 0;"><strong>Ticket ID:</strong> ${ticket._id.toString().slice(0, 8)}</p>
      </div>
    </div>
  `;
}

function ticketAssignedEmailText(ticket, agent, isCustomer = false) {
  return `${isCustomer ? 'Agent Assigned to Your Ticket' : 'Ticket Assigned to You'}\n\nSubject: ${ticket.subject}\nPriority: ${ticket.priority}\nAssigned Agent: ${agent.name}\nTicket ID: ${ticket._id.toString().slice(0, 8)}`;
}

function statusChangedEmailHtml(ticket, fromStatus, toStatus, role) {
  const isCustomer = role === 'customer';
  return `
    <div style="font-family: system-ui, sans-serif; max-width: 600px; margin: 0 auto; padding: 20px;">
      <h2 style="color: #1e40af;">Ticket Status Updated</h2>
      <p>${isCustomer ? 'Your ticket status has been updated:' : 'Ticket status changed:'}</p>
      <div style="background: #f8fafc; border-radius: 8px; padding: 16px; margin: 16px 0;">
        <p style="margin: 0 0 8px;"><strong>Subject:</strong> ${ticket.subject}</p>
        <p style="margin: 0 0 8px;"><strong>Previous Status:</strong> ${formatStatus(fromStatus)}</p>
        <p style="margin: 0 0 8px;"><strong>New Status:</strong> ${formatStatus(toStatus)}</p>
        <p style="margin: 0;"><strong>Ticket ID:</strong> ${ticket._id.toString().slice(0, 8)}</p>
      </div>
    </div>
  `;
}

function statusChangedEmailText(ticket, fromStatus, toStatus, role) {
  return `Ticket Status Updated\n\nSubject: ${ticket.subject}\nPrevious Status: ${formatStatus(fromStatus)}\nNew Status: ${formatStatus(toStatus)}\nTicket ID: ${ticket._id.toString().slice(0, 8)}`;
}

function ticketResolvedEmailHtml(ticket) {
  return `
    <div style="font-family: system-ui, sans-serif; max-width: 600px; margin: 0 auto; padding: 20px;">
      <h2 style="color: #16a34a;">Ticket Resolved</h2>
      <p>Your ticket has been resolved:</p>
      <div style="background: #f8fafc; border-radius: 8px; padding: 16px; margin: 16px 0;">
        <p style="margin: 0 0 8px;"><strong>Subject:</strong> ${ticket.subject}</p>
        <p style="margin: 0 0 8px;"><strong>Resolution:</strong> ${ticket.resolution_note || 'Resolved by support team'}</p>
        <p style="margin: 0;"><strong>Ticket ID:</strong> ${ticket._id.toString().slice(0, 8)}</p>
      </div>
      <p>Please rate your support experience <a href="#">here</a>.</p>
    </div>
  `;
}

function ticketResolvedEmailText(ticket) {
  return `Ticket Resolved\n\nSubject: ${ticket.subject}\nResolution: ${ticket.resolution_note || 'Resolved by support team'}\nTicket ID: ${ticket._id.toString().slice(0, 8)}\n\nPlease rate your support experience.`;
}

function slaWarningEmailHtml(ticket, type, agentName) {
  const isResponse = type === 'response';
  return `
    <div style="font-family: system-ui, sans-serif; max-width: 600px; margin: 0 auto; padding: 20px;">
      <h2 style="color: #f59e0b;">⚠️ SLA Warning: ${isResponse ? 'Response' : 'Resolution'} Due Soon</h2>
      <p>Hi ${agentName},</p>
      <p>The ${isResponse ? 'response' : 'resolution'} SLA for the following ticket is approaching breach (80% elapsed):</p>
      <div style="background: #fef3c7; border-radius: 8px; padding: 16px; margin: 16px 0; border-left: 4px solid #f59e0b;">
        <p style="margin: 0 0 8px;"><strong>Subject:</strong> ${ticket.subject}</p>
        <p style="margin: 0 0 8px;"><strong>Priority:</strong> ${ticket.priority}</p>
        <p style="margin: 0 0 8px;"><strong>Due:</strong> ${isResponse ? ticket.sla?.responseDueAt : ticket.sla?.resolutionDueAt}</p>
        <p style="margin: 0;"><strong>Ticket ID:</strong> ${ticket._id.toString().slice(0, 8)}</p>
      </div>
      <p>Please prioritize this ticket to avoid an SLA breach.</p>
    </div>
  `;
}

function slaWarningEmailText(ticket, type, agentName) {
  const isResponse = type === 'response';
  return `SLA Warning: ${isResponse ? 'Response' : 'Resolution'} Due Soon\n\nHi ${agentName},\n\nThe ${isResponse ? 'response' : 'resolution'} SLA for ticket "${ticket.subject}" is approaching breach (80% elapsed).\nPriority: ${ticket.priority}\nDue: ${isResponse ? ticket.sla?.responseDueAt : ticket.sla?.resolutionDueAt}\nTicket ID: ${ticket._id.toString().slice(0, 8)}\n\nPlease prioritize this ticket.`;
}

function slaBreachEmailHtml(ticket, type, recipientName, isCustomer = false) {
  const isResponse = type === 'response';
  return `
    <div style="font-family: system-ui, sans-serif; max-width: 600px; margin: 0 auto; padding: 20px;">
      <h2 style="color: #dc2626;">🚨 SLA BREACH: ${isResponse ? 'Response' : 'Resolution'}</h2>
      <p>Hi ${recipientName},</p>
      <p>The ${isResponse ? 'response' : 'resolution'} SLA for the following ticket has been breached:</p>
      <div style="background: #fef2f2; border-radius: 8px; padding: 16px; margin: 16px 0; border-left: 4px solid #dc2626;">
        <p style="margin: 0 0 8px;"><strong>Subject:</strong> ${ticket.subject}</p>
        <p style="margin: 0 0 8px;"><strong>Priority:</strong> ${ticket.priority}</p>
        <p style="margin: 0 0 8px;"><strong>Breached:</strong> ${isResponse ? ticket.sla?.responseDueAt : ticket.sla?.resolutionDueAt}</p>
        <p style="margin: 0;"><strong>Ticket ID:</strong> ${ticket._id.toString().slice(0, 8)}</p>
      </div>
      ${isCustomer
        ? '<p>We apologize for the delay. Our team is working to resolve this as quickly as possible.</p>'
        : '<p>Immediate action required to resolve this ticket.</p>'}
    </div>
  `;
}

function slaBreachEmailText(ticket, type, recipientName, isCustomer = false) {
  const isResponse = type === 'response';
  return `SLA BREACH: ${isResponse ? 'Response' : 'Resolution'}\n\nHi ${recipientName},\n\nThe ${isResponse ? 'response' : 'resolution'} SLA for ticket "${ticket.subject}" has been breached.\nPriority: ${ticket.priority}\nBreached: ${isResponse ? ticket.sla?.responseDueAt : ticket.sla?.resolutionDueAt}\nTicket ID: ${ticket._id.toString().slice(0, 8)}\n\n${isCustomer ? 'We apologize for the delay.' : 'Immediate action required.'}`;
}

function feedbackEmailHtml(ticket, rating, comment) {
  const stars = '★'.repeat(rating) + '☆'.repeat(5 - rating);
  return `
    <div style="font-family: system-ui, sans-serif; max-width: 600px; margin: 0 auto; padding: 20px;">
      <h2 style="color: #1e40af;">New Customer Feedback</h2>
      <div style="background: #f8fafc; border-radius: 8px; padding: 16px; margin: 16px 0;">
        <p style="margin: 0 0 8px;"><strong>Subject:</strong> ${ticket.subject}</p>
        <p style="margin: 0 0 8px;"><strong>Rating:</strong> ${stars} (${rating}/5)</p>
        <p style="margin: 0;"><strong>Ticket ID:</strong> ${ticket._id.toString().slice(0, 8)}</p>
      </div>
      ${comment ? `<p><strong>Comment:</strong> "${comment}"</p>` : '<p>No comment provided.</p>'}
    </div>
  `;
}

function feedbackEmailText(ticket, rating, comment) {
  const stars = '★'.repeat(rating) + '☆'.repeat(5 - rating);
  return `New Customer Feedback\n\nSubject: ${ticket.subject}\nRating: ${stars} (${rating}/5)\nTicket ID: ${ticket._id.toString().slice(0, 8)}\n\n${comment ? `Comment: "${comment}"` : 'No comment provided.'}`;
}

export default {
  notifyTicketCreated,
  notifyTicketAssigned,
  notifyStatusChanged,
  notifyTicketResolved,
  notifySLAWarning,
  notifySLABreach,
  notifyFeedbackSubmitted,
  safeNotify,
};