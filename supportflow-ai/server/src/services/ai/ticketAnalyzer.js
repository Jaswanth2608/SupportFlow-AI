/**
 * Ticket Analyzer Service
 *
 * Analyzes incoming tickets using rule-based NLP:
 * - Category classification (weighted keyword matching with phrase bonuses)
 * - Priority assessment (urgency signals with context awareness)
 * - Sentiment analysis (weighted word scoring with negation handling)
 * - Key entity extraction (emails, URLs, versions, error codes, amounts, dates)
 * - Summary generation (first 2 meaningful sentences)
 *
 * This module is designed as a drop-in replacement boundary.
 * To use an LLM later, replace the body of analyzeTicket() —
 * the return shape stays identical.
 */

import Ticket from '../../models/Ticket.js';

// ── Category keyword map with weights ──────────────────────────────
// Each entry: [keyword, weight] where weight boosts category score
// Phrases (multi-word) get higher weights for better precision

const CATEGORY_KEYWORDS = {
  billing: [
    ['double charge', 3], ['charged twice', 3], ['overcharged', 3],
    ['refund', 2.5], ['charge', 1.5], ['charged', 1.5], ['payment', 1.5],
    ['invoice', 2], ['subscription', 2], ['plan', 1.5], ['pricing', 2],
    ['cost', 1.5], ['fee', 1.5], ['receipt', 2], ['credit card', 2],
    ['cancel subscription', 2.5], ['upgrade', 1.5], ['downgrade', 1.5],
    ['prorate', 2], ['coupon', 2], ['discount', 2], ['billing', 2],
    ['bill', 2], ['transaction', 1.5], ['chargeback', 3],
  ],
  technical: [
    ['not working', 3], ['doesn\'t work', 3], ['does not work', 3],
    ['error', 2], ['bug', 2.5], ['crash', 3], ['broken', 2.5], ['fail', 2],
    ['timeout', 2.5], ['slow', 2], ['loading', 1.5], ['404', 2], ['500', 2.5],
    ['api', 2], ['server', 1.5], ['database', 2], ['integration', 2],
    ['webhook', 2.5], ['export', 1.5], ['import', 1.5], ['performance', 2],
    ['latency', 2], ['ssl', 2], ['certificate', 2], ['dns', 2],
    ['exception', 2.5], ['stack trace', 3], ['null pointer', 3],
    ['connection refused', 3], ['connection timeout', 3],
  ],
  account: [
    ['login', 2], ['password', 2.5], ['reset', 2], ['email', 1.5],
    ['verify', 2], ['account', 1.5], ['profile', 1.5], ['settings', 1.5],
    ['2fa', 2.5], ['two-factor', 2.5], ['sso', 2.5], ['oauth', 2.5],
    ['deactivate', 2.5], ['delete account', 3], ['data', 1.5],
    ['privacy', 2], ['gdpr', 2], ['sign in', 2], ['sign up', 1.5],
    ['locked out', 3], ['cannot access', 2.5],
  ],
  feature_request: [
    ['feature request', 3], ['suggest', 2], ['idea', 1.5], ['would like', 2],
    ['wish', 1.5], ['could you add', 2.5], ['can you add', 2.5],
    ['missing', 2], ['need', 1.5], ['support for', 2],
    ['integration with', 2.5], ['would be nice', 1.5], ['enhancement', 2.5],
  ],
  bug_report: [
    ['bug', 3], ['defect', 2.5], ['glitch', 2.5], ['regression', 3], ['issue', 1.5],
    ['does not', 2], ['doesn\'t', 2], ['cannot', 2], ['can\'t', 2], ['unable', 2],
    ['unexpected', 2], ['wrong', 1.5], ['incorrect', 2], ['display issue', 2.5],
    ['misaligned', 2], ['layout broken', 2.5], ['ui bug', 2.5],
  ],
  general: [
    ['question', 1.5], ['help', 1.5], ['how to', 2], ['information', 1.5],
  ],
};

// ── Priority signal words with weights ────────────────────────────

