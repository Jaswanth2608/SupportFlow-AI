/**
 * Ticket Analyzer Service
 *
 * Analyzes incoming tickets using rule-based NLP:
 * - Category classification (keyword matching)
 * - Priority assessment (urgency signals)
 * - Sentiment analysis (word scoring)
 * - Key entity extraction
 * - Summary generation
 *
 * This module is designed as a drop-in replacement boundary.
 * To use an LLM later, replace the body of analyzeTicket() —
 * the return shape stays identical.
 */

import Ticket from '../../models/Ticket.js';

// ── Category keyword map ──────────────────────────────────────────

const CATEGORY_KEYWORDS = {
  billing: [
    'charge', 'charged', 'payment', 'invoice', 'refund', 'bill',
    'subscription', 'plan', 'pricing', 'cost', 'fee', 'receipt',
    'credit card', 'cancel subscription', 'upgrade', 'downgrade',
    'overcharged', 'double charge', 'prorate', 'coupon', 'discount',
  ],
  technical: [
    'error', 'bug', 'crash', 'not working', 'broken', 'fail',
    'timeout', 'slow', 'loading', '404', '500', 'api', 'server',
    'database', 'integration', 'webhook', 'export', 'import',
    'performance', 'latency', 'ssl', 'certificate', 'dns',
  ],
  account: [
    'login', 'password', 'reset', 'email', 'verify', 'account',
    'profile', 'settings', '2fa', 'two-factor', 'sso', 'oauth',
    'deactivate', 'delete account', 'data', 'privacy', 'gdpr',
  ],
  feature_request: [
    'feature', 'request', 'suggest', 'idea', 'would like',
    'wish', 'could you add', 'can you add', 'missing',
    'need', 'support for', 'integration with',
  ],
  bug_report: [
    'bug', 'defect', 'glitch', 'regression', 'issue',
    'does not', "doesn't", 'cannot', "can't", 'unable',
    'unexpected', 'wrong', 'incorrect', 'display issue',
  ],
};

// ── Priority signal words ──────────────────────────────────────────

const PRIORITY_SIGNALS = {
  urgent: [
    'urgent', 'asap', 'immediately', 'critical', 'down',
    'outage', 'production', 'blocking', 'cannot use',
    'all users', 'data loss', 'security', 'breach', 'compromised',
  ],
  high: [
    'important', 'high priority', 'escalat', 'frustrated',
    'angry', 'unacceptable', 'deadline', 'losing money',
    'losing customers', 'impact',
  ],
  low: [
    'minor', 'cosmetic', 'nice to have', 'suggestion',
    'when you get a chance', 'no rush', 'low priority',
  ],
};

// ── Sentiment words ────────────────────────────────────────────────

const NEGATIVE_WORDS = [
  'angry', 'frustrated', 'annoyed', 'terrible', 'awful', 'horrible',
  'worst', 'hate', 'unacceptable', 'disappointed', 'furious',
  'useless', 'broken', 'scam', 'ripoff', 'waste', 'fail',
];

const POSITIVE_WORDS = [
  'thank', 'thanks', 'appreciate', 'great', 'love', 'excellent',
  'helpful', 'awesome', 'perfect', 'happy', 'pleased', 'good',
];

// ── Helpers ────────────────────────────────────────────────────────

function lower(text) {
  return (text || '').toLowerCase();
}

function countMatches(text, words) {
  const t = lower(text);
  return words.reduce((n, w) => n + (t.includes(w) ? 1 : 0), 0);
}

function extractKeywords(text) {
  const t = lower(text);
  const words = t.replace(/[^a-z0-9\s]/g, ' ').split(/\s+/).filter(Boolean);
  // Simple TF: count each unique word
  const freq = {};
  for (const w of words) {
    if (w.length < 3) continue; // skip tiny words
    freq[w] = (freq[w] || 0) + 1;
  }
  // Return top 10 by frequency
  return Object.entries(freq)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 10)
    .map(([word]) => word);
}

