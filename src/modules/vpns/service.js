import { withTransaction } from '../../db/pool.js';
import { assignmentStatus, parseDate } from '../../shared/dates.js';
import { writeAudit } from '../../shared/audit.js';

export async function listVpns(pool, { status = '', search = '' } = {}) {
  const rows = await pool.query(
    `SELECT v.id, v.name, v.description, v.vpn_type, v.is_enabled,
            a.id AS assignment_id, a.starts_at, a.ends_at, a.detail,
            u.display_name AS assigned_by_name
     FROM vpns v
     LEFT JOIN assignments a ON a.vpn_id = v.id AND a.disabled_at IS NULL
     LEFT JOIN users u ON u.id = a.assigned_by_user_id
     WHERE v.name LIKE ? OR v.description LIKE ?
     ORDER BY v.name`,
    [`%${search}%`, `%${search}%`]
  );
  return rows.map((row) => ({
    ...row,
    status: row.vpn_type === 'permanent'
      ? (row.is_enabled ? 'habilitada' : 'deshabilitada')
      : assignmentStatus(row.assignment_id ? row : null)
  })).filter((vpn) => !status || vpn.status === status);
}

export async function dashboard(pool, { status = '', type = '' } = {}) {
  const allVpns = await listVpns(pool);
  const counts = Object.fromEntries(['deshabilitada', 'habilitada', 'programada', 'operativa', 'suspendida'].map((status) => [status, 0]));
  allVpns.forEach((vpn) => { counts[vpn.status] += 1; });
  const filters = {
    status: ['deshabilitada', 'habilitada', 'programada', 'operativa', 'suspendida'].includes(status) ? status : '',
    type: ['normal', 'permanent'].includes(type) ? type : ''
  };
  const vpns = allVpns.filter((vpn) => (!filters.status || vpn.status === filters.status) && (!filters.type || vpn.vpn_type === filters.type));
  const typeCounts = {
    normal: allVpns.filter((vpn) => vpn.vpn_type === 'normal').length,
    permanent: allVpns.filter((vpn) => vpn.vpn_type === 'permanent').length
  };
  return { counts, typeCounts, vpns, totalVpns: allVpns.length, filters };
}

export async function createVpn(pool, { name, description, vpnType }, actorUserId) {
  const normalizedName = name?.trim();
  const normalizedType = vpnType === 'permanent' ? 'permanent' : 'normal';
  if (!normalizedName) throw new Error('El nombre de la VPN es obligatorio.');
  return withTransaction(pool, async (db) => {
    const result = await db.query(
      'INSERT INTO vpns (name, description, vpn_type, created_by_user_id) VALUES (?, ?, ?, ?)',
      [normalizedName, description?.trim() || null, normalizedType, actorUserId]
    );
    await writeAudit(db, { actorUserId, eventType: 'vpn.created', entityType: 'vpn', entityId: result.insertId, metadata: { name: normalizedName, type: normalizedType } });
    return result.insertId;
  });
}

export async function assignVpn(pool, vpnId, input, actorUserId) {
  const startsOn = parseDate(input.startsOn);
  const endsOn = parseDate(input.endsOn);
  if (!startsOn || !endsOn || endsOn < startsOn) throw new Error('El período de asignación no es válido.');

  return withTransaction(pool, async (db) => {
    const vpns = await db.query('SELECT id, name, vpn_type FROM vpns WHERE id = ? FOR UPDATE', [vpnId]);
    const vpn = vpns[0];
    if (!vpn) throw new Error('VPN no encontrada.');
    if (vpn.vpn_type === 'permanent') throw new Error('Las VPN permanentes no utilizan asignaciones por fecha.');
    const existing = await db.query('SELECT id FROM assignments WHERE vpn_id = ? AND disabled_at IS NULL FOR UPDATE', [vpnId]);
    if (existing[0]) throw new Error('La VPN ya tiene una asignación abierta y debe deshabilitarse primero.');
    const note = input.detail?.trim() || null;
    const result = await db.query(
      `INSERT INTO assignments (vpn_id, starts_at, ends_at, detail, assigned_by_user_id)
       VALUES (?, ?, ?, ?, ?)`,
      [vpnId, startsOn, endsOn, note, actorUserId]
    );
    await writeAudit(db, { actorUserId, eventType: 'assignment.created', entityType: 'assignment', entityId: result.insertId, metadata: { vpnId, vpnName: vpn.name, startsOn, endsOn, note } });
    return result.insertId;
  });
}

