/**
 * Groq Context-First Agent
 *
 * Gathers ticket context with existing backend tools, then makes a single
 * Groq chat-completions call for structured JSON. Same normalized shape as
 * Ollama / Gemini. Does not mutate ticket lifecycle status.
 *
 * Model safety: GROQ_MODEL is respected, but Groq retires model names often.
 * When the configured model is not served to this API key, the agent logs a
 * warning and falls back to an available model instead of failing the analysis
 * with a generic "temporarily busy" error.
 */

import Groq from 'groq-sdk';
import { executeTool } from './tools.js';
import { parseAgentOutput, validateOutput, extractAttachmentContext } from './agentOutput.js';
import {
  createProviderError,
  isRetryableStatus,
  retryDelayMs,
  retryAfterMsFromHeaders,
  sleep,
} from './providerError.js';

// Fallback order used only when the configured model is unavailable.
const PREFERRED_GROQ_MODELS = [
  'openai/gpt-oss-120b',
  'openai/gpt-oss-20b',
  'qwen/qwen3.8-27b',
  'llama-3.3-70b-versatile',
  'llama-3.1-8b-instant',
];

const DEFAULT_GROQ_MODEL = PREFERRED_GROQ_MODELS[0];
const MODEL_CACHE_TTL_MS = 10 * 60 * 1000;
const REQUIRED_ENV_HINT = 'Set GROQ_API_KEY and GROQ_MODEL in the server environment.';

function getGroqConfig() {
  const apiKey = (process.env.GROQ_API_KEY || '').trim();
  const model = (process.env.GROQ_MODEL || '').trim();
  const timeoutMs = Number(process.env.GROQ_TIMEOUT_MS) || 60000;
  const parsedRetries = Number(process.env.GROQ_MAX_RETRIES);
  const maxRetries = Number.isFinite(parsedRetries)
    ? Math.min(Math.max(Math.trunc(parsedRetries), 0), 4)
    : 2;
  return { apiKey, model, timeoutMs, maxRetries };
}

function createGroqClient(apiKey, timeoutMs) {
  const baseURL = (process.env.GROQ_BASE_URL || '').trim();
  return new Groq({
    apiKey,
    timeout: timeoutMs,
    // Retries are handled here so they can be bounded, logged and back-off aware.
    maxRetries: 0,
    ...(baseURL ? { baseURL } : {}),
  });
}

// ── Model availability ───────────────────────────────────────────

let modelCache = { at: 0, ids: [] };
const loggedModelWarnings = new Set();

function warnOnce(key, message) {
  if (loggedModelWarnings.has(key)) return;
  loggedModelWarnings.add(key);
  console.warn(message);
}

async function fetchAvailableModels(apiKey, timeoutMs) {
  const now = Date.now();
  if (modelCache.ids.length > 0 && now - modelCache.at < MODEL_CACHE_TTL_MS) {
    return modelCache.ids;
  }
  const listed = await createGroqClient(apiKey, timeoutMs).models.list();
  const ids = (Array.isArray(listed?.data) ? listed.data : [])
    .map((m) => m?.id)
    .filter(Boolean);
  if (ids.length > 0) {
    modelCache = { at: now, ids };
  }
  return ids;
}

/**
 * Choose a Groq model that this API key can actually use.
 *
 * @param {Object} options
 * @param {string} options.apiKey
 * @param {string} [options.model]           Configured GROQ_MODEL
 * @param {string[]} [options.availableModels] Test seam — skip the /models call
 * @param {number} [options.timeoutMs]
 * @returns {Promise<{ model: string, configured: string, fallback: boolean, available: string[] }>}
 */
