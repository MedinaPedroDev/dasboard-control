import { Router } from 'express';
import { requireRole, validateCsrf } from '../auth/middleware.js';
import { assignVpn, createVpn, disableVpn, getHistory, getOpenAssignment, listVpns, updateOpenAssignment } from './service.js';

export function vpnRoutes(pool) {
  const router = Router();

  router.get('/vpns', async (req, res, next) => {
    try {
      const filters = { status: req.query.status ?? '', search: req.query.search ?? '' };
      res.render('vpns/list', { vpns: await listVpns(pool, filters), filters, message: req.query.message });
    } catch (error) { next(error); }
  });

  router.get('/vpns/new', requireRole('admin'), (req, res) => res.render('vpns/form', { vpn: {}, error: null }));
  router.post('/vpns', requireRole('admin'), validateCsrf, async (req, res) => {
    try {
      await createVpn(pool, req.body, req.session.user.id);
      res.redirect('/vpns?message=VPN creada correctamente');
    } catch (error) { res.status(422).render('vpns/form', { vpn: req.body, error: error.message }); }
  });

  router.get('/vpns/:id/assign', async (req, res, next) => {
    try {
      const vpn = (await listVpns(pool)).find((item) => item.id === Number(req.params.id));
      if (!vpn) return res.status(404).render('errors/404');
      if (vpn.status !== 'deshabilitada') return res.redirect('/vpns?message=La VPN no está disponible');
      res.render('assignments/assign', { vpn, values: {}, error: null });
    } catch (error) { next(error); }
  });
  router.post('/vpns/:id/assign', validateCsrf, async (req, res) => {
    try {
      await assignVpn(pool, Number(req.params.id), req.body, req.session.user.id);
      res.redirect('/vpns?message=VPN asignada correctamente');
    } catch (error) {
      const vpn = (await listVpns(pool)).find((item) => item.id === Number(req.params.id));
      res.status(422).render('assignments/assign', { vpn, values: req.body, error: error.message });
    }
  });

  router.post('/vpns/:id/disable', validateCsrf, async (req, res) => {
    try {
      await disableVpn(pool, Number(req.params.id), req.body.detail, req.session.user.id);
      res.redirect('/vpns?message=VPN deshabilitada y disponible');
    } catch (error) { res.redirect(`/vpns?message=${encodeURIComponent(error.message)}`); }
  });

  router.get('/vpns/:id/edit-assignment', requireRole('admin'), async (req, res, next) => {
    try {
      const assignment = await getOpenAssignment(pool, Number(req.params.id));
      if (!assignment) return res.redirect('/vpns?message=No hay una asignación abierta');
      res.render('assignments/edit', { assignment, values: assignment, error: null });
    } catch (error) { next(error); }
  });
  router.post('/vpns/:id/edit-assignment', requireRole('admin'), validateCsrf, async (req, res) => {
    try {
      await updateOpenAssignment(pool, Number(req.params.id), req.body, req.session.user.id);
      res.redirect('/vpns?message=Asignación corregida correctamente');
    } catch (error) {
      const assignment = await getOpenAssignment(pool, Number(req.params.id));
      res.status(422).render('assignments/edit', { assignment, values: req.body, error: error.message });
    }
  });

  router.get('/history', async (req, res, next) => {
    try { res.render('history/list', { rows: await getHistory(pool, req.query), filters: req.query }); } catch (error) { next(error); }
  });
  return router;
}