export async function setPermanentVpnEnabled(pool, vpnId, enabled, actorUserId) {
  return withTransaction(pool, async (db) => {
    const rows = await db.query('SELECT id, name, vpn_type FROM vpns WHERE id = ? FOR UPDATE', [vpnId]);
    const vpn = rows[0];
    if (!vpn) throw new Error('VPN no encontrada.');
    if (vpn.vpn_type !== 'permanent') throw new Error('Esta acción solo aplica a VPN permanentes.');
    await db.query('UPDATE vpns SET is_enabled = ? WHERE id = ?', [enabled, vpnId]);
    await writeAudit(db, { actorUserId, eventType: enabled ? 'vpn.enabled' : 'vpn.disabled', entityType: 'vpn', entityId: vpnId, metadata: { vpnId, vpnName: vpn.name } });
  });
}

export async function disableVpn(pool, vpnId, detail, actorUserId) {
  return withTransaction(pool, async (db) => {
    const vpnRows = await db.query('SELECT name, vpn_type FROM vpns WHERE id = ? FOR UPDATE', [vpnId]);
    const vpn = vpnRows[0];
    if (!vpn) throw new Error('VPN no encontrada.');
    if (vpn.vpn_type === 'permanent') throw new Error('Utiliza la acción de habilitar o deshabilitar para esta VPN permanente.');
    const rows = await db.query('SELECT id FROM assignments WHERE vpn_id = ? AND disabled_at IS NULL FOR UPDATE', [vpnId]);
    const assignment = rows[0];
    if (!assignment) throw new Error('La VPN ya está disponible.');
    const note = detail?.trim() || null;
    await db.query(
      'UPDATE assignments SET disabled_at = CURRENT_TIMESTAMP, disabled_by_user_id = ?, disable_detail = ? WHERE id = ?',
      [actorUserId, note, assignment.id]
    );
    await writeAudit(db, { actorUserId, eventType: 'assignment.disabled', entityType: 'assignment', entityId: assignment.id, metadata: { vpnId, vpnName: vpn.name, note } });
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
  const startsOn = parseDate(input.startsOn);
  const endsOn = parseDate(input.endsOn);
  if (!startsOn || !endsOn || endsOn < startsOn) throw new Error('El período de asignación no es válido.');
  return withTransaction(pool, async (db) => {
    const rows = await db.query('SELECT * FROM assignments WHERE vpn_id = ? AND disabled_at IS NULL FOR UPDATE', [vpnId]);
    const assignment = rows[0];
    if (!assignment) throw new Error('No hay una asignación abierta para corregir.');
    const changes = { startsOn, endsOn, note: input.detail?.trim() || null };
    await db.query(
      `UPDATE assignments SET starts_at = ?, ends_at = ?, detail = ?, updated_by_user_id = ? WHERE id = ?`,
      [changes.startsOn, changes.endsOn, changes.note, actorUserId, assignment.id]
    );
    await writeAudit(db, {
      actorUserId,
      eventType: 'assignment.updated',
      entityType: 'assignment',
      entityId: assignment.id,
      metadata: { vpnId, before: { startsOn: assignment.starts_at, endsOn: assignment.ends_at, note: assignment.detail }, after: changes }
    });
  });
}

const HISTORY_CATEGORIES = {
  vpn: ["a.entity_type IN ('vpn', 'assignment')"],
  auth: ["a.event_type LIKE 'auth.%'"],
  users: ["a.entity_type = 'user' AND a.event_type NOT LIKE 'auth.%'"]
};

export const HISTORY_PAGE_SIZES = [25, 50, 100, 250];

const EVENT_LABELS = {
  'vpn.created': 'VPN creada', 'vpn.enabled': 'VPN habilitada', 'vpn.disabled': 'VPN deshabilitada',
  'assignment.created': 'VPN asignada', 'assignment.updated': 'Asignación corregida', 'assignment.disabled': 'VPN deshabilitada',
  'auth.login_succeeded': 'Inicio de sesión', 'auth.login_failed': 'Inicio fallido', 'auth.login_denied': 'Acceso denegado', 'auth.account_locked': 'Cuenta bloqueada',
  'user.created': 'Usuario creado', 'user.activated': 'Usuario activado', 'user.deactivated': 'Usuario inhabilitado',
  'user.password_reset': 'Contraseña restablecida', 'user.password_reset_cli': 'Contraseña restablecida desde consola', 'user.password_changed': 'Contraseña actualizada por el usuario'
};

function parseMetadata(metadata) {
  if (!metadata) return null;
  if (typeof metadata === 'object' && !Buffer.isBuffer(metadata)) return metadata;
  try { return JSON.parse(String(metadata)); } catch { return { value: String(metadata) }; }
}

export function formatAuditDetails(metadata) {
  const data = parseMetadata(metadata);
  if (!data) return 'Sin detalles adicionales';
  const labels = { vpnId: 'VPN ID', vpnName: 'VPN', name: 'Nombre', type: 'Tipo', role: 'Rol', username: 'Usuario', startsOn: 'Inicio', endsOn: 'Fin', startsAt: 'Inicio', endsAt: 'Fin', note: 'Nota', detail: 'Nota', attempts: 'Intentos', via: 'Origen', before: 'Antes', after: 'Después', value: 'Detalle' };
  const format = (value) => value && typeof value === 'object'
    ? Object.entries(value).map(([key, nested]) => `${labels[key] ?? key}: ${nested ?? '—'}`).join(', ')
    : String(value ?? '—');
  return Object.entries(data).map(([key, value]) => `${labels[key] ?? key}: ${format(value)}`).join(' · ');
}

export function formatVpnAuditDetails(metadata) {
  const data = parseMetadata(metadata) ?? {};
  const source = data.after && typeof data.after === 'object' ? data.after : data;
  const startsOn = source.startsOn ?? source.startsAt;
  const endsOn = source.endsOn ?? source.endsAt;
  const note = source.note ?? source.detail;
  const details = [];
  if (startsOn) details.push(`Inicio: ${String(startsOn).slice(0, 10)}`);
  if (endsOn) details.push(`Fin: ${String(endsOn).slice(0, 10)}`);
  if (note) details.push(`Nota: ${note}`);
  return details.join(' · ') || 'Sin detalles adicionales';
}

export async function getHistory(pool, { category = 'vpn', vpnId = '', eventType = '', from = '', to = '', month = '', page = 1, pageSize = 25 } = {}, { paginate = true } = {}) {
  const clauses = [...(HISTORY_CATEGORIES[category] ?? HISTORY_CATEGORIES.vpn)];
  const values = [];
  if (vpnId) { clauses.push(`CAST(JSON_UNQUOTE(JSON_EXTRACT(a.metadata, '$.vpnId')) AS UNSIGNED) = ?`); values.push(Number(vpnId)); }
  if (eventType) { clauses.push('a.event_type = ?'); values.push(eventType); }
  if (/^\d{4}-\d{2}$/.test(month)) {
    clauses.push('a.created_at >= ? AND a.created_at < DATE_ADD(?, INTERVAL 1 MONTH)');
    values.push(`${month}-01 00:00:00`, `${month}-01 00:00:00`);
  } else {
    if (from) { clauses.push('a.created_at >= ?'); values.push(`${from} 00:00:00`); }
    if (to) { clauses.push('a.created_at < DATE_ADD(?, INTERVAL 1 DAY)'); values.push(`${to} 00:00:00`); }
  }
  const where = `WHERE ${clauses.join(' AND ')}`;
  const normalizedPageSize = HISTORY_PAGE_SIZES.includes(Number(pageSize)) ? Number(pageSize) : 25;
  const requestedPage = Math.max(1, Number.parseInt(page, 10) || 1);
  const countRows = await pool.query(`SELECT COUNT(*) AS total FROM audit_logs a ${where}`, values);
  const total = Number(countRows[0].total);
  const totalPages = Math.max(1, Math.ceil(total / normalizedPageSize));
  const currentPage = Math.min(requestedPage, totalPages);
  const paginationSql = paginate ? 'LIMIT ? OFFSET ?' : '';
  const queryValues = paginate ? [...values, normalizedPageSize, (currentPage - 1) * normalizedPageSize] : values;
  const rows = await pool.query(
    `SELECT a.*, u.display_name AS actor_name,
            COALESCE(
              JSON_UNQUOTE(JSON_EXTRACT(a.metadata, '$.vpnName')),
              assignment_vpn.name,
              event_vpn.name
            ) AS vpn_name
     FROM audit_logs a LEFT JOIN users u ON u.id = a.actor_user_id
     LEFT JOIN assignments asg ON a.entity_type = 'assignment' AND asg.id = a.entity_id
     LEFT JOIN vpns assignment_vpn ON assignment_vpn.id = asg.vpn_id
     LEFT JOIN vpns event_vpn ON a.entity_type = 'vpn' AND event_vpn.id = a.entity_id
     ${where} ORDER BY a.created_at DESC ${paginationSql}`,
    queryValues
  );
  const formattedRows = rows.map((row) => ({
    ...row,
    event_label: EVENT_LABELS[row.event_type] ?? row.event_type,
    details: category === 'vpn' ? formatVpnAuditDetails(row.metadata) : formatAuditDetails(row.metadata)
  }));
  return { rows: formattedRows, total, page: currentPage, pageSize: normalizedPageSize, totalPages };
}
