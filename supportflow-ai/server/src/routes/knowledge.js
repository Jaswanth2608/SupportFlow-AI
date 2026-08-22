import { Router } from 'express';
import { getKnowledgeDocuments, createKnowledgeDocument, getKnowledgeDocumentById, updateKnowledgeDocument, deleteKnowledgeDocument } from '../controllers/knowledgeController.js';

export const knowledgeRoutes = Router();

knowledgeRoutes.get('/', getKnowledgeDocuments);
knowledgeRoutes.post('/', createKnowledgeDocument);
knowledgeRoutes.get('/:id', getKnowledgeDocumentById);
knowledgeRoutes.put('/:id', updateKnowledgeDocument);
knowledgeRoutes.delete('/:id', deleteKnowledgeDocument);
