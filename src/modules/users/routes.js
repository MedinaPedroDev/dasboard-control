import { Router } from 'express';
import { requireRole, validateCsrf } from '../auth/middleware.js';
import { createUser, listUsers, resetUserPassword, setUserActive } from './service.js';

export function userRoutes(pool) {
  const router = Router();
  router.use(requireRole('admin'));
  router.get('/users', async (req, res, next) => {
    try { res.render('users/list', { users: await listUsers(pool), password: null, message: req.query.message }); } catch (error) { next(error); }
  });
  router.get('/users/new', (req, res) => res.render('users/form', { values: {}, error: null }));
  router.post('/users', validateCsrf, async (req, res) => {
    try {
      const password = await createUser(pool, req.body, req.session.user.id);
      res.render('users/list', { users: await listUsers(pool), password: { username: req.body.username, value: password }, message: null });
    } catch (error) { res.status(422).render('users/form', { values: req.body, error: error.message }); }
  });
  router.post('/users/:id/reset-password', validateCsrf, async (req, res, next) => {
    try {
      const password = await resetUserPassword(pool, Number(req.params.id), req.session.user.id);
      res.render('users/list', { users: await listUsers(pool), password: { username: null, value: password }, message: null });
    } catch (error) { next(error); }
  });
  router.post('/users/:id/toggle', validateCsrf, async (req, res, next) => {
    try {
      await setUserActive(pool, Number(req.params.id), req.body.active === 'true', req.session.user.id);
      res.redirect('/users?message=Usuario actualizado');
    } catch (error) { next(error); }
  });
  return router;
}
