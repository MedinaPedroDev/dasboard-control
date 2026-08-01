import 'dotenv/config';

const required = ['SESSION_SECRET', 'DB_NAME', 'DB_USER', 'DB_PASSWORD'];

export function getConfig() {
  const missing = required.filter((name) => !process.env[name]);
  if (missing.length > 0) {
    throw new Error(`Faltan variables de entorno: ${missing.join(', ')}`);
  }

  return {
    env: process.env.NODE_ENV ?? 'development',
    port: Number(process.env.PORT ?? 3000),
    timezone: process.env.APP_TIMEZONE ?? 'America/Caracas',
    sessionSecret: process.env.SESSION_SECRET,
    trustProxy: process.env.TRUST_PROXY === '1',
    db: {
      host: process.env.DB_HOST ?? '127.0.0.1',
      port: Number(process.env.DB_PORT ?? 3306),
      database: process.env.DB_NAME,
      user: process.env.DB_USER,
      password: process.env.DB_PASSWORD,
      connectionLimit: 5
    }
  };
}
