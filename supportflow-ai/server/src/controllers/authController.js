import bcrypt from 'bcryptjs';
import { OAuth2Client } from 'google-auth-library';
import User from '../models/User.js';
import { AppError } from '../middleware/errorHandler.js';
import { issueSession, clearSessionCookie } from '../utils/session.js';

function sendAuth(res, user, status = 200) {
  const token = issueSession(res, user);
  res.status(status).json({ user: publicUser(user), token });
}

async function googleProfileFromAccessToken(accessToken) {
  const res = await fetch('https://www.googleapis.com/oauth2/v3/userinfo', {
    headers: { Authorization: `Bearer ${accessToken}` },
  });
  if (!res.ok) {
    throw new AppError('Invalid Google access token', 401);
  }
  const profile = await res.json();
  if (!profile?.email) {
    throw new AppError('Google account email is required', 400);
  }
  return profile;
}

const SALT_ROUNDS = 10;

function normalizeEmail(email) {
  return String(email || '').trim().toLowerCase();
}

function normalizeRole(role) {
  if (role === 'agent' || role === 'admin') return role;
  if (role === 'customer') return 'customer';
  return null;
}

function publicUser(user) {
  return user.toPublicJSON();
}

export async function signup(req, res, next) {
  try {
    const email = normalizeEmail(req.body.email);
    const password = String(req.body.password || '');
    const name = String(req.body.name || email.split('@')[0]).trim();
    const role = normalizeRole(req.body.role) || 'customer';

    if (!email || !password) {
      throw new AppError('Email and password are required', 400);
    }
    if (password.length < 6) {
      throw new AppError('Password must be at least 6 characters', 400);
    }

    const existing = await User.findOne({ email });
    if (existing) {
      throw new AppError('An account with this email already exists', 409);
    }

    const passwordHash = await bcrypt.hash(password, SALT_ROUNDS);
    const user = await User.create({
      email,
      passwordHash,
      name,
      role,
      needsRoleSelection: false,
      provider: 'email',
    });

    sendAuth(res, user, 201);
  } catch (err) {
    if (err?.code === 11000) {
      return next(new AppError('An account with this email already exists', 409));
    }
    next(err);
  }
}

export async function login(req, res, next) {
  try {
    const email = normalizeEmail(req.body.email);
    const password = String(req.body.password || '');
    if (!email || !password) {
      throw new AppError('Email and password are required', 400);
    }

    const user = await User.findOne({ email });
    if (!user || !user.passwordHash) {
      throw new AppError('Invalid email or password', 401);
    }

    const ok = await bcrypt.compare(password, user.passwordHash);
    if (!ok) {
      throw new AppError('Invalid email or password', 401);
    }

    sendAuth(res, user);
  } catch (err) {
    next(err);
  }
}

export async function logout(req, res, next) {
  try {
    clearSessionCookie(res);
    res.json({ success: true });
  } catch (err) {
    next(err);
  }
}

export async function me(req, res, next) {
  try {
    if (!req.user) {
      return res.status(200).json({ user: null });
    }
    res.json({ user: publicUser(req.user) });
  } catch (err) {
    next(err);
  }
}

export async function updateMe(req, res, next) {
  try {
    if (!req.user) {
      throw new AppError('Authentication required', 401);
    }

    const user = req.user;
    if (req.body.name != null) {
      user.name = String(req.body.name).trim() || user.name;
    }

    if (req.body.role != null) {
      if (!user.needsRoleSelection && user.role) {
        throw new AppError('Role is already set for this account', 400);
      }
      const role = normalizeRole(req.body.role);
      if (!role) {
        throw new AppError('Role must be customer or agent', 400);
      }
      user.role = role;
      user.needsRoleSelection = false;
    }

    await user.save();
    sendAuth(res, user);
  } catch (err) {
    next(err);
  }
}

export async function googleLogin(req, res, next) {
  try {
    const clientId = process.env.GOOGLE_CLIENT_ID;
    if (!clientId) {
      throw new AppError('Google sign-in is not configured on the server', 503);
    }

    const idToken = req.body.idToken || req.body.credential;
    const accessToken = req.body.accessToken;
    let payload;

    if (idToken) {
      const client = new OAuth2Client(clientId);
      try {
        const ticket = await client.verifyIdToken({
          idToken,
          audience: clientId,
        });
        payload = ticket.getPayload();
      } catch {
        throw new AppError('Invalid Google ID token', 401);
      }
    } else if (accessToken) {
      payload = await googleProfileFromAccessToken(accessToken);
    } else {
      throw new AppError('Google ID token is required', 400);
    }

    if (!payload?.email) {
      throw new AppError('Google account email is required', 400);
    }

    const email = normalizeEmail(payload.email);
    const googleId = payload.sub;
    const name = payload.name || email.split('@')[0];
    const intendedRole = normalizeRole(req.body.role);

    let user = await User.findOne({ $or: [{ googleId }, { email }] });

    if (!user) {
      user = await User.create({
        email,
        googleId,
        name,
        passwordHash: null,
        provider: 'google',
        ...(intendedRole ? { role: intendedRole, needsRoleSelection: false } : { needsRoleSelection: true }),
      });
    } else {
      if (!user.googleId) user.googleId = googleId;
      if (user.provider === 'email') user.provider = 'both';
      if (!user.name && name) user.name = name;
      await user.save();
    }

    sendAuth(res, user);
  } catch (err) {
    next(err);
  }
}
