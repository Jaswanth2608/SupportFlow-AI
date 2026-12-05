import Ticket from '../models/Ticket.js';
import { AppError } from '../middleware/errorHandler.js';
import { transformTicket } from '../utils/transform.js';
import {
  assertTransition,
  buildActivity,
  ESCALATION_TEAMS,
  isAgentRole,
  normalizeRecommendation,
  actorFromUser,
  requireAgentUser,
} from '../utils/workflow.js';
import {
  assignedAgentId,
  assertAssignedOwner,
  unassignedClaimFilter,
} from '../utils/assignment.js';
import {
  notifyAgentStarted,
  notifyInfoRequested,
  notifyStatusChanged,
  notifyTicketResolved,
  safeNotify,
} from '../services/notifications.js';
import { checkSLAResponse, checkSLAResolution } from '../services/sla.js';
import { notifyStatusChanged as emailStatusChanged, notifyTicketResolved as emailTicketResolved, notifyTicketAssigned, safeNotify as safeEmailNotify } from '../services/email.js';

async function loadTicket(id) {
  const ticket = await Ticket.findById(id);
  if (!ticket) {
    throw new AppError('Ticket not found', 404);
  }
  return ticket;
}

function handleCast(err, next) {
  if (err.name === 'CastError') {
    return next(new AppError('Ticket not found', 404));
  }
  next(err);
}

function changeStatus(ticket, toStatus) {
  assertTransition(ticket.status, toStatus);
  const from = ticket.status;
  ticket.status = toStatus;
  if (toStatus === 'resolved') {
    ticket.resolved_at = ticket.resolved_at || new Date();
  }
  if (toStatus === 'closed') {
    ticket.closed_at = ticket.closed_at || new Date();
  }
  return from;
}

function pushActivity(ticket, fields) {
  ticket.activity = ticket.activity || [];
  ticket.activity.push(buildActivity(fields));
}

function jsonTicket(res, ticket) {
  res.json(transformTicket(ticket.toObject()));
}

export async function updateTicketStatus(req, res, next) {
  try {
    const actor = requireAgentUser(req.user);
    const ticket = await loadTicket(req.params.id);
    assertAssignedOwner(ticket, req.user);
    const toStatus = req.body.status;
    const fromStatus = changeStatus(ticket, toStatus);
    if (fromStatus !== toStatus) {
      pushActivity(ticket, {
        type: 'status_changed',
        actor,
        from_status: fromStatus,
        to_status: toStatus,
        message: req.body.message || `Status changed to ${toStatus.replace(/_/g, ' ')}`,
      });
    }
    await ticket.save();
    if (fromStatus !== toStatus) {
      if (toStatus === 'resolved') {
        await safeNotify(() => notifyTicketResolved(ticket));
        await checkSLAResolution(ticket._id);
        safeEmailNotify(() => emailTicketResolved(ticket));
      } else {
        await safeNotify(() => notifyStatusChanged(ticket, fromStatus, toStatus));
        safeEmailNotify(() => emailStatusChanged(ticket, fromStatus, toStatus, actor));
      }
    }
    jsonTicket(res, ticket);
  } catch (err) {
    handleCast(err, next);
  }
}

export async function addTicketMessage(req, res, next) {
  try {
    const actor = actorFromUser(req.user);
    const content = String(req.body.content || req.body.message || '').trim();
    if (!content) {
      throw new AppError('Message content is required', 400);
    }

    const ticket = await loadTicket(req.params.id);
    if (ticket.status === 'closed') {
      throw new AppError('Cannot reply to a closed ticket', 400);
    }

    if (isAgentRole(actor.role)) {
      assertAssignedOwner(ticket, req.user);
    } else if (ticket.customer_id !== actor.id) {
      throw new AppError('You can only reply to your own tickets', 403);
    }

    ticket.messages.push({
      sender_id: actor.id || 'unknown',
      sender_name: actor.name || '',
      sender_role: isAgentRole(actor.role) ? 'agent' : 'customer',
      content,
    });

    const replyType = actor.role === 'customer' ? 'customer_reply' : 'agent_reply';
    pushActivity(ticket, {
      type: replyType,
      actor,
      message: content.slice(0, 280),
    });

    await ticket.save();

    // Check SLA response on first agent reply
    if (isAgentRole(actor.role)) {
      await checkSLAResponse(ticket._id);
    }

    jsonTicket(res, ticket);
  } catch (err) {
    handleCast(err, next);
  }
}

