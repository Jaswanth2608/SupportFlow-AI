/**
 * Shared LLM analysis parsing and validation.
 * Used by Gemini, Ollama, and Groq agents. Behavior matches the original Gemini parser.
 */

// ── Shared Attachment Context ──────────────────────────────────
// Used by all AI providers (Gemini, Groq, Ollama, rules).
// Consistent 8 000-character limit for both PDF and image extracted text.

const MAX_EXTRACTED_CHARS = 8000;
const HEAD_CHARS = 6000;
const TAIL_CHARS = 2000;

/**
 * Build a ready-to-inject string from a ticket's extracted attachment text.
 * Returns an empty string when there is no attachment or no extracted text.
 */
export function extractAttachmentContext(ticket) {
  if (!ticket.attachment?.hasAttachment || !ticket.attachment?.extractedText) return '';

  let text = ticket.attachment.extractedText.trim();
  if (!text) return '';

  if (text.length > MAX_EXTRACTED_CHARS) {
    const head = text.slice(0, HEAD_CHARS);
    const tail = text.slice(-TAIL_CHARS);
    text = `${head}\n\n[...truncated — ${text.length} total characters ...]\n\n${tail}`;
  }

  const label = ticket.attachment.type === 'image'
    ? 'Extracted Content From Attached Image (OCR)'
    : 'Extracted Content From Attached PDF';

  return `${label}:\n${text}`;
}

export function parseAgentOutput(text, ticket) {
  let parsed = null;

  const jsonMatch = text.match(/```(?:json)?\s*\n?([\s\S]*?)\n?```/);
  if (jsonMatch) {
    try {
      parsed = JSON.parse(jsonMatch[1].trim());
    } catch { /* ignore */ }
  }

  if (!parsed) {
    try {
      const start = text.indexOf('{');
      const end = text.lastIndexOf('}');
      if (start !== -1 && end > start) {
        parsed = JSON.parse(text.slice(start, end + 1));
      }
    } catch { /* ignore */ }
  }

  if (!parsed || typeof parsed !== 'object') {
    parsed = extractFromFreeText(text, ticket);
  }

  return {
    summary: parsed.summary || ticket.description?.slice(0, 200) || ticket.subject,
    category: normalizeCategory(parsed.category || ticket.category),
    priority: normalizePriority(parsed.priority || ticket.priority),
    confidence: clamp(parsed.confidence || parsed.overallConfidence || 0.7, 0.1, 0.95),
    sentiment: normalizeSentiment(parsed.sentiment),
    keywords: Array.isArray(parsed.keywords) ? parsed.keywords.slice(0, 10) : extractKeywordsFromText(text),
    intent: parsed.intent || 'general_support',
    decision: parsed.decision || parsed.recommendedAction || 'RESOLVE',
    recommendedResolution: cleanResolution(parsed.recommendedResolution || parsed.resolution || 'Investigate and resolve the issue.'),
    suggestedResponse: parsed.suggestedResponse || 'We\'re reviewing your request and will update you shortly.',
    escalationRequired: Boolean(parsed.escalationRequired || parsed.shouldEscalate),
    reasoning: truncateReasoning(parsed.reasoning || text.slice(0, 500)),
  };
}

function extractFromFreeText(text, ticket) {
  const lower = text.toLowerCase();

  let decision = 'RESOLVE';
  if (lower.includes('refund')) decision = 'REFUND';
  else if (lower.includes('escalat')) decision = 'ESCALATE';
  else if (lower.includes('password') || lower.includes('reset')) decision = 'PASSWORD_RESET';
  else if (lower.includes('cancel')) decision = 'CANCEL_SUBSCRIPTION';
  else if (lower.includes('request_info') || lower.includes('more information')) decision = 'REQUEST_INFO';
  else if (lower.includes('payment') && (lower.includes('update') || lower.includes('declined'))) decision = 'UPDATE_PAYMENT';

  let category = ticket.category || 'general';
  if (lower.includes('billing') || lower.includes('charge') || lower.includes('payment')) category = 'billing';
  else if (lower.includes('technical') || lower.includes('error') || lower.includes('bug')) category = 'technical';
  else if (lower.includes('account') || lower.includes('password') || lower.includes('login')) category = 'account';

  const escalationRequired = lower.includes('escalat') && (lower.includes('should') || lower.includes('recommend'));

  return {
    summary: text.slice(0, 200),
    category,
    priority: ticket.priority || 'medium',
    confidence: 0.7,
    sentiment: { label: 'neutral', score: 0 },
    decision,
    recommendedResolution: extractResolution(text),
    suggestedResponse: extractResponse(text),
    escalationRequired,
    reasoning: text.slice(0, 500),
  };
}

function extractResolution(text) {
  const lines = text.split('\n').filter((l) => l.trim().length > 10);
  for (const line of lines) {
    const lower = line.toLowerCase();
    if (lower.includes('resolution') || lower.includes('recommend') || lower.includes('should')) {
      return line.replace(/^[-:*]\s*/, '').trim().slice(0, 200);
    }
  }
  return 'Investigate and resolve the issue based on gathered evidence.';
}

function extractResponse(text) {
  const lines = text.split('\n').filter((l) => l.trim().length > 10);
  for (const line of lines) {
    const lower = line.toLowerCase();
    if (lower.includes('response') || lower.includes('customer')) {
      return line.replace(/^[-:*]\s*/, '').trim().slice(0, 300);
    }
  }
  return 'We\'re reviewing your request and will update you shortly.';
}

