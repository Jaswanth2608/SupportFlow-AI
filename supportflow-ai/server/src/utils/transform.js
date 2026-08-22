/**
 * Transform a raw MongoDB ticket document into the shape the React frontend expects.
 *
 * MongoDB / Mongoose returns:  _id, createdAt, customer_name, assigned_agent_name, messages[].sender_role, messages[].content
 * Frontend expects:           id, created_at, profiles.name, assigned_agent_profile.name, messages[].sender_type, messages[].message
 */

export function transformTicket(doc) {
  if (!doc) return null;

  const id = doc._id?.toString?.() ?? doc._id;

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
    assigned_agent: doc.assigned_agent,
    assigned_agent_name: doc.assigned_agent_name,
    assigned_agent_email: doc.assigned_agent_email,

    // Flat fields the frontend reads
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

    // Nested shapes the frontend reads
    profiles: doc.customer_name
      ? { name: doc.customer_name, email: doc.customer_email ?? '' }
      : null,
    assigned_agent_profile: doc.assigned_agent_name
      ? { name: doc.assigned_agent_name, email: doc.assigned_agent_email ?? '' }
      : null,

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
