import path from 'node:path';
import { fileURLToPath } from 'node:url';
import express from 'express';
import session from 'express-session';
import MySQLStoreFactory from 'express-mysql-session';
import helmet from 'helmet';
import { authRoutes } from './modules/auth/routes.js';
import { csrf, requireAuth } from './modules/auth/middleware.js';
import { dashboard } from './modules/vpns/service.js';
import { vpnRoutes } from './modules/vpns/routes.js';
import { userRoutes } from './modules/users/routes.js';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

export function createApp({ pool, config }) {
  const app = express();
  const MySQLStore = MySQLStoreFactory(session);
  if (config.trustProxy) app.set('trust proxy', 1);
  app.set('view engine', 'ejs');
  app.set('views', path.join(root, 'src/frontend/views'));
  app.use(helmet({ contentSecurityPolicy: false }));
  app.use(express.urlencoded({ extended: false }));
  app.use(express.static(path.join(root, 'src/frontend/public')));
  app.use(session({
    store: new MySQLStore({ ...config.db, createDatabaseTable: true, schema: { tableName: 'web_sessions' } }),
    secret: config.sessionSecret,
    resave: false,
    saveUninitialized: false,
    cookie: { httpOnly: true, sameSite: 'lax', secure: config.env === 'production', maxAge: 60 * 60 * 1000 }
  }));
  app.use(csrf);
  app.use((req, res, next) => {
    res.locals.currentUser = req.session.user ?? null;
    res.locals.sessionExpiresAt = req.session.expiresAt ?? null;
    res.locals.path = req.path;
    next();
  });

  app.use(authRoutes(pool));
  app.use(requireAuth);
  app.get('/', async (req, res, next) => {
    try { res.render('dashboard', await dashboard(pool, req.query)); } catch (error) { next(error); }
  });
  app.use(vpnRoutes(pool));
  app.use(userRoutes(pool));
  app.use((req, res) => res.status(404).render('errors/404'));
  app.use((error, req, res, next) => {
    console.error(error);
    res.status(500).render('errors/500');
  });
  return app;
}
