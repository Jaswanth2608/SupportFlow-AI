/**
 * Escalation Agent
 *
 * Evaluates whether a ticket needs human escalation and
 * determines the appropriate escalation level and routing.
 *
 * Escalation levels:
 * - L1: Basic agent review
 * - L2: Senior agent / specialist
 * - L3: Management / emergency
 */

const ESCALATION_ROUTES = {
  billing: { level: 'L1', team: 'Billing Support', reason: 'Financial matters require human verification' },
  technical: { level: 'L2', team: 'Technical Engineering', reason: 'Complex technical issues need specialist review' },
  account: { level: 'L1', team: 'Account Management', reason: 'Account changes require human authorization' },
  feature_request: { level: 'L1', team: 'Product Team', reason: 'Feature requests routed to product for review' },
  bug_report: { level: 'L2', team: 'Engineering', reason: 'Bug reports need engineering investigation' },
  general: { level: 'L1', team: 'General Support', reason: 'General inquiry routed to support team' },
};

export async function evaluateEscalation(ticketId, decision) {
  const category = decision.analysis?.detectedCategory || 'general';
  const priority = decision.analysis?.detectedPriority || 'medium';
  const route = ESCALATION_ROUTES[category] || ESCALATION_ROUTES.general;

  // Upgrade level for urgent priority
  let level = route.level;
  if (priority === 'urgent') {
    level = level === 'L1' ? 'L2' : 'L3';
  }

  // Upgrade for very low confidence
  if (decision.confidence < 0.3) {
    level = 'L3';
  }

  return {
    escalationLevel: level,
    assignedTeam: route.team,
    reason: route.reason,
    escalationScore: decision.escalationScore,
    factors: decision.escalationReasons,
    implemented: true,
  };
}
