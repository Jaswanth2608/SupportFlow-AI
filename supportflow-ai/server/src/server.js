import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import cookieParser from 'cookie-parser';

import connectDB from './config/database.js';

import { authRoutes } from './routes/auth.js';
import { ticketRoutes } from './routes/tickets.js';
import { knowledgeRoutes } from './routes/knowledge.js';
import { analyticsRoutes } from './routes/analytics.js';
import { notificationRoutes } from './routes/notifications.js';

import { authMiddleware } from './middleware/auth.js';
import { errorHandler, notFound } from './middleware/errorHandler.js';

const app = express();
const PORT = process.env.PORT || 3001;
const isProd = process.env.NODE_ENV === 'production';

if (isProd) {
  app.set('trust proxy', 1);
}

function allowedClientOrigins() {
  const fromEnv = (process.env.CLIENT_URL || '')
    .split(',')
    .map((s) => s.trim().replace(/\/+$/, ''))
    .filter(Boolean);

  if (!isProd) {
    for (const origin of ['http://localhost:5173', 'http://127.0.0.1:5173']) {
      if (!fromEnv.includes(origin)) fromEnv.push(origin);
    }
    if (fromEnv.length === 0) {
      fromEnv.push('http://localhost:5173');
    }
  }

  return fromEnv;
}

const clientOrigins = allowedClientOrigins();

app.use(
  cors({
    origin(origin, callback) {
      if (!origin) return callback(null, true);
      if (clientOrigins.includes(origin)) return callback(null, true);
      return callback(null, false);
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
app.use('/api/notifications', notificationRoutes);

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
    if (!process.env.MONGODB_URI) {
      throw new Error('MONGODB_URI is not configured in .env');
    }
    if (isProd && clientOrigins.length === 0) {
      throw new Error('CLIENT_URL must be set in production to your frontend origin (comma-separated if multiple)');
    }

    // Connect to MongoDB first
    await connectDB();

    app.listen(PORT, () => {
      console.log('');
      console.log('========================================');
      console.log('🚀 SupportFlow AI Server');
      console.log('========================================');
      console.log(`📡 Port: ${PORT}`);
      console.log(`🌐 CORS origins: ${clientOrigins.join(', ') || '(none)'}`);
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