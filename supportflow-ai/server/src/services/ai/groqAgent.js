/**
 * Groq Context-First Agent
 *
 * Gathers ticket context with existing backend tools, then makes a single
 * Groq chat-completions call for structured JSON. Same normalized shape as
 * Ollama / Gemini. Does not mutate ticket lifecycle status.
 */

import Groq from 'groq-sdk';
import { executeTool } from './tools.js';
import { parseAgentOutput, validateOutput, extractAttachmentContext } from './agentOutput.js';

function getGroqConfig() {
  const apiKey = (process.env.GROQ_API_KEY || '').trim();
  const model = (process.env.GROQ_MODEL || '').trim();
  return { apiKey, model };
}

const SYSTEM_PROMPT = `You are an expert AI customer support agent for SupportFlow AI.
You analyze support tickets using the context provided and make intelligent support decisions.

## Decision Types
- REFUND: Customer is owed money (duplicate charge, overcharge, etc.)
- RESOLVE: Issue can be resolved with available information
- ESCALATE: Requires human agent intervention
- REQUEST_INFO: Need more information from the customer
- CANCEL_SUBSCRIPTION: Customer wants to cancel
- UPDATE_PAYMENT: Customer needs to update payment method
- PASSWORD_RESET: Customer needs password assistance

## Output Requirements
Return ONLY valid JSON with exactly these fields:
{
  "summary": "short issue summary",
  "category": "billing | technical | account | feature_request | bug_report | general",
  "priority": "low | medium | high | urgent",
  "confidence": 0.0,
  "sentiment": { "label": "negative | neutral | positive", "score": 0.0 },
  "keywords": ["keyword"],
  "intent": "short intent label",
  "decision": "REFUND | RESOLVE | ESCALATE | REQUEST_INFO | CANCEL_SUBSCRIPTION | UPDATE_PAYMENT | PASSWORD_RESET",
  "recommendedResolution": "ONE concise sentence describing the agent action",
  "suggestedResponse": "natural customer-facing message",
  "escalationRequired": false,
  "reasoning": "short summary of investigation logic"
}

IMPORTANT RULES:
- Recommended Resolution must be ONE concise sentence describing the agent action
  Example: "Verify the charge and process the refund if eligible."
- NEVER include knowledge document titles in the resolution
- NEVER include relevance percentages in the resolution
- NEVER say "Based on the knowledge base" or similar
- NEVER say "notify the customer" or "inform the customer" as part of the resolution
- The resolution is for the SUPPORT AGENT, not the customer
- Suggested Response must be a natural customer-facing message
- reasoning must be a short, user-facing rationale (not chain-of-thought or hidden scratchpad)
- Do not expose step-by-step private reasoning
- confidence must be a number between 0 and 1
- sentiment.score must be a number between -1 and 1`;

function groqErrorDetails(err) {
  if (!err || typeof err !== 'object') {
    return { raw: String(err) };
  }

  const nested = err.error && typeof err.error === 'object' ? err.error : null;
  const response = err.response && typeof err.response === 'object' ? err.response : null;
  let parsedFromMessage = null;
  if (typeof err.message === 'string') {
    const jsonStart = err.message.indexOf('{');
    if (jsonStart >= 0) {
      try {
        parsedFromMessage = JSON.parse(err.message.slice(jsonStart));
      } catch {
        parsedFromMessage = null;
      }
    }
  }
  const parsedError = parsedFromMessage?.error && typeof parsedFromMessage.error === 'object'
    ? parsedFromMessage.error
    : parsedFromMessage;
  const body = response?.data ?? response?.body ?? err.body ?? nested ?? parsedError;

  return {
    name: err.name || null,
    message: err.message || null,
    status: err.status ?? err.statusCode ?? nested?.status ?? response?.status ?? null,
    code: err.code ?? nested?.code ?? parsedError?.code ?? err.cause?.code ?? null,
    type: err.type ?? nested?.type ?? parsedError?.type ?? null,
    errorMessage: nested?.message ?? parsedError?.message ?? null,
    errorCode: nested?.code ?? parsedError?.code ?? null,
    errorType: nested?.type ?? parsedError?.type ?? null,
    causeMessage: err.cause?.message ?? null,
    responseStatus: response?.status ?? null,
    body: body && typeof body === 'object'
      ? {
        message: body.message ?? nested?.message ?? parsedError?.message ?? null,
        code: body.code ?? nested?.code ?? parsedError?.code ?? null,
        type: body.type ?? nested?.type ?? parsedError?.type ?? null,
        failed_generation: body.failed_generation ?? nested?.failed_generation ?? null,
      }
      : (typeof body === 'string' ? body.slice(0, 2000) : null),
  };
}

function logGroqApiFailure(err) {
  const details = groqErrorDetails(err);
  console.error('[GroqAgent] Groq API call failed', details);
}

function mapGroqError(err) {
  const status = err?.status || err?.statusCode || err?.error?.status;
  const code = err?.code || err?.cause?.code;

  if (status === 429) {
    return new Error('AI service is temporarily busy. Please try again in a moment.');
  }
  if (status === 401 || status === 403) {
    return new Error('Groq is unavailable: the API key is invalid.');
  }
  if (
    err?.name === 'AbortError'
    || err?.name === 'APIConnectionTimeoutError'
    || err?.name === 'APIConnectionError'
    || code === 'ETIMEDOUT'
    || code === 'ENOTFOUND'
    || code === 'ECONNRESET'
  ) {
    return new Error('Groq request failed: network or timeout error.');
  }
  return new Error('Groq analysis failed. Please try again.');
}

