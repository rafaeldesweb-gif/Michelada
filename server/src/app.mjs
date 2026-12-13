import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { z } from 'zod';
import { config } from './config.mjs';
import { createAccessToken, readAccessToken, verifyPassword } from './security.mjs';

const registerSchema = z.object({
  name: z.string().trim().min(2).max(80),
  email: z.string().trim().email().max(160),
  password: z.string().min(8).max(128),
  acceptedLegal: z.literal(true),
});

const loginSchema = z.object({ email: z.string().trim().email(), password: z.string().min(1), deviceId: z.string().trim().min(3).max(160).optional() });
const messageSchema = z.object({ recipientId: z.string().min(1), body: z.string().trim().min(1).max(2000) });
const redeemSchema = z.object({ code: z.string().trim().min(4).max(32) });
const issueCodeSchema = z.object({ planId: z.string().min(1) });
const paypalOrderSchema = z.object({ planId: z.string().min(1), merchantId: z.string().trim().min(1).max(80).optional(), returnUrl: z.string().url(), cancelUrl: z.string().url() });
const paypalCaptureSchema = z.object({ orderId: z.string().min(1).max(120) });
const suspendSchema = z.object({ userId: z.string().min(1).max(80) });
const demoAccessSchema = z.object({ role: z.enum(['USER', 'BUSINESS', 'ADMIN', 'SUPERADMIN']) });

