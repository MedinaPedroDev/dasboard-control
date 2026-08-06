import { Router } from 'express';
import { requireRole, validateCsrf } from '../auth/middleware.js';
import { assignVpn, createVpn, disableVpn, getHistory, getOpenAssignment, HISTORY_PAGE_SIZES, listVpns, setPermanentVpnEnabled, updateOpenAssignment } from './service.js';
import { createXlsHistory, createXlsxHistory } from '../../shared/history-export.js';

function historyFilters(query) {
  return {
    category: ['vpn', 'auth', 'users'].includes(query.category) ? query.category : 'vpn',
    eventType: query.eventType ?? '',
    from: query.from ?? '',
    to: query.to ?? '',
    month: /^\d{4}-\d{2}$/.test(query.month ?? '') ? query.month : '',
    page: Math.max(1, Number.parseInt(query.page, 10) || 1),
    pageSize: HISTORY_PAGE_SIZES.includes(Number(query.pageSize)) ? Number(query.pageSize) : 25
  };
}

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
      if (vpn.vpn_type === 'permanent') return res.redirect('/vpns?message=Las VPN permanentes no requieren fechas');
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

  router.post('/vpns/:id/permanent-status', validateCsrf, async (req, res) => {
    try {
      const enabled = req.body.enabled === 'true';
      await setPermanentVpnEnabled(pool, Number(req.params.id), enabled, req.session.user.id);
      res.redirect(`/vpns?message=VPN permanente ${enabled ? 'habilitada' : 'deshabilitada'} correctamente`);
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
    try {
      const filters = historyFilters(req.query);
      const history = await getHistory(pool, filters);
      res.render('history/list', { ...history, filters, pageSizes: HISTORY_PAGE_SIZES });
    } catch (error) { next(error); }
  });

  router.get('/history/export', async (req, res, next) => {
    try {
      const filters = historyFilters(req.query);
      const format = req.query.format === 'xls' ? 'xls' : 'xlsx';
      const { rows } = await getHistory(pool, filters, { paginate: false });
      const filename = `historial-${filters.category}-${new Date().toISOString().slice(0, 10)}.${format}`;
      const file = format === 'xls' ? createXlsHistory(rows, filters.category) : await createXlsxHistory(rows, filters.category);
      res.set({
        'Content-Type': format === 'xls' ? 'application/vnd.ms-excel; charset=utf-8' : 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
        'Content-Disposition': `attachment; filename="${filename}"`,
        'Cache-Control': 'no-store'
      });
      res.send(Buffer.from(file));
    } catch (error) { next(error); }
  });
  return router;
}