async function callGroqChat({ apiKey, model, userMessage }) {
  const client = new Groq({
    apiKey,
    timeout: 60000,
    maxRetries: 0,
  });

  console.log(`[GroqAgent] Analysis API call model=${model}`);

  let completion;
  try {
    completion = await client.chat.completions.create({
      model,
      temperature: 0.2,
      max_tokens: 2048,
      response_format: { type: 'json_object' },
      messages: [
        { role: 'system', content: SYSTEM_PROMPT },
        { role: 'user', content: userMessage },
      ],
    });
  } catch (err) {
    logGroqApiFailure(err);
    throw mapGroqError(err);
  }

  const content = completion?.choices?.[0]?.message?.content;
  if (!content || typeof content !== 'string') {
    throw new Error('Groq returned an empty analysis response');
  }
  return content;
}

function buildUserPrompt({ ticketId, ticketInfo, knowledge, similarTickets, customerHistory, pdfContext }) {
  return `Analyze this support ticket using the gathered context. Return complete structured JSON only.

Ticket ID: ${ticketId}

## Ticket
${JSON.stringify(ticketInfo, null, 2)}${pdfContext ? `\n\n## Attached File Context\n${pdfContext}` : ''}

## Relevant knowledge
${JSON.stringify(knowledge, null, 2)}

## Similar tickets
${JSON.stringify(similarTickets, null, 2)}

## Customer history
${JSON.stringify(customerHistory, null, 2)}`;
}

/**
 * Run a single-call Groq investigation for a ticket.
 *
 * @param {string} ticketId
 * @returns {Object} Structured analysis result matching investigateWithOllama
 */
export async function investigateWithGroq(ticketId) {
  const { apiKey, model } = getGroqConfig();
  if (!apiKey) {
    throw new Error('GROQ_API_KEY is not configured');
  }
  if (!model) {
    throw new Error('GROQ_MODEL is not configured');
  }

  const ticket = await (await import('../../models/Ticket.js')).default.findById(ticketId).lean();
  if (!ticket) throw new Error('Ticket not found');

  // Attachment context via shared helper (provider-agnostic, 8 000 char limit)
  const pdfContext = extractAttachmentContext(ticket);

  const ticketInfo = await executeTool('get_ticket', { ticketId });
  if (ticketInfo.error) throw new Error(`Groq context gathering failed: ${ticketInfo.error}`);

  const searchQuery = `${ticket.subject || ''} ${ticket.description || ''}`.trim();
  const knowledgeHits = await executeTool('search_knowledge', {
    query: searchQuery,
    category: ticket.category,
  });
  const similarTickets = await executeTool('find_similar_tickets', {
    ticketId,
    category: ticket.category,
  });
  const customerHistory = ticket.customer_id
    ? await executeTool('get_customer_history', { customerId: ticket.customer_id })
    : { tickets: [], totalTickets: 0 };

  const contextSources = ['get_ticket', 'search_knowledge', 'find_similar_tickets'];
  if (ticket.customer_id) contextSources.push('get_customer_history');
  if (pdfContext) contextSources.push('attachment_extraction');

  const userMessage = buildUserPrompt({
    ticketId,
    ticketInfo,
    knowledge: knowledgeHits,
    similarTickets,
    customerHistory,
    pdfContext,
  });

  const rawOutput = await callGroqChat({ apiKey, model, userMessage });
  console.log(`[GroqAgent] Raw output length=${rawOutput.length}`);
  const parsed = parseAgentOutput(rawOutput, ticket);
  console.log(`[GroqAgent] Parser succeeded (decision=${parsed.decision}, category=${parsed.category})`);
  const validation = validateOutput(parsed);
  if (!validation.valid) {
    console.error('[GroqAgent] Output validation failed:', validation.errors);
    throw new Error(`Groq output validation failed: ${validation.errors.join('; ')}`);
  }
  console.log('[GroqAgent] Validation passed');

  const { retrieveKnowledge } = await import('./knowledgeRetriever.js');
  const { retrieveTicketHistory } = await import('./ticketHistoryRetriever.js');

  const knowledge = await retrieveKnowledge({
    ticketId,
    detectedCategory: parsed.category,
    keywords: parsed.keywords,
    summary: parsed.summary,
    overallConfidence: parsed.confidence,
  });

  const history = await retrieveTicketHistory(ticketId, {
    ticketId,
    detectedCategory: parsed.category,
    keywords: parsed.keywords,
    summary: parsed.summary,
    detectedPriority: parsed.priority,
    overallConfidence: parsed.confidence,
  });

  return {
    ticketId,
    summary: parsed.summary,
    detectedCategory: parsed.category,
    categoryConfidence: parsed.confidence,
    detectedPriority: parsed.priority,
    priorityConfidence: Math.min(0.95, parsed.confidence + 0.05),
    sentiment: parsed.sentiment,
    keywords: parsed.keywords,
    entities: [],
    overallConfidence: parsed.confidence,
    analyzedAt: new Date().toISOString(),
    implemented: true,
    intent: parsed.intent,
    decision: parsed.decision,
    recommendedResolution: parsed.recommendedResolution,
    suggestedResponse: parsed.suggestedResponse,
    escalationRequired: parsed.escalationRequired,
    reasoning: parsed.reasoning,
    toolsUsed: contextSources,
    agentState: 'RECOMMENDING',
    knowledge,
    history,
    provider: 'groq',
    model,
  };
}
