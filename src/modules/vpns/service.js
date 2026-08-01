import { withTransaction } from '../../db/pool.js';
import { assignmentStatus, parseLocalDateTime, toDbDateTime } from '../../shared/dates.js';
import { writeAudit } from '../../shared/audit.js';

export async function listVpns(pool, { status = '', search = '' } = {}) {
  const rows = await pool.query(
    `SELECT v.id, v.name, v.description, a.id AS assignment_id, a.starts_at, a.ends_at, a.detail,
            u.display_name AS assigned_by_name
     FROM vpns v
     LEFT JOIN assignments a ON a.vpn_id = v.id AND a.disabled_at IS NULL
     LEFT JOIN users u ON u.id = a.assigned_by_user_id
     WHERE v.name LIKE ? OR v.description LIKE ?
     ORDER BY v.name`,
    [`%${search}%`, `%${search}%`]
  );
  return rows.map((row) => ({ ...row, status: assignmentStatus(row.assignment_id ? row : null) }))
    .filter((vpn) => !status || vpn.status === status);
}

export async function dashboard(pool) {
  const vpns = await listVpns(pool);
  const counts = Object.fromEntries(['deshabilitada', 'programada', 'operativa', 'suspendida'].map((status) => [status, 0]));
  vpns.forEach((vpn) => { counts[vpn.status] += 1; });
  return { counts, vpns };
}

export async function createVpn(pool, { name, description }, actorUserId) {
  const normalizedName = name?.trim();
  if (!normalizedName) throw new Error('El nombre de la VPN es obligatorio.');
  return withTransaction(pool, async (db) => {
    const result = await db.query('INSERT INTO vpns (name, description, created_by_user_id) VALUES (?, ?, ?)', [normalizedName, description?.trim() || null, actorUserId]);
    await writeAudit(db, { actorUserId, eventType: 'vpn.created', entityType: 'vpn', entityId: result.insertId, metadata: { name: normalizedName } });
    return result.insertId;
  });
}

export async function assignVpn(pool, vpnId, input, actorUserId) {
  const startsAt = parseLocalDateTime(input.startsAt);
  const endsAt = parseLocalDateTime(input.endsAt);
  if (!startsAt || !endsAt || endsAt <= startsAt) throw new Error('El período de asignación no es válido.');

  return withTransaction(pool, async (db) => {
    const vpns = await db.query('SELECT id, name FROM vpns WHERE id = ? FOR UPDATE', [vpnId]);
    if (!vpns[0]) throw new Error('VPN no encontrada.');
    const existing = await db.query('SELECT id FROM assignments WHERE vpn_id = ? AND disabled_at IS NULL FOR UPDATE', [vpnId]);
    if (existing[0]) throw new Error('La VPN ya tiene una asignación abierta y debe deshabilitarse primero.');
    const result = await db.query(
      `INSERT INTO assignments (vpn_id, starts_at, ends_at, detail, assigned_by_user_id)
       VALUES (?, ?, ?, ?, ?)`,
      [vpnId, toDbDateTime(startsAt), toDbDateTime(endsAt), input.detail?.trim() || null, actorUserId]
    );
    await writeAudit(db, { actorUserId, eventType: 'assignment.created', entityType: 'assignment', entityId: result.insertId, metadata: { vpnId, startsAt: toDbDateTime(startsAt), endsAt: toDbDateTime(endsAt), detail: input.detail?.trim() || null } });
    return result.insertId;
  });
}

export async function disableVpn(pool, vpnId, detail, actorUserId) {
  return withTransaction(pool, async (db) => {
    const rows = await db.query('SELECT id FROM assignments WHERE vpn_id = ? AND disabled_at IS NULL FOR UPDATE', [vpnId]);
    const assignment = rows[0];
    if (!assignment) throw new Error('La VPN ya está disponible.');
    await db.query(
      'UPDATE assignments SET disabled_at = CURRENT_TIMESTAMP, disabled_by_user_id = ?, disable_detail = ? WHERE id = ?',
      [actorUserId, detail?.trim() || null, assignment.id]
    );
    await writeAudit(db, { actorUserId, eventType: 'assignment.disabled', entityType: 'assignment', entityId: assignment.id, metadata: { vpnId, detail: detail?.trim() || null } });
  });
}

export async function getOpenAssignment(pool, vpnId) {
  const rows = await pool.query(
    `SELECT a.*, v.name AS vpn_name, v.description AS vpn_description
     FROM assignments a JOIN vpns v ON v.id = a.vpn_id
     WHERE a.vpn_id = ? AND a.disabled_at IS NULL`,
    [vpnId]
  );
  return rows[0] ?? null;
}

export async function updateOpenAssignment(pool, vpnId, input, actorUserId) {
  const startsAt = parseLocalDateTime(input.startsAt);
  const endsAt = parseLocalDateTime(input.endsAt);
  if (!startsAt || !endsAt || endsAt <= startsAt) throw new Error('El período de asignación no es válido.');
  return withTransaction(pool, async (db) => {
    const rows = await db.query('SELECT * FROM assignments WHERE vpn_id = ? AND disabled_at IS NULL FOR UPDATE', [vpnId]);
    const assignment = rows[0];
    if (!assignment) throw new Error('No hay una asignación abierta para corregir.');
    const changes = { startsAt: toDbDateTime(startsAt), endsAt: toDbDateTime(endsAt), detail: input.detail?.trim() || null };
    await db.query(
      `UPDATE assignments SET starts_at = ?, ends_at = ?, detail = ?, updated_by_user_id = ? WHERE id = ?`,
      [changes.startsAt, changes.endsAt, changes.detail, actorUserId, assignment.id]
    );
    await writeAudit(db, {
      actorUserId,
      eventType: 'assignment.updated',
      entityType: 'assignment',
      entityId: assignment.id,
      metadata: { vpnId, before: { startsAt: assignment.starts_at, endsAt: assignment.ends_at, detail: assignment.detail }, after: changes }
    });
  });
}

export async function getHistory(pool, { vpnId = '', eventType = '', from = '', to = '' } = {}) {
  const clauses = [];
  const values = [];
  if (vpnId) { clauses.push(`CAST(JSON_UNQUOTE(JSON_EXTRACT(metadata, '$.vpnId')) AS UNSIGNED) = ?`); values.push(Number(vpnId)); }
  if (eventType) { clauses.push('event_type = ?'); values.push(eventType); }
  if (from) { clauses.push('created_at >= ?'); values.push(`${from} 00:00:00`); }
  if (to) { clauses.push('created_at < DATE_ADD(?, INTERVAL 1 DAY)'); values.push(`${to} 00:00:00`); }
  const where = clauses.length ? `WHERE ${clauses.join(' AND ')}` : '';
  return pool.query(
    `SELECT a.*, u.display_name AS actor_name
     FROM audit_logs a LEFT JOIN users u ON u.id = a.actor_user_id
     ${where} ORDER BY a.created_at DESC LIMIT 500`,
    values
  );
}
