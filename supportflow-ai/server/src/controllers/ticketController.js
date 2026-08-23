/**
 * Ticket controller with MongoDB/Mongoose integration
 */

import Ticket from '../models/Ticket.js';
import { AppError } from '../middleware/errorHandler.js';
import { transformTicket } from '../utils/transform.js';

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

    const ticket = await Ticket.create({
      subject,
      description,
      category: category || 'general',
      priority: priority || 'medium',
      customer_id,
      customer_name: customer_name || '',
      customer_email: customer_email || '',
      attachment,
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
