import mongoose from 'mongoose';

const knowledgeDocumentSchema = new mongoose.Schema(
  {
    title: {
      type: String,
      required: true,
      trim: true,
    },

    content: {
      type: String,
      required: true,
    },

    category: {
      type: String,
      default: 'general',
      index: true,
    },
  },
  {
    timestamps: true,
  }
);

const KnowledgeDocument = mongoose.model(
  'KnowledgeDocument',
  knowledgeDocumentSchema
);

export default KnowledgeDocument;