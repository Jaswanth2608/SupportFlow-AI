/**
 * Gemini Tool Definitions & Implementations
 *
 * Wraps existing SupportFlow services into tools that Gemini can invoke
 * via function calling. Each tool has:
 *   - A Gemini function declaration (for the model to discover)
 *   - An executor function (server-side implementation)
 *
 * Tools never expose internal DB details to the model.
 * The model only sees structured, concise results.
 */

import mongoose from 'mongoose';
import Ticket from '../../models/Ticket.js';
import KnowledgeDocument from '../../models/KnowledgeDocument.js';
import { analyzeTicket as runAnalyzer } from './ticketAnalyzer.js';

// ── Gemini Function Declarations ─────────────────────────────────

export const toolDeclarations = [
  {
    name: 'get_ticket',
    description: 'Retrieve a ticket by its ID. Returns subject, description, status, category, priority, customer info, and messages.',
    parameters: {
      type: 'object',
      properties: {
        ticketId: { type: 'string', description: 'The MongoDB ObjectId of the ticket' },
      },
      required: ['ticketId'],
    },
  },
  {
    name: 'search_knowledge',
    description: 'Search the knowledge base for articles matching a query. Returns the most relevant articles with title, category, and content preview.',
    parameters: {
      type: 'object',
      properties: {
        query: { type: 'string', description: 'Search query describing what to look for' },
        category: { type: 'string', description: 'Optional category filter (billing, technical, account, general, etc.)' },
      },
      required: ['query'],
    },
  },
  {
    name: 'find_similar_tickets',
    description: 'Find previously resolved or closed tickets that are similar to a given ticket. Returns similar tickets with subject, category, status, and resolution summary.',
    parameters: {
      type: 'object',
      properties: {
        ticketId: { type: 'string', description: 'The ticket to find similar cases for' },
        category: { type: 'string', description: 'Optional category to narrow search' },
      },
      required: ['ticketId'],
    },
  },
  {
    name: 'get_customer_history',
    description: 'Get all tickets from the same customer to understand their history and patterns.',
    parameters: {
      type: 'object',
      properties: {
        customerId: { type: 'string', description: 'The customer ID' },
      },
      required: ['customerId'],
    },
  },
  {
    name: 'update_ticket',
    description: 'Update ticket fields such as category, priority, or status. Use this when the agent determines the initial classification was wrong.',
    parameters: {
      type: 'object',
      properties: {
        ticketId: { type: 'string', description: 'The ticket ID to update' },
        category: { type: 'string', description: 'New category if reclassified' },
        priority: { type: 'string', description: 'New priority if reassessed' },
      },
      required: ['ticketId'],
    },
  },
  {
    name: 'analyze_ticket',
    description: 'Run the rule-based ticket analyzer to get NLP classification (category, priority, sentiment, keywords, entities). Use this to get a快速 classification baseline before making your own assessment.',
    parameters: {
      type: 'object',
      properties: {
        ticketId: { type: 'string', description: 'The ticket ID to analyze' },
      },
      required: ['ticketId'],
    },
  },
  {
    name: 'create_escalation',
    description: 'Create an escalation record for a ticket. Use this when the ticket requires human agent intervention. Returns the escalation details.',
    parameters: {
      type: 'object',
      properties: {
        ticketId: { type: 'string', description: 'The ticket ID to escalate' },
        level: { type: 'string', description: 'Escalation level: L1, L2, or L3' },
        reason: { type: 'string', description: 'Brief reason for escalation' },
        assignedTeam: { type: 'string', description: 'Team to escalate to' },
      },
      required: ['ticketId', 'reason'],
    },
  },
];

// ── Tool Executors ───────────────────────────────────────────────

async function getTicket({ ticketId }) {
  try {
    const ticket = await Ticket.findById(ticketId).lean();
    if (!ticket) return { error: 'Ticket not found' };
    return {
      id: ticket._id.toString(),
      subject: ticket.subject,
      description: ticket.description,
      category: ticket.category,
      priority: ticket.priority,
      status: ticket.status,
      customer_id: ticket.customer_id,
      customer_name: ticket.customer_name,
      customer_email: ticket.customer_email,
      messages: (ticket.messages || []).map((m) => ({
        sender: m.sender_role || 'customer',
        name: m.sender_name,
        content: m.content,
      })),
      created_at: ticket.createdAt,
    };
  } catch (err) {
    return { error: `Failed to get ticket: ${err.message}` };
  }
}

async function searchKnowledge({ query, category }) {
  try {
    const filter = {};
    if (category) filter.category = category;

    const docs = await KnowledgeDocument.find(filter).lean();
    if (docs.length === 0) return { documents: [], totalResults: 0 };

    // Simple relevance scoring: title + content keyword overlap with query
    const queryWords = query.toLowerCase().split(/\s+/).filter((w) => w.length > 2);
    const scored = docs.map((doc) => {
      const text = `${doc.title} ${doc.content}`.toLowerCase();
      let hits = 0;
      for (const w of queryWords) {
        if (text.includes(w)) hits++;
      }
      return {
        title: doc.title,
        category: doc.category,
        contentPreview: doc.content.slice(0, 300),
        relevanceScore: queryWords.length > 0 ? hits / queryWords.length : 0,
      };
    })
    .filter((d) => d.relevanceScore > 0.05)
    .sort((a, b) => b.relevanceScore - a.relevanceScore)
    .slice(0, 5);

    return { documents: scored, totalResults: scored.length };
  } catch (err) {
    return { error: `Failed to search knowledge: ${err.message}` };
  }
}

