import mongoose from 'mongoose';

const messageSchema = new mongoose.Schema(
  {
    sender_id: {
      type: String,
      required: true,
    },
    sender_name: {
      type: String,
      default: '',
    },
    sender_role: {
      type: String,
      default: 'customer',
    },
    content: {
      type: String,
      required: true,
    },
  },
  {
    timestamps: true,
    _id: true,
  }
);

const activitySchema = new mongoose.Schema(
  {
    type: {
      type: String,
      required: true,
    },
    actor_id: {
      type: String,
      default: '',
    },
    actor_name: {
      type: String,
      default: '',
    },
    actor_role: {
      type: String,
      default: 'system',
    },
    from_status: {
      type: String,
      default: null,
    },
    to_status: {
      type: String,
      default: null,
    },
    message: {
      type: String,
      default: '',
    },
    metadata: {
      type: mongoose.Schema.Types.Mixed,
      default: {},
    },
  },
  {
    timestamps: true,
    _id: true,
  }
);

const aiActionSchema = new mongoose.Schema(
  {
    action: {
      type: String,
      required: true,
    },
    status: {
      type: String,
      default: 'completed',
    },
    details: {
      type: mongoose.Schema.Types.Mixed,
      default: {},
    },
  },
  {
    timestamps: true,
    _id: true,
  }
);

const ticketSchema = new mongoose.Schema(
  {
    subject: {
      type: String,
      required: true,
      trim: true,
    },

    description: {
      type: String,
      required: true,
    },

    category: {
      type: String,
      default: 'general',
      index: true,
    },

    priority: {
      type: String,
      default: 'medium',
      index: true,
    },

    status: {
      type: String,
      enum: ['open', 'in_progress', 'waiting_for_customer', 'resolved', 'closed', 'escalated'],
      default: 'open',
      index: true,
    },

    customer_id: {
      type: String,
      required: true,
      index: true,
    },

    customer_name: {
      type: String,
      default: '',
    },

    customer_email: {
      type: String,
      default: '',
    },

    assigned_agent: {
      type: String,
      default: null,
    },

    assigned_agent_name: {
      type: String,
      default: '',
    },

    assigned_agent_email: {
      type: String,
      default: '',
    },

    ai_confidence: {
      type: Number,
      default: null,
    },

    ai_summary: {
      type: String,
      default: '',
    },

    ai_resolution: {
      type: String,
      default: '',
    },

    ai_analysis: {
      type: mongoose.Schema.Types.Mixed,
      default: null,
    },

    resolution_note: {
      type: String,
      default: '',
    },

    resolved_at: {
      type: Date,
      default: null,
    },

    closed_at: {
      type: Date,
      default: null,
    },

    escalation: {
      type: mongoose.Schema.Types.Mixed,
      default: null,
    },

    // ── SLA fields ───────────────────────────────────────────────
    sla: {
      // The SLA policy applied to this ticket
      policyId: { type: String, default: null },
      // Response deadline (first agent response)
      responseDueAt: { type: Date, default: null, index: true },
      // Resolution deadline
      resolutionDueAt: { type: Date, default: null, index: true },
      // SLA status tracking
      responseStatus: {
        type: String,
        enum: ['pending', 'met', 'breached', 'na'],
        default: 'pending',
      },
      resolutionStatus: {
        type: String,
        enum: ['pending', 'met', 'breached', 'na'],
        default: 'pending',
      },
      // First response timestamp (for SLA measurement)
      firstResponseAt: { type: Date, default: null },
      // SLA breach notifications sent
      breachAlertsSent: { type: Number, default: 0 },
      // Warning alerts sent (at 80% of SLA)
      warningAlertsSent: { type: Number, default: 0 },
    },

    messages: {
      type: [messageSchema],
      default: [],
    },

    activity: {
      type: [activitySchema],
      default: [],
    },

    ai_actions: {
      type: [aiActionSchema],
      default: [],
    },

    attachment: {
      type: mongoose.Schema.Types.Mixed,
      default: null,
      // { originalName, mimeType, size, hasAttachment, type: 'pdf'|'image', extractedText }
      // extractedText is internal only — never exposed in API responses.
    },
  },
  {
    timestamps: true,
  }
);

const Ticket = mongoose.model('Ticket', ticketSchema);

export default Ticket;