export async function resolveGroqModel({
  apiKey,
  model = (process.env.GROQ_MODEL || '').trim(),
  availableModels,
  timeoutMs = Number(process.env.GROQ_TIMEOUT_MS) || 60000,
} = {}) {
  const configured = (model || '').trim();
  const envFallbacks = (process.env.GROQ_MODEL_FALLBACKS || '')
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);
  const preferred = [...new Set([...envFallbacks, ...PREFERRED_GROQ_MODELS])];

  let available = [];
  try {
    available = availableModels
      || (apiKey ? await fetchAvailableModels(apiKey, timeoutMs) : []);
  } catch (err) {
    // Cannot validate the catalog — use the configured model and let the
    // chat call surface the real provider error.
    const chosen = configured || DEFAULT_GROQ_MODEL;
    warnOnce(
      `list-failed:${chosen}`,
      `[GroqAgent] Could not list Groq models (${err?.message || 'unknown error'}); using model "${chosen}" without availability check.`
    );
    return { model: chosen, configured, fallback: false, available: [] };
  }

  if (available.length === 0) {
    const chosen = configured || DEFAULT_GROQ_MODEL;
    return { model: chosen, configured, fallback: false, available };
  }

  if (configured && available.includes(configured)) {
    return { model: configured, configured, fallback: false, available };
  }

  const fallback = preferred.find((candidate) => available.includes(candidate));
  if (fallback) {
    warnOnce(
      `fallback:${configured}->${fallback}`,
      `[GroqAgent] GROQ_MODEL "${configured || '(unset)'}" is not available to this Groq API key. `
      + `Falling back to "${fallback}". Update GROQ_MODEL (available: ${available.join(', ')}) to silence this warning.`
    );
    return { model: fallback, configured, fallback: true, available };
  }

  const chosen = configured || available[0] || DEFAULT_GROQ_MODEL;
  warnOnce(
    `no-preferred:${chosen}`,
    `[GroqAgent] None of the preferred fallback models are available; trying "${chosen}". Available: ${available.join(', ')}`
  );
  return { model: chosen, configured, fallback: false, available };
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

// ── Error inspection ─────────────────────────────────────────────

function parseJsonFromMessage(message) {
  if (typeof message !== 'string') return null;
  const start = message.indexOf('{');
  if (start < 0) return null;
  try {
    return JSON.parse(message.slice(start));
  } catch {
    return null;
  }
}

/**
 * Flatten a Groq SDK error into a structured description.
 * groq-sdk v1 throws plain Errors whose message is `404 {"error":{...}}`,
 * so the status/code/body must be recovered from the message text too.
 */
function describeGroqError(err) {
  if (!err || typeof err !== 'object') {
    return { status: null, code: null, type: null, message: String(err), name: null, body: null };
  }

  const nested = err.error && typeof err.error === 'object' ? err.error : null;
  const response = err.response && typeof err.response === 'object' ? err.response : null;
  const fromMessage = parseJsonFromMessage(err.message);
  const bodyCandidate = nested
    || (fromMessage?.error && typeof fromMessage.error === 'object' ? fromMessage.error : null)
    || fromMessage
    || response?.data
    || response?.body
    || err.body
    || null;

  const rawStatus = err.status ?? err.statusCode ?? nested?.status ?? response?.status ?? null;
  let status = rawStatus == null || rawStatus === '' ? null : Number(rawStatus);
  if (!Number.isFinite(status)) status = null;
  if (status == null && typeof err.message === 'string') {
    const prefix = err.message.match(/^(\d{3})\b/);
    if (prefix) status = Number(prefix[1]);
  }

  const code = err.code
    ?? nested?.code
    ?? bodyCandidate?.code
    ?? err.cause?.code
    ?? null;
  const type = err.type ?? nested?.type ?? bodyCandidate?.type ?? null;
  const providerMessage = nested?.message
    ?? bodyCandidate?.message
    ?? null;
  const retryAfterMs = retryAfterMsFromHeaders(err.headers)
    ?? retryAfterMsFromHeaders(response?.headers);

  return {
    name: err.name || null,
    message: typeof err.message === 'string' ? err.message.slice(0, 1000) : null,
    status,
    code: code ? String(code) : null,
    type: type || null,
    providerMessage: providerMessage ? String(providerMessage).slice(0, 1000) : null,
    retryAfterMs,
    body: bodyCandidate ? { message: providerMessage, code: code ?? null, type: type ?? null } : null,
  };
}

