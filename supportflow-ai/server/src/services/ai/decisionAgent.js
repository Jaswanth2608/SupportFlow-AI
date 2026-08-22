/**
 * Decision Agent
 *
 * Takes the analysis, knowledge, and history context
 * and determines the best course of action.
 *
 * This is the core decision node where the agent decides:
 * - Auto-resolve vs. human handling
 * - Which action to take
 * - Whether escalation is needed
 * - Confidence level
 * - Recommended resolution
 * - Suggested customer response
 *
 * Rule-based implementation. Replace with LLM for more nuanced decisions.
 */

// ── Escalation rules ───────────────────────────────────────────────

const ESCALATION_FACTORS = [
  {
    name: 'low_confidence',
    test: (ctx) => ctx.analysis.overallConfidence < 0.45,
    weight: 0.3,
    reason: 'Low AI classification confidence',
  },
  {
    name: 'negative_sentiment',
    test: (ctx) => ctx.analysis.sentiment?.label === 'negative' && ctx.analysis.sentiment?.score < -0.4,
    weight: 0.25,
    reason: 'Customer shows strong negative sentiment',
  },
  {
    name: 'urgent_priority',
    test: (ctx) => ctx.analysis.detectedPriority === 'urgent',
    weight: 0.25,
    reason: 'Urgent priority detected',
  },
  {
    name: 'no_knowledge_match',
    test: (ctx) => ctx.knowledge.totalResults === 0,
    weight: 0.15,
    reason: 'No matching knowledge base articles found',
  },
  {
    name: 'no_similar_tickets',
    test: (ctx) => ctx.history.totalResults === 0,
    weight: 0.1,
    reason: 'No similar previous tickets found',
  },
  {
    name: 'sensitive_category',
    test: (ctx) => ['billing', 'account'].includes(ctx.analysis.detectedCategory),
    weight: 0.1,
    reason: 'Sensitive category requires human review',
  },
];

// ── Resolution templates ───────────────────────────────────────────

const RESOLUTION_TEMPLATES = {
  billing: {
    response: 'We understand your billing concern. Our team has reviewed your account and {action}. If you have any further questions about your charges, please don\'t hesitate to reach out.',
    action: 'we are processing the requested adjustment',
  },
  technical: {
    response: 'We\'ve identified the technical issue you\'re experiencing. {action}. Please try the suggested steps and let us know if the problem persists.',
    action: 'here are the recommended troubleshooting steps',
  },
  account: {
    response: 'We\'ve reviewed your account issue. {action}. For security purposes, you may need to verify your identity before changes can be made.',
    action: 'we can help resolve this',
  },
  feature_request: {
    response: 'Thank you for your feature suggestion! We\'ve logged your request. {action}. Your feedback helps us prioritize improvements.',
    action: 'our product team will review it',
  },
  bug_report: {
    response: 'We\'ve documented this bug report. {action}. We\'ll keep you updated on the fix timeline.',
    action: 'our engineering team is investigating',
  },
  general: {
    response: 'We\'ve reviewed your request. {action}. Please let us know if you need any additional help.',
    action: 'here\'s what we can do',
  },
};

// ── Decision logic ─────────────────────────────────────────────────

