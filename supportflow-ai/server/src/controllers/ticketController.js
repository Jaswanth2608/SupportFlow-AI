/**
 * Ticket controller with MongoDB/Mongoose integration
 */

import Ticket from '../models/Ticket.js';
import Feedback from '../models/Feedback.js';
import IdempotencyKey from '../models/IdempotencyKey.js';
import { AppError } from '../middleware/errorHandler.js';
import { transformTicket } from '../utils/transform.js';
import { buildActivity, isAgentRole } from '../utils/workflow.js';
import { actorUserId } from '../utils/assignment.js';
import { safeNotify: safeNotifNotify } from '../services/notifications.js';
import { transformFeedback } from '../controllers/feedbackController.js';
import crypto from 'crypto';
import { applySLATicket } from '../services/sla.js';
import { maybeAutoAssign } from '../services/assignment.js';
import { notifyTicketCreated, safeNotify: safeEmailNotify } from '../services/email.js';

// ── Attachment text extraction ───────────────────────────────────

const MAX_EXTRACTED_TEXT_CHARS = 8000;
const HEAD_CHARS = 6000;
const TAIL_CHARS = 2000;

function truncateText(raw) {
  if (!raw || raw.length <= MAX_EXTRACTED_TEXT_CHARS) return raw;
  const head = raw.slice(0, HEAD_CHARS);
  const tail = raw.slice(-TAIL_CHARS);
  return `${head}\n\n[... text truncated — ${raw.length} total characters extracted ...]\n\n${tail}`;
}

async function extractPdfText(buffer) {
  const pdfParse = (await import('pdf-parse')).default;
  const data = await pdfParse(buffer);
  const raw = (data.text || '').trim();
  if (!raw) return null;
  return truncateText(raw);
}

async function extractImageText(buffer, mimeType) {
  const { createWorker } = await import('tesseract.js');
  const lang = 'eng';

  const worker = await createWorker(lang);
  try {
    const { data } = await worker.recognize(buffer);
    const raw = (data?.text || '').trim();
    if (!raw) return null;
    return truncateText(raw);
  } finally {
    await worker.terminate();
  }
}

function isImage(mimeType) {
  return mimeType === 'image/png' || mimeType === 'image/jpeg';
}

function isPdf(mimeType) {
  return mimeType === 'application/pdf';
}

// ── Controllers ─────────────────────────────────────────────────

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

    if (!isAgentRole(req.user.role)) {
      filter.customer_id = actorUserId(req.user);
    }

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

    if (!isAgentRole(req.user.role) && ticket.customer_id !== actorUserId(req.user)) {
      throw new AppError('Ticket not found', 404);
    }

    const payload = transformTicket(ticket);
    const feedback = await Feedback.findOne({ ticket_id: ticket._id.toString() }).lean();
    payload.feedback = transformFeedback(feedback);
    res.json(payload);
  } catch (err) {
    if (err.name === 'CastError') {
      return next(new AppError('Ticket not found', 404));
    }

    next(err);
  }
}

function hashPayload(payload) {
  return crypto.createHash('sha256').update(JSON.stringify(payload)).digest('hex');
}

