import { Router } from 'express';
import rateLimit from 'express-rate-limit';
import { authenticate } from './service.js';
import { csrf, validateCsrf } from './middleware.js';

const HOUR = 60 * 60 * 1000;

export function authRoutes(pool) {
  const router = Router();
  const loginLimiter = rateLimit({ windowMs: 15 * 60 * 1000, limit: 20, standardHeaders: true, legacyHeaders: false });
  router.get('/login', csrf, (req, res) => {
    if (req.session.user) return res.redirect('/');
    res.render('auth/login', { error: null });
  });
  router.post('/login', loginLimiter, validateCsrf, async (req, res, next) => {
    try {
      const result = await authenticate(pool, req.body.username?.trim(), req.body.password ?? '');
      if (!result.ok) return res.status(401).render('auth/login', { error: result.reason });
      req.session.regenerate((error) => {
        if (error) return next(error);
        req.session.user = { id: result.user.id, username: result.user.username, displayName: result.user.display_name, role: result.user.role };
        req.session.expiresAt = Date.now() + HOUR;
        req.session.cookie.maxAge = HOUR;
        res.redirect('/');
      });
    } catch (error) { next(error); }
  });
  router.post('/logout', validateCsrf, (req, res, next) => req.session.destroy((error) => error ? next(error) : res.redirect('/login')));
  router.post('/session/extend', validateCsrf, (req, res) => {
    req.session.expiresAt = Date.now() + HOUR;
    req.session.cookie.maxAge = HOUR;
    res.redirect(req.get('referer') || '/');
  });
  return router;
}
