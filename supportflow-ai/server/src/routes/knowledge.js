import { Router } from 'express';
import { getKnowledgeDocuments, createKnowledgeDocument, getKnowledgeDocumentById, updateKnowledgeDocument, deleteKnowledgeDocument } from '../controllers/knowledgeController.js';
import { requireAuth } from '../middleware/auth.js';

export const knowledgeRoutes = Router();

knowledgeRoutes.use(requireAuth);

knowledgeRoutes.get('/', getKnowledgeDocuments);
knowledgeRoutes.post('/', createKnowledgeDocument);
knowledgeRoutes.get('/:id', getKnowledgeDocumentById);
knowledgeRoutes.put('/:id', updateKnowledgeDocument);
knowledgeRoutes.delete('/:id', deleteKnowledgeDocument);
