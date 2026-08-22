import { Router } from 'express';
import { getTickets, getTicketById, createTicket, updateTicket, deleteTicket } from '../controllers/ticketController.js';
import { analyzeTicket, getAnalysis } from '../controllers/aiController.js';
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

export const ticketRoutes = Router();

ticketRoutes.get('/', getTickets);
ticketRoutes.post('/', createTicket);
ticketRoutes.get('/:id', getTicketById);
ticketRoutes.put('/:id', updateTicket);
ticketRoutes.delete('/:id', deleteTicket);

ticketRoutes.patch('/:id/status', updateTicketStatus);
ticketRoutes.post('/:id/messages', addTicketMessage);
ticketRoutes.post('/:id/actions/start', startWorking);
ticketRoutes.post('/:id/actions/request-info', requestInformation);
ticketRoutes.post('/:id/actions/resolve', resolveTicket);
ticketRoutes.post('/:id/actions/close', closeTicket);
ticketRoutes.post('/:id/actions/escalate', escalateTicket);
ticketRoutes.post('/:id/actions/apply-recommendation', applyRecommendation);

ticketRoutes.post('/:id/analyze', analyzeTicket);
ticketRoutes.get('/:id/analysis', getAnalysis);
