/**
 * AI Controller
 *
 * Handles AI analysis requests for tickets.
 * POST /api/tickets/:id/analyze — triggers the full investigation pipeline
 * GET  /api/tickets/:id/analysis — retrieves stored analysis results
 */

import {
  investigateTicket,
  investigateWithGemini,
  investigateWithOllama,
  investigateWithGroq,
  resolveAiProvider,
} from '../services/ai/index.js';
import Ticket from '../models/Ticket.js';
import { AppError } from '../middleware/errorHandler.js';
import { buildActivity, systemActor } from '../utils/workflow.js';
import { assertAssignedOwner } from '../utils/assignment.js';
import {
  AI_PUBLIC_MESSAGE,
  createProviderError,
  httpStatusForProviderError,
} from '../services/ai/providerError.js';

// ── Duplicate request guard ──────────────────────────────────────
// One investigation per ticket at a time. Entries are released in `finally`,
// and stale entries (crashed/hung requests) expire so a ticket never locks.
const inFlightAnalyses = new Map();
const IN_FLIGHT_STALE_MS = 5 * 60 * 1000;

function beginAnalysis(ticketId) {
  const key = String(ticketId);
  const existing = inFlightAnalyses.get(key);
  if (existing && Date.now() - existing.startedAt < IN_FLIGHT_STALE_MS) {
    return null;
  }
  const entry = { startedAt: Date.now() };
  inFlightAnalyses.set(key, entry);
  return entry;
}

function endAnalysis(ticketId, entry) {
  const key = String(ticketId);
  if (inFlightAnalyses.get(key) === entry) {
    inFlightAnalyses.delete(key);
  }
}

function hasStoredAnalysis(ticket) {
  return Boolean(ticket?.ai_analysis) && ticket.ai_analysis.implemented === true;
}

function mapLlmResult(llmResult, providerLabel) {
  return {
    analysis: {
      ticketId: llmResult.ticketId,
      summary: llmResult.summary,
      detectedCategory: llmResult.detectedCategory,
      categoryConfidence: llmResult.categoryConfidence,
      detectedPriority: llmResult.detectedPriority,
      priorityConfidence: llmResult.priorityConfidence,
      sentiment: llmResult.sentiment,
      keywords: llmResult.keywords,
      entities: llmResult.entities,
      overallConfidence: llmResult.overallConfidence,
      analyzedAt: llmResult.analyzedAt,
      implemented: llmResult.implemented,
    },
    knowledge: llmResult.knowledge,
    history: llmResult.history,
    decision: {
      shouldEscalate: llmResult.escalationRequired,
      escalationScore: llmResult.escalationRequired ? 0.8 : 0.1,
      escalationReasons: llmResult.escalationRequired ? [`${providerLabel} agent recommended escalation`] : [],
      recommendedAction: llmResult.decision,
      resolution: llmResult.recommendedResolution,
      suggestedResponse: llmResult.suggestedResponse,
      reasoning: llmResult.reasoning,
      confidence: llmResult.overallConfidence,
      implemented: true,
    },
    result: null,
    provider: providerLabel,
    geminiMeta: providerLabel === 'gemini' ? {
      toolsUsed: llmResult.toolsUsed,
      agentState: llmResult.agentState,
      intent: llmResult.intent,
      decision: llmResult.decision,
    } : undefined,
    ollamaMeta: providerLabel === 'ollama' ? {
      toolsUsed: llmResult.toolsUsed,
      agentState: llmResult.agentState,
      intent: llmResult.intent,
      decision: llmResult.decision,
      model: llmResult.model,
    } : undefined,
    groqMeta: providerLabel === 'groq' ? {
      toolsUsed: llmResult.toolsUsed,
      agentState: llmResult.agentState,
      intent: llmResult.intent,
      decision: llmResult.decision,
      model: llmResult.model,
      modelFallback: llmResult.modelFallback === true,
    } : undefined,
  };
}

/**
 * Answer a failed analysis with a real HTTP status code.
 *
 * The JSON body keeps the previous field names (`success`, `analysis`,
 * `previousAnalysis`, `ticket`) so the existing frontend keeps working; `error`
 * is now an object with `message`/`code`/`status`, which is exactly what the
 * API client reads when a response is not 2xx.
 */
