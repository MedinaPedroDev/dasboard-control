import { comparePassword } from '../../shared/passwords.js';
import { writeAudit } from '../../shared/audit.js';

const MAX_FAILED_ATTEMPTS = 3;

export async function authenticate(db, username, password) {
  const rows = await db.query('SELECT * FROM users WHERE username = ?', [username]);
  const user = rows[0];
  if (!user || !user.is_active || user.locked_at) {
    if (user) await writeAudit(db, { actorUserId: user.id, eventType: 'auth.login_denied', entityType: 'user', entityId: user.id });
    return { ok: false, reason: 'Credenciales inválidas o cuenta inhabilitada.' };
  }

  if (!(await comparePassword(password, user.password_hash))) {
    const attempts = user.failed_login_attempts + 1;
    const locked = attempts >= MAX_FAILED_ATTEMPTS;
    await db.query(
      'UPDATE users SET failed_login_attempts = ?, locked_at = ? WHERE id = ?',
      [attempts, locked ? new Date() : null, user.id]
    );
    await writeAudit(db, {
      actorUserId: user.id,
      eventType: locked ? 'auth.account_locked' : 'auth.login_failed',
      entityType: 'user',
      entityId: user.id,
      metadata: { attempts }
    });
    return { ok: false, reason: locked ? 'Cuenta inhabilitada por intentos fallidos.' : 'Credenciales inválidas.' };
  }

  await db.query('UPDATE users SET failed_login_attempts = 0 WHERE id = ?', [user.id]);
  await writeAudit(db, { actorUserId: user.id, eventType: 'auth.login_succeeded', entityType: 'user', entityId: user.id });
  return { ok: true, user };
}