const PRIORITY_SIGNALS = {
  urgent: [
    ['urgent', 3], ['asap', 3], ['immediately', 3], ['critical', 3], ['down', 3],
    ['outage', 3], ['production', 2.5], ['blocking', 3], ['cannot use', 3],
    ['all users', 2.5], ['data loss', 3], ['security', 3], ['breach', 3], ['compromised', 3],
    ['emergency', 3], ['showstopper', 3], ['p0', 3], ['p1', 2.5],
  ],
  high: [
    ['important', 2], ['high priority', 2.5], ['escalat', 2.5], ['frustrated', 2],
    ['angry', 2], ['unacceptable', 2.5], ['deadline', 2.5], ['losing money', 3],
    ['losing customers', 3], ['impact', 2], ['revenue impact', 3], ['customer facing', 2.5],
    ['blocked', 2.5], ['workaround', 2], ['time sensitive', 2.5], ['p2', 2],
  ],
  low: [
    ['minor', 2], ['cosmetic', 2], ['nice to have', 2], ['suggestion', 1.5],
    ['when you get a chance', 2], ['no rush', 2], ['low priority', 2],
    ['whenever', 1.5], ['future', 1.5], ['enhancement', 1.5], ['p3', 1.5], ['p4', 1.5],
  ],
};

// ── Sentiment words with weights ───────────────────────────────────

const NEGATIVE_WORDS = [
  ['angry', 2], ['frustrated', 2.5], ['annoyed', 1.5], ['terrible', 2.5], ['awful', 2.5], ['horrible', 2.5],
  ['worst', 2.5], ['hate', 2], ['unacceptable', 2.5], ['disappointed', 2], ['furious', 2.5],
  ['useless', 2], ['broken', 2], ['scam', 2], ['ripoff', 2], ['waste', 1.5], ['fail', 1.5],
  ['disgusted', 2], ['outraged', 2.5], ['infuriated', 2.5], ['livid', 2.5],
];

const POSITIVE_WORDS = [
  ['thank', 1.5], ['thanks', 1.5], ['appreciate', 2], ['great', 1.5], ['love', 2], ['excellent', 2],
  ['helpful', 2], ['awesome', 1.5], ['perfect', 2], ['happy', 1.5], ['pleased', 1.5], ['good', 1],
  ['wonderful', 1.5], ['fantastic', 1.5], ['amazing', 1.5], ['delighted', 2],
];

// ── Negation words for sentiment ───────────────────────────────────

const NEGATION_WORDS = new Set(['not', 'no', 'never', 'none', 'neither', 'nor', 'without', 'hardly', 'barely', 'rarely', 'scarcely']);

// ── Helpers ────────────────────────────────────────────────────────

function lower(text) {
  return (text || '').toLowerCase();
}

function countWeightedMatches(text, weightedWords) {
  const t = lower(text);
  let score = 0;
  for (const [word, weight] of weightedWords) {
    if (t.includes(word)) {
      score += weight;
    }
  }
  return score;
}

function extractKeywords(text) {
  const t = lower(text);
  const words = t.replace(/[^a-z0-9\s]/g, ' ').split(/\s+/).filter(Boolean);
  // Simple TF-IDF style: count frequency, filter stop words
  const stopWords = new Set([
    'the', 'and', 'for', 'you', 'your', 'with', 'this', 'that', 'have', 'has', 'had',
    'are', 'was', 'were', 'been', 'being', 'from', 'they', 'their', 'them', 'will',
    'would', 'could', 'should', 'about', 'into', 'than', 'then', 'when', 'where',
    'what', 'which', 'who', 'whom', 'whose', 'why', 'how', 'can', 'just', 'like',
    'more', 'some', 'any', 'all', 'both', 'each', 'few', 'most', 'other', 'such',
    'only', 'own', 'same', 'than', 'too', 'very', 'our', 'out', 'but', 'not',
  ]);
  const freq = {};
  for (const w of words) {
    if (w.length < 3 || stopWords.has(w)) continue;
    freq[w] = (freq[w] || 0) + 1;
  }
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

  // Money amounts ($100, $99.99, etc.)
  const moneyRe = /\$\s*\d+(?:\.\d{2})?/g;
  const amounts = text.match(moneyRe) || [];
  for (const a of amounts) entities.push({ type: 'amount', value: a });

  // Dates (YYYY-MM-DD, MM/DD/YYYY)
  const dateRe = /\b\d{4}-\d{2}-\d{2}\b|\b\d{1,2}\/\d{1,2}\/\d{2,4}\b/g;
  const dates = text.match(dateRe) || [];
  for (const d of dates) entities.push({ type: 'date', value: d });

  return entities;
}

