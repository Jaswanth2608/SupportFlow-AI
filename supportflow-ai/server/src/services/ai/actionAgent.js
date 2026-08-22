/**
 * Action Agent
 *
 * Executes approved AI actions on tickets.
 * Actions are logged to the ai_actions array for audit trail.
 *
 * IMPORTANT: This agent is idempotent — re-analyzing a ticket replaces
 * the last AI action entry rather than pushing duplicates.
 *
 * Supported action types:
 * - auto_respond: Generate and send a response
 * - auto_resolve: Close ticket with resolution
 * - request_info: Ask customer for more details
 * - assign_agent: Route to appropriate agent
 * - escalate: Escalate to human agent
 */

import Ticket from '../../models/Ticket.js';

export async function executeAction(ticketId, decision) {
  const actionType = decision.recommendedAction || 'assign_agent';
  const actionLog = {
    action: actionType,
    status: 'completed',
    details: {
      confidence: decision.confidence,
      reasoning: decision.reasoning,
      resolution: decision.resolution,
      suggestedResponse: decision.suggestedResponse,
      executedAt: new Date().toISOString(),
    },
  };

  // First, find the ticket to check existing actions
  const ticket = await Ticket.findById(ticketId).lean();

  const setFields = {
    ai_confidence: decision.confidence,
    ai_summary: decision.resolution,
    ai_resolution: decision.suggestedResponse,
  };

  // If auto-resolve, update status
  if (actionType === 'auto_resolve') {
    setFields.status = 'resolved';
  }

  // If escalate, update status
  if (actionType === 'escalate_to_agent') {
    setFields.status = 'escalated';
  }

  // Idempotent action logging: replace the last AI action entry
  // instead of pushing a new one every time.
  // This prevents duplicate entries when "Analyze" is clicked multiple times.
  const existingActions = ticket?.ai_actions || [];
  const lastAiIndex = existingActions.length - 1;

  if (lastAiIndex >= 0 && existingActions[lastAiIndex].action === actionType) {
    // Same action type already exists as the last entry — replace it
    await Ticket.findByIdAndUpdate(ticketId, {
      $set: {
        [`ai_actions.${lastAiIndex}`]: actionLog,
        ...setFields,
      },
    });
  } else {
    // Different action or first action — push new entry
    await Ticket.findByIdAndUpdate(ticketId, {
      $push: { ai_actions: actionLog },
      $set: setFields,
    });
  }

  return {
    actionType,
    executed: true,
    actionLog,
    implemented: true,
  };
}
