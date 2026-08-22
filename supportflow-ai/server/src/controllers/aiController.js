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
    } : undefined,
  };
}

async function respondWithProviderFailure(res, ticket, err, errorTitle) {
  console.error(`[AI] ${errorTitle}:`, err.message);
  const previousAnalysis = ticket.ai_analysis;
  const hasPrevious = previousAnalysis && previousAnalysis.implemented === true;
  const { transformTicket } = await import('../utils/transform.js');
  const publicMessage = 'AI service is temporarily busy. Please try again in a moment.';

  if (hasPrevious) {
    console.log(`[AI] Preserving previous analysis for ticket ${ticket._id}`);
    const prevTicket = transformTicket(ticket);
    prevTicket.ai_analysis = previousAnalysis;
    return res.status(200).json({
      success: false,
      error: 'AI re-analysis failed',
      message: publicMessage,
      previousAnalysis: true,
      analysis: previousAnalysis,
      ticket: prevTicket,
    });
  }

  return res.status(200).json({
    success: false,
    error: 'AI analysis failed',
    message: publicMessage,
    analysis: null,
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
  try {
    const { id } = req.params;

    const ticket = await Ticket.findById(id).lean();
    if (!ticket) {
      throw new AppError('Ticket not found', 404);
    }
    assertAssignedOwner(ticket, req.user);

    let provider;
    try {
      provider = resolveAiProvider();
    } catch (providerErr) {
      return respondWithProviderFailure(res, ticket, providerErr, 'Invalid AI provider');
    }

    let results;
    if (provider === 'gemini' || provider === 'ollama' || provider === 'groq') {
      if (provider === 'gemini' && !process.env.GEMINI_API_KEY) {
        return respondWithProviderFailure(
          res,
          ticket,
          new Error('Gemini is unavailable: GEMINI_API_KEY is not configured'),
          'Gemini unavailable'
        );
      }
      if (provider === 'groq' && !(process.env.GROQ_API_KEY || '').trim()) {
        return respondWithProviderFailure(
          res,
          ticket,
          new Error('GROQ_API_KEY is not configured'),
          'Groq unavailable'
        );
      }
      if (provider === 'groq' && !(process.env.GROQ_MODEL || '').trim()) {
        return respondWithProviderFailure(
          res,
          ticket,
          new Error('GROQ_MODEL is not configured'),
          'Groq unavailable'
        );
      }

      const investigateFn = {
        gemini: investigateWithGemini,
        ollama: investigateWithOllama,
        groq: investigateWithGroq,
      }[provider];
      console.log(`[AI] Using ${provider} agent for ticket ${id}`);
      try {
        const llmResult = await investigateFn(id);
        results = mapLlmResult(llmResult, provider);
        const { executeAction, evaluateEscalation } = await import('../services/ai/index.js');
        if (llmResult.escalationRequired) {
          const escalation = await evaluateEscalation(id, { ...results.decision, analysis: results.analysis });
          results.result = { type: 'escalation', ...escalation };
        } else {
          results.result = await executeAction(id, results.decision);
        }
      } catch (llmErr) {
        return respondWithProviderFailure(res, ticket, llmErr, `${provider} agent failed for ticket ${id}`);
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
