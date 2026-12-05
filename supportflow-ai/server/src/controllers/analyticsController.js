import Ticket from '../models/Ticket.js';
import Feedback from '../models/Feedback.js';
import User from '../models/User.js';
import { isAgentRole } from '../utils/workflow.js';
import { actorUserId, assignedAgentId, isValidUserId } from '../utils/assignment.js';
import { getSLAMetrics } from '../services/sla.js';

function formatDuration(ms) {
  if (!Number.isFinite(ms) || ms < 0) return null;
  const totalMinutes = Math.round(ms / 60000);
  if (totalMinutes < 1) return '<1m';
  const hours = Math.floor(totalMinutes / 60);
  const minutes = totalMinutes % 60;
  if (hours === 0) return `${minutes}m`;
  if (minutes === 0) return `${hours}h`;
  return `${hours}h ${minutes}m`;
}

function ticketScope(user) {
  if (isAgentRole(user.role)) return {};
  return { customer_id: actorUserId(user) };
}

function countsFromGroup(rows, key = '_id') {
  const out = {};
  for (const row of rows) {
    const label = row[key] || 'unknown';
    out[label] = row.count;
  }
  return out;
}

export async function getAnalytics(req, res, next) {
  try {
    const scope = ticketScope(req.user);
    const staff = isAgentRole(req.user.role);

    const [
      totalTickets,
      openTickets,
      inProgressTickets,
      resolvedOnly,
      closedTickets,
      waitingTickets,
      escalatedTickets,
      categoryResults,
      priorityResults,
      resolvedDocs,
      sentimentResults,
      aiCategoryResults,
    ] = await Promise.all([
      Ticket.countDocuments(scope),
      Ticket.countDocuments({ ...scope, status: 'open' }),
      Ticket.countDocuments({ ...scope, status: 'in_progress' }),
      Ticket.countDocuments({ ...scope, status: 'resolved' }),
      Ticket.countDocuments({ ...scope, status: 'closed' }),
      Ticket.countDocuments({ ...scope, status: 'waiting_for_customer' }),
      Ticket.countDocuments({ ...scope, status: 'escalated' }),
      Ticket.aggregate([{ $match: scope }, { $group: { _id: '$category', count: { $sum: 1 } } }]),
      Ticket.aggregate([{ $match: scope }, { $group: { _id: '$priority', count: { $sum: 1 } } }]),
      Ticket.find({
        ...scope,
        status: { $in: ['resolved', 'closed'] },
        resolved_at: { $ne: null },
      }).select('createdAt resolved_at assigned_agent assigned_agent_name').lean(),
      Ticket.aggregate([
        { $match: { ...scope, 'ai_analysis.sentiment.label': { $exists: true, $ne: null } } },
        { $group: { _id: '$ai_analysis.sentiment.label', count: { $sum: 1 } } },
      ]),
      Ticket.aggregate([
        { $match: { ...scope, 'ai_analysis.detectedCategory': { $exists: true, $ne: null } } },
        { $group: { _id: '$ai_analysis.detectedCategory', count: { $sum: 1 } } },
      ]),
    ]);

    const resolvedTickets = resolvedOnly + closedTickets;
    const resolutionRate = totalTickets > 0
      ? Number(((resolvedTickets / totalTickets) * 100).toFixed(1))
      : 0;

    const durations = resolvedDocs
      .map((t) => {
        const start = t.createdAt ? new Date(t.createdAt).getTime() : NaN;
        const end = t.resolved_at ? new Date(t.resolved_at).getTime() : NaN;
        if (!Number.isFinite(start) || !Number.isFinite(end) || end < start) return null;
        return { ms: end - start, agentId: assignedAgentId(t), agentName: t.assigned_agent_name };
      })
      .filter(Boolean);

    const avgMs = durations.length
      ? durations.reduce((sum, d) => sum + d.ms, 0) / durations.length
      : null;

    const feedbackFilter = staff
      ? {}
      : { customer_id: actorUserId(req.user) };
    const feedbackDocs = await Feedback.find(feedbackFilter).select('rating ticket_id').lean();
    const feedbackCount = feedbackDocs.length;
    const avgRating = feedbackCount
      ? Number((feedbackDocs.reduce((s, f) => s + f.rating, 0) / feedbackCount).toFixed(1))
      : null;
    const ratingDistribution = { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 };
    for (const f of feedbackDocs) {
      if (ratingDistribution[f.rating] != null) ratingDistribution[f.rating] += 1;
    }

    let agentWorkload = [];
    let slaMetrics = { response: { met: 0, breached: 0, pending: 0 }, resolution: { met: 0, breached: 0, pending: 0 } };
    if (staff) {
      const openStatuses = ['open', 'in_progress', 'waiting_for_customer', 'escalated'];
      const assigned = await Ticket.aggregate([
        { $match: { assigned_agent: { $nin: [null, ''] } } },
        {
          $group: {
            _id: '$assigned_agent',
            name: { $first: '$assigned_agent_name' },
            total: { $sum: 1 },
            open: {
              $sum: { $cond: [{ $in: ['$status', openStatuses] }, 1, 0] },
            },
            resolved: {
              $sum: { $cond: [{ $in: ['$status', ['resolved', 'closed']] }, 1, 0] },
            },
          },
        },
      ]);

      const validAgents = assigned.filter((row) => isValidUserId(row._id));
      const users = await User.find({ _id: { $in: validAgents.map((a) => a._id) } })
        .select('_id name')
        .lean();
      const nameById = Object.fromEntries(users.map((u) => [u._id.toString(), u.name]));

      const durationByAgent = {};
      for (const d of durations) {
        if (!d.agentId) continue;
        if (!durationByAgent[d.agentId]) durationByAgent[d.agentId] = [];
        durationByAgent[d.agentId].push(d.ms);
      }

      agentWorkload = validAgents.map((row) => {
        const id = String(row._id);
        const times = durationByAgent[id] || [];
        const avg = times.length ? times.reduce((a, b) => a + b, 0) / times.length : null;
        return {
          agentId: id,
          name: nameById[id] || row.name || 'Agent',
          assigned: row.total,
          open: row.open,
          resolved: row.resolved,
          averageResolutionTime: formatDuration(avg),
        };
      });

      // Get SLA metrics for agents
      slaMetrics = await getSLAMetrics();
    }

    res.json({
      totalTickets,
      openTickets,
      inProgressTickets,
      waitingTickets,
      resolvedTickets,
      closedTickets,
      escalatedTickets,
      resolutionRate,
      averageResolutionTime: formatDuration(avgMs),
      averageResolutionTimeMs: avgMs,
      resolvedWithTiming: durations.length,
      byCategory: countsFromGroup(categoryResults),
      byPriority: countsFromGroup(priorityResults),
      bySentiment: countsFromGroup(sentimentResults),
      byAiCategory: countsFromGroup(aiCategoryResults),
      satisfaction: {
        averageRating: avgRating,
        totalResponses: feedbackCount,
        distribution: ratingDistribution,
      },
      agentWorkload,
      sla: {
        response: slaMetrics.response,
        resolution: slaMetrics.resolution,
        responseRate: slaMetrics.response.met + slaMetrics.response.breached > 0
          ? Math.round((slaMetrics.response.met / (slaMetrics.response.met + slaMetrics.response.breached)) * 100)
          : 0,
        resolutionRate: slaMetrics.resolution.met + slaMetrics.resolution.breached > 0
          ? Math.round((slaMetrics.resolution.met / (slaMetrics.resolution.met + slaMetrics.resolution.breached)) * 100)
          : 0,
      },
    });
  } catch (err) {
    next(err);
  }
}
