import { Router } from 'express';
import { googleLogin, login, logout, me, signup, updateMe } from '../controllers/authController.js';
import { requireAuth } from '../middleware/auth.js';

export const authRoutes = Router();

authRoutes.post('/signup', signup);
authRoutes.post('/login', login);
authRoutes.post('/logout', logout);
authRoutes.post('/google', googleLogin);
authRoutes.get('/me', me);
authRoutes.patch('/me', requireAuth, updateMe);
