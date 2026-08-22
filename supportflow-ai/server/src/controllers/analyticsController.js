/**
 * Analytics controller with MongoDB/Mongoose integration
 */

import Ticket from '../models/Ticket.js';

export async function getAnalytics(req, res, next) {
  try {
    const [
      totalTickets,
      resolvedTickets,
      openTickets,
      escalatedTickets,
      categoryResults,
      priorityResults,
    ] = await Promise.all([
      Ticket.countDocuments(),

      Ticket.countDocuments({
        status: {
          $in: ['resolved', 'closed'],
        },
      }),

      Ticket.countDocuments({
        status: 'open',
      }),

      Ticket.countDocuments({
        status: 'escalated',
      }),

      Ticket.aggregate([
        {
          $group: {
            _id: '$category',
            count: {
              $sum: 1,
            },
          },
        },
      ]),

      Ticket.aggregate([
        {
          $group: {
            _id: '$priority',
            count: {
              $sum: 1,
            },
          },
        },
      ]),
    ]);

    const byCategory = {};

    for (const item of categoryResults) {
      byCategory[item._id || 'general'] = item.count;
    }

    const byPriority = {};

    for (const item of priorityResults) {
      byPriority[item._id || 'medium'] = item.count;
    }

    const resolutionRate =
      totalTickets > 0
        ? ((resolvedTickets / totalTickets) * 100).toFixed(1)
        : 0;

    res.json({
      totalTickets,
      openTickets,
      resolvedTickets,
      escalatedTickets,
      resolutionRate,
      aiResolutionRate: 0,
      averageResolutionTime: 'N/A',
      byCategory,
      byPriority,
    });
  } catch (err) {
    next(err);
  }
}