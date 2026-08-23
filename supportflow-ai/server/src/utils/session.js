import jwt from 'jsonwebtoken';

const COOKIE_NAME = 'sf_session';
const SEVEN_DAYS_MS = 7 * 24 * 60 * 60 * 1000;

export function getJwtSecret() {
  const secret = process.env.JWT_SECRET;
  if (!secret) {
    throw new Error('JWT_SECRET is not configured');
  }
  return secret;
}

export function signUserToken(user) {
  return jwt.sign(
    {
      sub: user._id.toString(),
      email: user.email,
      role: user.role,
    },
    getJwtSecret(),
    { expiresIn: '7d' }
  );
}

export function verifyUserToken(token) {
  return jwt.verify(token, getJwtSecret());
}

export function cookieOptions() {
  const isProd = process.env.NODE_ENV === 'production';
  return {
    httpOnly: true,
    sameSite: isProd ? 'none' : 'lax',
    secure: isProd,
    path: '/',
    maxAge: SEVEN_DAYS_MS,
    ...(isProd ? { partitioned: true } : {}),
  };
}

export function setSessionCookie(res, user) {
  res.cookie(COOKIE_NAME, signUserToken(user), cookieOptions());
}

/** Cookie for browsers that allow cross-site cookies, plus a JWT for Authorization. */
export function issueSession(res, user) {
  const token = signUserToken(user);
  res.cookie(COOKIE_NAME, token, cookieOptions());
  return token;
}

export function readAccessToken(req) {
  const header = req.headers.authorization || '';
  if (header.startsWith('Bearer ')) {
    const bearer = header.slice(7).trim();
    if (bearer) return bearer;
  }
  return req.cookies?.[COOKIE_NAME] || null;
}

export function accessTokensFromRequest(req) {
  const tokens = [];
  const header = req.headers.authorization || '';
  if (header.startsWith('Bearer ')) {
    const bearer = header.slice(7).trim();
    if (bearer) tokens.push(bearer);
  }
  const cookie = req.cookies?.[COOKIE_NAME];
  if (cookie && !tokens.includes(cookie)) tokens.push(cookie);
  return tokens;
}

export function clearSessionCookie(res) {
  const options = cookieOptions();
  res.clearCookie(COOKIE_NAME, {
    httpOnly: options.httpOnly,
    sameSite: options.sameSite,
    secure: options.secure,
    path: options.path,
  });
}

export { COOKIE_NAME };
