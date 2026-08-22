import { Router } from 'express';
import { getTickets, getTicketById, createTicket, updateTicket, deleteTicket } from '../controllers/ticketController.js';
import { analyzeTicket, getAnalysis } from '../controllers/aiController.js';

export const ticketRoutes = Router();

ticketRoutes.get('/', getTickets);
ticketRoutes.post('/', createTicket);
ticketRoutes.get('/:id', getTicketById);
ticketRoutes.put('/:id', updateTicket);
ticketRoutes.delete('/:id', deleteTicket);

// AI Analysis endpoints
ticketRoutes.post('/:id/analyze', analyzeTicket);
ticketRoutes.get('/:id/analysis', getAnalysis);
