import Feedback from '../models/Feedback.js';
import Ticket from '../models/Ticket.js';
import { AppError } from '../middleware/errorHandler.js';
import { actorUserId } from '../utils/assignment.js';

export function transformFeedback(doc) {
  if (!doc) return null;
  return {
    id: doc._id?.toString?.() ?? doc.id,
    ticket_id: doc.ticket_id,
    customer_id: doc.customer_id,
    rating: doc.rating,
    comment: doc.comment || '',
    created_at: doc.createdAt ?? doc.created_at,
  };
}

export async function submitFeedback(req, res, next) {
  try {
    const userId = actorUserId(req.user);
    const ticket = await Ticket.findById(req.params.id);
    if (!ticket) throw new AppError('Ticket not found', 404);

    if (ticket.customer_id !== userId) {
      throw new AppError('You are not authorized to submit feedback for this ticket.', 403);
    }

    if (ticket.status !== 'resolved' && ticket.status !== 'closed') {
      throw new AppError('Ticket must be resolved before feedback can be submitted.', 400);
    }

    const rating = Number(req.body.rating);
    if (!Number.isInteger(rating) || rating < 1 || rating > 5) {
      throw new AppError('Rating must be an integer from 1 to 5.', 400);
    }
    const comment = String(req.body.comment || '').trim();

    const existing = await Feedback.findOne({ ticket_id: ticket._id.toString() });
    if (existing) {
      throw new AppError('Feedback has already been submitted.', 400);
    }

    const feedback = await Feedback.create({
      ticket_id: ticket._id.toString(),
      customer_id: userId,
      rating,
      comment,
    });

    res.status(201).json(transformFeedback(feedback.toObject()));
  } catch (err) {
    if (err.code === 11000) {
      return next(new AppError('Feedback has already been submitted.', 400));
    }
    if (err.name === 'CastError') return next(new AppError('Ticket not found', 404));
    next(err);
  }
}

export async function getTicketFeedback(req, res, next) {
  try {
    const userId = actorUserId(req.user);
    const ticket = await Ticket.findById(req.params.id).lean();
    if (!ticket) throw new AppError('Ticket not found', 404);

    const isOwner = ticket.customer_id === userId;
    const isStaff = req.user.role === 'agent' || req.user.role === 'admin';
    if (!isOwner && !isStaff) {
      throw new AppError('You are not authorized to view feedback for this ticket.', 403);
    }

    const feedback = await Feedback.findOne({ ticket_id: ticket._id.toString() }).lean();
    res.json({ feedback: transformFeedback(feedback) });
  } catch (err) {
    if (err.name === 'CastError') return next(new AppError('Ticket not found', 404));
    next(err);
  }
}