export async function createTicket(req, res, next) {
  try {
    const { subject, description, category, priority } = req.body;

    if (!subject || !description) {
      throw new AppError('Subject and description are required', 400);
    }

    const customer_id = req.user._id.toString();
    const customer_name = req.user.name || '';
    const customer_email = req.user.email || '';

    // ── Idempotency protection ──────────────────────────────────
    // Client provides X-Idempotency-Key header for each unique submission attempt.
    // Same key with same payload = return existing ticket.
    // Same key with different payload = reject (409).
    const idempotencyKey = req.headers['x-idempotency-key'];
    const requestPayload = { subject, description, category, priority };
    const payloadHash = hashPayload(requestPayload);

    if (idempotencyKey) {
      // Check if this key was already used by this customer
      const existingKey = await IdempotencyKey.findOne({ key: idempotencyKey, customerId: customer_id }).lean();

      if (existingKey) {
        if (existingKey.payloadHash !== payloadHash) {
          // Same key, different payload - reject
          throw new AppError(
            'Idempotency key already used with a different request payload. Generate a new key for this submission.',
            409,
          );
        }

        // Same key, same payload - return existing ticket
        const existingTicket = await Ticket.findById(existingKey.ticketId).lean();
        if (existingTicket) {
          const payload = transformTicket(existingTicket);
          return res.status(200).json({
            ...payload,
            idempotent: true,
            message: 'Duplicate request - returning existing ticket',
          });
        }
      }
    }

    // ── Handle optional attachment (PDF or image) ────────────────
    let attachment = null;
    let extractedText = null;

    if (req.file) {
      const { mimetype } = req.file;

      if (isPdf(mimetype)) {
        try {
          extractedText = await extractPdfText(req.file.buffer);
        } catch (pdfErr) {
          console.error('[Ticket] PDF text extraction failed:', pdfErr.message);
          throw new AppError(
            'Unable to extract text from the uploaded PDF. The file may be password-protected, image-only, or unsupported.',
            400,
          );
        }

        if (!extractedText) {
          throw new AppError(
            'No readable text could be extracted from the uploaded PDF.',
            400,
          );
        }
      } else if (isImage(mimetype)) {
        try {
          extractedText = await extractImageText(req.file.buffer, mimetype);
        } catch (ocrErr) {
          console.error('[Ticket] Image OCR failed:', ocrErr.message);
          throw new AppError(
            'Unable to extract text from the uploaded image. Please try a clearer screenshot.',
            400,
          );
        }

        if (!extractedText) {
          throw new AppError(
            'No readable text could be extracted from the uploaded image.',
            400,
          );
        }
      } else {
        throw new AppError('Only PDF, PNG, JPG, and JPEG files are allowed', 400);
      }

      attachment = {
        originalName: req.file.originalname,
        mimeType: req.file.mimetype,
        size: req.file.size,
        hasAttachment: true,
        type: isPdf(mimetype) ? 'pdf' : 'image',
        extractedText,
      };
    }

    // ── Create ticket ────────────────────────────────────────────
    const ticket = await Ticket.create({
      subject,
      description,
      category: category || 'general',
      priority: priority || 'medium',
      status: 'open',
      assigned_agent: null,
      assigned_agent_name: '',
      assigned_agent_email: '',
      customer_id,
      customer_name,
      customer_email,
      attachment,
      activity: [
        buildActivity({
          type: 'ticket_created',
          actor: {
            id: customer_id,
            name: customer_name,
            role: req.user.role || 'customer',
          },
          to_status: 'open',
          message: attachment ? `Ticket created with ${attachment.type === 'pdf' ? 'PDF' : 'image'} attachment` : 'Ticket created',
        }),
      ],
    });

    // ── Store idempotency key ────────────────────────────────────
    if (idempotencyKey) {
      try {
        await IdempotencyKey.create({
          key: idempotencyKey,
          customerId: customer_id,
          payloadHash,
          ticketId: ticket._id.toString(),
        });
      } catch (keyErr) {
        // If key already exists (race condition), it's fine - just log
        if (keyErr.code !== 11000) {
          console.error('[Idempotency] Failed to store key:', keyErr.message);
        }
      }
    }

    // ── Apply SLA targets ──────────────────────────────────────
    setImmediate(() => applySLATicket(ticket._id));

    // ── Trigger auto-assignment (after brief delay for manual claims) ────
    maybeAutoAssign(ticket._id);

    // ── Send notifications ──────────────────────────────────────
    safeEmailNotify(() => notifyTicketCreated(ticket));
    // Also keep in-app notification
    safeNotifNotify(() => {
      import('../services/notifications.js').then(m => m.notifyNewTicket(ticket, customer_id));
    });

    // ── Trigger background AI analysis (non-blocking) ───────────
    setImmediate(() => runBackgroundAnalysis(ticket._id));

    res.status(201).json(transformTicket(ticket.toObject()));
  } catch (err) {
    next(err);
  }
}