function isTimeoutOrNetworkError(details) {
  const name = details.name || '';
  const code = (details.code || '').toUpperCase();
  const text = `${details.message || ''} ${details.providerMessage || ''}`;
  const timeout = name === 'AbortError'
    || name === 'APIConnectionTimeoutError'
    || code === 'ETIMEDOUT'
    || code === 'UND_ERR_CONNECT_TIMEOUT'
    || /timed?\s?out|timeout/i.test(text);
  const network = name === 'APIConnectionError'
    || ['ENOTFOUND', 'ECONNRESET', 'ECONNREFUSED', 'EAI_AGAIN', 'UND_ERR_SOCKET'].includes(code)
    || /fetch failed|socket hang up|network error/i.test(text);
  return { timeout, network };
}

/**
 * Classify a Groq failure into a stable code + retry decision + HTTP status.
 * Exported so provider error handling can be verified without live failures.
 */
export function classifyGroqError(err) {
  if (err?.isProviderError) {
    return {
      code: err.code || 'ai_provider_error',
      status: err.upstreamStatus ?? null,
      httpStatus: err.httpStatus || 502,
      retryable: Boolean(err.retryable),
      retryAfterMs: err.retryAfterMs ?? null,
      timeout: Boolean(err.timeout),
      detail: err.message,
    };
  }

  const details = describeGroqError(err);
  const { timeout, network } = isTimeoutOrNetworkError(details);
  const status = details.status;
  const code = details.code || '';
  const loweredCode = code.toLowerCase();
  const text = `${details.providerMessage || ''} ${details.message || ''}`.toLowerCase();

  if (timeout) {
    return {
      code: 'ai_provider_timeout',
      status,
      httpStatus: 504,
      retryable: true,
      retryAfterMs: details.retryAfterMs,
      timeout: true,
      detail: `Groq request timed out${details.message ? `: ${details.message}` : ''}`,
    };
  }

  if (network) {
    return {
      code: 'ai_provider_unreachable',
      status,
      httpStatus: 503,
      retryable: true,
      retryAfterMs: details.retryAfterMs,
      timeout: false,
      detail: `Groq is unreachable${details.message ? `: ${details.message}` : ''}`,
    };
  }

  if (status === 401 || status === 403) {
    return {
      code: 'ai_provider_auth_failed',
      status,
      httpStatus: 502,
      retryable: false,
      timeout: false,
      detail: `Groq rejected the API key (HTTP ${status}): ${details.providerMessage || details.message || 'unauthorized'}. ${REQUIRED_ENV_HINT}`,
    };
  }

  if (status === 404 || loweredCode === 'model_not_found' || /does not exist|do not have access/.test(text)) {
    return {
      code: 'ai_model_unavailable',
      status,
      httpStatus: 502,
      retryable: false,
      timeout: false,
      detail: `Groq model is unavailable (HTTP ${status ?? 'n/a'}): ${details.providerMessage || details.message || 'model not found'}. ${REQUIRED_ENV_HINT}`,
    };
  }

  if (status === 429) {
    return {
      code: 'ai_rate_limited',
      status,
      httpStatus: 503,
      retryable: true,
      retryAfterMs: details.retryAfterMs,
      timeout: false,
      detail: `Groq rate limit/quotas hit (HTTP 429): ${details.providerMessage || details.message || ''}`.trim(),
    };
  }

  if (status === 413 || /context_length_exceeded|too large|request too large/.test(text)) {
    return {
      code: 'ai_request_too_large',
      status,
      httpStatus: 502,
      retryable: false,
      timeout: false,
      detail: `Groq rejected the analysis payload as too large (HTTP ${status ?? 'n/a'}): ${details.providerMessage || details.message || ''}`.trim(),
    };
  }

  if (Number.isFinite(status) && status >= 500) {
    return {
      code: 'ai_provider_unavailable',
      status,
      httpStatus: 503,
      retryable: true,
      retryAfterMs: details.retryAfterMs,
      timeout: false,
      detail: `Groq service error (HTTP ${status}): ${details.providerMessage || details.message || ''}`.trim(),
    };
  }

  if (Number.isFinite(status) && status >= 400) {
    return {
      code: 'ai_provider_bad_request',
      status,
      httpStatus: 502,
      retryable: isRetryableStatus(status),
      retryAfterMs: details.retryAfterMs,
      timeout: false,
      detail: `Groq request rejected (HTTP ${status}): ${details.providerMessage || details.message || ''}`.trim(),
    };
  }

  return {
    code: 'ai_provider_error',
    status,
    httpStatus: 503,
    retryable: false,
    retryAfterMs: details.retryAfterMs,
    timeout: false,
    detail: `Groq request failed: ${details.providerMessage || details.message || 'unknown error'}`,
  };
}

