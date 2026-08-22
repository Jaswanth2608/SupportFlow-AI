/**
 * Gemini Agentic Agent
 *
 * Real LLM-driven agent that uses Gemini function calling to investigate
 * support tickets. The agent:
 *   1. Receives a ticket
 *   2. Determines intent and decides which tools to call
 *   3. Executes tools server-side
 *   4. Returns tool results to Gemini
 *   5. Gemini decides if more tools are needed
 *   6. Final evaluation produces structured output
 *
 * Investigation states:
 *   RECEIVED → ANALYZING → RETRIEVING_CONTEXT → INVESTIGATING → DECIDING → RECOMMENDING
 */

import { GoogleGenAI } from '@google/genai';
import { toolDeclarations, executeTool } from './tools.js';

// ── Gemini Client ────────────────────────────────────────────────

let genai = null;

function getClient() {
  if (genai) return genai;
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) return null;
  genai = new GoogleGenAI({ apiKey });
  return genai;
}

// ── System Prompt ────────────────────────────────────────────────

const SYSTEM_PROMPT = `You are an expert AI customer support agent for SupportFlow AI.
You analyze support tickets, gather evidence using available tools, and make intelligent support decisions.

## Your Role
- Understand the customer's issue from their ticket
- Decide which tools would help investigate the issue
- Call tools to gather evidence (ticket details, knowledge base, similar tickets, customer history)
- Evaluate all evidence
- Make a final support decision with a structured recommendation

## Tool Usage Guidelines
- Always call get_ticket first to understand the full ticket context
- Call search_knowledge when you need policy/procedure information
- Call find_similar_tickets to see how similar issues were resolved before
- Call get_customer_history if the customer's pattern matters for the decision
- Call update_ticket only if you determine the initial classification was wrong
- You may call multiple tools in parallel when they are independent
- You can call additional tools after seeing previous results if you need more evidence

## Decision Types
- REFUND: Customer is owed money (duplicate charge, overcharge, etc.)
- RESOLVE: Issue can be resolved with available information
- ESCALATE: Requires human agent intervention
- REQUEST_INFO: Need more information from the customer
- CANCEL_SUBSCRIPTION: Customer wants to cancel
- UPDATE_PAYMENT: Customer needs to update payment method
- PASSWORD_RESET: Customer needs password assistance

## Output Requirements
When you have gathered enough evidence, provide your final analysis as structured JSON.

IMPORTANT RULES:
- Recommended Resolution must be ONE concise sentence describing the agent action
  Example: "Verify the charge and process the refund if eligible."
- NEVER include knowledge document titles in the resolution
- NEVER include relevance percentages in the resolution
- NEVER say "Based on the knowledge base" or similar
- NEVER say "notify the customer" or "inform the customer" as part of the resolution
- The resolution is for the SUPPORT AGENT, not the customer

- Suggested Response must be a natural customer-facing message
- Keep reasoning concise — a short summary of your investigation logic`;

// ── Agent State Flow ─────────────────────────────────────────────

const STATES = {
  RECEIVED: 'RECEIVED',
  ANALYZING: 'ANALYZING',
  RETRIEVING_CONTEXT: 'RETRIEVING_CONTEXT',
  INVESTIGATING: 'INVESTIGATING',
  DECIDING: 'DECIDING',
  RECOMMENDING: 'RECOMMENDING',
};

// ── Main Agent Loop ──────────────────────────────────────────────

/**
 * Run the Gemini agentic investigation for a ticket.
 *
 * @param {string} ticketId - MongoDB ticket ID
 * @returns {Object} Structured analysis result matching AIAnalysisPanel expectations
 */