async function respondWithProviderFailure(res, ticket, err, errorTitle, meta = {}) {
  const status = httpStatusForProviderError(err, 503);
  const code = err?.code || 'ai_provider_error';
  const provider = meta.provider || err?.provider || 'unknown';
  const model = meta.model || err?.model || null;
  const storedAnalysis = ticket.ai_analysis;
  const keepPrevious = hasStoredAnalysis(ticket);

  console.error('[AI] analysis failed', {
    ticketId: String(ticket._id),
    provider,
    model,
    httpStatus: status,
    upstreamStatus: err?.upstreamStatus ?? err?.status ?? null,
    code,
    retryable: Boolean(err?.retryable),
    timeout: Boolean(err?.timeout),
    elapsedMs: meta.elapsedMs ?? null,
    stage: errorTitle,
    error: err?.message || String(err),
  });

  if (keepPrevious) {
    console.log(`[AI] Preserving previous analysis for ticket ${ticket._id}`);
  }

  const retryAfterSeconds = Number.isFinite(Number(err?.retryAfterMs)) && Number(err.retryAfterMs) > 0
    ? Math.ceil(Number(err.retryAfterMs) / 1000)
    : null;
  if (retryAfterSeconds) {
    res.set('Retry-After', String(retryAfterSeconds));
  }

  const message = keepPrevious
    ? 'AI re-analysis failed. Showing the previous analysis.'
    : AI_PUBLIC_MESSAGE;

  const { transformTicket } = await import('../utils/transform.js');
  return res.status(status).json({
    success: false,
    error: { message, code, status },
    message,
    code,
    provider,
    analysis: keepPrevious ? storedAnalysis : null,
    previousAnalysis: keepPrevious,
    ticket: transformTicket(ticket),
  });
}

/**
 * Trigger AI analysis for a ticket.
 * Runs the full pipeline: analyze → knowledge → history → decision → action.
 * Stores a FLATTENED result on the ticket document so the frontend can read
 * it directly without nested digging.
 */
