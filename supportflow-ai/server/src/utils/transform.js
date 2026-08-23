import { assignedAgentId } from './assignment.js';

/**
 * Transform a raw MongoDB ticket document into the shape the React frontend expects.
 *
 * MongoDB / Mongoose returns:  _id, createdAt, customer_name, assigned_agent_name, messages[].sender_role, messages[].content
 * Frontend expects:           id, created_at, profiles.name, assigned_agent_profile.name, messages[].sender_type, messages[].message
 */

export function transformTicket(doc) {
  if (!doc) return null;

  const id = doc._id?.toString?.() ?? doc._id;
  const agentId = assignedAgentId(doc);
  const agentName = agentId ? (doc.assigned_agent_name || '') : '';
  const agentEmail = agentId ? (doc.assigned_agent_email || '') : '';

  return {
    id,
    subject: doc.subject,
    description: doc.description,
    category: doc.category,
    priority: doc.priority,
    status: doc.status,
    customer_id: doc.customer_id,
    customer_name: doc.customer_name,
    customer_email: doc.customer_email,
    assigned_agent: agentId,
    assigned_agent_name: agentName,
    assigned_agent_email: agentEmail,

    ai_confidence: doc.ai_confidence ?? null,
    ai_summary: doc.ai_summary ?? '',
    ai_resolution: doc.ai_resolution ?? '',
    ai_analysis: doc.ai_analysis ?? null,
    resolution_note: doc.resolution_note ?? '',
    resolved_at: doc.resolved_at ?? null,
    closed_at: doc.closed_at ?? null,
    escalation: doc.escalation ?? null,
    created_at: doc.createdAt ?? doc.created_at,
    updated_at: doc.updatedAt ?? doc.updated_at,

    profiles: doc.customer_name
      ? { name: doc.customer_name, email: doc.customer_email ?? '' }
      : null,
    assigned_agent_profile: agentId
      ? { name: agentName || 'Agent', email: agentEmail }
      : null,

    attachment: doc.attachment ? {
      originalName: doc.attachment.originalName,
      mimeType: doc.attachment.mimeType,
      size: doc.attachment.size,
      hasAttachment: doc.attachment.hasAttachment,
      type: doc.attachment.type || null,
      // extractedText is deliberately omitted — server-side only, used by AI agents
    } : null,

    messages: (doc.messages ?? []).map(transformMessage),
    activity: (doc.activity ?? []).map(transformActivity),
    ai_actions: doc.ai_actions ?? [],
  };
}

function transformActivity(item) {
  return {
    id: item._id?.toString?.() ?? item.id,
    type: item.type,
    actor_id: item.actor_id,
    actor_name: item.actor_name,
    actor_role: item.actor_role,
    from_status: item.from_status ?? null,
    to_status: item.to_status ?? null,
    message: item.message ?? '',
    metadata: item.metadata ?? {},
    created_at: item.createdAt ?? item.created_at,
  };
}

function transformMessage(msg) {
  return {
    id: msg._id?.toString?.() ?? msg.id,
    sender_id: msg.sender_id,
    sender_type: msg.sender_role ?? msg.sender_type ?? 'customer',
    sender_name: msg.sender_name,
    message: msg.content ?? msg.message ?? '',
    created_at: msg.createdAt ?? msg.created_at,
  };
}

export function transformKnowledge(doc) {
  if (!doc) return null;

  return {
    id: doc._id?.toString?.() ?? doc._id,
    title: doc.title,
    content: doc.content,
    category: doc.category,
    created_at: doc.createdAt ?? doc.created_at,
    updated_at: doc.updatedAt ?? doc.updated_at,
  };
}