async function findSimilarTickets({ ticketId, category }) {
  try {
    const currentTicket = await Ticket.findById(ticketId).lean();
    if (!currentTicket) return { error: 'Ticket not found' };

    let excludeId;
    try {
      excludeId = new mongoose.Types.ObjectId(ticketId);
    } catch {
      excludeId = ticketId;
    }

    const filter = {
      _id: { $ne: excludeId },
      status: { $in: ['resolved', 'closed'] },
    };
    if (category) filter.category = category;

    const previousTickets = await Ticket.find(filter)
      .sort({ createdAt: -1 })
      .limit(50)
      .lean();

    // Score similarity based on keyword overlap
    const currentText = `${currentTicket.subject} ${currentTicket.description}`.toLowerCase();
    const currentWords = new Set(currentText.split(/\s+/).filter((w) => w.length > 3));

    const scored = previousTickets.map((t) => {
      const prevText = `${t.subject} ${t.description}`.toLowerCase();
      let overlap = 0;
      for (const w of currentWords) {
        if (prevText.includes(w)) overlap++;
      }
      const similarity = currentWords.size > 0 ? overlap / currentWords.size : 0;
      return {
        ticketId: t._id.toString(),
        subject: t.subject,
        category: t.category,
        priority: t.priority,
        status: t.status,
        summary: t.ai_summary || t.description?.slice(0, 150) || '',
        similarity: Math.round(similarity * 100) / 100,
      };
    })
    .filter((t) => t.similarity > 0.08)
    .sort((a, b) => b.similarity - a.similarity)
    .slice(0, 5);

    return { similarTickets: scored, totalResults: scored.length };
  } catch (err) {
    return { error: `Failed to find similar tickets: ${err.message}` };
  }
}

async function getCustomerHistory({ customerId }) {
  try {
    const tickets = await Ticket.find({ customer_id: customerId })
      .sort({ createdAt: -1 })
      .limit(20)
      .lean();

    return {
      tickets: tickets.map((t) => ({
        id: t._id.toString(),
        subject: t.subject,
        category: t.category,
        status: t.status,
        priority: t.priority,
        created_at: t.createdAt,
      })),
      totalTickets: tickets.length,
    };
  } catch (err) {
    return { error: `Failed to get customer history: ${err.message}` };
  }
}

async function updateTicket({ ticketId, category, priority }) {
  try {
    // This tool only RECOMMENDS reclassification — it does not write to the DB.
    // The backend controller validates and applies changes through the proper middleware.
    const ticket = await Ticket.findById(ticketId).lean();
    if (!ticket) return { error: 'Ticket not found' };

    const recommendations = {};
    if (category && category !== ticket.category) {
      recommendations.category = category;
    }
    if (priority && priority !== ticket.priority) {
      recommendations.priority = priority;
    }

    if (Object.keys(recommendations).length === 0) {
      return { currentCategory: ticket.category, currentPriority: ticket.priority, noChangeNeeded: true };
    }

    return {
      ticketId,
      currentCategory: ticket.category,
      currentPriority: ticket.priority,
      recommendedUpdates: recommendations,
      note: 'Changes recommended — backend will validate and apply.',
      updated: false,
    };
  } catch (err) {
    return { error: `Failed to evaluate ticket update: ${err.message}` };
  }
}

async function analyzeTicketTool({ ticketId }) {
  try {
    const result = await runAnalyzer(ticketId);
    return {
      ticketId: result.ticketId,
      category: result.detectedCategory,
      categoryConfidence: result.categoryConfidence,
      priority: result.detectedPriority,
      priorityConfidence: result.priorityConfidence,
      sentiment: result.sentiment,
      keywords: result.keywords,
      entities: result.entities,
      summary: result.summary,
      overallConfidence: result.overallConfidence,
    };
  } catch (err) {
    return { error: `Failed to analyze ticket: ${err.message}` };
  }
}

async function createEscalation({ ticketId, level, reason, assignedTeam }) {
  try {
    const ticket = await Ticket.findById(ticketId).lean();
    if (!ticket) return { error: 'Ticket not found' };

    // This tool only RECOMMENDS an escalation — it does not write to the DB.
    // The backend controller validates routing rules and applies through the proper
    // escalationAgent.js logic before persisting.
    const escalationLevel = level || 'L1';
    const team = assignedTeam || 'General Support';

    return {
      ticketId,
      currentStatus: ticket.status,
      recommendedLevel: escalationLevel,
      recommendedTeam: team,
      reason,
      note: 'Escalation recommended — backend will validate routing and apply.',
      created: false,
    };
  } catch (err) {
    return { error: `Failed to evaluate escalation: ${err.message}` };
  }
}

// ── Tool Registry ────────────────────────────────────────────────

const toolExecutors = {
  get_ticket: getTicket,
  search_knowledge: searchKnowledge,
  find_similar_tickets: findSimilarTickets,
  get_customer_history: getCustomerHistory,
  update_ticket: updateTicket,
  analyze_ticket: analyzeTicketTool,
  create_escalation: createEscalation,
};

/**
 * Execute a tool call from Gemini.
 * @param {string} name - Tool name
 * @param {Object} args - Tool arguments from Gemini
 * @returns {Object} Tool result
 */
export async function executeTool(name, args) {
  const executor = toolExecutors[name];
  if (!executor) {
    return { error: `Unknown tool: ${name}` };
  }
  return await executor(args);
}