export async function analyzeTicket(req, res, next) {
  const { id } = req.params;
  let inFlight = null;

  try {
    const ticket = await Ticket.findById(id).lean();
    if (!ticket) {
      throw new AppError('Ticket not found', 404);
    }
    assertAssignedOwner(ticket, req.user);

    inFlight = beginAnalysis(id);
    if (!inFlight) {
      console.warn(`[AI] Duplicate analyze request rejected for ticket ${id}`);
      const { transformTicket } = await import('../utils/transform.js');
      const message = 'An AI analysis is already running for this ticket.';
      return res.status(409).json({
        success: false,
        error: { message, code: 'ai_analysis_in_progress', status: 409 },
        message,
        code: 'ai_analysis_in_progress',
        analysis: hasStoredAnalysis(ticket) ? ticket.ai_analysis : null,
        previousAnalysis: hasStoredAnalysis(ticket),
        ticket: transformTicket(ticket),
      });
    }

    const startedAt = Date.now();

    let provider;
    try {
      provider = resolveAiProvider();
    } catch (providerErr) {
      return respondWithProviderFailure(res, ticket, createProviderError({
        message: providerErr.message,
        code: 'ai_provider_misconfigured',
        httpStatus: 503,
      }), 'Invalid AI provider');
    }

    let results;
    let activeModel = null;

    if (provider === 'gemini' || provider === 'ollama' || provider === 'groq') {
      if (provider === 'gemini' && !process.env.GEMINI_API_KEY) {
        return respondWithProviderFailure(res, ticket, createProviderError({
          message: 'Gemini is unavailable: GEMINI_API_KEY is not configured',
          code: 'ai_provider_misconfigured',
          httpStatus: 503,
          provider: 'gemini',
        }), 'Gemini unavailable', { provider });
      }
      if (provider === 'groq' && !(process.env.GROQ_API_KEY || '').trim()) {
        return respondWithProviderFailure(res, ticket, createProviderError({
          message: 'GROQ_API_KEY is not configured',
          code: 'ai_provider_misconfigured',
          httpStatus: 503,
          provider: 'groq',
        }), 'Groq unavailable', { provider });
      }
      if (provider === 'groq' && !(process.env.GROQ_MODEL || '').trim()) {
        // Not fatal: the Groq agent resolves an available model automatically.
        console.warn('[AI] GROQ_MODEL is empty; Groq will resolve an available model automatically.');
      }

      const investigateFn = {
        gemini: investigateWithGemini,
        ollama: investigateWithOllama,
        groq: investigateWithGroq,
      }[provider];
      console.log(`[AI] Using ${provider} agent for ticket ${id}`);
      try {
        const llmResult = await investigateFn(id);
        activeModel = llmResult.model || null;
        results = mapLlmResult(llmResult, provider);
        const { executeAction, evaluateEscalation } = await import('../services/ai/index.js');
        if (llmResult.escalationRequired) {
          const escalation = await evaluateEscalation(id, { ...results.decision, analysis: results.analysis });
          results.result = { type: 'escalation', ...escalation };
        } else {
          results.result = await executeAction(id, results.decision);
        }
      } catch (llmErr) {
        const errorProvider = llmErr?.provider || provider;
        return respondWithProviderFailure(res, ticket, llmErr, `${provider} agent failed for ticket ${id}`, {
          provider: errorProvider,
          model: llmErr?.model || activeModel,
          elapsedMs: Date.now() - startedAt,
        });
      }
    } else {
      console.log(`[AI] Using rule-based pipeline for ticket ${id} (no AI_PROVIDER / GEMINI_API_KEY)`);
      results = await investigateTicket(id);
    }

    const flatAnalysis = {
      ticketId: results.analysis.ticketId,
      summary: results.analysis.summary,
      detectedCategory: results.analysis.detectedCategory,
      categoryConfidence: results.analysis.categoryConfidence,
      detectedPriority: results.analysis.detectedPriority,
      priorityConfidence: results.analysis.priorityConfidence,
      sentiment: results.analysis.sentiment,
      keywords: results.analysis.keywords,
      entities: results.analysis.entities,
      overallConfidence: results.analysis.overallConfidence,
      analyzedAt: results.analysis.analyzedAt,
      implemented: results.analysis.implemented,
      knowledge: results.knowledge,
      history: results.history,
      shouldEscalate: results.decision.shouldEscalate,
      escalationScore: results.decision.escalationScore,
      escalationReasons: results.decision.escalationReasons,
      recommendedAction: results.decision.recommendedAction,
      resolution: results.decision.resolution,
      suggestedResponse: results.decision.suggestedResponse,
      reasoning: results.decision.reasoning,
      escalation: results.result?.type === 'escalation' ? results.result : null,
      actionResult: results.result?.type !== 'escalation' ? results.result : null,
      ...(results.geminiMeta ? { gemini: results.geminiMeta } : {}),
      ...(results.ollamaMeta ? { ollama: results.ollamaMeta } : {}),
      ...(results.groqMeta ? { groq: results.groqMeta } : {}),
    };

    const { gemini: _geminiInternal, ollama: _ollamaInternal, groq: _groqInternal, ...persistableAnalysis } = flatAnalysis;
    const statusBeforeAnalysis = ticket.status;
    await Ticket.findByIdAndUpdate(id, {
      $set: { ai_analysis: persistableAnalysis },
      $push: {
        activity: buildActivity({
          type: 'ai_analysis_completed',
          actor: systemActor(),
          message: persistableAnalysis.recommendedAction
            ? `AI analysis completed (recommended: ${persistableAnalysis.recommendedAction})`
            : 'AI analysis completed',
          metadata: {
            recommendedAction: persistableAnalysis.recommendedAction || null,
            provider: results.provider || null,
            model: activeModel,
          },
        }),
      },
    });

    const afterAnalysis = await Ticket.findById(id).select('status').lean();
    if (afterAnalysis && afterAnalysis.status !== statusBeforeAnalysis) {
      await Ticket.findByIdAndUpdate(id, { $set: { status: statusBeforeAnalysis } });
    }

    const updatedTicket = await Ticket.findById(id).lean();

    const { transformTicket } = await import('../utils/transform.js');
    const transformed = transformTicket(updatedTicket);
    transformed.ai_analysis = flatAnalysis;

    console.log('[AI] analysis completed', {
      ticketId: id,
      provider: results.provider || 'rules',
      model: activeModel,
      elapsedMs: Date.now() - startedAt,
      decision: persistableAnalysis.recommendedAction || null,
      confidence: persistableAnalysis.overallConfidence ?? null,
    });

    res.json({
      success: true,
      analysis: flatAnalysis,
      ticket: transformed,
    });
  } catch (err) {
    if (err.name === 'CastError') {
      return next(new AppError('Ticket not found', 404));
    }
    next(err);
  } finally {
    if (inFlight) {
      endAnalysis(id, inFlight);
    }
  }
}

/**
 * Get stored AI analysis for a ticket.
 */
export async function getAnalysis(req, res, next) {
  try {
    const { id } = req.params;

    const ticket = await Ticket.findById(id)
      .select('ai_analysis ai_confidence ai_summary ai_resolution ai_actions')
      .lean();

    if (!ticket) {
      throw new AppError('Ticket not found', 404);
    }

    res.json({
      ai_analysis: ticket.ai_analysis,
      ai_confidence: ticket.ai_confidence,
      ai_summary: ticket.ai_summary,
      ai_resolution: ticket.ai_resolution,
      ai_actions: ticket.ai_actions,
    });
  } catch (err) {
    if (err.name === 'CastError') {
      return next(new AppError('Ticket not found', 404));
    }
    next(err);
  }
}
