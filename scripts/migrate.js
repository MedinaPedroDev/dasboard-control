import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { getConfig } from '../src/config/env.js';
import { createPool } from '../src/db/pool.js';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const sql = await fs.readFile(path.join(root, 'src/db/schema.sql'), 'utf8');
const pool = createPool(getConfig().db);

try {
  for (const statement of sql.split(/;\s*(?:\r?\n|$)/).filter(Boolean)) {
    await pool.query(statement);
  }
  console.log('Esquema aplicado correctamente.');
} finally {
  await pool.end();
}
