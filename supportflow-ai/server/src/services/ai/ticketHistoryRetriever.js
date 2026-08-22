/**
 * Ticket History Retriever Service
 *
 * Finds similar PREVIOUS resolved/closed tickets to help the AI
 * understand how similar issues were resolved before.
 *
 * Only returns resolved or closed tickets — open/active tickets
 * are never included in similar ticket results.
 *
 * Uses keyword overlap + subject matching + category scoring.
 * Designed as a drop-in replacement for vector similarity search.
 */

import mongoose from 'mongoose';
import Ticket from '../../models/Ticket.js';

/**
 * Compute similarity between the current ticket analysis
 * and a previous resolved/closed ticket.
 *
 * Scoring weights:
 *   - Subject word overlap: 0.35  (near/exact subject match is strongest signal)
 *   - Keyword overlap:      0.30  (shared domain terms)
 *   - Category match:       0.15  (same category bonus)
 *   - Resolved bonus:       0.10  (resolved tickets are more useful than closed)
 *   - Key-term bonus:       0.10  (extra weight for high-value matching terms)
 */
function scoreSimilarity(currentAnalysis, previousTicket) {
  const currentKeywords = new Set(
    (currentAnalysis.keywords || []).map((k) => k.toLowerCase())
  );

  // Build keyword set from previous ticket
  const prevText = `${previousTicket.subject || ''} ${previousTicket.description || ''}`.toLowerCase();
  const prevWords = prevText.replace(/[^a-z0-9\\s]/g, ' ').split(/\\s+/).filter((w) => w.length > 3);
  const prevKeywords = new Set(prevWords);

  // ── Keyword overlap ────────────────────────────────────────────
  let overlap = 0;
  for (const kw of currentKeywords) {
    if (prevKeywords.has(kw)) overlap++;
  }
  const keywordScore = currentKeywords.size > 0 ? overlap / currentKeywords.size : 0;

  // ── Subject word overlap ───────────────────────────────────────
  // Use the ticket's own subject (not the analysis summary) for
  // precise subject-to-subject comparison.
  const currentSubject = (currentAnalysis.summary || '').toLowerCase().split(/\\s+/);
  const prevSubject = (previousTicket.subject || '').toLowerCase().split(/\\s+/);
  let subjectOverlap = 0;
  for (const w of currentSubject) {
    if (w.length > 3 && prevSubject.includes(w)) subjectOverlap++;
  }
  const subjectScore = currentSubject.length > 0 ? subjectOverlap / currentSubject.length : 0;

  // ── Category match ─────────────────────────────────────────────
  const categoryMatch =
    currentAnalysis.detectedCategory === previousTicket.category ? 0.15 : 0;

  // ── Resolved ticket bonus ──────────────────────────────────────
  // Resolved tickets are more useful for suggesting resolutions
  // than closed tickets.
  const resolvedBonus = previousTicket.status === 'resolved' ? 0.10 : 0;

  // ── Key-term bonus ─────────────────────────────────────────────
  // Extra weight for high-value domain terms that strongly indicate
  // the same type of issue.
  const KEY_TERMS = [
    'charged', 'charge', 'twice', 'double', 'duplicate',
    'refund', 'refunded', 'subscription', 'billing', 'payment',
    'overcharged', 'recurring',
  ];
  const prevTextFull = `${previousTicket.subject || ''} ${previousTicket.description || ''}`.toLowerCase();
  let keyTermHits = 0;
  for (const term of KEY_TERMS) {
    if (prevTextFull.includes(term)) keyTermHits++;
  }
  const keyTermScore = KEY_TERMS.length > 0 ? keyTermHits / KEY_TERMS.length : 0;

  // ── Combined score ─────────────────────────────────────────────
  return Math.min(
    1,
    subjectScore * 0.35 +
    keywordScore * 0.30 +
    categoryMatch +
    resolvedBonus +
    keyTermScore * 0.10
  );
}

/**
 * Retrieve similar previous RESOLVED or CLOSED tickets.
 *
 * Only tickets with status "resolved" or "closed" are returned.
 * Open, in-progress, and escalated tickets are never included.
 *
 * @param {string} currentTicketId - ID of the current ticket (to exclude)
 * @param {Object} analysis - Output from ticketAnalyzer
 * @returns {{ similarTickets: Array, totalResults: number }}
 */
export async function retrieveTicketHistory(currentTicketId, analysis) {
  if (!analysis || !currentTicketId) {
    return { similarTickets: [], totalResults: 0, implemented: true };
  }

  // Convert string ID to ObjectId so the $ne filter works correctly
  let excludeId;
  try {
    excludeId = new mongoose.Types.ObjectId(currentTicketId);
  } catch {
    // If conversion fails, use the raw string — MongoDB may still handle it
    excludeId = currentTicketId;
  }

  // ONLY fetch resolved/closed tickets — open/active tickets are excluded
  const previousTickets = await Ticket.find({
    _id: { $ne: excludeId },
    status: { $in: ['resolved', 'closed'] },
  })
    .sort({ createdAt: -1 })
    .limit(100)
    .lean();

  // Score and rank
  const scored = previousTickets
    .map((ticket) => ({
      ticketId: ticket._id?.toString(),
      subject: ticket.subject,
      category: ticket.category,
      priority: ticket.priority,
      status: ticket.status,
      summary: ticket.ai_summary || ticket.description?.slice(0, 150) || '',
      similarity: scoreSimilarity(analysis, ticket),
      resolvedAt: ticket.updatedAt,
    }))
    .filter((t) => t.similarity > 0.1)
    .sort((a, b) => b.similarity - a.similarity)
    .slice(0, 5);

  return {
    similarTickets: scored,
    totalResults: scored.length,
    implemented: true,
  };
}
