import crypto from 'node:crypto';

export function requireAuth(req, res, next) {
  if (!req.session.user) return res.redirect('/login');
  next();
}

export function requireRole(...roles) {
  return (req, res, next) => {
    if (!req.session.user || !roles.includes(req.session.user.role)) return res.status(403).render('errors/403');
    next();
  };
}

export function csrf(req, res, next) {
  if (!req.session.csrfToken) req.session.csrfToken = crypto.randomBytes(24).toString('hex');
  res.locals.csrfToken = req.session.csrfToken;
  next();
}

export function validateCsrf(req, res, next) {
  if (req.body?._csrf && req.body._csrf === req.session.csrfToken) return next();
  return res.status(403).render('errors/403');
}
