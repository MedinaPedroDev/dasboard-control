import { getConfig } from '../src/config/env.js';
import { createPool, withTransaction } from '../src/db/pool.js';
import { hashPassword, generatePassword } from '../src/shared/passwords.js';
import { writeAudit } from '../src/shared/audit.js';

const [username] = process.argv.slice(2);
if (!username) {
  console.error('Uso: npm run password:reset -- <usuario>');
  process.exit(1);
}

const pool = createPool(getConfig().db);
const password = generatePassword();
try {
  await withTransaction(pool, async (db) => {
    const users = await db.query('SELECT id FROM users WHERE username = ?', [username]);
    if (users.length === 0) throw new Error('Usuario no encontrado.');
    const user = users[0];
    await db.query(
      `UPDATE users
       SET password_hash = ?, is_active = TRUE, failed_login_attempts = 0, locked_at = NULL
       WHERE id = ?`,
      [await hashPassword(password), user.id]
    );
    await writeAudit(db, { eventType: 'user.password_reset_cli', entityType: 'user', entityId: user.id, metadata: { via: 'cli' } });
  });
  console.log(`Contraseña restablecida para: ${username}`);
  console.log(`Contraseña temporal (guárdala ahora): ${password}`);
} finally {
  await pool.end();
}
