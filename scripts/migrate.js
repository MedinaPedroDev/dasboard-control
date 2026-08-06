import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { getConfig } from '../src/config/env.js';
import { createPool } from '../src/db/pool.js';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const sql = await fs.readFile(path.join(root, 'src/db/schema.sql'), 'utf8');
const pool = createPool(getConfig().db);

async function column(name, table) {
  const rows = await pool.query(
    `SELECT DATA_TYPE AS dataType FROM information_schema.COLUMNS
     WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = ? AND COLUMN_NAME = ?`,
    [table, name]
  );
  return rows[0] ?? null;
}

async function constraint(name, table) {
  const rows = await pool.query(
    `SELECT CONSTRAINT_NAME FROM information_schema.TABLE_CONSTRAINTS
     WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = ? AND CONSTRAINT_NAME = ?`,
    [table, name]
  );
  return rows[0] ?? null;
}

try {
  for (const statement of sql.split(/;\s*(?:\r?\n|$)/).filter(Boolean)) {
    await pool.query(statement);
  }

  if (!(await column('vpn_type', 'vpns'))) {
    await pool.query(`ALTER TABLE vpns ADD COLUMN vpn_type ENUM('normal', 'permanent') NOT NULL DEFAULT 'normal' AFTER description`);
  }
  if (!(await column('is_enabled', 'vpns'))) {
    await pool.query('ALTER TABLE vpns ADD COLUMN is_enabled BOOLEAN NOT NULL DEFAULT FALSE AFTER vpn_type');
  }

  const startsAt = await column('starts_at', 'assignments');
  const endsAt = await column('ends_at', 'assignments');
  if (startsAt?.dataType !== 'date' || endsAt?.dataType !== 'date') {
    if (await constraint('chk_assignment_period', 'assignments')) {
      await pool.query('ALTER TABLE assignments DROP CONSTRAINT chk_assignment_period');
    }
    await pool.query('ALTER TABLE assignments MODIFY starts_at DATE NOT NULL, MODIFY ends_at DATE NOT NULL');
    await pool.query('ALTER TABLE assignments ADD CONSTRAINT chk_assignment_period CHECK (ends_at >= starts_at)');
  }
  console.log('Esquema aplicado correctamente.');
} finally {
  await pool.end();
}
