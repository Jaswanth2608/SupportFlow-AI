/**
 * SLA Monitor - Scheduled job for SLA breach detection and alerts.
 *
 * Runs periodically to:
 * - Check for response/resolution SLA breaches
 * - Send warning alerts at 80% of SLA time
 * - Send breach notifications
 */

import { getTicketsNearSLABreach, getBreachedSLAs, getActiveSLA } from './sla.js';
import { notifySLAWarning, notifySLABreach, safeNotify } from './email.js';

let monitorInterval = null;
let lastBreachCheck = new Set();
let lastWarningCheck = new Set();

/**
 * Start the SLA monitor with configurable interval.
 * @param {number} intervalMs - Check interval (default: 5 minutes)
 */
export function startSLAMonitor(intervalMs = 5 * 60 * 1000) {
  if (monitorInterval) {
    console.log('[SLA Monitor] Already running');
    return;
  }

  console.log(`[SLA Monitor] Starting with ${intervalMs / 1000}s interval`);

  // Run immediately on start
  runSLAChecks();

  monitorInterval = setInterval(runSLAChecks, intervalMs);
}

/**
 * Stop the SLA monitor.
 */
export function stopSLAMonitor() {
  if (monitorInterval) {
    clearInterval(monitorInterval);
    monitorInterval = null;
    console.log('[SLA Monitor] Stopped');
  }
}

/**
 * Main SLA check routine.
 */
async function runSLAChecks() {
  try {
    const slaPolicy = await getActiveSLA();
    if (!slaPolicy) return;

    // 1. Check for warnings (80% threshold)
    await checkWarnings(slaPolicy);

    // 2. Check for breaches
    await checkBreaches();

  } catch (err) {
    console.error('[SLA Monitor] Check failed:', err.message);
  }
}

/**
 * Check and send warning notifications for tickets approaching SLA breach.
 */
async function checkWarnings(slaPolicy) {
  try {
    const tickets = await getTicketsNearSLABreach(slaPolicy);

    for (const ticket of tickets) {
      const ticketKey = `${ticket._id}:${ticket.sla?.responseDueAt}`;

      if (lastWarningCheck.has(ticketKey)) continue;
      lastWarningCheck.add(ticketKey);

      // Send warning to assigned agent and team
      await safeNotify(() => notifySLAWarning(ticket, 'response'));
    }

    // Clean up old warning keys (keep last 1000)
    if (lastWarningCheck.size > 1000) {
      const toRemove = [...lastWarningCheck].slice(0, 500);
      toRemove.forEach(key => lastWarningCheck.delete(key));
    }
  } catch (err) {
    console.error('[SLA Monitor] Warning check failed:', err.message);
  }
}

/**
 * Check and send breach notifications for breached SLAs.
 */
async function checkBreaches() {
  try {
    const breachedTickets = await getBreachedSLAs();

    for (const ticket of breachedTickets) {
      // Check response breach
      if (ticket.sla?.responseStatus === 'breached') {
        const breachKey = `response:${ticket._id}:${ticket.sla.responseDueAt}`;
        if (!lastBreachCheck.has(breachKey)) {
          lastBreachCheck.add(breachKey);
          await safeNotify(() => notifySLABreach(ticket, 'response'));
        }
      }

      // Check resolution breach
      if (ticket.sla?.resolutionStatus === 'breached') {
        const breachKey = `resolution:${ticket._id}:${ticket.sla.resolutionDueAt}`;
        if (!lastBreachCheck.has(breachKey)) {
          lastBreachCheck.add(breachKey);
          await safeNotify(() => notifySLABreach(ticket, 'resolution'));
        }
      }
    }

    // Clean up old breach keys
    if (lastBreachCheck.size > 1000) {
      const toRemove = [...lastBreachCheck].slice(0, 500);
      toRemove.forEach(key => lastBreachCheck.delete(key));
    }
  } catch (err) {
    console.error('[SLA Monitor] Breach check failed:', err.message);
  }
}

/**
 * Manual trigger for SLA checks (for testing).
 */
export async function triggerSLACheck() {
  await runSLAChecks();
}

export default {
  startSLAMonitor,
  stopSLAMonitor,
  runSLAChecks,
  triggerSLACheck,
};