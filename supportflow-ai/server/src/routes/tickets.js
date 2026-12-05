import { Router } from 'express';
import { getTickets, getTicketById, createTicket, updateTicket, deleteTicket } from '../controllers/ticketController.js';
import { analyzeTicket, getAnalysis } from '../controllers/aiController.js';
import { uploadTicketAttachment } from '../middleware/upload.js';
import {
  addTicketMessage,
  applyRecommendation,
  closeTicket,
  escalateTicket,
  requestInformation,
  resolveTicket,
  startWorking,
  updateTicketStatus,
} from '../controllers/workflowController.js';
import { submitFeedback, getTicketFeedback } from '../controllers/feedbackController.js';
import { requireAgent, requireAuth } from '../middleware/auth.js';
import { rateLimitByUser } from '../middleware/rateLimit.js';

export const ticketRoutes = Router();

ticketRoutes.use(requireAuth);

ticketRoutes.get('/', getTickets);
ticketRoutes.post('/', uploadTicketAttachment, createTicket);
ticketRoutes.get('/:id', getTicketById);
ticketRoutes.put('/:id', updateTicket);
ticketRoutes.delete('/:id', deleteTicket);

ticketRoutes.patch('/:id/status', requireAgent, updateTicketStatus);
ticketRoutes.post('/:id/messages', addTicketMessage);
ticketRoutes.post('/:id/actions/start', requireAgent, startWorking);
ticketRoutes.post('/:id/actions/request-info', requireAgent, requestInformation);
ticketRoutes.post('/:id/actions/resolve', requireAgent, resolveTicket);
ticketRoutes.post('/:id/actions/close', requireAgent, closeTicket);
ticketRoutes.post('/:id/actions/escalate', requireAgent, escalateTicket);
ticketRoutes.post('/:id/actions/apply-recommendation', requireAgent, applyRecommendation);

ticketRoutes.post('/:id/feedback', submitFeedback);
ticketRoutes.get('/:id/feedback', getTicketFeedback);

// AI analysis: 3 analyses per minute per user (prevents Groq abuse)
ticketRoutes.post('/:id/analyze', requireAgent, rateLimitByUser({ windowMs: 60000, max: 3 }), analyzeTicket);
ticketRoutes.get('/:id/analysis', getAnalysis);
