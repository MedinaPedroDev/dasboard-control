import { getConfig } from '../src/config/env.js';
import { createPool, withTransaction } from '../src/db/pool.js';
import { hashPassword, generatePassword } from '../src/shared/passwords.js';
import { writeAudit } from '../src/shared/audit.js';

const [username, ...nameParts] = process.argv.slice(2);
const displayName = nameParts.join(' ').trim() || username;
if (!username || !/^[a-zA-Z0-9._-]{3,60}$/.test(username)) {
  console.error('Uso: npm run admin:create -- <usuario> [nombre visible]');
  process.exit(1);
}

const pool = createPool(getConfig().db);
const password = generatePassword();
try {
  await withTransaction(pool, async (db) => {
    const existing = await db.query('SELECT id FROM users WHERE username = ?', [username]);
    if (existing.length > 0) throw new Error('El nombre de usuario ya existe.');
    const result = await db.query(
      `INSERT INTO users (username, display_name, password_hash, role)
       VALUES (?, ?, ?, 'admin')`,
      [username, displayName, await hashPassword(password)]
    );
    await writeAudit(db, { eventType: 'user.created', entityType: 'user', entityId: result.insertId, metadata: { role: 'admin', via: 'cli' } });
  });
  console.log(`Administrador creado: ${username}`);
  console.log(`Contraseña temporal (guárdala ahora): ${password}`);
} finally {
  await pool.end();
}