export async function investigateWithGemini(ticketId) {
  const client = getClient();
  if (!client) {
    throw new Error('GEMINI_API_KEY not configured');
  }

  let state = STATES.RECEIVED;
  const toolsUsed = [];

  try {
    // ── Step 1: Get the ticket and prepare initial message ───
    state = STATES.ANALYZING;
    const ticket = await (await import('../../models/Ticket.js')).default.findById(ticketId).lean();
    if (!ticket) throw new Error('Ticket not found');

    const userMessage = `Analyze this support ticket and determine how to handle it.

Ticket ID: ${ticket._id.toString()}
Subject: ${ticket.subject}
Description: ${ticket.description}
Category: ${ticket.category}
Priority: ${ticket.priority}
Status: ${ticket.status}
Customer: ${ticket.customer_name || 'Unknown'}
${ticket.messages?.length > 0 ? `Messages:\n${ticket.messages.map((m) => `${m.sender_role}: ${m.content}`).join('\n')}` : ''}

Start by calling get_ticket to confirm the ticket details, then use other tools as needed to investigate.`;

    // ── Step 2: Run the tool-calling loop ────────────────────
    state = STATES.RETRIEVING_CONTEXT;
    const conversationHistory = [
      { role: 'user', parts: [{ text: userMessage }] },
    ];

    let finalResponse = null;
    let loopCount = 0;
    const MAX_LOOPS = 10;

    while (loopCount < MAX_LOOPS) {
      loopCount++;

      const response = await client.models.generateContent({
        model: 'gemini-3.7-flash',
        contents: conversationHistory,
        config: {
          systemInstruction: SYSTEM_PROMPT,
          tools: [{ functionDeclarations: toolDeclarations }],
          temperature: 0.3,
          maxOutputTokens: 4096,
        },
      });

      const candidate = response.candidates?.[0];
      if (!candidate) break;

      const parts = candidate.content?.parts || [];
      const functionCalls = parts.filter((p) => p.functionCall);
      const textParts = parts.filter((p) => p.text);

      // If no function calls, we have our final response
      if (functionCalls.length === 0) {
        finalResponse = textParts.map((p) => p.text).join('');
        // Add model response to history
        conversationHistory.push({ role: 'model', parts });
        break;
      }

      // Execute function calls and add results to conversation
      state = STATES.INVESTIGATING;
      const functionResults = [];

      for (const fc of functionCalls) {
        const { name, args } = fc.functionCall;
        toolsUsed.push(name);
        const result = await executeTool(name, args || {});
        functionResults.push({
          functionResponse: {
            name,
            response: result,
          },
        });
      }

      // Add model's function call and results to conversation history
      conversationHistory.push({ role: 'model', parts });
      conversationHistory.push({ role: 'user', parts: functionResults });
    }

    if (!finalResponse) {
      // If we hit max loops without a final text response, ask for final output
      conversationHistory.push({
        role: 'user',
        parts: [{ text: 'You have gathered enough evidence. Please provide your final analysis as structured JSON now.' }],
      });

      const finalResp = await client.models.generateContent({
        model: 'gemini-3.7-flash',
        contents: conversationHistory,
        config: {
          systemInstruction: SYSTEM_PROMPT,
          temperature: 0.2,
          maxOutputTokens: 4096,
        },
      });

      finalResponse = finalResp.candidates?.[0]?.content?.parts
        ?.filter((p) => p.text)
        ?.map((p) => p.text)
        ?.join('') || '';
    }

    // ── Step 3: Parse and validate structured output ────────
    state = STATES.DECIDING;
    const parsed = parseGeminiOutput(finalResponse, ticket);
    const validation = validateOutput(parsed);
    if (!validation.valid) {
      console.error(`[GeminiAgent] Output validation failed:`, validation.errors);
      throw new Error(`Gemini output validation failed: ${validation.errors.join('; ')}`);
    }

    // ── Step 4: Build the final result ──────────────────────
    state = STATES.RECOMMENDING;

    // Fetch knowledge and history for the frontend panel display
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
      toolsUsed: [...new Set(toolsUsed)],
      agentState: state,
      knowledge,
      history,
    };
  } catch (err) {
    console.error(`[GeminiAgent] Error in state ${state}:`, err.message);
    throw err;
  }
}

// ── Output Parser ────────────────────────────────────────────────

/**
 * Parse Gemini's text response into structured output.
 * Handles both JSON and free-text responses gracefully.
 */
