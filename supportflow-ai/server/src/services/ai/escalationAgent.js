/**
 * Escalation Agent
 *
 * Evaluates whether a ticket needs human escalation and
 * determines the appropriate escalation level and routing.
 *
 * Escalation levels:
 * - L1: Basic agent review (standard cases)
 * - L2: Senior agent / specialist (complex or urgent)
 * - L3: Management / emergency (critical, security, or very low confidence)
 *
 * Escalation triggers:
 * - AI confidence below threshold (configurable)
 * - Urgent/high priority with low confidence
 * - Negative sentiment with high priority
 * - Specific categories requiring human review
 * - No relevant knowledge base articles found
 */

const ESCALATION_ROUTES = {
  billing: { level: 'L1', team: 'Billing Support', reason: 'Financial matters require human verification' },
  technical: { level: 'L2', team: 'Technical Engineering', reason: 'Complex technical issues need specialist review' },
  account: { level: 'L1', team: 'Account Management', reason: 'Account changes require human authorization' },
  feature_request: { level: 'L1', team: 'Product Team', reason: 'Feature requests routed to product for review' },
  bug_report: { level: 'L2', team: 'Engineering', reason: 'Bug reports need engineering investigation' },
  general: { level: 'L1', team: 'General Support', reason: 'General inquiry routed to support team' },
};

// Confidence thresholds for escalation
const CONFIDENCE_THRESHOLDS = {
  autoResolve: 0.75,    // Above this: can auto-resolve with AI recommendation
  reviewNeeded: 0.50,   // Below this: human review recommended
  escalate: 0.35,       // Below this: mandatory escalation
};

export async function evaluateEscalation(ticketId, decision) {
  const analysis = decision.analysis || {};
  const category = analysis.detectedCategory || 'general';
  const priority = analysis.detectedPriority || 'medium';
  const confidence = decision.confidence || analysis.overallConfidence || 0.5;
  const sentiment = analysis.sentiment?.label || 'neutral';
  const knowledgeCount = (decision.knowledge?.documents || []).length;
  const similarCount = (decision.history?.similarTickets || []).length;

  const route = ESCALATION_ROUTES[category] || ESCALATION_ROUTES.general;
  let level = route.level;
  const factors = [];

  // Factor 1: Low overall confidence
  if (confidence < CONFIDENCE_THRESHOLDS.escalate) {
    level = 'L3';
    factors.push(`AI confidence very low (${Math.round(confidence * 100)}%) — mandatory escalation`);
  } else if (confidence < CONFIDENCE_THRESHOLDS.reviewNeeded) {
    level = level === 'L1' ? 'L2' : level;
    factors.push(`AI confidence below review threshold (${Math.round(confidence * 100)}%)`);
  }

  // Factor 2: Urgent/High priority with insufficient confidence
  if (priority === 'urgent' && confidence < 0.7) {
    level = 'L3';
    factors.push('Urgent priority with insufficient AI confidence');
  } else if (priority === 'high' && confidence < 0.6) {
    level = 'L2';
    factors.push('High priority with moderate AI confidence');
  }

  // Factor 3: Negative sentiment on high-priority issues
  if (sentiment === 'negative' && (priority === 'high' || priority === 'urgent')) {
    level = level === 'L1' ? 'L2' : level;
    factors.push('Negative customer sentiment on high-priority issue');
  }

  // Factor 4: No relevant knowledge base articles
  if (knowledgeCount === 0 && similarCount === 0) {
    factors.push('No relevant knowledge base articles or similar resolved tickets found');
    if (confidence < 0.7) {
      level = level === 'L1' ? 'L2' : level;
    }
  }

  // Factor 5: Specific categories always need human review
  const HUMAN_REVIEW_CATEGORIES = ['account', 'security'];
  if (HUMAN_REVIEW_CATEGORIES.includes(category)) {
    factors.push(`Category "${category}" requires human verification`);
    if (level === 'L1') level = 'L2';
  }

  // Factor 6: Security-related keywords
  const securityTerms = ['breach', 'hacked', 'unauthorized access', 'data leak', 'vulnerability'];
  const allText = `${analysis.summary || ''} ${(analysis.keywords || []).join(' ')}`.toLowerCase();
  if (securityTerms.some(term => allText.includes(term))) {
    level = 'L3';
    factors.push('Security-related keywords detected');
  }

  // Build escalation reasons
  const escalationReasons = [...(decision.escalationReasons || []), ...factors];

  return {
    escalationLevel: level,
    assignedTeam: route.team,
    reason: escalationReasons.length > 0 ? escalationReasons.join('; ') : route.reason,
    escalationScore: Math.max(decision.escalationScore || 0, confidence < CONFIDENCE_THRESHOLDS.escalate ? 0.9 : 0.5),
    factors: escalationReasons,
    confidence,
    implemented: true,
  };
}
