import { Router } from 'express';
import { googleLogin, login, logout, me, signup, updateMe } from '../controllers/authController.js';
import { requireAuth } from '../middleware/auth.js';
import { rateLimitByIp } from '../middleware/rateLimit.js';

export const authRoutes = Router();

// Rate limiting for brute force protection
// Login: 5 attempts per minute per IP (allows ~50 passwords per 10 min)
authRoutes.post('/login', rateLimitByIp({ windowMs: 60000, max: 5 }), login);

// Signup: 3 per minute per IP (prevent spam account creation)
authRoutes.post('/signup', rateLimitByIp({ windowMs: 60000, max: 3 }), signup);

// Google login: 3 per minute per IP
authRoutes.post('/google', rateLimitByIp({ windowMs: 60000, max: 3 }), googleLogin);

authRoutes.post('/logout', logout);
authRoutes.get('/me', me);
authRoutes.patch('/me', requireAuth, updateMe);