export async function makeDecision(context) {
  const { analysis, knowledge, history } = context;

  // Calculate escalation score
  let escalationScore = 0;
  const escalationReasons = [];

  for (const factor of ESCALATION_FACTORS) {
    if (factor.test(context)) {
      escalationScore += factor.weight;
      escalationReasons.push(factor.reason);
    }
  }

  const shouldEscalate = escalationScore >= 0.4;
  const escalationThreshold = 0.4;

  // Calculate confidence
  let confidence = analysis.overallConfidence || 0.5;

  // Boost confidence if we found relevant knowledge
  if (knowledge.totalResults > 0) {
    confidence = Math.min(0.95, confidence + 0.1);
  }

  // Boost if similar tickets exist
  if (history.totalResults > 0) {
    confidence = Math.min(0.95, confidence + 0.05);
  }

  // Reduce if escalation is recommended
  if (shouldEscalate) {
    confidence = Math.max(0.2, confidence - 0.15);
  }

  // Determine recommended action
  let recommendedAction;
  if (shouldEscalate) {
    recommendedAction = 'escalate_to_agent';
  } else if (knowledge.totalResults > 0 && confidence > 0.7) {
    recommendedAction = 'auto_respond';
  } else if (analysis.entities.some((e) => e.type === 'error_code')) {
    recommendedAction = 'request_info';
  } else {
    recommendedAction = 'assign_agent';
  }

  // Generate resolution and response
  const template = RESOLUTION_TEMPLATES[analysis.detectedCategory] || RESOLUTION_TEMPLATES.general;
  const ticketText = `${analysis.summary || ''} ${(analysis.keywords || []).join(' ')}`.toLowerCase();
  const knowledgeContext = buildKnowledgeContext(knowledge);

  // Build resolution — natural language, intent-aware, no internal references
  let resolution;
  if (analysis.detectedCategory === 'billing') {
    resolution = generateBillingResolution(ticketText, knowledgeContext, history, analysis);
  } else if (analysis.detectedCategory === 'technical') {
    resolution = generateTechnicalResolution(ticketText, knowledgeContext, history, analysis);
  } else if (analysis.detectedCategory === 'account') {
    resolution = generateAccountResolution(ticketText, knowledgeContext, history, analysis);
  } else if (analysis.detectedCategory === 'feature_request') {
    resolution = 'Log the feature request and route to the product team.';
  } else if (analysis.detectedCategory === 'bug_report') {
    resolution = 'Document the bug with reproduction steps and escalate to engineering.';
  } else {
    if (knowledge.documents.length > 0) {
      resolution = 'Apply the relevant support procedure and resolve the issue.';
    } else if (history.similarTickets.length > 0) {
      resolution = 'Apply the approach from a similar resolved case.';
    } else {
      resolution = `Investigate and escalate to the appropriate team at ${analysis.detectedPriority} priority.`;
    }
  }

  // Build suggested response — customer-facing, natural tone
  let suggestedResponse;
  if (analysis.detectedCategory === 'billing') {
    suggestedResponse = generateBillingResponse(ticketText, knowledgeContext);
  } else if (analysis.detectedCategory === 'technical') {
    suggestedResponse = generateTechnicalResponse(ticketText, knowledgeContext);
  } else if (analysis.detectedCategory === 'account') {
    suggestedResponse = generateAccountResponse(ticketText, knowledgeContext);
  } else {
    suggestedResponse = template.response.replace('{action}', template.action);
  }

  return {
    shouldEscalate,
    escalationScore,
    escalationReasons,
    escalationThreshold,
    recommendedAction,
    confidence,
    resolution,
    suggestedResponse,
    reasoning: buildReasoning(analysis, knowledge, history, shouldEscalate, escalationReasons),
    implemented: true,
  };
}

// ── Intent-aware resolution generators ────────────────────────────

/**
 * Extract a flat text summary of the knowledge base context.
 * Used internally — never exposed to the customer.
 */
function buildKnowledgeContext(knowledge) {
  if (!knowledge.documents || knowledge.documents.length === 0) return '';
  return knowledge.documents
    .map((d) => `${d.title}: ${d.contentPreview}`)
    .join(' | ')
    .toLowerCase();
}

/**
 * Detect whether the ticket is specifically about a refund or
 * duplicate charge, based on the ticket text.
 */
function detectBillingIntent(ticketText) {
  if (ticketText.includes('duplicate') || ticketText.includes('charged twice') ||
      ticketText.includes('double charge') || ticketText.includes('double billing') ||
      ticketText.includes('billed twice') || ticketText.includes('two charge')) {
    return 'duplicate_charge';
  }
  if (ticketText.includes('refund') || ticketText.includes('money back') ||
      ticketText.includes('want my money') || ticketText.includes('reimburse')) {
    return 'refund';
  }
  if (ticketText.includes('cancel') || ticketText.includes('cancellation') ||
      ticketText.includes('stop subscription')) {
    return 'cancellation';
  }
  if (ticketText.includes('payment failed') || ticketText.includes('card declined') ||
      ticketText.includes('charge failed')) {
    return 'payment_failure';
  }
  if (ticketText.includes('upgrade') || ticketText.includes('downgrade') ||
      ticketText.includes('change plan')) {
    return 'plan_change';
  }
  return 'general_billing';
}

function generateBillingResolution(ticketText, knowledgeContext, history, analysis) {
  const intent = detectBillingIntent(ticketText);

  switch (intent) {
    case 'duplicate_charge':
      return 'Verify the transactions and refund the duplicate charge if confirmed.';
    case 'refund':
      return 'Verify the charge and process the refund if eligible.';
    case 'cancellation':
      return 'Confirm subscription details, check for contract obligations, and process the cancellation.';
    case 'payment_failure':
      return 'Identify the failure reason and guide the customer to update their payment method.';
    case 'plan_change':
      return 'Confirm the target plan, verify pricing differences, and process the change.';
    default:
      return 'Review the billing issue and process the appropriate adjustment.';
  }
}

function generateTechnicalResolution(ticketText, knowledgeContext, history, analysis) {
  if (ticketText.includes('login') || ticketText.includes('log in') ||
      ticketText.includes('cannot access') || ticketText.includes('locked out')) {
    return 'Verify account status and reset credentials or restore access.';
  }
  if (ticketText.includes('error') || ticketText.includes('bug') ||
      ticketText.includes('crash') || ticketText.includes('not working')) {
    return 'Document the error details and escalate to the engineering team.';
  }
  return 'Collect issue details and apply standard troubleshooting steps.';
}

