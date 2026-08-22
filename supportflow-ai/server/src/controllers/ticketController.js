/**
 * Ticket controller with MongoDB/Mongoose integration
 */

import Ticket from '../models/Ticket.js';
import { AppError } from '../middleware/errorHandler.js';
import { transformTicket } from '../utils/transform.js';

export async function getTickets(req, res, next) {
  try {
    const {
      status,
      category,
      priority,
      search,
      page = 1,
      limit = 20,
    } = req.query;

    const pageNumber = Math.max(Number(page) || 1, 1);
    const limitNumber = Math.min(Math.max(Number(limit) || 20, 1), 100);
    const skip = (pageNumber - 1) * limitNumber;

    const filter = {};

    if (status) filter.status = status;
    if (category) filter.category = category;
    if (priority) filter.priority = priority;

    if (search) {
      filter.subject = {
        $regex: search,
        $options: 'i',
      };
    }

    const [rawTickets, total] = await Promise.all([
      Ticket.find(filter)
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limitNumber)
        .lean(),

      Ticket.countDocuments(filter),
    ]);

    const tickets = rawTickets.map(transformTicket);

    res.json({
      tickets,
      total,
      page: pageNumber,
      limit: limitNumber,
    });
  } catch (err) {
    next(err);
  }
}

export async function getTicketById(req, res, next) {
  try {
    const ticket = await Ticket.findById(req.params.id).lean();

    if (!ticket) {
      throw new AppError('Ticket not found', 404);
    }

    res.json(transformTicket(ticket));
  } catch (err) {
    if (err.name === 'CastError') {
      return next(new AppError('Ticket not found', 404));
    }

    next(err);
  }
}

export async function createTicket(req, res, next) {
  try {
    const {
      subject,
      description,
      category,
      priority,
      customer_id,
      customer_name,
      customer_email,
    } = req.body;

    if (!subject || !description || !customer_id) {
      throw new AppError(
        'Subject, description, and customer_id are required',
        400
      );
    }

    const ticket = await Ticket.create({
      subject,
      description,
      category: category || 'general',
      priority: priority || 'medium',
      customer_id,
      customer_name: customer_name || '',
      customer_email: customer_email || '',
    });

    res.status(201).json(transformTicket(ticket.toObject()));
  } catch (err) {
    next(err);
  }
}

export async function updateTicket(req, res, next) {
  try {
    const ticket = await Ticket.findByIdAndUpdate(
      req.params.id,
      req.body,
      {
        new: true,
        runValidators: true,
      }
    ).lean();

    if (!ticket) {
      throw new AppError('Ticket not found', 404);
    }

    res.json(transformTicket(ticket));
  } catch (err) {
    if (err.name === 'CastError') {
      return next(new AppError('Ticket not found', 404));
    }

    next(err);
  }
}

export async function deleteTicket(req, res, next) {
  try {
    const ticket = await Ticket.findByIdAndDelete(req.params.id);

    if (!ticket) {
      throw new AppError('Ticket not found', 404);
    }

    res.status(204).end();
  } catch (err) {
    if (err.name === 'CastError') {
      return next(new AppError('Ticket not found', 404));
    }

    next(err);
  }
}