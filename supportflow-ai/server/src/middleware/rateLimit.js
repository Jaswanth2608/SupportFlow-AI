/**
 * Rate limiting middleware for API endpoints.
 *
 * Features:
 * - In-memory rate limiting (suitable for single-instance deployment)
 * - Trust proxy support for Render.com and similar platforms
 * - Per-user rate limiting based on user ID or IP
 * - Proper 429 responses with Retry-After headers
 *
 * LIMITATION: In-memory rate limits don't persist across multiple
 * server instances. For horizontal scaling, consider Redis-backed
 * solutions like rate-limit-redis or express-rate-limit with Redis.
 *
 * Usage:
 *   app.post('/api/auth/login', rateLimit({ windowMs: 60000, max: 5 }), login);
 *   app.post('/api/tickets/:id/analyze', rateLimitByUser({ windowMs: 60000, max: 3 }), analyze);
 */

const stores = new Map();
const CLEANUP_INTERVAL = 5 * 60 * 1000;

// Periodic cleanup of expired entries
setInterval(() => {
  const now = Date.now();
  for (const [key, store] of stores) {
    if (store.expiry <= now) {
      stores.delete(key);
    }
  }
}, CLEANUP_INTERVAL);

/**
 * Create rate limiting middleware.
 *
 * @param {Object} options
 * @param {number} options.windowMs - Time window in milliseconds
 * @param {number} options.max - Max requests per window
 * @param {Function} options.keyGenerator - Custom key generator function
 * @param {boolean} options.skip - Skip rate limiting if true (useful for tests)
 */
export function rateLimit(options = {}) {
  const windowMs = options.windowMs || 60000;
  const max = options.max || 100;
  const keyGenerator = options.keyGenerator || getDefaultKeyGenerator;
  const skip = options.skip || (() => process.env.NODE_ENV === 'test' || process.env.TEST_MODE === 'true');

  return function rateLimitMiddleware(req, res, next) {
    // Check test mode at request time, not middleware creation time
    if (process.env.NODE_ENV === 'test' || process.env.TEST_MODE === 'true') return next();
    if (skip(req)) return next();

    // Skip rate limiting if no key can be generated (e.g., unauthenticated requests to some endpoints)
    const key = keyGenerator(req);
    if (!key) return next();

    let store = stores.get(key);
    if (!store) {
      store = { count: 0, startTime: Date.now(), expiry: Date.now() + windowMs };
      stores.set(key, store);
    }

    const now = Date.now();
    if (now > store.expiry) {
      store.count = 0;
      store.startTime = now;
      store.expiry = now + windowMs;
    }

    store.count++;

    const remaining = Math.max(0, max - store.count);
    const retryAfter = Math.ceil((store.expiry - now) / 1000);

    res.set('X-RateLimit-Limit', String(max));
    res.set('X-RateLimit-Remaining', String(remaining));
    res.set('X-RateLimit-Reset', String(Math.floor(store.expiry / 1000)));
    res.set('Retry-After', String(retryAfter));

    if (store.count > max) {
      return res.status(429).json({
        error: {
          message: `Rate limit exceeded. Try again in ${retryAfter} seconds.`,
          status: 429,
        },
      });
    }

    next();
  };
}

/**
 * Default key generator that uses IP + user ID for granular control.
 * Handles behind reverse proxy (Render, Vercel, etc.) via X-Forwarded-For.
 */
function getDefaultKeyGenerator(req) {
  // Get IP - handles multiple proxies by taking the first in X-Forwarded-For
  const forwarded = req.headers['x-forwarded-for'];
  const forwardedIps = forwarded ? forwarded.split(',').map(ip => ip.trim()) : [];
  const ip = forwardedIps[0] || req.ip || req.socket?.remoteAddress || 'unknown';

  const userId = req.user?._id?.toString() || 'anonymous';
  return `${ip}:${userId}`;
}

/**
 * Rate limit by IP address only.
 */
export function rateLimitByIp(options = {}) {
  return rateLimit({
    ...options,
    keyGenerator: (req) => {
      const forwarded = req.headers['x-forwarded-for'];
      const forwardedIps = forwarded ? forwarded.split(',').map(ip => ip.trim()) : [];
      return forwardedIps[0] || req.ip || req.socket?.remoteAddress || 'unknown';
    },
  });
}

/**
 * Rate limit by authenticated user ID.
 * Returns no key for unauthenticated users, bypassing rate limit.
 */
export function rateLimitByUser(options = {}) {
  return rateLimit({
    ...options,
    keyGenerator: (req) => req.user?._id?.toString() || null,
  });
}

/**
 * Configure Express to trust proxy headers.
 * Call this at server initialization.
 * For Render: 1 (trust first proxy)
 * For Vercel: 1
 * For multiple proxies: number of proxies to trust
 */
export function configureTrustProxy(app, proxyCount = 1) {
  app.set('trust proxy', proxyCount);
  console.log(`[RateLimit] Trust proxy configured (${proxyCount} proxy/hops)`);
}