export const createApp = ({ store, paypal = null, router = null }) => {
  const app = express();
  const demoDirectory = fileURLToPath(new URL('../../demo', import.meta.url));
  app.disable('x-powered-by');
  app.use(helmet());
  app.use(cors({ origin: config.appOrigin, credentials: true }));
  app.use(express.json({ limit: '1mb' }));
  app.use(express.static(demoDirectory, { index: 'index.html' }));

  const sendError = (res, status, code, message) => res.status(status).json({ error: code, message });
  const attempts = new Map();
  const authRateLimit = (req, res, next) => {
    const key = `${req.ip}:${req.path}`;
    const current = attempts.get(key) || { count: 0, resetAt: Date.now() + 15 * 60 * 1000 };
    if (current.resetAt <= Date.now()) { current.count = 0; current.resetAt = Date.now() + 15 * 60 * 1000; }
    current.count += 1;
    attempts.set(key, current);
    if (current.count > 10) return sendError(res, 429, 'TOO_MANY_ATTEMPTS', 'Demasiados intentos. Espera unos minutos.');
    return next();
  };

  const authenticate = async (req, res, next) => {
    const header = req.get('authorization') || '';
    const token = header.startsWith('Bearer ') ? header.slice(7) : null;
    const sessionId = readAccessToken(token, config.sessionSecret);
    if (!sessionId) return sendError(res, 401, 'UNAUTHENTICATED', 'Inicia sesión para continuar');
    const session = await store.getSession(sessionId);
    const user = session ? await store.getUser(session.userId) : null;
    if (!session || !user) return sendError(res, 401, 'SESSION_EXPIRED', 'La sesión ya no está activa');
    req.auth = { session, user };
    return next();
  };

  const requireRole = (...roles) => (req, res, next) => {
    if (!roles.includes(req.auth.user.role)) return sendError(res, 403, 'FORBIDDEN', 'No tienes permisos para esta acción');
    return next();
  };

  app.get('/api/health', async (_req, res) => res.json({ status: 'ok', mode: store.mode, timestamp: new Date().toISOString() }));

  app.post('/api/demo/access', async (req, res) => {
    if (!config.demoAccessEnabled || store.mode !== 'memory') return sendError(res, 404, 'DEMO_ACCESS_DISABLED', 'El acceso de demostración está desactivado');
    const parsed = demoAccessSchema.safeParse(req.body);
    if (!parsed.success) return sendError(res, 400, 'INVALID_DEMO_ROLE', 'Rol de demostración inválido');
    const { user, session } = await store.createDemoAccess(parsed.data.role);
    return res.json({ token: createAccessToken(session.id, config.sessionSecret), user, demo: true });
  });

  app.post('/api/auth/register', authRateLimit, async (req, res) => {
    const parsed = registerSchema.safeParse(req.body);
    if (!parsed.success) return sendError(res, 400, 'INVALID_REGISTRATION', 'Completa nombre, correo, contraseña y aceptación legal');
    try {
      const user = await store.createUser(parsed.data);
      return res.status(201).json({ user });
    } catch (error) {
      if (error.message === 'EMAIL_ALREADY_EXISTS') return sendError(res, 409, error.message, 'Ese correo ya está registrado');
      return sendError(res, 500, 'REGISTRATION_FAILED', 'No se pudo crear la cuenta');
    }
  });

  app.post('/api/auth/login', authRateLimit, async (req, res) => {
    const parsed = loginSchema.safeParse(req.body);
    if (!parsed.success) return sendError(res, 400, 'INVALID_LOGIN', 'Correo o contraseña inválidos');
    const user = await store.findUserByEmail(parsed.data.email);
    if (!user || !(await verifyPassword(parsed.data.password, user.passwordHash))) return sendError(res, 401, 'INVALID_LOGIN', 'Correo o contraseña inválidos');
    const session = await store.createSession(user.id, parsed.data.deviceId);
    const token = createAccessToken(session.id, config.sessionSecret);
    return res.json({ token, user: publicUser(user), expiresAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString() });
  });

  app.post('/api/auth/logout', authenticate, async (req, res) => {
    await store.revokeSession(req.auth.session.id);
    return res.status(204).send();
  });

  app.get('/api/auth/me', authenticate, async (req, res) => res.json({ user: publicUser(req.auth.user), session: { id: req.auth.session.id, lastSeenAt: req.auth.session.lastSeenAt } }));
  app.get('/api/feed', async (_req, res) => res.json({ businesses: await store.listBusinesses(), stories: await store.listStories(), plans: await store.listPlans() }));
  app.get('/api/businesses', async (_req, res) => res.json({ businesses: await store.listBusinesses() }));
  app.get('/api/stories', async (_req, res) => res.json({ stories: await store.listStories() }));
  app.get('/api/internet/plans', async (_req, res) => res.json({ plans: await store.listPlans(), currency: 'USD' }));

  app.post('/api/internet/redeem', authenticate, async (req, res) => {
    const parsed = redeemSchema.safeParse(req.body);
    if (!parsed.success) return sendError(res, 400, 'INVALID_CODE', 'Escribe un código válido');
    try { return res.json({ activation: await store.redeemCode(req.auth.user.id, parsed.data.code) }); }
    catch { return sendError(res, 400, 'INVALID_OR_USED_CODE', 'El código no existe o ya fue utilizado'); }
  });

  app.post('/api/payments/paypal/order', authenticate, async (req, res) => {
    if (!paypal) return sendError(res, 503, 'PAYMENTS_NOT_CONFIGURED', 'PayPal todavía no está configurado en este servidor');
    const parsed = paypalOrderSchema.safeParse(req.body);
    if (!parsed.success) return sendError(res, 400, 'INVALID_PAYMENT_REQUEST', 'Datos de pago inválidos');
    const plan = (await store.listPlans()).find((item) => item.id === parsed.data.planId);
    if (!plan) return sendError(res, 404, 'PLAN_NOT_FOUND', 'El plan no existe');
    const amountUsd = plan.priceUsdCents / 100;
    const platformFeeUsd = Math.round(plan.priceUsdCents * (config.platformFeeBps / 10000)) / 100;
    try {
      const order = await paypal.createOrder({ amountUsd, platformFeeUsd, merchantId: parsed.data.merchantId, returnUrl: parsed.data.returnUrl, cancelUrl: parsed.data.cancelUrl });
      return res.status(201).json({ provider: 'paypal', orderId: order.id, status: order.status, links: order.links || [], breakdown: { totalUsd: amountUsd, platformFeeUsd, merchantUsd: amountUsd - platformFeeUsd } });
    } catch (error) { console.error('[paypal order]', error.message); return sendError(res, 502, 'PAYPAL_ORDER_FAILED', 'PayPal no pudo crear la orden'); }
  });

  app.post('/api/payments/paypal/capture', authenticate, async (req, res) => {
    if (!paypal) return sendError(res, 503, 'PAYMENTS_NOT_CONFIGURED', 'PayPal todavía no está configurado en este servidor');
    const parsed = paypalCaptureSchema.safeParse(req.body);
    if (!parsed.success) return sendError(res, 400, 'INVALID_PAYMENT_REQUEST', 'Orden inválida');
    try { return res.json({ provider: 'paypal', capture: await paypal.captureOrder(parsed.data.orderId) }); }
    catch (error) { console.error('[paypal capture]', error.message); return sendError(res, 502, 'PAYPAL_CAPTURE_FAILED', 'PayPal no pudo confirmar la orden'); }
  });

  app.post('/api/payments/paypal/webhook', async (req, res) => {
    if (!paypal || !config.paypalWebhookId) return sendError(res, 503, 'PAYMENTS_NOT_CONFIGURED', 'El webhook de PayPal todavía no está configurado');
    try {
      const verified = await paypal.verifyWebhook({ webhookId: config.paypalWebhookId, headers: req.headers, event: req.body });
      if (!verified) return sendError(res, 400, 'INVALID_PAYPAL_WEBHOOK', 'Firma de webhook inválida');
      return res.status(200).json({ received: true });
    } catch (error) { console.error('[paypal webhook]', error.message); return sendError(res, 502, 'PAYPAL_WEBHOOK_FAILED', 'No se pudo verificar el webhook'); }
  });

  app.get('/api/messages', authenticate, async (req, res) => res.json({ messages: await store.listMessages(req.auth.user.id) }));
  app.post('/api/messages', authenticate, async (req, res) => {
    const parsed = messageSchema.safeParse(req.body);
    if (!parsed.success) return sendError(res, 400, 'INVALID_MESSAGE', 'El mensaje no puede estar vacío');
    return res.status(201).json({ message: await store.createMessage({ senderId: req.auth.user.id, ...parsed.data }) });
  });

  app.get('/api/admin/summary', authenticate, requireRole('ADMIN', 'SUPERADMIN'), async (_req, res) => res.json(await store.summary()));
  app.post('/api/admin/codes', authenticate, requireRole('ADMIN', 'SUPERADMIN'), async (req, res) => {
    const parsed = issueCodeSchema.safeParse(req.body);
    if (!parsed.success) return sendError(res, 400, 'INVALID_PLAN', 'Selecciona un plan');
    return res.status(201).json({ code: await store.issueCode({ ...parsed.data, issuedBy: req.auth.user.id }) });
  });

  app.get('/api/admin/router/status', authenticate, requireRole('ADMIN', 'SUPERADMIN'), async (_req, res) => {
    if (!router) return sendError(res, 503, 'ROUTER_NOT_CONFIGURED', 'El router local todavía no está configurado');
    try { return res.json(await router.status()); } catch (error) { console.error('[router status]', error.message); return sendError(res, 502, 'ROUTER_UNAVAILABLE', 'El router no está disponible'); }
  });

  app.get('/api/admin/router/sessions', authenticate, requireRole('SUPERADMIN'), async (_req, res) => {
    if (!router) return sendError(res, 503, 'ROUTER_NOT_CONFIGURED', 'El router local todavía no está configurado');
    try { return res.json({ sessions: await router.sessions() }); } catch (error) { console.error('[router sessions]', error.message); return sendError(res, 502, 'ROUTER_UNAVAILABLE', 'El router no está disponible'); }
  });

  app.post('/api/admin/router/suspend', authenticate, requireRole('SUPERADMIN'), async (req, res) => {
    if (!router) return sendError(res, 503, 'ROUTER_NOT_CONFIGURED', 'El router local todavía no está configurado');
    const parsed = suspendSchema.safeParse(req.body);
    if (!parsed.success) return sendError(res, 400, 'INVALID_USER', 'Usuario inválido');
    try { return res.json({ result: await router.suspend(parsed.data.userId) }); } catch (error) { console.error('[router suspend]', error.message); return sendError(res, 502, 'ROUTER_UNAVAILABLE', 'El router no está disponible'); }
  });

  app.use((error, _req, res, _next) => { console.error('[internal]', error); return sendError(res, 500, 'INTERNAL_ERROR', 'Error interno'); });
  return app;
};

const publicUser = ({ passwordHash, ...user }) => user;
