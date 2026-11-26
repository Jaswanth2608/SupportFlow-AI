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
import { parseAgentOutput as parseGeminiOutput, validateOutput } from './agentOutput.js';

// Gemini retires models over time; override with GEMINI_MODEL when needed.
const DEFAULT_GEMINI_MODEL = 'gemini-3.7-flash';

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
        model: process.env.GEMINI_MODEL || DEFAULT_GEMINI_MODEL,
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
        model: process.env.GEMINI_MODEL || DEFAULT_GEMINI_MODEL,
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