function parseGeminiOutput(text, ticket) {
  // Try to extract JSON from the response
  let parsed = null;

  // Look for JSON block in markdown code fence
  const jsonMatch = text.match(/```(?:json)?\s*\n?([\s\S]*?)\n?```/);
  if (jsonMatch) {
    try {
      parsed = JSON.parse(jsonMatch[1].trim());
    } catch { /* ignore */ }
  }

  // Try raw JSON
  if (!parsed) {
    try {
      // Find the first { and last }
      const start = text.indexOf('{');
      const end = text.lastIndexOf('}');
      if (start !== -1 && end > start) {
        parsed = JSON.parse(text.slice(start, end + 1));
      }
    } catch { /* ignore */ }
  }

  // If parsing failed, extract from free text
  if (!parsed || typeof parsed !== 'object') {
    parsed = extractFromFreeText(text, ticket);
  }

  // Normalize and validate fields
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

/**
 * Extract structured data from free-text Gemini response.
 */
function extractFromFreeText(text, ticket) {
  const lower = text.toLowerCase();

  // Detect decision
  let decision = 'RESOLVE';
  if (lower.includes('refund')) decision = 'REFUND';
  else if (lower.includes('escalat')) decision = 'ESCALATE';
  else if (lower.includes('password') || lower.includes('reset')) decision = 'PASSWORD_RESET';
  else if (lower.includes('cancel')) decision = 'CANCEL_SUBSCRIPTION';
  else if (lower.includes('request_info') || lower.includes('more information')) decision = 'REQUEST_INFO';
  else if (lower.includes('payment') && (lower.includes('update') || lower.includes('declined'))) decision = 'UPDATE_PAYMENT';

  // Detect category
  let category = ticket.category || 'general';
  if (lower.includes('billing') || lower.includes('charge') || lower.includes('payment')) category = 'billing';
  else if (lower.includes('technical') || lower.includes('error') || lower.includes('bug')) category = 'technical';
  else if (lower.includes('account') || lower.includes('password') || lower.includes('login')) category = 'account';

  // Detect escalation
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
  // Look for resolution-like sentences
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

// ── Normalizers ──────────────────────────────────────────────────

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
  // Remove internal references
  clean = clean.replace(/based on the knowledge base[\s\S]*?\./gi, '');
  clean = clean.replace(/based on.*?document[\s\S]*?\./gi, '');
  clean = clean.replace(/relevance:\s*\d+%\.?\s*/gi, '');
  clean = clean.replace(/notify the customer[\s\S]*?\./gi, '');
  clean = clean.replace(/inform the customer[\s\S]*?\./gi, '');
  clean = clean.replace(/let the customer know[\s\S]*?\./gi, '');
  // Take only the first sentence if it's too long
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

// ── Output Validation ───────────────────────────────────────────

const REQUIRED_FIELDS = ['summary', 'category', 'priority', 'sentiment', 'confidence', 'decision', 'recommendedResolution', 'suggestedResponse', 'reasoning'];
const VALID_CATEGORIES = ['billing', 'technical', 'account', 'feature_request', 'bug_report', 'general'];
const VALID_PRIORITIES = ['low', 'medium', 'high', 'urgent'];
const VALID_DECISIONS = ['REFUND', 'RESOLVE', 'ESCALATE', 'REQUEST_INFO', 'CANCEL_SUBSCRIPTION', 'UPDATE_PAYMENT', 'PASSWORD_RESET'];

function validateOutput(parsed) {
  const errors = [];

  // Check required fields exist and are non-empty
  for (const field of REQUIRED_FIELDS) {
    if (parsed[field] === undefined || parsed[field] === null || parsed[field] === '') {
      errors.push(`Missing required field: ${field}`);
    }
  }

  // Validate category
  if (parsed.category && !VALID_CATEGORIES.includes(parsed.category)) {
    errors.push(`Invalid category: ${parsed.category}. Must be one of: ${VALID_CATEGORIES.join(', ')}`);
  }

  // Validate priority
  if (parsed.priority && !VALID_PRIORITIES.includes(parsed.priority)) {
    errors.push(`Invalid priority: ${parsed.priority}. Must be one of: ${VALID_PRIORITIES.join(', ')}`);
  }

  // Validate decision
  if (parsed.decision && !VALID_DECISIONS.includes(parsed.decision)) {
    errors.push(`Invalid decision: ${parsed.decision}. Must be one of: ${VALID_DECISIONS.join(', ')}`);
  }

  // Validate confidence range
  if (parsed.confidence !== undefined) {
    const c = Number(parsed.confidence);
    if (isNaN(c) || c < 0 || c > 1) {
      errors.push(`Confidence must be between 0 and 1, got: ${parsed.confidence}`);
    }
  }

  // Validate sentiment
  if (parsed.sentiment) {
    if (!parsed.sentiment.label || !['negative', 'neutral', 'positive'].includes(parsed.sentiment.label)) {
      errors.push(`Invalid sentiment label: ${parsed.sentiment?.label}`);
    }
    if (typeof parsed.sentiment.score !== 'number') {
      errors.push(`Sentiment score must be a number`);
    }
  }

  // Validate keywords is an array
  if (parsed.keywords && !Array.isArray(parsed.keywords)) {
    errors.push('Keywords must be an array');
  }

  // Validate escalationRequired is boolean
  if (parsed.escalationRequired !== undefined && typeof parsed.escalationRequired !== 'boolean') {
    errors.push('escalationRequired must be a boolean');
  }

  return { valid: errors.length === 0, errors };
}
