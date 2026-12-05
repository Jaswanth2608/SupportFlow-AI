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
import { startSLAMonitor, stopSLAMonitor } from './services/slaMonitor.js';

const app = express();
const PORT = process.env.PORT || 5000;
const isProd = process.env.NODE_ENV === 'production';
const PRODUCTION_FRONTEND_ORIGIN = 'https://supportflow-ai-5c7t.onrender.com';

if (isProd) {
  app.set('trust proxy', 1);
}

function allowedClientOrigins() {
  const fromEnv = (process.env.CLIENT_URL || '')
    .split(',')
    .map((s) => s.trim().replace(/\/+$/, ''))
    .filter(Boolean);

  const extras = isProd
    ? [PRODUCTION_FRONTEND_ORIGIN]
    : ['http://localhost:5173', 'http://127.0.0.1:5173'];

  for (const origin of extras) {
    if (!fromEnv.includes(origin)) fromEnv.push(origin);
  }

  return fromEnv;
}

const clientOrigins = allowedClientOrigins();

app.use(
  cors({
    origin(origin, callback) {
      if (!origin) return callback(null, true);
      if (clientOrigins.includes(origin)) return callback(null, true);
      console.warn(`CORS blocked origin: ${origin}`);
      return callback(null, false);
    },
    credentials: true,
    methods: ['GET', 'HEAD', 'PUT', 'PATCH', 'POST', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization'],
    optionsSuccessStatus: 204,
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

app.get(['/health', '/api/health'], (req, res) => {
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
    if (isProd && !(process.env.CLIENT_URL || '').trim()) {
      console.warn('CLIENT_URL is unset; allowing the known Render frontend origin. Set CLIENT_URL in production.');
    }

    // Connect to MongoDB first
    await connectDB();

    // Start SLA monitor (5 minute interval)
    startSLAMonitor(5 * 60 * 1000);

    // Graceful shutdown
    const shutdown = async (signal) => {
      console.log(`\n[Server] Received ${signal}, shutting down gracefully...`);
      stopSLAMonitor();
      process.exit(0);
    };
    process.on('SIGTERM', () => shutdown('SIGTERM'));
    process.on('SIGINT', () => shutdown('SIGINT'));

    app.listen(PORT, () => {
      console.log('');
      console.log('========================================');
      console.log('🚀 SupportFlow AI Server');
      console.log('========================================');
      console.log(`📡 Port: ${PORT}`);
      console.log(`🌐 CORS origins: ${clientOrigins.join(', ') || '(none)'}`);
      console.log(`🤖 AI_PROVIDER: ${process.env.AI_PROVIDER || '(unset)'}`);
      console.log(`⏰ SLA Monitor: Active (5 min interval)`);
      console.log('========================================');
      console.log('');
    });
  } catch (error) {
    console.error('❌ Failed to start server:', error.message);
    process.exit(1);
  }
};

startServer();