/**
 * Auth middleware placeholder
 * 
 * Will integrate with Supabase Auth in Phase 2.
 * For now, extracts user info from headers if present.
 */

export function authMiddleware(req, res, next) {
  // TODO: Implement Supabase JWT verification
  // const token = req.headers.authorization?.replace('Bearer ', '');
  // const { data, error } = await supabase.auth.getUser(token);
  // req.user = data.user;

  // Pass-through for development
  req.user = null;
  next();
}

export function requireRole(...roles) {
  return (req, res, next) => {
    // TODO: Check req.user.role against allowed roles
    next();
  };
}