export async function startWorking(req, res, next) {
  try {
    const actor = requireAgentUser(req.user);
    if (actor.role !== 'agent' && actor.role !== 'admin') {
      throw new AppError('Agent role required for this action', 403);
    }

    const ticket = await loadTicket(req.params.id);
    if (ticket.status === 'closed') {
      throw new AppError('Cannot start work on a closed ticket', 400);
    }

    const assigned = assignedAgentId(ticket);
    if (assigned && assigned !== actor.id) {
      throw new AppError('This ticket is assigned to another agent.', 403);
    }

    if (assigned === actor.id) {
      if (ticket.status === 'open') {
        const fromStatus = changeStatus(ticket, 'in_progress');
        pushActivity(ticket, {
          type: 'work_started',
          actor,
          from_status: fromStatus,
          to_status: ticket.status,
          message: `${actor.name || 'Agent'} continued working on this ticket`,
        });
        await ticket.save();
        await safeNotify(() => notifyAgentStarted(ticket));
      }
      return jsonTicket(res, ticket);
    }

    const activity = buildActivity({
      type: 'work_started',
      actor,
      from_status: ticket.status,
      to_status: 'in_progress',
      message: `${actor.name || 'Agent'} started working on this ticket`,
    });

    const claimed = await Ticket.findOneAndUpdate(
      {
        _id: ticket._id,
        status: { $ne: 'closed' },
        ...unassignedClaimFilter(ticket),
      },
      {
        $set: {
          assigned_agent: actor.id,
          assigned_agent_name: actor.name || '',
          assigned_agent_email: actor.email || '',
          status: 'in_progress',
        },
        $push: { activity },
      },
      { new: true }
    );

    if (!claimed) {
      throw new AppError('This ticket is assigned to another agent.', 403);
    }
    await safeNotify(() => notifyAgentStarted(claimed));
    await checkSLAResponse(claimed._id);
    safeEmailNotify(() => notifyTicketAssigned(claimed, actor.id));
    jsonTicket(res, claimed);
  } catch (err) {
    handleCast(err, next);
  }
}

export async function requestInformation(req, res, next) {
  try {
    const actor = requireAgentUser(req.user);
    const ticket = await loadTicket(req.params.id);
    assertAssignedOwner(ticket, req.user);
    if (ticket.status === 'closed') {
      throw new AppError('Cannot request information on a closed ticket', 400);
    }

    const content = String(req.body.content || req.body.message || '').trim();
    const fromStatus = ticket.status;
    if (fromStatus !== 'waiting_for_customer') {
      changeStatus(ticket, 'waiting_for_customer');
    }

    if (content) {
      ticket.messages.push({
        sender_id: actor.id || 'unknown',
        sender_name: actor.name || '',
        sender_role: 'agent',
        content,
      });
      pushActivity(ticket, {
        type: 'agent_reply',
        actor,
        message: content.slice(0, 280),
      });
    }

    pushActivity(ticket, {
      type: 'status_changed',
      actor,
      from_status: fromStatus,
      to_status: ticket.status,
      message: 'Requested more information from the customer',
    });

    await ticket.save();
    await safeNotify(() => notifyInfoRequested(ticket));
    jsonTicket(res, ticket);
  } catch (err) {
    handleCast(err, next);
  }
}

export async function resolveTicket(req, res, next) {
  try {
    const actor = requireAgentUser(req.user);
    const ticket = await loadTicket(req.params.id);
    assertAssignedOwner(ticket, req.user);
    const note = String(req.body.resolution_note || req.body.note || '').trim();
    if (!note) {
      throw new AppError('resolution_note is required', 400);
    }
    const fromStatus = ticket.status;
    changeStatus(ticket, 'resolved');
    ticket.resolution_note = note;
    ticket.resolved_at = new Date();
    pushActivity(ticket, {
      type: 'ticket_resolved',
      actor,
      from_status: fromStatus,
      to_status: 'resolved',
      message: note,
    });
    await ticket.save();
    await safeNotify(() => notifyTicketResolved(ticket));
    await checkSLAResolution(ticket._id);
    safeEmailNotify(() => emailTicketResolved(ticket));
    jsonTicket(res, ticket);
  } catch (err) {
    handleCast(err, next);
  }
}

export async function closeTicket(req, res, next) {
  try {
    const actor = requireAgentUser(req.user);
    const ticket = await loadTicket(req.params.id);
    assertAssignedOwner(ticket, req.user);
    const fromStatus = ticket.status;
    changeStatus(ticket, 'closed');
    ticket.closed_at = new Date();
    pushActivity(ticket, {
      type: 'ticket_closed',
      actor,
      from_status: fromStatus,
      to_status: 'closed',
      message: req.body.message || 'Ticket closed',
    });
    await ticket.save();
    await safeNotify(() => notifyStatusChanged(ticket, fromStatus, ticket.status));
    jsonTicket(res, ticket);
  } catch (err) {
    handleCast(err, next);
  }
}

