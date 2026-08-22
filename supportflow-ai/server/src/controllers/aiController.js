/**
 * AI Controller
 *
 * Handles AI analysis requests for tickets.
 * POST /api/tickets/:id/analyze — triggers the full investigation pipeline
 * GET  /api/tickets/:id/analysis — retrieves stored analysis results
 */

import { investigateTicket, investigateWithGemini } from '../services/ai/index.js';
import Ticket from '../models/Ticket.js';
import { AppError } from '../middleware/errorHandler.js';

/**
 * Trigger AI analysis for a ticket.
 * Runs the full pipeline: analyze → knowledge → history → decision → action.
 * Stores a FLATTENED result on the ticket document so the frontend can read
 * it directly without nested digging.
 */
export async function analyzeTicket(req, res, next) {
  try {
    const { id } = req.params;

    // Verify ticket exists
    const ticket = await Ticket.findById(id).lean();
    if (!ticket) {
      throw new AppError('Ticket not found', 404);
    }

    // Run the full investigation pipeline
    // Gemini agent when GEMINI_API_KEY is configured, rule-based otherwise.
    // When Gemini is configured and fails, return a controlled error — do NOT silently fall back.
    const hasGemini = !!process.env.GEMINI_API_KEY;
    let results;
    if (hasGemini) {
      console.log(`[AI] Using Gemini agent for ticket ${id}`);
      try {
        const geminiResult = await investigateWithGemini(id);
        // Map Gemini result to the same shape as investigateTicket output
        results = {
          analysis: {
            ticketId: geminiResult.ticketId,
            summary: geminiResult.summary,
            detectedCategory: geminiResult.detectedCategory,
            categoryConfidence: geminiResult.categoryConfidence,
            detectedPriority: geminiResult.detectedPriority,
            priorityConfidence: geminiResult.priorityConfidence,
            sentiment: geminiResult.sentiment,
            keywords: geminiResult.keywords,
            entities: geminiResult.entities,
            overallConfidence: geminiResult.overallConfidence,
            analyzedAt: geminiResult.analyzedAt,
            implemented: geminiResult.implemented,
          },
          knowledge: geminiResult.knowledge,
          history: geminiResult.history,
          decision: {
            shouldEscalate: geminiResult.escalationRequired,
            escalationScore: geminiResult.escalationRequired ? 0.8 : 0.1,
            escalationReasons: geminiResult.escalationRequired ? ['Gemini agent recommended escalation'] : [],
            recommendedAction: geminiResult.decision,
            resolution: geminiResult.recommendedResolution,
            suggestedResponse: geminiResult.suggestedResponse,
            reasoning: geminiResult.reasoning,
            confidence: geminiResult.overallConfidence,
            implemented: true,
          },
          result: null,
          geminiMeta: {
            toolsUsed: geminiResult.toolsUsed,
            agentState: geminiResult.agentState,
            intent: geminiResult.intent,
            decision: geminiResult.decision,
          },
        };
        // Execute the action via the existing action agent (backend validation)
        const { executeAction, evaluateEscalation } = await import('../services/ai/index.js');
        if (geminiResult.escalationRequired) {
          const escalation = await evaluateEscalation(id, { ...results.decision, analysis: results.analysis });
          results.result = { type: 'escalation', ...escalation };
        } else {
          results.result = await executeAction(id, results.decision);
        }
      } catch (geminiErr) {
        // Gemini failed — do NOT fall back to rule-based.
        // If a previous successful analysis exists, preserve it.
        console.error(`[AI] Gemini agent failed for ticket ${id}:`, geminiErr.message);
        const previousAnalysis = ticket.ai_analysis;
        const hasPrevious = previousAnalysis && previousAnalysis.implemented === true;

        if (hasPrevious) {
          // Preserve the existing successful analysis — do NOT overwrite MongoDB
          console.log(`[AI] Preserving previous analysis for ticket ${id}`);
          const { transformTicket: ttPrev } = await import('../utils/transform.js');
          const prevTicket = ttPrev(ticket);
          prevTicket.ai_analysis = previousAnalysis;
          return res.status(200).json({
            success: false,
            error: 'AI re-analysis failed',
            message: geminiErr.message,
            previousAnalysis: true,
            analysis: previousAnalysis,
            ticket: prevTicket,
          });
        }

        // No previous analysis exists — return error without persisting fake analysis
        const { transformTicket: ttErr } = await import('../utils/transform.js');
        return res.status(200).json({
          success: false,
          error: 'AI analysis failed',
          message: geminiErr.message,
          analysis: null,
          ticket: ttErr(ticket),
        });
      }
    } else {
      console.log(`[AI] Using rule-based pipeline for ticket ${id} (no GEMINI_API_KEY)`);
      results = await investigateTicket(id);
    }

    // Flatten: investigateTicket returns { analysis, knowledge, history, decision, result }
    // We store this directly — the panel reads it as analysis.knowledge, analysis.decision, etc.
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
      // Gemini agent metadata (only present when Gemini was used)
      ...(results.geminiMeta ? { gemini: results.geminiMeta } : {}),
    };

    // Persist ai_analysis to MongoDB so it survives page reloads.
    // Strip internal geminiMeta before persisting — it is not for the frontend.
    const { gemini: _geminiInternal, ...persistableAnalysis } = flatAnalysis;
    await Ticket.findByIdAndUpdate(id, {
      $set: { ai_analysis: persistableAnalysis },
    });

    // Fetch the updated ticket (actionAgent may have modified ai_confidence etc.)
    const updatedTicket = await Ticket.findById(id).lean();

    // Apply the transform so the frontend gets the right shape
    const { transformTicket } = await import('../utils/transform.js');
    const transformed = transformTicket(updatedTicket);
    // Override ai_analysis with our flattened version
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
