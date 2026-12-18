import { createServer } from 'node:http';
import { createApp } from './app.mjs';
import { createMemoryStore } from './store.mjs';
import { createMysqlStore } from './mysql-store.mjs';
import { config } from './config.mjs';
import { createPaypalClient } from './paypal.mjs';
import { createRouterClient } from './router.mjs';
import { bootstrapSuperadmin } from './bootstrap.mjs';

const store = config.mysqlUrl ? await createMysqlStore(config.mysqlUrl, {
  connectionLimit: config.mysqlPoolSize,
  queueLimit: config.mysqlQueueLimit,
  connectTimeout: config.mysqlConnectTimeoutMs,
}) : await createMemoryStore();
const bootstrapped = await bootstrapSuperadmin(store, { email: config.bootstrapAdminEmail, password: config.bootstrapAdminPassword });
const paypal = config.paypalClientId && config.paypalClientSecret
  ? createPaypalClient({ clientId: config.paypalClientId, clientSecret: config.paypalClientSecret, baseUrl: config.paypalBaseUrl })
  : null;
const router = config.routerApiBaseUrl && config.routerApiToken
  ? createRouterClient({ baseUrl: config.routerApiBaseUrl, token: config.routerApiToken })
  : null;
const app = createApp({ store, paypal, router });
const server = createServer(app);

server.listen(config.port, '0.0.0.0', () => {
  console.log(`Michelada API escuchando en ${config.appOrigin} (${store.mode})${bootstrapped ? ' · Superadmin inicial creado' : ''}`);
});

let shuttingDown = false;
const shutdown = (signal) => {
  if (shuttingDown) return;
  shuttingDown = true;
  console.log(`Cerrando Michelada por ${signal}`);
  server.close(async () => {
    await store.close?.();
    process.exit(0);
  });
};
process.once('SIGINT', () => shutdown('SIGINT'));
process.once('SIGTERM', () => shutdown('SIGTERM'));