function normalizeCategory(cat) {
  const valid = ['billing', 'technical', 'account', 'feature_request', 'bug_report', 'general'];
  const c = (cat || 'general').toLowerCase().replace(/[\s-]/g, '_');
  return valid.includes(c) ? c : 'general';
}

function normalizePriority(pri) {
  const valid = ['low', 'medium', 'high', 'urgent'];
  const p = (pri || 'medium').toLowerCase();
  return valid.includes(p) ? p : 'medium';
}

function normalizeSentiment(s) {
  if (!s || typeof s !== 'object') return { label: 'neutral', score: 0 };
  const label = ['negative', 'neutral', 'positive'].includes(s.label) ? s.label : 'neutral';
  const score = typeof s.score === 'number' ? clamp(s.score, -1, 1) : 0;
  return { label, score };
}

function cleanResolution(text) {
  if (!text) return 'Investigate and resolve the issue.';
  let clean = text.trim();
  clean = clean.replace(/based on the knowledge base[\s\S]*?\./gi, '');
  clean = clean.replace(/based on.*?document[\s\S]*?\./gi, '');
  clean = clean.replace(/relevance:\s*\d+%\.?\s*/gi, '');
  clean = clean.replace(/notify the customer[\s\S]*?\./gi, '');
  clean = clean.replace(/inform the customer[\s\S]*?\./gi, '');
  clean = clean.replace(/let the customer know[\s\S]*?\./gi, '');
  const sentences = clean.split(/\.\s+/);
  if (sentences.length > 1 && sentences[0].length < 150) {
    clean = sentences[0] + '.';
  }
  return clean.slice(0, 200) || 'Investigate and resolve the issue.';
}

function truncateReasoning(text) {
  if (!text) return '';
  return text.slice(0, 500);
}

function extractKeywordsFromText(text) {
  const stopWords = new Set(['the', 'and', 'for', 'are', 'but', 'not', 'you', 'all', 'can', 'had', 'her', 'was', 'one', 'our', 'out', 'has', 'his', 'how', 'its', 'may', 'new', 'now', 'old', 'see', 'way', 'who', 'did', 'get', 'let', 'say', 'she', 'too', 'use', 'this', 'that', 'with', 'have', 'from', 'they', 'been', 'said', 'each', 'make', 'like', 'long', 'look', 'many', 'some', 'than', 'them', 'then', 'these', 'what', 'when', 'your', 'will', 'would', 'there', 'their', 'which', 'about', 'could', 'other', 'more', 'also']);
  const words = text.toLowerCase().replace(/[^a-z0-9\s]/g, ' ').split(/\s+/).filter((w) => w.length > 3 && !stopWords.has(w));
  const freq = {};
  for (const w of words) freq[w] = (freq[w] || 0) + 1;
  return Object.entries(freq).sort((a, b) => b[1] - a[1]).slice(0, 8).map(([w]) => w);
}

function clamp(val, min, max) {
  return Math.max(min, Math.min(max, val));
}

const REQUIRED_FIELDS = ['summary', 'category', 'priority', 'sentiment', 'confidence', 'decision', 'recommendedResolution', 'suggestedResponse', 'reasoning'];
const VALID_CATEGORIES = ['billing', 'technical', 'account', 'feature_request', 'bug_report', 'general'];
const VALID_PRIORITIES = ['low', 'medium', 'high', 'urgent'];
const VALID_DECISIONS = ['REFUND', 'RESOLVE', 'ESCALATE', 'REQUEST_INFO', 'CANCEL_SUBSCRIPTION', 'UPDATE_PAYMENT', 'PASSWORD_RESET'];

export function validateOutput(parsed) {
  const errors = [];

  for (const field of REQUIRED_FIELDS) {
    if (parsed[field] === undefined || parsed[field] === null || parsed[field] === '') {
      errors.push(`Missing required field: ${field}`);
    }
  }

  if (parsed.category && !VALID_CATEGORIES.includes(parsed.category)) {
    errors.push(`Invalid category: ${parsed.category}. Must be one of: ${VALID_CATEGORIES.join(', ')}`);
  }

  if (parsed.priority && !VALID_PRIORITIES.includes(parsed.priority)) {
    errors.push(`Invalid priority: ${parsed.priority}. Must be one of: ${VALID_PRIORITIES.join(', ')}`);
  }

  if (parsed.decision && !VALID_DECISIONS.includes(parsed.decision)) {
    errors.push(`Invalid decision: ${parsed.decision}. Must be one of: ${VALID_DECISIONS.join(', ')}`);
  }

  if (parsed.confidence !== undefined) {
    const c = Number(parsed.confidence);
    if (isNaN(c) || c < 0 || c > 1) {
      errors.push(`Confidence must be between 0 and 1, got: ${parsed.confidence}`);
    }
  }

  if (parsed.sentiment) {
    if (!parsed.sentiment.label || !['negative', 'neutral', 'positive'].includes(parsed.sentiment.label)) {
      errors.push(`Invalid sentiment label: ${parsed.sentiment?.label}`);
    }
    if (typeof parsed.sentiment.score !== 'number') {
      errors.push(`Sentiment score must be a number`);
    }
  }

  if (parsed.keywords && !Array.isArray(parsed.keywords)) {
    errors.push('Keywords must be an array');
  }

  if (parsed.escalationRequired !== undefined && typeof parsed.escalationRequired !== 'boolean') {
    errors.push('escalationRequired must be a boolean');
  }

  return { valid: errors.length === 0, errors };
}
