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
  };
}

export function setSessionCookie(res, user) {
  res.cookie(COOKIE_NAME, signUserToken(user), cookieOptions());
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
