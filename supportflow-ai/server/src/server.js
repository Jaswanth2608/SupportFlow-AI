import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import cookieParser from 'cookie-parser';

import connectDB from './config/database.js';

import { authRoutes } from './routes/auth.js';
import { ticketRoutes } from './routes/tickets.js';
import { knowledgeRoutes } from './routes/knowledge.js';
import { analyticsRoutes } from './routes/analytics.js';

import { authMiddleware } from './middleware/auth.js';
import { errorHandler, notFound } from './middleware/errorHandler.js';

const app = express();
const PORT = process.env.PORT || 3001;

// ========================================
// Middleware
// ========================================

const clientOrigins = (process.env.CLIENT_URL || 'http://localhost:5173')
  .split(',')
  .map((s) => s.trim())
  .filter(Boolean);
if (!clientOrigins.includes('http://localhost:5173')) {
  clientOrigins.push('http://localhost:5173');
}
if (!clientOrigins.includes('http://127.0.0.1:5173')) {
  clientOrigins.push('http://127.0.0.1:5173');
}

app.use(
  cors({
    origin(origin, callback) {
      if (!origin || clientOrigins.includes(origin)) {
        return callback(null, true);
      }
      return callback(new Error(`CORS blocked for origin ${origin}`));
    },
    credentials: true,
  })
);

app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use(cookieParser());
app.use(authMiddleware);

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

app.use('/api/auth', authRoutes);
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
    if (!process.env.JWT_SECRET) {
      throw new Error('JWT_SECRET is not configured in .env');
    }

    // Connect to MongoDB first
    await connectDB();

    // Start Express only after MongoDB connects
    app.listen(PORT, () => {
      console.log('');
      console.log('========================================');
      console.log('🚀 SupportFlow AI Server');
      console.log('========================================');
      console.log(`📡 Server: http://localhost:${PORT}`);
      console.log(`🔐 Auth: http://localhost:${PORT}/api/auth`);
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