function classifyCategory(subject, description) {
  const text = `${subject} ${description}`;
  const scores = {};
  for (const [cat, keywords] of Object.entries(CATEGORY_KEYWORDS)) {
    scores[cat] = countWeightedMatches(text, keywords);
  }
  const best = Object.entries(scores).sort((a, b) => b[1] - a[1]);
  if (best[0][1] === 0) return { category: 'general', confidence: 0.3 };
  const total = best.reduce((s, [, v]) => s + v, 0);
  return {
    category: best[0][0],
    confidence: Math.min(0.95, 0.4 + (best[0][1] / total) * 0.55),
  };
}

function assessPriority(subject, description) {
  const text = `${subject} ${description}`;
  const urgentScore = countWeightedMatches(text, PRIORITY_SIGNALS.urgent);
  const highScore = countWeightedMatches(text, PRIORITY_SIGNALS.high);
  const lowScore = countWeightedMatches(text, PRIORITY_SIGNALS.low);

  // Strong urgency signals
  if (urgentScore >= 5) return { priority: 'urgent', confidence: 0.9 };
  if (urgentScore >= 2) return { priority: 'urgent', confidence: 0.8 };
  if (urgentScore >= 1 && highScore >= 2) return { priority: 'urgent', confidence: 0.75 };
  if (highScore >= 5) return { priority: 'high', confidence: 0.85 };
  if (highScore >= 3) return { priority: 'high', confidence: 0.75 };
  if (highScore >= 1) return { priority: 'high', confidence: 0.65 };
  if (lowScore >= 3) return { priority: 'low', confidence: 0.75 };
  if (lowScore >= 1) return { priority: 'low', confidence: 0.6 };
  return { priority: 'medium', confidence: 0.55 };
}

function analyzeSentiment(text) {
  const t = lower(text);
  let negScore = 0;
  let posScore = 0;

  // Check for negation context
  const words = t.split(/\s+/);
  for (let i = 0; i < words.length; i++) {
    const word = words[i];
    const isNegated = i > 0 && NEGATION_WORDS.has(words[i - 1]);

    // Check negative words
    for (const [negWord, weight] of NEGATIVE_WORDS) {
      if (word.includes(negWord)) {
        if (isNegated) posScore += weight * 0.5; // "not bad" = slightly positive
        else negScore += weight;
      }
    }

    // Check positive words
    for (const [posWord, weight] of POSITIVE_WORDS) {
      if (word.includes(posWord)) {
        if (isNegated) negScore += weight * 0.5; // "not good" = slightly negative
        else posScore += weight;
      }
    }
  }

  const total = negScore + posScore;
  if (total === 0) return { score: 0, label: 'neutral' };
  const score = (posScore - negScore) / total; // -1 to +1
  if (score < -0.2) return { score: Math.max(-1, score), label: 'negative' };
  if (score > 0.2) return { score: Math.min(1, score), label: 'positive' };
  return { score: 0, label: 'neutral' };
}

function generateSummary(ticket) {
  const desc = ticket.description || '';
  const sentences = desc.split(/[.!?]+/).filter((s) => s.trim().length > 15);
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

  // Overall confidence: weighted average of category + priority confidence
  const overallConfidence =
    (categoryResult.confidence * 0.6 + priorityResult.confidence * 0.4);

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
    overallConfidence: Math.round(overallConfidence * 100) / 100,
    analyzedAt: new Date().toISOString(),
    implemented: true,
  };
}
