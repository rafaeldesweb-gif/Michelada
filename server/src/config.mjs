import 'dotenv/config';

const requiredSecret = process.env.SESSION_SECRET || 'development-only-michelada-session-secret';

export const config = Object.freeze({
  nodeEnv: process.env.NODE_ENV || 'development',
  port: Number(process.env.PORT || 8080),
  appOrigin: process.env.APP_ORIGIN || 'http://localhost:8080',
  sessionSecret: requiredSecret,
  mysqlUrl: process.env.MYSQL_URL || '',
  paypalClientId: process.env.PAYPAL_CLIENT_ID || '',
  paypalClientSecret: process.env.PAYPAL_CLIENT_SECRET || '',
  paypalBaseUrl: process.env.PAYPAL_BASE_URL || 'https://api-m.sandbox.paypal.com',
  paypalWebhookId: process.env.PAYPAL_WEBHOOK_ID || '',
  platformFeeBps: Number(process.env.PLATFORM_FEE_BPS || 1000),
  routerApiBaseUrl: process.env.ROUTER_API_BASE_URL || '',
  routerApiToken: process.env.ROUTER_API_TOKEN || '',
  bootstrapAdminEmail: process.env.BOOTSTRAP_ADMIN_EMAIL || '',
  bootstrapAdminPassword: process.env.BOOTSTRAP_ADMIN_PASSWORD || '',
  demoAccessEnabled: (process.env.NODE_ENV || 'development') !== 'production' && process.env.DEMO_ACCESS_ENABLED !== 'false',
  isProduction: (process.env.NODE_ENV || 'development') === 'production',
});

if (config.isProduction && config.sessionSecret.length < 43) {
  throw new Error('SESSION_SECRET debe tener al menos 43 caracteres en producción');
}
