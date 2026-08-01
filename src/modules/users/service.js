import { hashPassword, generatePassword } from '../../shared/passwords.js';
import { writeAudit } from '../../shared/audit.js';

export async function listUsers(pool) {
  return pool.query(
    `SELECT id, username, display_name, role, is_active, failed_login_attempts, locked_at, created_at
     FROM users ORDER BY display_name, username`
  );
}

export async function createUser(pool, input, actorUserId) {
  const username = input.username?.trim();
  const displayName = input.displayName?.trim();
  const role = input.role;
  if (!username || !displayName || !['admin', 'operativo'].includes(role)) throw new Error('Los datos del usuario no son válidos.');
  const password = generatePassword();
  const result = await pool.query(
    'INSERT INTO users (username, display_name, password_hash, role) VALUES (?, ?, ?, ?)',
    [username, displayName, await hashPassword(password), role]
  );
  await writeAudit(pool, { actorUserId, eventType: 'user.created', entityType: 'user', entityId: result.insertId, metadata: { username, role } });
  return password;
}

export async function resetUserPassword(pool, userId, actorUserId) {
  const password = generatePassword();
  const result = await pool.query(
    `UPDATE users SET password_hash = ?, is_active = TRUE, failed_login_attempts = 0, locked_at = NULL WHERE id = ?`,
    [await hashPassword(password), userId]
  );
  if (!result.affectedRows) throw new Error('Usuario no encontrado.');
  await writeAudit(pool, { actorUserId, eventType: 'user.password_reset', entityType: 'user', entityId: userId });
  return password;
}

export async function setUserActive(pool, userId, active, actorUserId) {
  const result = await pool.query(
    `UPDATE users SET is_active = ?, failed_login_attempts = CASE WHEN ? THEN 0 ELSE failed_login_attempts END,
      locked_at = CASE WHEN ? THEN NULL ELSE locked_at END WHERE id = ?`,
    [active, active, active, userId]
  );
  if (!result.affectedRows) throw new Error('Usuario no encontrado.');
  await writeAudit(pool, { actorUserId, eventType: active ? 'user.activated' : 'user.deactivated', entityType: 'user', entityId: userId });
}
