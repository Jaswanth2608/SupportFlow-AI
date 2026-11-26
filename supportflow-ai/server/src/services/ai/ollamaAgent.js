/**
 * Ollama Context-First Agent
 *
 * Gathers ticket context from existing backend tools, then makes a single
 * Ollama /api/chat call for structured analysis. No multi-round tool loop.
 *
 * OLLAMA_BASE_URL must be reachable from wherever this server runs: a deployed
 * backend cannot reach a developer machine's http://127.0.0.1:11434.
 */

import { executeTool } from './tools.js';
import { parseAgentOutput, validateOutput } from './agentOutput.js';
import {
  createProviderError,
  isRetryableStatus,
  retryDelayMs,
  sleep,
} from './providerError.js';

const DEFAULT_OLLAMA_BASE_URL = 'http://127.0.0.1:11434';
const DEFAULT_OLLAMA_MODEL = 'llama3.1';
const MAX_RETRIES = 1;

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
- Keep reasoning concise
- confidence must be a number between 0 and 1
- sentiment.score must be a number between -1 and 1`;

function getOllamaConfig() {
  const baseUrl = (process.env.OLLAMA_BASE_URL || DEFAULT_OLLAMA_BASE_URL).replace(/\/$/, '');
  const model = process.env.OLLAMA_MODEL || DEFAULT_OLLAMA_MODEL;
  return { baseUrl, model };
}

async function assertOllamaAvailable({ baseUrl, model }) {
  let tagsPayload;
  try {
    const tagsRes = await fetch(`${baseUrl}/api/tags`, {
      signal: AbortSignal.timeout(4000),
    });
    if (!tagsRes.ok) {
      throw new Error(`Ollama responded with HTTP ${tagsRes.status}`);
    }
    tagsPayload = await tagsRes.json();
  } catch (err) {
    throw createProviderError({
      message: `Ollama is unavailable at ${baseUrl}: ${err.message}. Start Ollama and pull the model with: ollama pull ${model}`,
      code: 'ai_provider_unreachable',
      httpStatus: 503,
      provider: 'ollama',
      model,
      retryable: true,
      timeout: err?.name === 'TimeoutError' || err?.name === 'AbortError',
      cause: err,
    });
  }

  const installed = (tagsPayload.models || []).map((m) => m.name);
  const wanted = model.toLowerCase();
  const found = installed.some((name) => {
    const n = name.toLowerCase();
    return n === wanted || n.startsWith(`${wanted}:`) || n.split(':')[0] === wanted.split(':')[0];
  });

  if (!found) {
    const list = installed.length ? installed.join(', ') : 'none';
    throw createProviderError({
      message: `Ollama is running at ${baseUrl}, but model "${model}" is not available. Installed models: ${list}. Run: ollama pull ${model}`,
      code: 'ai_model_unavailable',
      httpStatus: 502,
      provider: 'ollama',
      model,
      cause: null,
    });
  }
}

async function callOllamaChat({ baseUrl, model, userMessage }) {
  let attempt = 0;
  const attempts = MAX_RETRIES + 1;

  while (attempt < attempts) {
    attempt += 1;
    const startedAt = Date.now();
    console.log(`[OllamaAgent] Analysis API call POST ${baseUrl}/api/chat model=${model} attempt=${attempt}/${attempts}`);

    let response;
    try {
      response = await fetch(`${baseUrl}/api/chat`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        signal: AbortSignal.timeout(120000),
        body: JSON.stringify({
          model,
          stream: false,
          format: 'json',
          messages: [
            { role: 'system', content: SYSTEM_PROMPT },
            { role: 'user', content: userMessage },
          ],
          options: {
            temperature: 0.2,
          },
        }),
      });
    } catch (err) {
      const timeout = err?.name === 'TimeoutError' || err?.name === 'AbortError';
      console.error('[OllamaAgent] Ollama API call failed', {
        provider: 'ollama',
        model,
        attempt,
        httpStatus: 'n/a',
        timeout,
        elapsedMs: Date.now() - startedAt,
        error: err?.message || String(err),
      });
      if (attempt < attempts) {
        const waitMs = retryDelayMs(attempt);
        console.warn(`[OllamaAgent] Retrying in ${waitMs}ms (network/timeout)`);
        await sleep(waitMs);
        continue;
      }
      throw createProviderError({
        message: `Ollama request failed at ${baseUrl}: ${err.message}`,
        code: timeout ? 'ai_provider_timeout' : 'ai_provider_unreachable',
        httpStatus: timeout ? 504 : 503,
        provider: 'ollama',
        model,
        retryable: true,
        timeout,
        cause: err,
      });
    }

    if (!response.ok) {
      const body = await response.text().catch(() => '');
      console.error('[OllamaAgent] Ollama API call failed', {
        provider: 'ollama',
        model,
        attempt,
        httpStatus: response.status,
        elapsedMs: Date.now() - startedAt,
        error: body.slice(0, 300),
      });
      if (isRetryableStatus(response.status) && attempt < attempts) {
        const waitMs = retryDelayMs(attempt);
        console.warn(`[OllamaAgent] Retrying in ${waitMs}ms (HTTP ${response.status})`);
        await sleep(waitMs);
        continue;
      }
      throw createProviderError({
        message: `Ollama chat failed (HTTP ${response.status}): ${body.slice(0, 300)}`,
        code: response.status === 429 ? 'ai_rate_limited' : 'ai_provider_error',
        httpStatus: response.status === 429 ? 503 : 502,
        provider: 'ollama',
        model,
        retryable: isRetryableStatus(response.status),
        upstreamStatus: response.status,
      });
    }

    const payload = await response.json();
    const content = payload?.message?.content;
    if (!content || typeof content !== 'string') {
      console.error('[OllamaAgent] Ollama API call failed', {
        provider: 'ollama',
        model,
        attempt,
        httpStatus: response.status,
        elapsedMs: Date.now() - startedAt,
        error: 'empty analysis response',
      });
      throw createProviderError({
        message: 'Ollama returned an empty analysis response',
        code: 'ai_empty_response',
        httpStatus: 502,
        provider: 'ollama',
        model,
      });
    }
    return content;
  }

  throw createProviderError({
    message: 'Ollama request exhausted all retry attempts',
    code: 'ai_provider_error',
    httpStatus: 503,
    provider: 'ollama',
    model,
  });
}

function buildUserPrompt({ ticketId, ticketInfo, knowledge, similarTickets, customerHistory }) {
  return `Analyze this support ticket using the gathered context. Return complete structured JSON only.

