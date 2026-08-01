import { getConfig } from './config/env.js';
import { createPool } from './db/pool.js';
import { createApp } from './app.js';

const config = getConfig();
const pool = createPool(config.db);
const app = createApp({ pool, config });
const server = app.listen(config.port, () => console.log(`Panel VPN disponible en http://localhost:${config.port}`));

async function stop() {
  server.close();
  await pool.end();
}
process.on('SIGINT', stop);
process.on('SIGTERM', stop);
