const OBJECT_ID_RE = /^[a-fA-F0-9]{24}$/;

export function ticketAssignment(ticket, userId) {
  const id = ticket?.assigned_agent;
  const valid = typeof id === 'string' && OBJECT_ID_RE.test(id);
  if (!valid) {
    return { state: 'unassigned', label: 'Unassigned', agentName: null };
  }
  const name = ticket.assigned_agent_profile?.name || ticket.assigned_agent_name || 'Agent';
  if (userId && id === userId) {
    return { state: 'mine', label: 'Assigned to you', agentName: name };
  }
  return { state: 'other', label: `Assigned to ${name}`, agentName: name };
}
