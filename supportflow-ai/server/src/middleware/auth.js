/**
 * JWT cookie authentication.
 * Sets req.user from the sf_session cookie when present.
 */

import User from '../models/User.js';
import { AppError } from './errorHandler.js';
import { accessTokensFromRequest, verifyUserToken } from '../utils/session.js';
import { isAgentRole } from '../utils/workflow.js';

export async function authMiddleware(req, res, next) {
  try {
    const tokens = accessTokensFromRequest(req);
    if (tokens.length === 0) {
      req.user = null;
      return next();
    }

    for (const token of tokens) {
      let payload;
      try {
        payload = verifyUserToken(token);
      } catch {
        continue;
      }
      const user = await User.findById(payload.sub);
      if (user) {
        req.user = user;
        return next();
      }
    }

    req.user = null;
    next();
  } catch (err) {
    next(err);
  }
}

export function requireAuth(req, res, next) {
  if (!req.user) {
    return next(new AppError('Authentication required', 401));
  }
  next();
}

export function requireAgent(req, res, next) {
  if (!req.user) {
    return next(new AppError('Authentication required', 401));
  }
  if (!isAgentRole(req.user.role)) {
    return next(new AppError('Agent role required for this action', 403));
  }
  next();
}

export function requireRole(...roles) {
  return (req, res, next) => {
    if (!req.user) {
      return next(new AppError('Authentication required', 401));
    }
    if (!roles.includes(req.user.role)) {
      return next(new AppError('Insufficient permissions', 403));
    }
    next();
  };
}
