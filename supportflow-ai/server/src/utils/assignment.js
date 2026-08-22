import mongoose from 'mongoose';
import { AppError } from '../middleware/errorHandler.js';

const OBJECT_ID_RE = /^[a-fA-F0-9]{24}$/;

export function isValidUserId(value) {
  if (value == null || value === '') return false;
  const s = String(value);
  if (!OBJECT_ID_RE.test(s)) return false;
  return mongoose.Types.ObjectId.isValid(s);
}

/** Returns a Mongo User id string, or null if missing/legacy/invalid. */
export function assignedAgentId(ticket) {
  return isValidUserId(ticket?.assigned_agent) ? String(ticket.assigned_agent) : null;
}

export function isTicketUnassigned(ticket) {
  return !assignedAgentId(ticket);
}

export function actorUserId(user) {
  return user?._id?.toString?.() || user?.id || null;
}

/**
 * Only the assigned registered agent may perform workflow/AI actions.
 * Unassigned tickets must be claimed via Start Working first.
 */
export function assertAssignedOwner(ticket, user) {
  const assigned = assignedAgentId(ticket);
  const uid = actorUserId(user);
  if (!assigned) {
    throw new AppError('Claim this ticket with Start Working before performing this action', 403);
  }
  if (!uid || assigned !== uid) {
    throw new AppError('This ticket is assigned to another agent.', 403);
  }
}

export function unassignedClaimFilter(ticket) {
  const raw = ticket.assigned_agent;
  if (raw == null || raw === '') {
    return {
      $or: [
        { assigned_agent: null },
        { assigned_agent: '' },
        { assigned_agent: { $exists: false } },
      ],
    };
  }
  return { assigned_agent: raw };
}
