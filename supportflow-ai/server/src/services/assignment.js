/**
 * Automatic Agent Assignment Service
 *
 * Assigns tickets to agents based on workload balancing.
 * Preserves manual claim functionality.
 */

import User from '../models/User.js';
import Ticket from '../models/Ticket.js';

/**
 * Get available agents for a given category.
 * Filters by role (agent/admin) and excludes those who need role selection.
 */
export async function getAvailableAgents(category = null) {
  const filter = {
    role: { $in: ['agent', 'admin'] },
    needsRoleSelection: { $ne: true },
  };

  // If category provided, we could filter by expertise later
  // For now, return all available agents
  return User.find(filter).select('_id name email').lean();
}

/**
 * Get current workload for each agent.
 * Returns open tickets count per agent.
 */
export async function getAgentWorkloads() {
  const openStatuses = ['open', 'in_progress', 'waiting_for_customer', 'escalated'];

  const workloads = await Ticket.aggregate([
    {
      $match: {
        assigned_agent: { $nin: [null, ''] },
        status: { $in: openStatuses },
      },
    },
    {
      $group: {
        _id: '$assigned_agent',
        openTickets: { $sum: 1 },
      },
    },
  ]);

  const agents = await User.find({
    role: { $in: ['agent', 'admin'] },
    needsRoleSelection: { $ne: true },
  }).select('_id name email').lean();

  const agentMap = new Map(agents.map(a => [a._id.toString(), a]));

  return workloads
    .map(w => {
      const agent = agentMap.get(w._id);
      return agent ? { ...agent, openTickets: w.openTickets } : null;
    })
    .filter(Boolean);
}

/**
 * Find the least busy agent.
 * Optionally filter by category expertise.
 */
export async function findLeastBusyAgent(category = null) {
  const workloads = await getAgentWorkloads();

  if (workloads.length === 0) return null;

  // Sort by open tickets ascending (least busy first)
  workloads.sort((a, b) => a.openTickets - b.openTickets);

  return workloads[0];
}

/**
 * Auto-assign a ticket to the least busy agent.
 * Only assigns if ticket is unassigned and in 'open' status.
 * Returns the assigned agent or null if no assignment made.
 */
export async function autoAssignTicket(ticketId) {
  const ticket = await Ticket.findById(ticketId).lean();
  if (!ticket) return null;

  // Only auto-assign unassigned open tickets
  if (ticket.assigned_agent || ticket.status !== 'open') {
    return null;
  }

  const agent = await findLeastBusyAgent(ticket.category);
  if (!agent) return null;

  // Assign the ticket
  const updated = await Ticket.findByIdAndUpdate(
    ticketId,
    {
      $set: {
        assigned_agent: agent._id.toString(),
        assigned_agent_name: agent.name,
        assigned_agent_email: agent.email,
        status: 'in_progress',
      },
      $push: {
        activity: {
          type: 'auto_assigned',
          actor_id: agent._id.toString(),
          actor_name: agent.name || 'System',
          actor_role: 'system',
          message: `Automatically assigned to ${agent.name} (least busy agent)`,
          metadata: { category: ticket.category },
        },
      },
    },
    { new: true }
  );

  return updated ? agent : null;
}

/**
 * Check if auto-assignment should trigger for a ticket.
 * Called after ticket creation or when ticket becomes unassigned.
 */
export async function maybeAutoAssign(ticketId) {
  // Wait a moment for any manual claims, then auto-assign
  setTimeout(async () => {
    await autoAssignTicket(ticketId);
  }, 5000); // 5 second delay to allow manual claiming
}

/**
 * Manually assign ticket to specific agent.
 * Used by agents/admins for manual override.
 */
export async function assignToAgent(ticketId, agentId, assignedBy) {
  const agent = await User.findById(agentId).lean();
  if (!agent || !['agent', 'admin'].includes(agent.role)) {
    throw new Error('Invalid agent');
  }

  const ticket = await Ticket.findById(ticketId);
  if (!ticket) throw new Error('Ticket not found');

  const previousAgent = ticket.assigned_agent;
  ticket.assigned_agent = agent._id.toString();
  ticket.assigned_agent_name = agent.name;
  ticket.assigned_agent_email = agent.email;

  if (ticket.status === 'open') {
    ticket.status = 'in_progress';
  }

  ticket.activity.push({
    type: 'assigned',
    actor_id: assignedBy._id?.toString() || assignedBy.id,
    actor_name: assignedBy.name || 'System',
    actor_role: assignedBy.role || 'system',
    from_status: ticket.status,
    to_status: ticket.status,
    message: `Manually assigned to ${agent.name}`,
    metadata: { previousAgent, category: ticket.category },
  });

  await ticket.save();
  return ticket;
}

/**
 * Unassign a ticket (return to pool).
 */
export async function unassignTicket(ticketId, unassignedBy) {
  const ticket = await Ticket.findById(ticketId);
  if (!ticket) throw new Error('Ticket not found');

  const previousAgent = ticket.assigned_agent;
  ticket.assigned_agent = null;
  ticket.assigned_agent_name = '';
  ticket.assigned_agent_email = '';

  if (ticket.status === 'in_progress') {
    ticket.status = 'open';
  }

  ticket.activity.push({
    type: 'unassigned',
    actor_id: unassignedBy._id?.toString() || unassignedBy.id,
    actor_name: unassignedBy.name || 'System',
    actor_role: unassignedBy.role || 'system',
    message: `Unassigned from previous agent`,
    metadata: { previousAgent },
  });

  await ticket.save();

  // Trigger auto-reassignment
  maybeAutoAssign(ticketId);

  return ticket;
}

export default {
  getAvailableAgents,
  getAgentWorkloads,
  findLeastBusyAgent,
  autoAssignTicket,
  maybeAutoAssign,
  assignToAgent,
  unassignTicket,
};