function generateAccountResolution(ticketText, knowledgeContext, history, analysis) {
  if (ticketText.includes('password') || ticketText.includes('reset')) {
    return 'Trigger a password reset and verify the email was delivered.';
  }
  if (ticketText.includes('verify') || ticketText.includes('verification')) {
    return 'Resend the verification email or manually verify the account.';
  }
  if (ticketText.includes('2fa') || ticketText.includes('two-factor') ||
      ticketText.includes('authenticator')) {
    return 'Verify the 2FA configuration and reset if needed.';
  }
  return 'Verify identity and resolve the account issue.';
}

// ── Intent-aware suggested responses ───────────────────────────────

function generateBillingResponse(ticketText, knowledgeContext) {
  const intent = detectBillingIntent(ticketText);

  switch (intent) {
    case 'duplicate_charge':
      return 'We\'ve reviewed your account and identified the duplicate charge. '
        + 'We\'re verifying both transactions to confirm they belong to the '
        + 'same billing period. Once confirmed, we\'ll process a full refund '
        + 'for the duplicate amount. You\'ll receive confirmation and the '
        + 'refund will appear on your statement within 5-10 business days.';

    case 'refund':
      return 'We\'ve received your refund request and are reviewing your '
        + 'billing history. We\'ll verify the charge and process the eligible '
        + 'refund according to our billing policy. You\'ll receive a '
        + 'confirmation with the refund details and expected timeline.';

    case 'cancellation':
      return 'We understand you\'d like to cancel your subscription. Before we '
        + 'proceed, we\'d like to check if a plan change or pause might work '
        + 'for you. If you\'d still like to cancel, we can schedule it for '
        + 'the end of your current billing period so you retain access until '
        + 'then.';

    case 'payment_failure':
      return 'We see that your recent payment didn\'t go through. This is '
        + 'usually due to an expired card or a bank authorization issue. '
        + 'Please update your payment method in Settings > Billing, and '
        + 'we\'ll retry the charge. If the issue persists, you may want to '
        + 'contact your bank to authorize the transaction.';

    default:
      return 'We understand your billing concern. Our team is reviewing your '
        + 'account and will process any eligible adjustments. You\'ll receive '
        + 'a confirmation once the review is complete. If you have any '
        + 'further questions, please don\'t hesitate to reach out.';
  }
}

function generateTechnicalResponse(ticketText, knowledgeContext) {
  if (ticketText.includes('login') || ticketText.includes('log in') ||
      ticketText.includes('cannot access')) {
    return 'We\'re looking into your login issue. In the meantime, please '
      + 'try resetting your password using the \'Forgot Password\' link on '
      + 'the login page. If that doesn\'t work, we\'ll investigate your '
      + 'account status and get you back in as quickly as possible.';
  }
  return 'We\'ve received your report and our team is investigating. We\'ll '
    + 'keep you updated on the progress. In the meantime, try clearing '
    + 'your browser cache or using a different browser to see if the issue '
    + 'persists.';
}

function generateAccountResponse(ticketText, knowledgeContext) {
  if (ticketText.includes('password') || ticketText.includes('reset')) {
    return 'We\'ve sent a password reset link to your registered email. '
      + 'Please check your inbox (and spam folder) and follow the link to '
      + 'create a new password. If you don\'t receive it within a few '
      + 'minutes, let us know and we\'ll help you regain access.';
  }
  if (ticketText.includes('verify') || ticketText.includes('verification')) {
    return 'We\'ve resent the verification email to your registered address. '
      + 'Please check your inbox and click the verification link. If you '
      + 'still don\'t see it, let us know and we can verify your account '
      + 'manually.';
  }
  return 'We\'re reviewing your account issue and will have an update for '
    + 'you shortly. For security, we may need to verify your identity '
    + 'before making any changes.';
}

function buildReasoning(analysis, knowledge, history, shouldEscalate, escalationReasons) {
  const parts = [];

  parts.push(`Ticket classified as "${analysis.detectedCategory}" with ${analysis.detectedPriority} priority (confidence: ${Math.round(analysis.overallConfidence * 100)}%).`);

  if (analysis.sentiment.label !== 'neutral') {
    parts.push(`Customer sentiment is ${analysis.sentiment.label} (score: ${analysis.sentiment.score.toFixed(2)}).`);
  }

  if (knowledge.totalResults > 0) {
    parts.push(`Found ${knowledge.totalResults} relevant knowledge article(s).`);
  } else {
    parts.push('No matching knowledge base articles found.');
  }

  if (history.totalResults > 0) {
    parts.push(`Found ${history.totalResults} similar previous ticket(s).`);
  } else {
    parts.push('No similar previous tickets found.');
  }

  if (shouldEscalate) {
    parts.push(`Escalation recommended because: ${escalationReasons.join('; ')}.`);
  } else {
    parts.push('Ticket can be handled without escalation.');
  }

  return parts.join(' ');
}