export async function escalateTicket(req, res, next) {
  try {
    const actor = requireAgentUser(req.user);
    const team = String(req.body.team || '').trim();
    const reason = String(req.body.reason || '').trim();
    if (!team) {
      throw new AppError('Escalation team is required', 400);
    }
    if (!reason) {
      throw new AppError('Escalation reason is required', 400);
    }
    if (!ESCALATION_TEAMS.includes(team)) {
      throw new AppError(`Unknown escalation team "${team}"`, 400);
    }

    const ticket = await loadTicket(req.params.id);
    assertAssignedOwner(ticket, req.user);
    if (ticket.status === 'closed') {
      throw new AppError('Cannot escalate a closed ticket', 400);
    }

    const fromStatus = ticket.status;
    changeStatus(ticket, 'escalated');
    ticket.escalation = {
      active: true,
      team,
      level: req.body.level || 'L1',
      reason,
      requested_by: actor.name || actor.id,
      requested_at: new Date(),
    };
    pushActivity(ticket, {
      type: 'ticket_escalated',
      actor,
      from_status: fromStatus,
      to_status: 'escalated',
      message: reason,
      metadata: { team, level: ticket.escalation.level },
    });
    await ticket.save();
    await safeNotify(() => notifyStatusChanged(ticket, fromStatus, ticket.status));
    safeEmailNotify(() => emailStatusChanged(ticket, fromStatus, 'escalated', actor));
    jsonTicket(res, ticket);
  } catch (err) {
    handleCast(err, next);
  }
}

export async function applyRecommendation(req, res, next) {
  try {
    const actor = requireAgentUser(req.user);
    const ticket = await loadTicket(req.params.id);
    assertAssignedOwner(ticket, req.user);
    const analysis = ticket.ai_analysis;
    if (!analysis || analysis.implemented !== true) {
      throw new AppError('No AI analysis is available to apply', 400);
    }

    const requested = req.body.recommendation || analysis.recommendedAction;
    const action = normalizeRecommendation(requested);
    const analysisAt = analysis.analyzedAt || null;

    const lastApplied = [...(ticket.activity || [])]
      .reverse()
      .find((a) => a.type === 'recommendation_applied');
    if (lastApplied?.metadata?.analysisAt && analysisAt && lastApplied.metadata.analysisAt === analysisAt
      && lastApplied.metadata.recommendation === action) {
      return jsonTicket(res, ticket);
    }

    const fromStatus = ticket.status;
    const sendSuggested = Boolean(req.body.sendSuggestedReply);
    const suggested = String(analysis.suggestedResponse || '').trim();

    if (action === 'RESOLVE') {
      const note = String(req.body.resolution_note || analysis.resolution || 'Resolved per AI recommendation').trim();
      changeStatus(ticket, 'resolved');
      ticket.resolution_note = note;
      ticket.resolved_at = new Date();
      pushActivity(ticket, {
        type: 'ticket_resolved',
        actor,
        from_status: fromStatus,
        to_status: 'resolved',
        message: note,
        metadata: { via: 'ai_recommendation' },
      });
    } else if (action === 'REQUEST_INFO') {
      if (ticket.status !== 'waiting_for_customer') {
        changeStatus(ticket, 'waiting_for_customer');
      }
      if (sendSuggested && suggested) {
        ticket.messages.push({
          sender_id: actor.id || 'unknown',
          sender_name: actor.name || '',
          sender_role: 'agent',
          content: suggested,
        });
        pushActivity(ticket, {
          type: 'agent_reply',
          actor,
          message: suggested.slice(0, 280),
        });
      }
    } else if (action === 'ESCALATE') {
      const team = String(req.body.team || analysis.escalation?.assignedTeam || 'General Support').trim();
      const reason = String(req.body.reason || analysis.escalation?.reason || 'Escalated per AI recommendation').trim();
      if (!ESCALATION_TEAMS.includes(team)) {
        throw new AppError(`Unknown escalation team "${team}"`, 400);
      }
      changeStatus(ticket, 'escalated');
      ticket.escalation = {
        active: true,
        team,
        level: req.body.level || analysis.escalation?.escalationLevel || 'L1',
        reason,
        requested_by: actor.name || actor.id,
        requested_at: new Date(),
      };
      pushActivity(ticket, {
        type: 'ticket_escalated',
        actor,
        from_status: fromStatus,
        to_status: 'escalated',
        message: reason,
        metadata: { team, level: ticket.escalation.level, via: 'ai_recommendation' },
      });
    } else {
      // Demonstration workflow only — no payment, identity, or external systems.
      if (ticket.status === 'open') {
        changeStatus(ticket, 'in_progress');
      }
    }

    pushActivity(ticket, {
      type: 'recommendation_applied',
      actor,
      from_status: fromStatus,
      to_status: ticket.status,
      message: `Applied AI recommendation: ${action}`,
      metadata: {
        recommendation: action,
        analysisAt,
        demonstration: ['REFUND', 'PASSWORD_RESET', 'UPDATE_PAYMENT', 'CANCEL_SUBSCRIPTION'].includes(action),
      },
    });

    await ticket.save();
    if (action === 'RESOLVE') {
      await safeNotify(() => notifyTicketResolved(ticket));
    } else if (action === 'REQUEST_INFO') {
      await safeNotify(() => notifyInfoRequested(ticket));
    } else {
      await safeNotify(() => notifyStatusChanged(ticket, fromStatus, ticket.status));
    }
    jsonTicket(res, ticket);
  } catch (err) {
    handleCast(err, next);
  }
}

export { ESCALATION_TEAMS };
