import dotenv from 'dotenv';

// Load environment variables before importing route modules.
dotenv.config();

import cors from 'cors';
import express from 'express';
import rateLimit from 'express-rate-limit';
import notificationRoutes from './routes/notifications.js';
import storefrontRoutes from './routes/storefront.js';
import { isErpConfigured } from './erp-client.js';
import { startTrackingNotificationScheduler } from './services/tracking-notifications.js';
import { startNotificationAdminServer } from './notification-admin-server.js';

const app = express();
const port: number = Number(process.env.PORT) || 3001;
const apiVersion =
  process.env.ALCLEAN_API_VERSION?.trim() ||
  process.env.GIT_COMMIT_SHA?.trim() ||
  process.env.SOURCE_VERSION?.trim() ||
  process.env.npm_package_version?.trim() ||
  'development';
// Trust forwarded client addresses only from the configured proxy network.
// The loopback default is safe for Nginx running on the same host and avoids
// accepting spoofed X-Forwarded-* headers on direct network connections.
const trustProxy = process.env.TRUST_PROXY?.trim() || 'loopback';
app.set('trust proxy', trustProxy);
const allowedOrigins = (process.env.ALLOWED_ORIGINS || '')
  .split(',')
  .map((origin) => origin.trim())
  .filter(Boolean);
const isProduction = process.env.NODE_ENV === 'production';
export function validateProductionConfiguration(env: NodeJS.ProcessEnv): void {
  if (!env.ALLOWED_ORIGINS?.split(',').some((origin) => origin.trim())) {
    throw new Error('ALLOWED_ORIGINS is required in production');
  }
  if (
    !(env.ALCLEAN_ERP_API_BASE_URL || env.ERP_API_BASE_URL) ||
    !env.ALCLEAN_ERP_IOS_KEY ||
    !env.ALCLEAN_ERP_ANDROID_KEY
  ) {
    throw new Error('Alclean ERP base URL and iOS/Android keys are required in production');
  }
  if (!env.ALCLEAN_NOTIFICATION_IDENTITY_SECRET) {
    throw new Error('ALCLEAN_NOTIFICATION_IDENTITY_SECRET is required in production');
  }
  if (
    Boolean(env.ALBIZCO_ERP_IOS_KEY) !== Boolean(env.ALBIZCO_ERP_ANDROID_KEY)
  ) {
    throw new Error('Configure both Albizco iOS and Android ERP keys, or neither');
  }
  if (
    !env.FIREBASE_PROJECT_ID ||
    !env.FIREBASE_PRIVATE_KEY ||
    !env.FIREBASE_CLIENT_EMAIL
  ) {
    throw new Error('Firebase credentials are required in production');
  }
}
if (isProduction) validateProductionConfiguration(process.env);

const nativeAppOrigins = ['https://localhost', 'capacitor://localhost'];
if (!isProduction) nativeAppOrigins.push('http://localhost');
const trustedOrigins = new Set([...allowedOrigins, ...nativeAppOrigins]);

const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 20,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
});
const registrationLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 30,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
});
const quoteLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 120,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
});
const orderLimiter = rateLimit({
  windowMs: 60 * 60 * 1000,
  limit: 20,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
});

app.use(
  cors({
    origin:
      allowedOrigins.length > 0
        ? (origin, callback) => {
            if (!origin || trustedOrigins.has(origin)) {
              callback(null, true);
              return;
            }

            callback(new Error(`Origin not allowed by CORS: ${origin}`));
          }
        : !isProduction,
    credentials: true,
    methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],
    allowedHeaders: [
      'Content-Type',
      'Authorization',
      'If-None-Match',
      'X-Alclean-Platform',
      'X-App-Platform',
      'X-Storefront-Site',
    ],
    exposedHeaders: ['X-AlClean-API-Version', 'X-AlClean-Request-ID', 'ETag', 'Cache-Control'],
  }),
);
app.use((_req, res, next) => {
  res.setHeader('X-AlClean-API-Version', apiVersion);
  next();
});
app.use(express.json({ limit: '32kb' }));