function extractEntities(text) {
  const entities = [];
  // Email addresses
  const emailRe = /[\w.+-]+@[\w-]+\.[\w.-]+/g;
  const emails = text.match(emailRe) || [];
  for (const e of emails) entities.push({ type: 'email', value: e });

  // URLs
  const urlRe = /https?:\/\/[^\s]+/g;
  const urls = text.match(urlRe) || [];
  for (const u of urls) entities.push({ type: 'url', value: u });

  // Version numbers (e.g., v2.1, version 3.0)
  const verRe = /v(?:ersion)?\s*(\d+\.\d+(?:\.\d+)?)/gi;
  let m;
  while ((m = verRe.exec(text))) {
    entities.push({ type: 'version', value: m[0] });
  }

  // Error codes (e.g., ERR_1234, HTTP 500)
  const errRe = /\b(?:ERR|HTTP|E)\s*[-_]?\d{3,}\b/gi;
  const errs = text.match(errRe) || [];
  for (const e of errs) entities.push({ type: 'error_code', value: e.toUpperCase() });

  return entities;
}

function classifyCategory(subject, description) {
  const text = `${subject} ${description}`;
  const scores = {};
  for (const [cat, keywords] of Object.entries(CATEGORY_KEYWORDS)) {
    scores[cat] = countMatches(text, keywords);
  }
  const best = Object.entries(scores).sort((a, b) => b[1] - a[1]);
  if (best[0][1] === 0) return { category: 'general', confidence: 0.3 };
  const total = best.reduce((s, [, v]) => s + v, 0);
  return {
    category: best[0][0],
    confidence: Math.min(0.95, 0.5 + (best[0][1] / total) * 0.45),
  };
}

function assessPriority(subject, description) {
  const text = `${subject} ${description}`;
  const urgent = countMatches(text, PRIORITY_SIGNALS.urgent);
  const high = countMatches(text, PRIORITY_SIGNALS.high);
  const low = countMatches(text, PRIORITY_SIGNALS.low);

  if (urgent >= 2) return { priority: 'urgent', confidence: 0.85 };
  if (urgent >= 1 || high >= 2) return { priority: 'high', confidence: 0.75 };
  if (low >= 2) return { priority: 'low', confidence: 0.7 };
  if (high >= 1) return { priority: 'high', confidence: 0.65 };
  return { priority: 'medium', confidence: 0.55 };
}

function analyzeSentiment(text) {
  const neg = countMatches(text, NEGATIVE_WORDS);
  const pos = countMatches(text, POSITIVE_WORDS);
  const total = neg + pos;
  if (total === 0) return { score: 0, label: 'neutral' };
  const score = (pos - neg) / total; // -1 to +1
  if (score < -0.3) return { score, label: 'negative' };
  if (score > 0.3) return { score, label: 'positive' };
  return { score, label: 'neutral' };
}

function generateSummary(ticket) {
  const desc = ticket.description || '';
  const sentences = desc.split(/[.!?]+/).filter((s) => s.trim().length > 10);
  if (sentences.length <= 2) return desc.trim();
  return sentences.slice(0, 2).join('. ').trim() + '.';
}

// ── Main analyze function ──────────────────────────────────────────

export async function analyzeTicket(ticketId) {
  const ticket = await Ticket.findById(ticketId).lean();
  if (!ticket) {
    throw new Error('Ticket not found for analysis');
  }

  const text = `${ticket.subject || ''} ${ticket.description || ''}`;

  const categoryResult = classifyCategory(ticket.subject, ticket.description);
  const priorityResult = assessPriority(ticket.subject, ticket.description);
  const sentiment = analyzeSentiment(text);
  const keywords = extractKeywords(text);
  const entities = extractEntities(text);
  const summary = generateSummary(ticket);

  // Overall confidence: average of category + priority confidence
  const overallConfidence =
    (categoryResult.confidence + priorityResult.confidence) / 2;

  return {
    ticketId,
    summary,
    detectedCategory: categoryResult.category,
    categoryConfidence: categoryResult.confidence,
    detectedPriority: priorityResult.priority,
    priorityConfidence: priorityResult.confidence,
    sentiment,
    keywords,
    entities,
    overallConfidence,
    analyzedAt: new Date().toISOString(),
    implemented: true,
  };
}
