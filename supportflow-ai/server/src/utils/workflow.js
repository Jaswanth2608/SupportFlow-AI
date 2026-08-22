import { AppError } from '../middleware/errorHandler.js';

export const TICKET_STATUS_VALUES = [
  'open',
  'in_progress',
  'waiting_for_customer',
  'resolved',
  'closed',
  'escalated',
];

export const ALLOWED_TRANSITIONS = {
  open: ['in_progress', 'waiting_for_customer', 'resolved', 'escalated'],
  in_progress: ['waiting_for_customer', 'resolved', 'escalated', 'open', 'closed'],
  waiting_for_customer: ['in_progress', 'resolved', 'escalated', 'open', 'closed'],
  resolved: ['closed', 'in_progress', 'open'],
  escalated: ['in_progress', 'waiting_for_customer', 'resolved', 'closed'],
  closed: [],
};

export const ESCALATION_TEAMS = [
  'Billing Support',
  'Technical Engineering',
  'Account Management',
  'Product Team',
  'Engineering',
  'General Support',
];

export const SUPPORTED_RECOMMENDATIONS = [
  'RESOLVE',
  'REQUEST_INFO',
  'ESCALATE',
  'REFUND',
  'PASSWORD_RESET',
  'UPDATE_PAYMENT',
  'CANCEL_SUBSCRIPTION',
];

const RECOMMENDATION_ALIASES = {
  AUTO_RESOLVE: 'RESOLVE',
  ESCALATE_TO_AGENT: 'ESCALATE',
};

export function isAgentRole(role) {
  return role === 'agent' || role === 'admin';
}

export function parseActor(body = {}) {
  return {
    id: body.actor_id || '',
    name: body.actor_name || '',
    role: body.actor_role || '',
  };
}

export function requireActor(body) {
  const actor = parseActor(body);
  if (!['customer', 'agent', 'admin'].includes(actor.role)) {
    throw new AppError('actor_role is required (customer, agent, or admin)', 400);
  }
  return actor;
}

export function requireAgent(body) {
  const actor = requireActor(body);
  if (!isAgentRole(actor.role)) {
    throw new AppError('Agent role required for this action', 403);
  }
  return actor;
}

export function assertTransition(fromStatus, toStatus) {
  if (!toStatus) {
    throw new AppError('status is required', 400);
  }
  if (!TICKET_STATUS_VALUES.includes(toStatus)) {
    throw new AppError(`Invalid status "${toStatus}"`, 400);
  }
  if (fromStatus === toStatus) return;
  const allowed = ALLOWED_TRANSITIONS[fromStatus] || [];
  if (!allowed.includes(toStatus)) {
    throw new AppError(`Cannot change status from ${fromStatus} to ${toStatus}`, 400);
  }
}

export function buildActivity({
  type,
  actor,
  from_status = null,
  to_status = null,
  message = '',
  metadata = {},
}) {
  return {
    type,
    actor_id: actor?.id || '',
    actor_name: actor?.name || 'System',
    actor_role: actor?.role || 'system',
    from_status,
    to_status,
    message,
    metadata,
  };
}

export function normalizeRecommendation(action) {
  const n = String(action || '')
    .trim()
    .toUpperCase()
    .replace(/[\s-]+/g, '_');
  const mapped = RECOMMENDATION_ALIASES[n] || n;
  if (!SUPPORTED_RECOMMENDATIONS.includes(mapped)) {
    throw new AppError(`Unsupported recommendation "${action}"`, 400);
  }
  return mapped;
}

export function systemActor() {
  return { id: 'ai', name: 'AI', role: 'system' };
}