Ticket ID: ${ticketId}

## Ticket
${JSON.stringify(ticketInfo, null, 2)}

## Relevant knowledge
${JSON.stringify(knowledge, null, 2)}

## Similar tickets
${JSON.stringify(similarTickets, null, 2)}

## Customer history
${JSON.stringify(customerHistory, null, 2)}`;
}

/**
 * Run a single-call Ollama investigation for a ticket.
 *
 * @param {string} ticketId
 * @returns {Object} Structured analysis result matching investigateWithGemini
 */
export async function investigateWithOllama(ticketId) {
  const { baseUrl, model } = getOllamaConfig();
  await assertOllamaAvailable({ baseUrl, model });

  const ticket = await (await import('../../models/Ticket.js')).default.findById(ticketId).lean();
  if (!ticket) throw new Error('Ticket not found');

  const ticketInfo = await executeTool('get_ticket', { ticketId });
  if (ticketInfo.error) throw new Error(`Ollama context gathering failed: ${ticketInfo.error}`);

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

  const userMessage = buildUserPrompt({
    ticketId,
    ticketInfo,
    knowledge: knowledgeHits,
    similarTickets,
    customerHistory,
  });

  const rawOutput = await callOllamaChat({ baseUrl, model, userMessage });
  console.log(`[OllamaAgent] Raw output length=${rawOutput.length}`);
  const parsed = parseAgentOutput(rawOutput, ticket);
  console.log(`[OllamaAgent] Parser succeeded (decision=${parsed.decision}, category=${parsed.category})`);
  const validation = validateOutput(parsed);
  if (!validation.valid) {
    console.error(`[OllamaAgent] Output validation failed:`, validation.errors);
    throw createProviderError({
      message: `Ollama output validation failed: ${validation.errors.join('; ')}`,
      code: 'ai_invalid_response',
      httpStatus: 502,
      provider: 'ollama',
      model,
    });
  }
  console.log(`[OllamaAgent] Validation passed`);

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
    provider: 'ollama',
    model,
  };
}
