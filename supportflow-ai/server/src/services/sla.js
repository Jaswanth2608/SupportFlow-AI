/**
 * SLA Service
 *
 * Calculates SLA deadlines, tracks breaches, and manages SLA lifecycle.
 * Uses business hours (excluding weekends and holidays) by default.
 */

import SLA from '../models/SLA.js';
import Ticket from '../models/Ticket.js';

/**
 * Get the active SLA policy.
 */
export async function getActiveSLA() {
  return SLA.findOne({ isActive: true }).lean();
}

/**
 * Calculate business hours between two dates.
 * Excludes weekends and configured holidays.
 *
 * @param {Date} startDate
 * @param {Date} endDate
 * @param {Object} businessHours - SLA businessHours config
 * @returns {number} Business hours between dates
 */
function calculateBusinessHours(startDate, endDate, businessHours) {
  if (!businessHours.enabled) {
    // 24/7 calculation
    return (endDate - startDate) / (1000 * 60 * 60);
  }

  const { weekdays, startHour, endHour, timezone, holidays = [] } = businessHours;
  const holidaySet = new Set(holidays.map(h => new Date(h).toISOString().split('T')[0]));

  let current = new Date(startDate);
  const end = new Date(endDate);
  let businessHoursCount = 0;

  // Convert to timezone if needed (simplified - using local)
  // In production, use a proper timezone library like date-fns-tz

  while (current < end) {
    const dayOfWeek = current.getDay(); // 0=Sun, 6=Sat
    const dateStr = current.toISOString().split('T')[0];

    // Skip weekends and holidays
    if (!weekdays.includes(dayOfWeek === 0 ? 7 : dayOfWeek) || holidaySet.has(dateStr)) {
      current.setDate(current.getDate() + 1);
      current.setHours(startHour, 0, 0, 0);
      continue;
    }

    const dayStart = new Date(current);
    dayStart.setHours(startHour, 0, 0, 0);

    const dayEnd = new Date(current);
    dayEnd.setHours(endHour, 0, 0, 0);

    // If current is before business hours, move to start
    if (current < dayStart) {
      current = dayStart;
    }

    // If current is after business hours, move to next day
    if (current >= dayEnd) {
      current.setDate(current.getDate() + 1);
      current.setHours(startHour, 0, 0, 0);
      continue;
    }

    // Calculate hours available today
    const availableToday = Math.min(end, dayEnd) - current;
    if (availableToday > 0) {
      businessHoursCount += availableToday / (1000 * 60 * 60);
    }

    // Move to next day
    current.setDate(current.getDate() + 1);
    current.setHours(startHour, 0, 0, 0);
  }

  return businessHoursCount;
}

/**
 * Add business hours to a date to get the deadline.
 *
 * @param {Date} startDate
 * @param {number} hours - Business hours to add
 * @param {Object} businessHours - SLA businessHours config
 * @returns {Date} Deadline date
 */
export function addBusinessHours(startDate, hours, businessHours) {
  if (!businessHours.enabled || hours <= 0) {
    return new Date(startDate.getTime() + hours * 60 * 60 * 1000);
  }

  const { weekdays, startHour, endHour, holidays = [] } = businessHours;
  const holidaySet = new Set(holidays.map(h => new Date(h).toISOString().split('T')[0]));
  const hoursPerDay = endHour - startHour;

  let current = new Date(startDate);
  let remainingHours = hours;

  // If start is outside business hours, move to next business day start
  const dayOfWeek = current.getDay();
  const dateStr = current.toISOString().split('T')[0];
  if (!weekdays.includes(dayOfWeek === 0 ? 7 : dayOfWeek) || holidaySet.has(dateStr) ||
      current.getHours() < startHour || current.getHours() >= endHour) {
    // Move to next business day
    do {
      current.setDate(current.getDate() + 1);
      current.setHours(startHour, 0, 0, 0);
    } while (!weekdays.includes(current.getDay() === 0 ? 7 : current.getDay()) ||
             holidaySet.has(current.toISOString().split('T')[0]));
  }

  while (remainingHours > 0) {
    const dayOfWeek = current.getDay();
    const dateStr = current.toISOString().split('T')[0];

    if (!weekdays.includes(dayOfWeek === 0 ? 7 : dayOfWeek) || holidaySet.has(dateStr)) {
      // Weekend or holiday - skip to next day
      current.setDate(current.getDate() + 1);
      current.setHours(startHour, 0, 0, 0);
      continue;
    }

    const dayEnd = new Date(current);
    dayEnd.setHours(endHour, 0, 0, 0);

    const availableToday = (dayEnd - current) / (1000 * 60 * 60);

    if (remainingHours <= availableToday) {
      // Deadline is today
      current.setTime(current.getTime() + remainingHours * 60 * 60 * 1000);
      remainingHours = 0;
    } else {
      // Use up today's hours, move to next business day
      remainingHours -= availableToday;
      current.setDate(current.getDate() + 1);
      current.setHours(startHour, 0, 0, 0);
    }
  }

  return current;
}

/**
 * Calculate SLA deadlines for a ticket based on priority.
 *
 * @param {string} priority - Ticket priority
 * @param {Date} createdAt - Ticket creation time
 * @param {Object} slaPolicy - Active SLA policy
 * @returns {{ responseDueAt: Date, resolutionDueAt: Date }}
 */
export function calculateSLATargets(priority, createdAt, slaPolicy) {
  const targets = slaPolicy.targets[priority] || slaPolicy.targets.medium;

  return {
    responseDueAt: addBusinessHours(createdAt, targets.responseHours, slaPolicy.businessHours),
    resolutionDueAt: addBusinessHours(createdAt, targets.resolutionHours, slaPolicy.businessHours),
  };
}

