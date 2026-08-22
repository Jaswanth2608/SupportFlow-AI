import Notification from '../models/Notification.js';
import User from '../models/User.js';
import { isValidUserId } from '../utils/assignment.js';

export const NOTIFICATION_TYPES = {
  TICKET_CREATED: 'ticket_created',
  AGENT_STARTED: 'agent_started',
  STATUS_CHANGED: 'status_changed',
  INFO_REQUESTED: 'info_requested',
  TICKET_RESOLVED: 'ticket_resolved',
};

function humanStatus(status) {
  return String(status || '').replace(/_/g, ' ');
}

function ticketIdOf(ticket) {
  return ticket?._id?.toString?.() || ticket?.id || null;
}

async function createOnce({ recipientId, type, title, message, ticketId, metadata = {}, dedupeKey }) {
  if (!recipientId || !isValidUserId(recipientId)) return null;
  const key = dedupeKey || `${type}:${ticketId || ''}`;
  const existing = await Notification.findOne({
    recipient_id: String(recipientId),
    type,
    ticket_id: ticketId ? String(ticketId) : null,
    'metadata.dedupeKey': key,
  }).lean();
  if (existing) return existing;

  return Notification.create({
    recipient_id: String(recipientId),
    type,
    title,
    message,
    ticket_id: ticketId ? String(ticketId) : null,
    read: false,
    metadata: { ...metadata, dedupeKey: key },
  });
}

export async function notifyCustomer(ticket, fields) {
  const recipientId = ticket?.customer_id;
  if (!recipientId) return null;
  return createOnce({
    recipientId,
    ticketId: ticketIdOf(ticket),
    ...fields,
  });
}

export async function notifyNewTicket(ticket, creatorId) {
  const ticketId = ticketIdOf(ticket);
  const title = ticket.subject || 'New ticket';
  const agents = await User.find({
    role: { $in: ['agent', 'admin'] },
    needsRoleSelection: { $ne: true },
  }).select('_id').lean();

  const creator = creatorId ? String(creatorId) : '';
  await Promise.all(
    agents
      .map((a) => a._id.toString())
      .filter((id) => id && id !== creator)
      .map((id) => createOnce({
        recipientId: id,
        type: NOTIFICATION_TYPES.TICKET_CREATED,
        title: 'New ticket available',
        message: `A customer submitted a new ticket: ${title}`,
        ticketId,
        dedupeKey: `ticket_created:${ticketId}`,
      }))
  );
}

export async function notifyAgentStarted(ticket) {
  return notifyCustomer(ticket, {
    type: NOTIFICATION_TYPES.AGENT_STARTED,
    title: 'Your ticket is being reviewed',
    message: `An agent has started working on your ticket: ${ticket.subject || 'your ticket'}`,
    dedupeKey: `agent_started:${ticketIdOf(ticket)}`,
  });
}

export async function notifyStatusChanged(ticket, fromStatus, toStatus) {
  if (!toStatus || fromStatus === toStatus) return null;
  if (toStatus === 'in_progress' && (fromStatus === 'open' || !fromStatus)) return null;
  if (toStatus === 'waiting_for_customer') return null;
  if (toStatus === 'resolved') return null;

  return notifyCustomer(ticket, {
    type: NOTIFICATION_TYPES.STATUS_CHANGED,
    title: 'Ticket updated',
    message: `Your ticket is now ${humanStatus(toStatus)}.`,
    dedupeKey: `status_changed:${ticketIdOf(ticket)}:${toStatus}`,
    metadata: { fromStatus, toStatus },
  });
}

export async function notifyInfoRequested(ticket) {
  return notifyCustomer(ticket, {
    type: NOTIFICATION_TYPES.INFO_REQUESTED,
    title: 'More information needed',
    message: 'Your support agent needs additional information to continue resolving your ticket.',
    dedupeKey: `info_requested:${ticketIdOf(ticket)}`,
  });
}

export async function notifyTicketResolved(ticket) {
  return notifyCustomer(ticket, {
    type: NOTIFICATION_TYPES.TICKET_RESOLVED,
    title: 'Ticket resolved',
    message: 'Your support ticket has been resolved. Please review the resolution and rate your support experience.',
    dedupeKey: `ticket_resolved:${ticketIdOf(ticket)}`,
  });
}

export function transformNotification(doc) {
  if (!doc) return null;
  return {
    id: doc._id?.toString?.() ?? doc.id,
    recipient_id: doc.recipient_id,
    type: doc.type,
    title: doc.title,
    message: doc.message,
    ticket_id: doc.ticket_id || null,
    read: Boolean(doc.read),
    metadata: doc.metadata || {},
    created_at: doc.createdAt ?? doc.created_at,
  };
}

export async function safeNotify(fn) {
  try {
    return await fn();
  } catch (err) {
    console.error('[notifications]', err.message);
    return null;
  }
}
