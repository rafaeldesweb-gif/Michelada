import 'dotenv/config';

const nodeEnv = process.env.NODE_ENV || 'development';
const rawSessionSecret = process.env.SESSION_SECRET || '';
const sessionSecret = rawSessionSecret || 'development-only-michelada-session-secret';
const port = Number(process.env.PORT || 8080);
const appOrigin = process.env.APP_ORIGIN || 'http://localhost:8080';
const mysqlUrl = process.env.MYSQL_URL || '';
const mysqlPoolSize = Number(process.env.MYSQL_POOL_SIZE || 20);
const mysqlQueueLimit = Number(process.env.MYSQL_QUEUE_LIMIT || 100);
const mysqlConnectTimeoutMs = Number(process.env.MYSQL_CONNECT_TIMEOUT_MS || 10000);
const platformFeeBps = Number(process.env.PLATFORM_FEE_BPS || 1000);
const isProduction = nodeEnv === 'production';

let parsedAppOrigin;
try { parsedAppOrigin = new URL(appOrigin); } catch { throw new Error('APP_ORIGIN debe ser una URL válida'); }
if (!['http:', 'https:'].includes(parsedAppOrigin.protocol) || parsedAppOrigin.pathname !== '/' || parsedAppOrigin.search || parsedAppOrigin.hash) {
  throw new Error('APP_ORIGIN debe ser un origen HTTP(S) sin ruta ni parámetros');
}
if (!Number.isInteger(port) || port < 1 || port > 65535) throw new Error('PORT debe ser un puerto entre 1 y 65535');
if (!Number.isInteger(mysqlPoolSize) || mysqlPoolSize < 1 || mysqlPoolSize > 100) throw new Error('MYSQL_POOL_SIZE debe estar entre 1 y 100');
if (!Number.isInteger(mysqlQueueLimit) || mysqlQueueLimit < 0 || mysqlQueueLimit > 10000) throw new Error('MYSQL_QUEUE_LIMIT debe estar entre 0 y 10000');
if (!Number.isInteger(mysqlConnectTimeoutMs) || mysqlConnectTimeoutMs < 1000 || mysqlConnectTimeoutMs > 120000) throw new Error('MYSQL_CONNECT_TIMEOUT_MS debe estar entre 1000 y 120000');
if (!Number.isFinite(platformFeeBps) || platformFeeBps < 0 || platformFeeBps > 10000) throw new Error('PLATFORM_FEE_BPS debe estar entre 0 y 10000');
if (isProduction && !rawSessionSecret) throw new Error('SESSION_SECRET debe configurarse explícitamente en producción');
if (isProduction && sessionSecret.length < 43) throw new Error('SESSION_SECRET debe tener al menos 43 caracteres en producción');
if (isProduction && !mysqlUrl) throw new Error('MYSQL_URL debe configurarse en producción; el almacén en memoria no es válido');
if (Boolean(process.env.BOOTSTRAP_ADMIN_EMAIL) !== Boolean(process.env.BOOTSTRAP_ADMIN_PASSWORD)) throw new Error('BOOTSTRAP_ADMIN_EMAIL y BOOTSTRAP_ADMIN_PASSWORD deben configurarse juntos');
if (process.env.BOOTSTRAP_ADMIN_PASSWORD && process.env.BOOTSTRAP_ADMIN_PASSWORD.length < 8) throw new Error('BOOTSTRAP_ADMIN_PASSWORD debe tener al menos 8 caracteres');

const paypalBaseUrl = process.env.PAYPAL_BASE_URL || 'https://api-m.sandbox.paypal.com';
try {
  const parsedPaypalBaseUrl = new URL(paypalBaseUrl);
  if (parsedPaypalBaseUrl.protocol !== 'https:') throw new Error('PAYPAL_BASE_URL debe usar HTTPS');
} catch (error) {
  if (error.message === 'PAYPAL_BASE_URL debe usar HTTPS') throw error;
  throw new Error('PAYPAL_BASE_URL debe ser una URL HTTPS válida');
}

export const config = Object.freeze({
  nodeEnv,
  port,
  appOrigin,
  sessionSecret,
  mysqlUrl,
  mysqlPoolSize,
  mysqlQueueLimit,
  mysqlConnectTimeoutMs,
  paypalClientId: process.env.PAYPAL_CLIENT_ID || '',
  paypalClientSecret: process.env.PAYPAL_CLIENT_SECRET || '',
  paypalBaseUrl,
  paypalWebhookId: process.env.PAYPAL_WEBHOOK_ID || '',
  platformFeeBps,
  routerApiBaseUrl: process.env.ROUTER_API_BASE_URL || '',
  routerApiToken: process.env.ROUTER_API_TOKEN || '',
  bootstrapAdminEmail: process.env.BOOTSTRAP_ADMIN_EMAIL || '',
  bootstrapAdminPassword: process.env.BOOTSTRAP_ADMIN_PASSWORD || '',
  demoAccessEnabled: (process.env.NODE_ENV || 'development') !== 'production' && process.env.DEMO_ACCESS_ENABLED !== 'false',
  isProduction,
});
