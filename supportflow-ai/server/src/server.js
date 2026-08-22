import 'dotenv/config';
import express from 'express';
import cors from 'cors';

import connectDB from './config/database.js';

import { ticketRoutes } from './routes/tickets.js';
import { knowledgeRoutes } from './routes/knowledge.js';
import { analyticsRoutes } from './routes/analytics.js';

import { errorHandler, notFound } from './middleware/errorHandler.js';

const app = express();
const PORT = process.env.PORT || 3001;

// ========================================
// Middleware
// ========================================

app.use(
  cors({
    origin: process.env.CLIENT_URL || 'http://localhost:5173',
    credentials: true,
  })
);

app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// ========================================
// Health Check
// ========================================

app.get('/', (req, res) => {
  res.json({
    success: true,
    message: 'SupportFlow AI API is running 🚀',
    version: '1.0.0',
  });
});

app.get('/api/health', (req, res) => {
  res.json({
    success: true,
    message: 'SupportFlow AI server is healthy',
    database: 'MongoDB',
    timestamp: new Date().toISOString(),
  });
});

// ========================================
// API Routes
// ========================================

app.use('/api/tickets', ticketRoutes);
app.use('/api/knowledge', knowledgeRoutes);
app.use('/api/analytics', analyticsRoutes);

// ========================================
// Error Handling
// ========================================

app.use(notFound);
app.use(errorHandler);

// ========================================
// Start Server
// ========================================

const startServer = async () => {
  try {
    // Connect to MongoDB first
    await connectDB();

    // Start Express only after MongoDB connects
    app.listen(PORT, () => {
      console.log('');
      console.log('========================================');
      console.log('🚀 SupportFlow AI Server');
      console.log('========================================');
      console.log(`📡 Server: http://localhost:${PORT}`);
      console.log(`❤️  Health: http://localhost:${PORT}/api/health`);
      console.log(`🎫 Tickets: http://localhost:${PORT}/api/tickets`);
      console.log(`📚 Knowledge: http://localhost:${PORT}/api/knowledge`);
      console.log(`📊 Analytics: http://localhost:${PORT}/api/analytics`);
      console.log(`🗄️  Database: MongoDB`);
      console.log(`🤖 AI_PROVIDER: ${process.env.AI_PROVIDER || '(unset)'}`);
      console.log('========================================');
      console.log('');
    });
  } catch (error) {
    console.error('❌ Failed to start server:', error.message);
    process.exit(1);
  }
};

startServer();