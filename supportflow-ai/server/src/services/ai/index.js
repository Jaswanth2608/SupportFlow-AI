/**
 * AI Service Architecture
 *
 * Modular service boundaries designed for LangGraph workflow integration.
 * Each service is independent and can be composed into agent pipelines.
 *
 * Workflow: Ticket → Analyzer → Knowledge Retrieval → History Retrieval → Decision → Action/Escalation
 */

import { analyzeTicket } from './ticketAnalyzer.js';
import { retrieveKnowledge } from './knowledgeRetriever.js';
import { retrieveTicketHistory } from './ticketHistoryRetriever.js';
import { makeDecision } from './decisionAgent.js';
import { executeAction } from './actionAgent.js';
import { evaluateEscalation } from './escalationAgent.js';
import { investigateWithGemini } from './geminiAgent.js';
import { investigateWithOllama } from './ollamaAgent.js';
import { investigateWithGroq } from './groqAgent.js';
import { resolveAiProvider } from './provider.js';

export {
  analyzeTicket,
  retrieveKnowledge,
  retrieveTicketHistory,
  makeDecision,
  executeAction,
  evaluateEscalation,
  investigateWithGemini,
  investigateWithOllama,
  investigateWithGroq,
  resolveAiProvider,
};

/**
 * Execute the full AI investigation pipeline for a ticket.
 * Returns structured results from each stage.
 *
 * @param {string} ticketId
 * @returns {Object} Investigation results
 */
export async function investigateTicket(ticketId) {
  // Stage 1: Analyze the ticket
  const analysis = await analyzeTicket(ticketId);

  // Stage 2: Retrieve relevant knowledge
  const knowledge = await retrieveKnowledge(analysis);

  // Stage 3: Find similar previous tickets
  const history = await retrieveTicketHistory(ticketId, analysis);

  // Stage 4: Make a decision
  const decision = await makeDecision({ analysis, knowledge, history });

  // Stage 5: Record the recommended action for human approval.
  // Never mutate ticket lifecycle status during analysis.
  let result;
  if (decision.shouldEscalate) {
    const escalation = await evaluateEscalation(ticketId, { ...decision, analysis });
    result = { type: 'escalation', ...escalation };
  } else {
    result = await executeAction(ticketId, decision);
  }

  return { analysis, knowledge, history, decision, result };
}