const healthCheck = (_req: express.Request, res: express.Response) => {
  res.json({
    status: 'ok',
    apiVersion,
    capabilities: { erpStorefront: true, mobileOtp: true, profileUpdate: true, accountDeletion: true },
    timestamp: new Date().toISOString(),
    environment: process.env.NODE_ENV || 'development',
    services: {
      notifications: {
        configured: !!(
          process.env.FIREBASE_PROJECT_ID &&
          process.env.FIREBASE_PRIVATE_KEY &&
          process.env.FIREBASE_CLIENT_EMAIL
        ),
      },
      erp: {
        configured: isErpConfigured('alclean'),
        sites: {
          alclean: { configured: isErpConfigured('alclean') },
          albizco: { configured: isErpConfigured('albizco') },
        },
      },
    },
    info: 'ERP credentials are kept on the backend. Frontend calls only allowlisted /api/storefront/v1 routes.',
  });
};

app.get('/health', healthCheck);

app.use(
  [
    '/api/storefront/v1/auth/start',
    '/api/storefront/v1/auth/verify',
    '/api/storefront/v1/track',
  ],
  authLimiter,
);
app.use('/api/notifications/register', registrationLimiter);
app.use('/api/storefront/v1/delivery-quote', quoteLimiter);
app.use('/api/storefront/v1/quotations', orderLimiter);
app.use('/api/storefront/v1/orders', orderLimiter);

app.use('/api/notifications', notificationRoutes);
app.use('/api/storefront/v1', storefrontRoutes);

app.use((_req, res) => {
  res.status(404).json({ error: 'Not found' });
});

app.use(
  (
    err: any,
    _req: express.Request,
    res: express.Response,
    _next: express.NextFunction,
  ) => {
    console.error('[Error]', err);
    const status = Number(err.status || err.statusCode);
    res
      .status(status >= 400 && status < 600 ? status : 500)
      .json({
        ok: false,
        error: err.code || 'internal_error',
        message: err.message || 'Internal server error',
      });
  },
);

if (process.env.NODE_ENV !== 'test') {
  app.listen(port, '0.0.0.0', () => {
    console.log('--------------------------------');
    console.log('Alclean / Albizco ERP API Gateway');
    console.log('--------------------------------');
    console.log(`Port: ${port}`);
    console.log(`Environment: ${process.env.NODE_ENV || 'development'}`);
    console.log(`Trust proxy: ${trustProxy}`);
    console.log(
      `Firebase: ${
        process.env.FIREBASE_PROJECT_ID &&
        process.env.FIREBASE_PRIVATE_KEY &&
        process.env.FIREBASE_CLIENT_EMAIL
          ? 'Configured'
          : 'Not configured'
      }`,
    );
    const keyState = (name: string) => process.env[name]?.trim() ? 'configured' : 'MISSING';
    console.log(
      `Alclean ERP: ${isErpConfigured('alclean') ? 'configured' : 'NOT CONFIGURED'} ` +
      `(iOS key: ${keyState('ALCLEAN_ERP_IOS_KEY')}, Android key: ${keyState('ALCLEAN_ERP_ANDROID_KEY')})`,
    );
    console.log(
      `Albizco ERP: ${isErpConfigured('albizco') ? 'configured' : 'NOT CONFIGURED'} ` +
      `(iOS key: ${keyState('ALBIZCO_ERP_IOS_KEY')}, Android key: ${keyState('ALBIZCO_ERP_ANDROID_KEY')})`,
    );
    console.log('Product, customer and order data source: ERP API.');
    console.log('ERP keys are selected by storefront and platform and are never sent to the app.');
    console.log('');
    console.log('Available routes:');
    console.log(`API version: ${apiVersion}`);
    console.log('  GET  /health');
    console.log('  GET  /api/storefront/v1/site|collections|products|search|resolve');
    console.log('  POST /api/storefront/v1/auth/start|auth/verify|delivery-quote|orders|track');
    console.log('  GET/POST/PUT/DELETE /api/storefront/v1/account');
    console.log('  POST /api/storefront/v1/quotations');
    console.log('  POST /api/notifications/register');
    console.log('--------------------------------');
    startTrackingNotificationScheduler();
  });
  startNotificationAdminServer();
}

export default app;