/**
 * Apply SLA targets to a newly created ticket.
 * Called after ticket creation.
 */
export async function applySLATicket(ticketId) {
  const ticket = await Ticket.findById(ticketId).lean();
  if (!ticket) return;

  const slaPolicy = await getActiveSLA();
  if (!slaPolicy) return; // No SLA configured

  const targets = calculateSLATargets(ticket.priority, ticket.createdAt, slaPolicy);

  await Ticket.findByIdAndUpdate(ticketId, {
    $set: {
      'sla.policyId': slaPolicy._id.toString(),
      'sla.responseDueAt': targets.responseDueAt,
      'sla.resolutionDueAt': targets.resolutionDueAt,
    },
  });
}

/**
 * Check if SLA response deadline has been met (first agent response).
 * Called when agent first responds to ticket.
 */
export async function checkSLAResponse(ticketId) {
  const ticket = await Ticket.findById(ticketId).lean();
  if (!ticket || !ticket.sla?.responseDueAt) return;

  if (ticket.sla.firstResponseAt) return; // Already recorded

  const now = new Date();
  const met = now <= new Date(ticket.sla.responseDueAt);

  await Ticket.findByIdAndUpdate(ticketId, {
    $set: {
      'sla.firstResponseAt': now,
      'sla.responseStatus': met ? 'met' : 'breached',
    },
  });
}

/**
 * Check and update SLA resolution status.
 * Called when ticket is resolved or closed.
 */
export async function checkSLAResolution(ticketId) {
  const ticket = await Ticket.findById(ticketId).lean();
  if (!ticket || !ticket.sla?.resolutionDueAt) return;

  const now = new Date();
  const met = now <= new Date(ticket.sla.resolutionDueAt);

  await Ticket.findByIdAndUpdate(ticketId, {
    $set: {
      'sla.resolutionStatus': met ? 'met' : 'breached',
    },
  });
}

/**
 * Get tickets approaching SLA breach (for warning notifications).
 * Returns tickets where SLA is at or past the warning threshold (default 80%).
 */
export async function getTicketsNearSLABreach(slaPolicy = null) {
  const policy = slaPolicy || await getActiveSLA();
  if (!policy) return [];

  const now = new Date();
  const warningThreshold = policy.escalation.warningThreshold || 0.8;
  const hoursPerPriority = {
    urgent: { response: 1, resolution: 4 },
    high: { response: 4, resolution: 8 },
    medium: { response: 8, resolution: 24 },
    low: { response: 24, resolution: 72 },
  };

  // This is a simplified check - in production, you'd use aggregation
  // to efficiently find tickets near breach
  const tickets = await Ticket.find({
    status: { $in: ['open', 'in_progress', 'waiting_for_customer', 'escalated'] },
    'sla.responseDueAt': { $ne: null },
  }).lean();

  return tickets.filter(ticket => {
    const priority = ticket.priority;
    const targets = hoursPerPriority[priority] || hoursPerPriority.medium;
    const created = new Date(ticket.createdAt);
    const totalResponseMs = targets.response * 60 * 60 * 1000;
    const elapsedResponseMs = now - created;
    return elapsedResponseMs >= totalResponseMs * warningThreshold;
  });
}

/**
 * Get all breached SLAs for reporting.
 */
export async function getBreachedSLAs() {
  const now = new Date();
  return Ticket.find({
    $or: [
      { 'sla.responseStatus': 'breached' },
      { 'sla.resolutionStatus': 'breached' },
    ],
    'sla.responseDueAt': { $ne: null },
  }).lean();
}

/**
 * SLA metrics for analytics.
 */
export async function getSLAMetrics() {
  const tickets = await Ticket.find({
    'sla.policyId': { $ne: null },
  }).lean();

  const metrics = {
    total: tickets.length,
    response: { met: 0, breached: 0, pending: 0 },
    resolution: { met: 0, breached: 0, pending: 0 },
    byPriority: {},
  };

  for (const ticket of tickets) {
    const p = ticket.priority;
    if (!metrics.byPriority[p]) {
      metrics.byPriority[p] = { total: 0, response: { met: 0, breached: 0 }, resolution: { met: 0, breached: 0 } };
    }
    metrics.byPriority[p].total++;

    if (ticket.sla.responseStatus === 'met') metrics.response.met++;
    else if (ticket.sla.responseStatus === 'breached') metrics.response.breached++;
    else metrics.response.pending++;

    if (ticket.sla.resolutionStatus === 'met') metrics.resolution.met++;
    else if (ticket.sla.resolutionStatus === 'breached') metrics.resolution.breached++;
    else metrics.resolution.pending++;

    if (ticket.sla.responseStatus === 'met') metrics.byPriority[p].response.met++;
    else if (ticket.sla.responseStatus === 'breached') metrics.byPriority[p].response.breached++;

    if (ticket.sla.resolutionStatus === 'met') metrics.byPriority[p].resolution.met++;
    else if (ticket.sla.resolutionStatus === 'breached') metrics.byPriority[p].resolution.breached++;
  }

  return metrics;
}

export default {
  getActiveSLA,
  calculateBusinessHours,
  addBusinessHours,
  calculateSLATargets,
  applySLATicket,
  checkSLAResponse,
  checkSLAResolution,
  getTicketsNearSLABreach,
  getBreachedSLAs,
  getSLAMetrics,
};