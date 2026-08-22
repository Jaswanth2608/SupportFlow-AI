/**
 * Knowledge base controller with MongoDB/Mongoose integration
 */

import KnowledgeDocument from '../models/KnowledgeDocument.js';
import { AppError } from '../middleware/errorHandler.js';
import { transformKnowledge } from '../utils/transform.js';

export async function getKnowledgeDocuments(req, res, next) {
  try {
    const {
      category,
      search,
      page = 1,
      limit = 20,
    } = req.query;

    const pageNumber = Math.max(Number(page) || 1, 1);
    const limitNumber = Math.min(Math.max(Number(limit) || 20, 1), 100);
    const skip = (pageNumber - 1) * limitNumber;

    const filter = {};

    if (category) {
      filter.category = category;
    }

    if (search) {
      filter.title = {
        $regex: search,
        $options: 'i',
      };
    }

    const [rawDocs, total] = await Promise.all([
      KnowledgeDocument.find(filter)
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limitNumber)
        .lean(),

      KnowledgeDocument.countDocuments(filter),
    ]);

    const documents = rawDocs.map(transformKnowledge);

    res.json({
      documents,
      total,
      page: pageNumber,
      limit: limitNumber,
    });
  } catch (err) {
    next(err);
  }
}

export async function createKnowledgeDocument(req, res, next) {
  try {
    const {
      title,
      content,
      category,
    } = req.body;

    if (!title || !content) {
      throw new AppError('Title and content are required', 400);
    }

    const document = await KnowledgeDocument.create({
      title,
      content,
      category: category || 'general',
    });

    res.status(201).json(transformKnowledge(document.toObject()));
  } catch (err) {
    next(err);
  }
}

export async function getKnowledgeDocumentById(req, res, next) {
  try {
    const document = await KnowledgeDocument.findById(
      req.params.id
    ).lean();

    if (!document) {
      throw new AppError('Document not found', 404);
    }

    res.json(transformKnowledge(document));
  } catch (err) {
    if (err.name === 'CastError') {
      return next(new AppError('Document not found', 404));
    }

    next(err);
  }
}

export async function updateKnowledgeDocument(req, res, next) {
  try {
    const document = await KnowledgeDocument.findByIdAndUpdate(
      req.params.id,
      req.body,
      {
        new: true,
        runValidators: true,
      }
    ).lean();

    if (!document) {
      throw new AppError('Document not found', 404);
    }

    res.json(transformKnowledge(document));
  } catch (err) {
    if (err.name === 'CastError') {
      return next(new AppError('Document not found', 404));
    }

    next(err);
  }
}

export async function deleteKnowledgeDocument(req, res, next) {
  try {
    const document = await KnowledgeDocument.findByIdAndDelete(
      req.params.id
    );

    if (!document) {
      throw new AppError('Document not found', 404);
    }

    res.status(204).end();
  } catch (err) {
    if (err.name === 'CastError') {
      return next(new AppError('Document not found', 404));
    }

    next(err);
  }
}