const PROTECTED_TICKET_FIELDS = [
  'messages',
  'activity',
  'ai_analysis',
  'ai_actions',
  'status',
  'escalation',
  'resolution_note',
  'resolved_at',
  'closed_at',
  'assigned_agent',
  'assigned_agent_name',
  'assigned_agent_email',
  'customer_id',
];

export async function updateTicket(req, res, next) {
  try {
    const updates = { ...req.body };
    for (const field of PROTECTED_TICKET_FIELDS) {
      delete updates[field];
    }

    const ticket = await Ticket.findByIdAndUpdate(
      req.params.id,
      updates,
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

/**
 * Background AI analysis for newly created tickets.
 * Runs asynchronously without blocking the ticket creation response.
 * Handles failures gracefully and prevents duplicate processing.
 */
async function runBackgroundAnalysis(ticketId) {
  try {
    const Ticket = (await import('../models/Ticket.js')).default;
    const { resolveAiProvider } = await import('../services/ai/provider.js');
    const { buildActivity, systemActor } = await import('../utils/workflow.js');

    const ticket = await Ticket.findById(ticketId).lean();
    if (!ticket) return;

    // Skip if already analyzed
    if (ticket.ai_analysis?.implemented) return;

    const resolved = resolveAiProvider();
    if (!resolved) return;

    let investigateFn;
    try {
      if (resolved === 'groq') {
        investigateFn = (await import('../services/ai/groqAgent.js')).investigateWithGroq;
      } else if (resolved === 'gemini') {
        investigateFn = (await import('../services/ai/geminiAgent.js')).investigateWithGemini;
      } else if (resolved === 'ollama') {
        investigateFn = (await import('../services/ai/ollamaAgent.js')).investigateWithOllama;
      }
    } catch (importErr) {
      console.error('[Background AI] Failed to import provider:', importErr.message);
      return;
    }

    if (!investigateFn) return;

    const result = await investigateFn(ticketId);

    // Calculate priority confidence
    const priorityConfidence = Math.min(0.95, (result.priorityConfidence || result.categoryConfidence || 0.5) + 0.05);

    // Store analysis result
    await Ticket.findByIdAndUpdate(ticketId, {
      $set: {
        ai_analysis: {
          summary: result.summary,
          detectedCategory: result.detectedCategory,
          categoryConfidence: result.categoryConfidence,
          detectedPriority: result.detectedPriority,
          priorityConfidence: priorityConfidence,
          sentiment: result.sentiment,
          keywords: result.keywords,
          entities: result.entities,
          overallConfidence: result.overallConfidence,
          analyzedAt: result.analyzedAt,
          implemented: true,
          shouldEscalate: result.escalationRequired,
          recommendedAction: result.decision,
          suggestedResponse: result.suggestedResponse,
          reasoning: result.reasoning,
          knowledge: result.knowledge,
          history: result.history,
          ...(result.groqMeta ? { groq: result.groqMeta } : {}),
          ...(result.geminiMeta ? { gemini: result.geminiMeta } : {}),
          ...(result.ollamaMeta ? { ollama: result.ollamaMeta } : {}),
        },
      },
      $push: {
        activity: buildActivity({
          type: 'ai_analysis_completed',
          actor: systemActor(),
          message: result.decision ? `AI analysis completed (recommended: ${result.decision})` : 'AI analysis completed',
          metadata: {
            provider: resolved,
            model: result.model || null,
          },
        }),
      },
    });
    console.log(`[Background AI] Auto-analysis completed for ticket ${ticketId}`);
  } catch (err) {
    console.error(`[Background AI] Auto-analysis failed for ticket ${ticketId}:`, err.message);
  }
}
