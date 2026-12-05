/**
 * Knowledge Retriever Service
 *
 * Performs keyword-based search over the Knowledge Base to find
 * relevant documents for a given ticket analysis.
 *
 * Uses TF-IDF-like scoring with an intent-matching layer:
 * - Generic keyword overlap (base scoring)
 * - Summary word overlap (base scoring)
 * - Category match bonus
 * - Intent-based boost (refund, duplicate charge, etc.)
 *
 * Returns documents with content snippets for grounded RAG responses.
 *
 * Designed as a drop-in replacement boundary — swap for vector
 * search (pgvector + embeddings) when ready.
 */

import KnowledgeDocument from '../../models/KnowledgeDocument.js';

// ── Intent keyword groups ──────────────────────────────────────────
// Each group maps an intent concept to the words/phrases that signal it.
// The ticket text and document text are both checked against these.

const INTENT_GROUPS = {
  refund: {
    ticketTerms: [
      'refund', 'refunded', 'money back', 'want my money',
      'get my money', 'reimburse', 'reimbursement', 'credit back',
    ],
    docTerms: [
      'refund', 'refunded', 'refunding', 'refund procedure',
      'refund process', 'money back', 'reimburse',
    ],
    boost: 0.30,
  },
  duplicate_charge: {
    ticketTerms: [
      'duplicate', 'charged twice', 'double charge', 'double billing',
      'duplicate payment', 'duplicate charge', 'billed twice',
      'two charges', 'two payments', 'overcharged', 'overcharged',
      'extra charge', 'extra payment', 'billing error',
    ],
    docTerms: [
      'duplicate', 'duplicate charge', 'duplicate billing',
      'duplicate payment', 'charged twice', 'double charge',
      'double billing', 'refund', 'billing error', 'overcharged',
    ],
    boost: 0.35,
  },
  cancellation: {
    ticketTerms: [
      'cancel', 'cancellation', 'cancel subscription',
      'stop subscription', 'end subscription', 'terminate',
    ],
    docTerms: [
      'cancel', 'cancellation', 'cancel subscription',
      'stop subscription', 'end subscription',
    ],
    boost: 0.20,
  },
  payment_failure: {
    ticketTerms: [
      'payment failed', 'card declined', 'charge failed',
      'payment error', 'billing failed', 'transaction failed',
    ],
    docTerms: [
      'payment failed', 'card declined', 'charge failed',
      'payment error', 'billing failed', 'transaction failed',
    ],
    boost: 0.20,
  },
};

/**
 * Detect which intent groups match the ticket analysis text.
 * Returns an array of matching group names.
 */
function detectIntents(analysis) {
  const text = [
    analysis.summary || '',
    ...(analysis.keywords || []),
  ].join(' ').toLowerCase();

  const matched = [];
  for (const [intent, group] of Object.entries(INTENT_GROUPS)) {
    for (const term of group.ticketTerms) {
      if (text.includes(term)) {
        matched.push(intent);
        break;
      }
    }
  }
  return matched;
}

/**
 * Compute an intent boost for a document based on detected ticket intents.
 * Checks whether the document's title and content contain the intent's
 * target terms.
 */
function intentBoost(doc, detectedIntents) {
  if (detectedIntents.length === 0) return 0;

  const docText = `${doc.title} ${doc.content}`.toLowerCase();
  let maxBoost = 0;

  for (const intent of detectedIntents) {
    const group = INTENT_GROUPS[intent];
    if (!group) continue;

    // Count how many of the intent's doc-target terms appear in this doc
    let hits = 0;
    for (const term of group.docTerms) {
      if (docText.includes(term)) hits++;
    }

    // If the document matches at least one intent term, apply the boost
    // scaled by how many terms matched (more hits = stronger boost)
    if (hits > 0) {
      const hitRatio = Math.min(1, hits / Math.ceil(group.docTerms.length / 3));
      const boost = group.boost * hitRatio;
      if (boost > maxBoost) maxBoost = boost;
    }
  }

  return maxBoost;
}

/**
 * Extract relevant content snippets from document for RAG grounding.
 * Returns up to 3 snippets around matching keywords.
 */
function extractSnippets(doc, analysis, maxSnippets = 3) {
  const docText = doc.content;
  const sentences = docText.split(/[.!?]+/).filter(s => s.trim().length > 20);
  const keywords = (analysis.keywords || []).map(k => k.toLowerCase());
  const summaryWords = (analysis.summary || '').toLowerCase().split(/\s+/).filter(w => w.length > 3);

  const scored = sentences.map(sentence => {
    const lowerSentence = sentence.toLowerCase();
    let score = 0;
    for (const kw of keywords) {
      if (lowerSentence.includes(kw)) score += 2;
    }
    for (const sw of summaryWords) {
      if (lowerSentence.includes(sw)) score += 1;
    }
    return { text: sentence.trim(), score };
  });

  return scored
    .filter(s => s.score > 0)
    .sort((a, b) => b.score - a.score)
    .slice(0, maxSnippets)
    .map(s => s.text);
}

/**
 * Score a knowledge document against the ticket analysis.
 * Returns a relevance score between 0 and 1.
 */
function scoreDocument(doc, analysis, detectedIntents) {
  const docText = `${doc.title} ${doc.content}`.toLowerCase();
  const keywords = analysis.keywords || [];
  const summary = (analysis.summary || '').toLowerCase();

  // Keyword overlap score
  let keywordHits = 0;
  for (const kw of keywords) {
    if (docText.includes(kw)) keywordHits++;
  }
  const keywordScore = keywords.length > 0 ? keywordHits / keywords.length : 0;

  // Summary word overlap
  const summaryWords = summary.split(/\s+/).filter((w) => w.length > 3);
  let summaryHits = 0;
  for (const w of summaryWords) {
    if (docText.includes(w)) summaryHits++;
  }
  const summaryScore = summaryWords.length > 0 ? summaryHits / summaryWords.length : 0;

  // Category match bonus
  const categoryBonus =
    analysis.detectedCategory && doc.category === analysis.detectedCategory
      ? 0.15
      : 0;

  // Intent-based boost (refund, duplicate charge, etc.)
  const boost = intentBoost(doc, detectedIntents);

  // Combined score
  const score = Math.min(
    1,
    keywordScore * 0.45 + summaryScore * 0.25 + categoryBonus + boost
  );

  return score;
}

/**
 * Retrieve relevant knowledge documents for a ticket analysis.
 *
 * @param {Object} analysis - Output from ticketAnalyzer
 * @returns {{ documents: Array, totalResults: number }}
 */
export async function retrieveKnowledge(analysis) {
  if (!analysis || !analysis.ticketId) {
    return { documents: [], totalResults: 0, implemented: true };
  }

  // Detect refund/duplicate-charge/cancellation/payment-failure intents
  const detectedIntents = detectIntents(analysis);

  // Fetch all knowledge documents (will use vector search later)
  const docs = await KnowledgeDocument.find({}).lean();

  // Score and rank
  const scored = docs
    .map((doc) => {
      const relevanceScore = scoreDocument(doc, analysis, detectedIntents);
      const snippets = extractSnippets(doc, analysis);
      return {
        documentId: doc._id?.toString(),
        title: doc.title,
        category: doc.category,
        contentPreview: doc.content.slice(0, 300),
        relevanceScore,
        snippets, // For grounded response generation
      };
    })
    .filter((d) => d.relevanceScore > 0.05) // minimum threshold
    .sort((a, b) => b.relevanceScore - a.relevanceScore)
    .slice(0, 5); // top 5

  return {
    documents: scored,
    totalResults: scored.length,
    implemented: true,
  };
}