function logGroqFailure(classified, { model, attempt, attempts, elapsedMs }) {
  const payload = {
    provider: 'groq',
    model,
    attempt: `${attempt}/${attempts}`,
    httpStatus: classified.status ?? 'n/a',
    code: classified.code,
    retryable: classified.retryable,
    retryAfterMs: classified.retryAfterMs ?? null,
    timeout: classified.timeout,
    elapsedMs,
    error: classified.detail,
  };
  console.error('[GroqAgent] Groq API call failed', payload);
  return payload;
}

// ── Provider call ────────────────────────────────────────────────

/**
 * Single Groq chat-completions call with bounded retries and backoff.
 * Exported for verification (retry/backoff and error classification).
 */
export async function callGroqChat({
  apiKey,
  model,
  userMessage,
  maxRetries = getGroqConfig().maxRetries,
  timeoutMs = getGroqConfig().timeoutMs,
}) {
  const attempts = Math.max(1, Math.min(Math.trunc(maxRetries) + 1, 5));
  let attempt = 0;

  while (attempt < attempts) {
    attempt += 1;
    const startedAt = Date.now();
    let completion;

    try {
      const client = createGroqClient(apiKey, timeoutMs);
      console.log(`[GroqAgent] Analysis API call provider=groq model=${model} attempt=${attempt}/${attempts}`);
      completion = await client.chat.completions.create({
        model,
        temperature: 0.2,
        max_tokens: 4096,
        response_format: { type: 'json_object' },
        messages: [
          { role: 'system', content: SYSTEM_PROMPT },
          { role: 'user', content: userMessage },
        ],
      });
    } catch (err) {
      const classified = classifyGroqError(err);
      logGroqFailure(classified, { model, attempt, attempts, elapsedMs: Date.now() - startedAt });

      if (classified.retryable && attempt < attempts) {
        const waitMs = retryDelayMs(attempt, classified.retryAfterMs);
        console.warn(
          `[GroqAgent] Retrying in ${waitMs}ms (code=${classified.code}, HTTP ${classified.status ?? 'n/a'}, attempt ${attempt}/${attempts})`
        );
        await sleep(waitMs);
        continue;
      }

      throw createProviderError({
        message: classified.detail,
        code: classified.code,
        httpStatus: classified.httpStatus,
        provider: 'groq',
        model,
        retryable: classified.retryable,
        retryAfterMs: classified.retryAfterMs,
        upstreamStatus: classified.status,
        timeout: classified.timeout,
        cause: err,
      });
    }

    const choice = completion?.choices?.[0];
    const elapsedMs = Date.now() - startedAt;

    if (choice?.finish_reason === 'length') {
      const detail = `Groq response was truncated before the analysis JSON completed (finish_reason=length, model=${model})`;
      console.error('[GroqAgent] Groq API call failed', { provider: 'groq', model, attempt, elapsedMs, code: 'ai_response_truncated' });
      throw createProviderError({
        message: detail,
        code: 'ai_response_truncated',
        httpStatus: 502,
        provider: 'groq',
        model,
      });
    }

    const content = choice?.message?.content;
    if (!content || typeof content !== 'string') {
      const detail = `Groq returned an empty analysis response (finish_reason=${choice?.finish_reason ?? 'n/a'}, model=${model})`;
      console.error('[GroqAgent] Groq API call failed', { provider: 'groq', model, attempt, elapsedMs, code: 'ai_empty_response' });
      throw createProviderError({
        message: detail,
        code: 'ai_empty_response',
        httpStatus: 502,
        provider: 'groq',
        model,
      });
    }

    console.log(`[GroqAgent] Analysis response received provider=groq model=${model} attempt=${attempt} elapsedMs=${elapsedMs} finish=${choice?.finish_reason ?? 'n/a'} chars=${content.length}`);
    return content;
  }

  throw createProviderError({
    message: 'Groq request exhausted all retry attempts',
    code: 'ai_provider_error',
    httpStatus: 503,
    provider: 'groq',
    model,
  });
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

async function safeRetrieve(label, fn, fallback) {
  try {
    return await fn();
  } catch (err) {
    console.warn(`[GroqAgent] ${label} retrieval failed: ${err.message}`);
    return fallback;
  }
}

/**
 * Run a single-call Groq investigation for a ticket.
 *
 * @param {string} ticketId
 * @returns {Object} Structured analysis result matching investigateWithOllama
 */
export async function investigateWithGroq(ticketId) {
  const { apiKey, model, maxRetries, timeoutMs } = getGroqConfig();
  if (!apiKey) {
    throw createProviderError({
      message: 'GROQ_API_KEY is not configured',
      code: 'ai_provider_misconfigured',
      httpStatus: 503,
      provider: 'groq',
      hint: REQUIRED_ENV_HINT,
    });
  }
  if (!model) {
    console.warn(`[GroqAgent] GROQ_MODEL is empty; resolving an available Groq model automatically. ${REQUIRED_ENV_HINT}`);
  }

  const resolved = await resolveGroqModel({ apiKey, model, timeoutMs });
  const activeModel = resolved.model;
  if (resolved.fallback) {
    console.warn(`[GroqAgent] Using fallback model "${activeModel}" (configured: "${resolved.configured || '(unset)'}")`);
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

  const rawOutput = await callGroqChat({ apiKey, model: activeModel, userMessage, maxRetries, timeoutMs });
  console.log(`[GroqAgent] Raw output length=${rawOutput.length}`);
  const parsed = parseAgentOutput(rawOutput, ticket);
  console.log(`[GroqAgent] Parser succeeded (decision=${parsed.decision}, category=${parsed.category})`);
  const validation = validateOutput(parsed);
  if (!validation.valid) {
    console.error('[GroqAgent] Output validation failed:', validation.errors);
    throw createProviderError({
      message: `Groq output validation failed: ${validation.errors.join('; ')}`,
      code: 'ai_invalid_response',
      httpStatus: 502,
      provider: 'groq',
      model: activeModel,
    });
  }
  console.log('[GroqAgent] Validation passed');

  const { retrieveKnowledge } = await import('./knowledgeRetriever.js');
  const { retrieveTicketHistory } = await import('./ticketHistoryRetriever.js');

  const knowledge = await safeRetrieve(
    'knowledge',
    () => retrieveKnowledge({
      ticketId,
      detectedCategory: parsed.category,
      keywords: parsed.keywords,
      summary: parsed.summary,
      overallConfidence: parsed.confidence,
    }),
    { documents: [], totalResults: 0, implemented: true }
  );

  const history = await safeRetrieve(
    'ticket history',
    () => retrieveTicketHistory(ticketId, {
      ticketId,
      detectedCategory: parsed.category,
      keywords: parsed.keywords,
      summary: parsed.summary,
      detectedPriority: parsed.priority,
      overallConfidence: parsed.confidence,
    }),
    { similarTickets: [], totalResults: 0, implemented: true }
  );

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
    model: activeModel,
    modelFallback: resolved.fallback,
    configuredModel: resolved.configured || null,
  };
}
