import express from 'express';
import QRCode from 'qrcode';
import cors from 'cors';
import helmet from 'helmet';
import path from 'node:path';
import { mkdirSync } from 'node:fs';
import { unlink, writeFile } from 'node:fs/promises';
import { randomUUID } from 'node:crypto';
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
const profileSchema = z.object({
  name: z.string().trim().min(2).max(80),
  avatar: z.string().regex(/^(?:[A-Z]|✦|☀|🌴)$/),
  avatarUrl: z.string().regex(/^\/uploads\/avatar-[a-f0-9-]+\.(?:jpg|jpeg|png|webp|gif)$/).optional().or(z.literal('')),
  currentPassword: z.string().min(1).max(128).optional().or(z.literal('')),
  newPassword: z.string().min(8).max(128).optional().or(z.literal('')),
}).refine((data) => Boolean(data.currentPassword) === Boolean(data.newPassword), { message: 'Para cambiar la contraseña debes indicar la actual y la nueva', path: ['newPassword'] });
const messageSchema = z.object({ recipientId: z.string().min(1), body: z.string().trim().min(1).max(2000) });
const messageDirectoryQuerySchema = z.object({
  q: z.string().trim().max(80).default(''),
  page: z.coerce.number().int().min(1).max(100000).default(1),
  limit: z.coerce.number().int().min(1).max(50).default(30),
});
const messagePayloadPrefix = '__MICHELADA_MESSAGE__';
const parseInternalMessagePayload = (body) => {
  if (!body.startsWith(messagePayloadPrefix)) return null;
  try { const payload = JSON.parse(body.slice(messagePayloadPrefix.length)); return payload && typeof payload === 'object' ? payload : null; } catch { return null; }
};
const ratingSchema = z.object({ score: z.number().int().min(1).max(5) });
const redeemSchema = z.object({ code: z.string().trim().min(4).max(32) });
const paymentMethodSchema = z.enum(['CASH', 'CARD', 'TRANSFER']);
const issueCodeSchema = z.object({ planId: z.string().min(1), paymentMethod: paymentMethodSchema, amountCents: z.number().int().min(1).max(100000000) });
const paypalOrderSchema = z.object({ planId: z.string().min(1), merchantId: z.string().trim().min(1).max(80).optional(), returnUrl: z.string().url(), cancelUrl: z.string().url() });
const paypalCaptureSchema = z.object({ orderId: z.string().min(1).max(120) });
const suspendSchema = z.object({ userId: z.string().min(1).max(80) });
const bandwidthSchema = z.object({ userId: z.string().min(1).max(80), planId: z.string().min(1).max(40) });
const createBusinessSchema = z.object({ name: z.string().trim().min(2).max(120), category: z.string().trim().min(2).max(60), detail: z.string().trim().min(2).max(180), address: z.string().trim().max(240).optional().or(z.literal('')), phone: z.string().trim().max(40).optional().or(z.literal('')) });
const categorySchema = z.object({ name: z.string().trim().min(2).max(80) });
const businessSaleSchema = z.object({ businessId: z.string().min(1).max(80), planId: z.string().min(1).max(40), paymentMethod: paymentMethodSchema, amountCents: z.number().int().min(1).max(100000000) });
const addonSaleSchema = z.object({ businessId: z.string().min(1).max(80), addonType: z.enum(['PROMO_VIDEO', 'BANNER']), quantity: z.number().int().min(1).max(50), durationDays: z.number().int().min(1).max(3650).default(30), paymentMethod: paymentMethodSchema, amountCents: z.number().int().min(1).max(100000000) });
const internetPlanUpdateSchema = z.object({ name: z.string().trim().min(2).max(80), priceUsdCents: z.number().int().min(0).max(100000000), durationHours: z.number().int().min(1).max(87600), megabytes: z.number().int().min(1).max(100000000000), bandwidthMbps: z.number().positive().max(100000).optional().default(10) });
const businessPlanUpdateSchema = z.object({ name: z.string().trim().min(2).max(80), description: z.string().trim().min(2).max(240), priceUsdCents: z.number().int().min(0).max(100000000), maxPhotos: z.number().int().min(0).max(500), maxMenuItems: z.number().int().min(0).max(500), maxVideos: z.number().int().min(0).max(100), internetGigabytes: z.number().int().min(0).max(10000), features: z.array(z.string().trim().min(1).max(180)).max(20) });
const promoPlanUpdateSchema = z.object({ name: z.string().trim().min(2).max(120), priceUsdCents: z.number().int().min(1).max(100000000), durationDays: z.number().int().min(1).max(3650) });
const adminReportQuerySchema = z.object({ period: z.enum(['TODAY', 'WEEK', 'LAST_30', 'MONTH', 'RANGE']).default('TODAY'), from: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(), to: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional() });
const adminVisitorsQuerySchema = z.object({
  q: z.string().trim().max(80).default(''),
  page: z.coerce.number().int().min(1).max(100000).default(1),
  limit: z.coerce.number().int().min(1).max(50).default(30),
});
const securityEventsQuerySchema = z.object({
  days: z.coerce.number().int().min(1).max(90).default(7),
  action: z.string().trim().max(80).default(''),
  page: z.coerce.number().int().min(1).max(100000).default(1),
  limit: z.coerce.number().int().min(1).max(50).default(30),
});
const networkSettingsSchema = z.object({ contractedMbps: z.number().positive().max(100000) });
const routerSettingsSchema = z.object({
  name: z.string().trim().min(2).max(80),
  mode: z.enum(['ACCESS_POINT', 'REPEATER', 'ROUTER']),
  ssid: z.string().trim().min(2).max(64),
  channel: z.enum(['AUTO', '1', '6', '11', '36', '40', '44', '48']),
  enabled: z.boolean(),
  scheduleEnabled: z.boolean(),
  timezone: z.string().trim().min(1).max(80),
  days: z.array(z.enum(['MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT', 'SUN'])).min(1).max(7),
  startTime: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/),
  endTime: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/),
});
const officeExpenseUpdateSchema = z.object({ name: z.string().trim().min(2).max(80), description: z.string().trim().max(240), amountCents: z.number().int().min(0).max(100000000), isRecurring: z.boolean().default(false), periodStart: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional().or(z.literal('')), periodEnd: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional().or(z.literal('')) }).refine((data) => !data.periodStart || !data.periodEnd || data.periodStart <= data.periodEnd, { message: 'El inicio del período no puede ser posterior al final', path: ['periodEnd'] });
const demoAccessSchema = z.object({ role: z.enum(['USER', 'BUSINESS', 'ADMIN', 'SUPERADMIN']), planId: z.enum(['basico', 'impulso', 'bisness', 'vip', 'elite']).optional() });
const businessContentItemSchema = z.object({ url: z.string().trim().max(500).optional().or(z.literal('')), label: z.string().trim().max(80).optional().or(z.literal('')), categoryId: z.string().trim().max(40).optional().or(z.literal('')), title: z.string().trim().max(120), text: z.string().trim().max(250).optional().or(z.literal('')), priceText: z.string().trim().max(80).optional().or(z.literal('')) });
const businessContentSchema = z.object({ title: z.string().trim().min(2).max(160), bannerLabel: z.string().trim().max(80).optional().or(z.literal('')), slogan: z.string().trim().max(120), description: z.string().trim().max(500), address: z.string().trim().max(240), phone: z.string().trim().max(40), hours: z.string().trim().max(100), priceRange: z.string().trim().max(10), bannerUrl: z.string().trim().max(500).optional().or(z.literal('')), photos: z.array(businessContentItemSchema).max(50).default([]), videos: z.array(businessContentItemSchema).max(10).default([]) });
const storySchema = z.object({ title: z.string().trim().max(80).optional().or(z.literal('')), text: z.string().trim().max(120).optional().or(z.literal('')), photoUrl: z.string().regex(/^\/uploads\/story-[a-f0-9-]+\.(?:jpg|jpeg|png|webp|gif|mp4|webm)$/).optional().or(z.literal('')), mediaKind: z.enum(['TEXT', 'IMAGE', 'VIDEO']).default('TEXT') }).refine((data) => Boolean(data.text || data.photoUrl), { message: 'Añade un texto o un archivo multimedia' });
const avatarMimeTypes = Object.freeze({ 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp', 'image/gif': 'gif' });
const storyMediaMimeTypes = Object.freeze({ 'image/jpeg': ['jpg', 'IMAGE'], 'image/png': ['png', 'IMAGE'], 'image/webp': ['webp', 'IMAGE'], 'image/gif': ['gif', 'IMAGE'], 'video/mp4': ['mp4', 'VIDEO'], 'video/webm': ['webm', 'VIDEO'] });
const messageMediaMimeTypes = Object.freeze({ 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp', 'image/gif': 'gif', 'audio/webm': 'webm', 'audio/ogg': 'ogg', 'audio/mpeg': 'mp3', 'audio/mp4': 'm4a', 'audio/wav': 'wav' });
const avatarHasValidSignature = (buffer, mimeType) => {
  if (mimeType === 'image/jpeg') return buffer.length >= 3 && buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff;
  if (mimeType === 'image/png') return buffer.length >= 8 && Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]).equals(buffer.subarray(0, 8));
  if (mimeType === 'image/webp') return buffer.length >= 12 && buffer.toString('ascii', 0, 4) === 'RIFF' && buffer.toString('ascii', 8, 12) === 'WEBP';
  if (mimeType === 'image/gif') return buffer.length >= 6 && ['GIF87a', 'GIF89a'].includes(buffer.toString('ascii', 0, 6));
  return false;
};
const mediaHasValidSignature = (buffer, mimeType) => {
  if (mimeType.startsWith('image/')) return avatarHasValidSignature(buffer, mimeType);
  if (mimeType === 'video/mp4' || mimeType === 'video/quicktime' || mimeType === 'audio/mp4') return buffer.length >= 12 && buffer.toString('ascii', 4, 8) === 'ftyp';
  if (mimeType === 'video/webm' || mimeType === 'audio/webm') return buffer.length >= 4 && buffer.subarray(0, 4).equals(Buffer.from([0x1a, 0x45, 0xdf, 0xa3]));
  if (mimeType === 'video/ogg' || mimeType === 'audio/ogg') return buffer.length >= 4 && buffer.toString('ascii', 0, 4) === 'OggS';
  if (mimeType === 'audio/wav') return buffer.length >= 12 && buffer.toString('ascii', 0, 4) === 'RIFF' && buffer.toString('ascii', 8, 12) === 'WAVE';
  if (mimeType === 'audio/mpeg') return buffer.length >= 3 && (buffer.toString('ascii', 0, 3) === 'ID3' || (buffer[0] === 0xff && (buffer[1] & 0xe0) === 0xe0));
  return false;
};

export const createApp = ({ store, paypal = null, router = null }) => {
  const app = express();
  const demoDirectory = fileURLToPath(new URL('../../demo', import.meta.url));
  const uploadDirectory = path.join(path.dirname(fileURLToPath(import.meta.url)), '../uploads');
  mkdirSync(uploadDirectory, { recursive: true });
  app.disable('x-powered-by');
  const secureAppOrigin = config.isProduction || config.appOrigin.startsWith('https://');
  app.use(helmet({
    crossOriginOpenerPolicy: secureAppOrigin ? { policy: 'same-origin' } : false,
    contentSecurityPolicy: {
      directives: {
        'img-src': ["'self'", 'data:', 'https://images.unsplash.com'],
        'media-src': ["'self'", 'https://storage.googleapis.com'],
        'upgrade-insecure-requests': secureAppOrigin ? [] : null,
      },
    },
  }));
  app.use('/uploads', express.static(uploadDirectory, { maxAge: '1h' }));
  app.use(cors({ origin: config.appOrigin, credentials: true }));
  app.use(express.json({ limit: '1mb' }));
  app.use(express.static(demoDirectory, { index: 'index.html' }));

  const sendError = (res, status, code, message) => res.status(status).json({ error: code, message });
  const recordSecurityEvent = (req, action, metadata = {}) => store.recordAuditEvent({ action, targetType: 'HTTP', targetId: req.path, metadata: { ip: req.socket?.remoteAddress || 'unknown', method: req.method, userAgent: String(req.get('user-agent') || '').slice(0, 200), ...metadata } }).catch(() => {});
  const attempts = new Map();
  const authRateLimit = (req, res, next) => {
    const now = Date.now();
    if (attempts.size > 1000) for (const [key, value] of attempts) if (value.resetAt <= now) attempts.delete(key);
    const key = `${req.ip}:${req.path}`;
    const current = attempts.get(key) || { count: 0, resetAt: Date.now() + 15 * 60 * 1000 };
    if (current.resetAt <= Date.now()) { current.count = 0; current.resetAt = Date.now() + 15 * 60 * 1000; }
    current.count += 1;
    attempts.set(key, current);
    if (current.count > 10) { void recordSecurityEvent(req, 'AUTH_RATE_LIMITED', { attemptCount: current.count }); return sendError(res, 429, 'TOO_MANY_ATTEMPTS', 'Demasiados intentos. Espera unos minutos.'); }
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

  const optionalUserId = async (req) => {
    const header = req.get('authorization') || '';
    const token = header.startsWith('Bearer ') ? header.slice(7) : null;
    const sessionId = readAccessToken(token, config.sessionSecret);
    if (!sessionId) return null;
    const session = await store.getSession(sessionId);
    return session?.userId || null;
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
    if (parsed.data.role === 'BUSINESS' && !parsed.data.planId) return sendError(res, 400, 'DEMO_PLAN_REQUIRED', 'Selecciona un plan para el perfil de negocio');
    try {
      const { user, session, planId } = await store.createDemoAccess(parsed.data.role, parsed.data.planId);
      return res.json({ token: createAccessToken(session.id, config.sessionSecret), user: publicUser(user), demo: true, planId });
    } catch (error) {
      if (error.message === 'DEMO_BUSINESS_PLAN_NOT_FOUND') return sendError(res, 400, error.message, 'El plan de demostración no existe');
      throw error;
    }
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
    if (!parsed.success) { await recordSecurityEvent(req, 'AUTH_LOGIN_FAILURE', { reason: 'INVALID_REQUEST' }); return sendError(res, 400, 'INVALID_LOGIN', 'Correo o contraseña inválidos'); }
    const user = await store.findUserByEmail(parsed.data.email);
    if (!user || !(await verifyPassword(parsed.data.password, user.passwordHash))) { await recordSecurityEvent(req, 'AUTH_LOGIN_FAILURE', { reason: 'INVALID_CREDENTIALS', emailDomain: parsed.data.email.split('@')[1]?.toLowerCase() || 'unknown' }); return sendError(res, 401, 'INVALID_LOGIN', 'Correo o contraseña inválidos'); }
    const session = await store.createSession(user.id, parsed.data.deviceId);
    const token = createAccessToken(session.id, config.sessionSecret);
    return res.json({ token, user: publicUser(user), expiresAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString() });
  });

  app.post('/api/auth/logout', authenticate, async (req, res) => {
    await store.revokeSession(req.auth.session.id);
    return res.status(204).send();
  });

  app.get('/api/auth/me', authenticate, async (req, res) => res.json({ user: publicUser(req.auth.user), session: { id: req.auth.session.id, lastSeenAt: req.auth.session.lastSeenAt } }));
  app.get('/api/auth/contact-qr', authenticate, async (req, res) => {
    const payload = `michelada://contact/${req.auth.user.contactCode}`;
    const dataUrl = await QRCode.toDataURL(payload, { width: 240, margin: 1, errorCorrectionLevel: 'M', color: { dark: '#09283f', light: '#ffffff' } });
    return res.json({ contactCode: req.auth.user.contactCode, payload, dataUrl });
  });
  app.post('/api/auth/avatar/upload', authenticate, express.raw({ type: 'image/*', limit: '5mb' }), async (req, res) => {
    const mimeType = req.get('content-type')?.split(';')[0].trim();
    const extension = avatarMimeTypes[mimeType];
    if (!extension || !Buffer.isBuffer(req.body) || req.body.length === 0) return sendError(res, 400, 'INVALID_AVATAR', 'Selecciona una imagen JPG, PNG, WEBP o GIF');
    if (!avatarHasValidSignature(req.body, mimeType)) return sendError(res, 400, 'INVALID_AVATAR', 'El archivo no contiene una imagen válida');
    const filename = `avatar-${randomUUID()}.${extension}`;
    const avatarUrl = `/uploads/${filename}`;
    try {
      await writeFile(path.join(uploadDirectory, filename), req.body, { flag: 'wx' });
      const user = await store.updateProfile({ userId: req.auth.user.id, name: req.auth.user.name, avatar: req.auth.user.avatar || req.auth.user.name.slice(0, 1).toUpperCase(), avatarUrl });
      return res.status(201).json({ avatarUrl, user: publicUser(user) });
    } catch (error) {
      await unlink(path.join(uploadDirectory, filename)).catch(() => {});
      if (error.message === 'USER_NOT_FOUND') return sendError(res, 404, error.message, 'La cuenta no existe');
      return sendError(res, 500, 'AVATAR_UPLOAD_FAILED', 'No se pudo guardar el avatar');
    }
  });
  app.post('/api/messages/media/upload', authenticate, express.raw({ type: '*/*', limit: '25mb' }), async (req, res) => {
    const mimeType = req.get('content-type')?.split(';')[0].trim();
    const extension = messageMediaMimeTypes[mimeType];
    if (!extension) return sendError(res, 400, 'INVALID_MESSAGE_MEDIA', 'Solo puedes enviar imágenes JPG, PNG, WEBP, GIF o audios WEBM, OGG, MP3, M4A o WAV');
    if (!Buffer.isBuffer(req.body) || req.body.length === 0) return sendError(res, 400, 'EMPTY_MESSAGE_MEDIA', 'Selecciona un archivo para enviar');
    if (!mediaHasValidSignature(req.body, mimeType)) return sendError(res, 400, 'INVALID_MESSAGE_MEDIA', 'El archivo no contiene un medio válido');
    const filename = `message-${randomUUID()}.${extension}`;
    try {
      await writeFile(path.join(uploadDirectory, filename), req.body, { flag: 'wx' });
      return res.status(201).json({ url: `/uploads/${filename}`, mimeType, bytes: req.body.length });
    } catch (error) {
      await unlink(path.join(uploadDirectory, filename)).catch(() => {});
      return sendError(res, 500, 'MESSAGE_MEDIA_UPLOAD_FAILED', 'No se pudo guardar el archivo');
    }
  });
  app.put('/api/auth/profile', authenticate, async (req, res) => {
    const parsed = profileSchema.safeParse(req.body);
    if (!parsed.success) return sendError(res, 400, 'INVALID_PROFILE', 'Revisa el nombre, el avatar y las claves indicadas');
    if (parsed.data.newPassword && !(await verifyPassword(parsed.data.currentPassword, req.auth.user.passwordHash))) return sendError(res, 401, 'INVALID_CURRENT_PASSWORD', 'La clave actual no es correcta');
    try {
      const user = await store.updateProfile({ userId: req.auth.user.id, name: parsed.data.name, avatar: parsed.data.avatar, avatarUrl: parsed.data.avatarUrl === undefined ? undefined : (parsed.data.avatarUrl || null), newPassword: parsed.data.newPassword || null });
      return res.json({ user: publicUser(user) });
    } catch (error) {
      if (error.message === 'USER_NOT_FOUND') return sendError(res, 404, error.message, 'La cuenta no existe');
      return sendError(res, 500, 'PROFILE_UPDATE_FAILED', 'No se pudo actualizar el perfil');
    }
  });
  app.get('/api/feed', async (req, res) => {
    const userId = await optionalUserId(req);
    return res.json({ businesses: await store.listBusinesses(userId), topBusinesses: await store.listTopBusinesses(userId, 20), stories: await store.listStories(), categories: await store.listCategories(), plans: await store.listPlans(), businessPlans: await store.listBusinessPlans() });
  });
  app.get('/api/businesses', async (req, res) => {
    const userId = await optionalUserId(req);
    return res.json({ businesses: await store.listBusinesses(userId) });
  });
  app.get('/api/businesses/:businessId', async (req, res) => {
    const userId = await optionalUserId(req);
    try { return res.json(await store.businessDetails(req.params.businessId, userId)); }
    catch (error) { if (error.message === 'BUSINESS_NOT_FOUND') return sendError(res, 404, error.message, 'El negocio no existe'); throw error; }
  });
  app.post('/api/businesses/:businessId/ratings', authenticate, async (req, res) => {
    const parsed = ratingSchema.safeParse(req.body);
    if (!parsed.success) return sendError(res, 400, 'INVALID_RATING', 'La puntuación debe estar entre 1 y 5 estrellas');
    try {
      const business = await store.rateBusiness({ businessId: req.params.businessId, userId: req.auth.user.id, score: parsed.data.score });
      return res.status(200).json({ business });
    } catch (error) {
      if (error.message === 'BUSINESS_NOT_FOUND') return sendError(res, 404, error.message, 'El negocio no existe');
      return sendError(res, 500, 'RATING_FAILED', 'No se pudo guardar la puntuación');
    }
  });
  app.post('/api/stories', authenticate, requireRole('BUSINESS'), async (req, res) => {
    const parsed = storySchema.safeParse(req.body);
    if (!parsed.success) return sendError(res, 400, 'INVALID_STORY', 'El texto de la historia no puede superar 120 caracteres');
    try { return res.status(201).json({ story: await store.createStory({ userId: req.auth.user.id, ...parsed.data }) }); }
    catch (error) {
      if (error.message === 'BUSINESS_NOT_ASSIGNED') return sendError(res, 404, error.message, 'Esta cuenta no tiene un negocio asignado');
      if (error.message === 'BUSINESS_PLAN_REQUIRED') return sendError(res, 400, error.message, 'El negocio necesita un plan activo para publicar historias');
      if (error.message === 'STORIES_NOT_INCLUDED') return sendError(res, 400, error.message, 'El plan actual no incluye historias');
      throw error;
    }
  });
  app.get('/api/stories', async (_req, res) => res.json({ stories: await store.listStories() }));
  app.get('/api/internet/plans', async (_req, res) => res.json({ plans: await store.listPlans(), currency: 'USD' }));
  app.get('/api/business/plans', async (_req, res) => res.json({ plans: await store.listBusinessPlans(), currency: 'USD', pricing: 'Por definir' }));
  app.get('/api/business/dashboard', authenticate, requireRole('BUSINESS'), async (req, res) => {
    try { return res.json(await store.businessDashboard(req.auth.user.id)); }
    catch (error) { if (error.message === 'BUSINESS_NOT_ASSIGNED') return sendError(res, 404, error.message, 'Este perfil todavía no tiene un negocio asignado'); throw error; }
  });
  app.post('/api/business/media/upload', authenticate, requireRole('BUSINESS'), express.raw({ type: '*/*', limit: '50mb' }), async (req, res) => {
    const mimeTypes = { 'image/jpeg': ['jpg', 'IMAGE'], 'image/png': ['png', 'IMAGE'], 'image/webp': ['webp', 'IMAGE'], 'image/gif': ['gif', 'IMAGE'], 'video/mp4': ['mp4', 'VIDEO'], 'video/webm': ['webm', 'VIDEO'], 'video/ogg': ['ogv', 'VIDEO'], 'video/quicktime': ['mov', 'VIDEO'] };
    const [extension, mediaKind] = mimeTypes[req.get('content-type')?.split(';')[0].trim()] || [];
    if (!extension) return sendError(res, 400, 'INVALID_MEDIA_TYPE', 'Solo puedes subir imágenes JPG, PNG, WEBP o vídeos MP4, WEBM, OGG o MOV');
    if (!Buffer.isBuffer(req.body) || req.body.length === 0) return sendError(res, 400, 'EMPTY_MEDIA', 'Selecciona un archivo para subir');
    if (!mediaHasValidSignature(req.body, req.get('content-type')?.split(';')[0].trim())) return sendError(res, 400, 'INVALID_MEDIA', 'El archivo no contiene un medio válido');
    try {
      await store.businessDashboard(req.auth.user.id);
      const filename = `business-${randomUUID()}.${extension}`;
      await writeFile(path.join(uploadDirectory, filename), req.body, { flag: 'wx' });
      return res.status(201).json({ url: `/uploads/${filename}`, mimeType: req.get('content-type')?.split(';')[0].trim(), mediaKind, bytes: req.body.length });
    } catch (error) {
      if (error.message === 'BUSINESS_NOT_ASSIGNED') return sendError(res, 404, error.message, 'Este perfil todavía no tiene un negocio asignado');
      return sendError(res, 500, 'MEDIA_UPLOAD_FAILED', 'No se pudo guardar el archivo');
    }
  });
  app.post('/api/stories/media/upload', authenticate, requireRole('BUSINESS'), express.raw({ type: '*/*', limit: '100mb' }), async (req, res) => {
    const mimeType = req.get('content-type')?.split(';')[0].trim();
    const [extension, mediaKind] = storyMediaMimeTypes[mimeType] || [];
    if (!extension || !Buffer.isBuffer(req.body) || req.body.length === 0) return sendError(res, 400, 'INVALID_STORY_MEDIA', 'Selecciona una foto JPG, PNG, WEBP, GIF o un vídeo MP4');
    if (!mediaHasValidSignature(req.body, mimeType)) return sendError(res, 400, 'INVALID_STORY_MEDIA', 'El archivo no contiene un medio válido');
    let filename = '';
    try {
      await store.businessDashboard(req.auth.user.id);
      filename = `story-${randomUUID()}.${extension}`;
      await writeFile(path.join(uploadDirectory, filename), req.body, { flag: 'wx' });
      return res.status(201).json({ url: `/uploads/${filename}`, mimeType, mediaKind, bytes: req.body.length });
    } catch (error) {
      if (error.message === 'BUSINESS_NOT_ASSIGNED') return sendError(res, 404, error.message, 'Esta cuenta no tiene un negocio asignado');
      if (error.message === 'BUSINESS_PLAN_REQUIRED') return sendError(res, 400, error.message, 'El negocio necesita un plan activo para publicar historias');
      if (filename) await unlink(path.join(uploadDirectory, filename)).catch(() => {});
      return sendError(res, 500, 'STORY_MEDIA_UPLOAD_FAILED', 'No se pudo guardar el archivo de la historia');
    }
  });
  app.put('/api/business/dashboard', authenticate, requireRole('BUSINESS'), async (req, res) => {
    const parsed = businessContentSchema.safeParse(req.body);
    if (!parsed.success) return sendError(res, 400, 'INVALID_BUSINESS_CONTENT', 'Revisa los textos y los elementos de la ficha');
    try { return res.json(await store.updateBusinessContent({ userId: req.auth.user.id, content: parsed.data })); }
    catch (error) {
      if (error.message === 'BUSINESS_NOT_ASSIGNED') return sendError(res, 404, error.message, 'Este perfil todavía no tiene un negocio asignado');
      if (error.message === 'BUSINESS_PLAN_REQUIRED') return sendError(res, 400, error.message, 'El negocio necesita un plan activo');
      if (error.message === 'CONTENT_LIMIT_EXCEEDED') return sendError(res, 400, error.message, 'El contenido supera los límites del plan asignado');
      if (error.message === 'CATEGORY_NOT_FOUND') return sendError(res, 400, error.message, 'La categoría del producto ya no está disponible');
      throw error;
    }
  });

  app.post('/api/internet/redeem', authenticate, async (req, res) => {
    const parsed = redeemSchema.safeParse(req.body);
    if (!parsed.success) return sendError(res, 400, 'INVALID_CODE', 'Escribe un código válido');
    try { const redemption = await store.redeemCode(req.auth.user.id, parsed.data.code); return res.json({ activation: redemption.activation, code: redemption.code, planId: redemption.planId }); }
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

  app.get('/api/messages/contacts', authenticate, async (req, res) => res.json({ contacts: await store.listMessageContacts(req.auth.user.id) }));
  app.get('/api/messages/contacts/directory', authenticate, async (req, res) => {
    const parsed = messageDirectoryQuerySchema.safeParse(req.query);
    if (!parsed.success) return sendError(res, 400, 'INVALID_CONTACT_DIRECTORY_QUERY', 'La búsqueda de contactos no es válida');
    return res.json(await store.listMessageDirectoryContacts(req.auth.user.id, parsed.data));
  });
  app.get('/api/messages/capabilities', authenticate, async (req, res) => {
    const recipientId = String(req.query.recipientId || '').trim();
    if (!recipientId) return sendError(res, 400, 'RECIPIENT_REQUIRED', 'Selecciona un contacto');
    return res.json(await store.getMessageCallCapability(req.auth.user.id, recipientId));
  });
  app.get('/api/messages', authenticate, async (req, res) => res.json({ messages: await store.listMessages(req.auth.user.id) }));
  app.get('/api/messages/unread', authenticate, async (req, res) => res.json(await store.unreadMessageSummary(req.auth.user.id)));
  app.post('/api/messages/threads/:contactId/read', authenticate, async (req, res) => {
    try { await store.markMessageThreadRead(req.auth.user.id, req.params.contactId); return res.status(204).send(); }
    catch (error) { if (error.message === 'USER_NOT_FOUND') return sendError(res, 404, error.message, 'El contacto no existe'); throw error; }
  });
  app.delete('/api/messages/threads/:contactId', authenticate, async (req, res) => {
    try { await store.hideMessageThread(req.auth.user.id, req.params.contactId); return res.status(204).send(); }
    catch (error) { if (error.message === 'USER_NOT_FOUND') return sendError(res, 404, error.message, 'El contacto no existe'); if (error.message === 'THREAD_NOT_DELETABLE') return sendError(res, 400, error.message, 'El canal de Administración no se puede eliminar'); throw error; }
  });
  app.post('/api/messages', authenticate, async (req, res) => {
    const parsed = messageSchema.safeParse(req.body);
    if (!parsed.success) return sendError(res, 400, 'INVALID_MESSAGE', 'El mensaje no puede estar vacío');
    try {
      const payload = parseInternalMessagePayload(parsed.data.body);
      if (['CALL_AUDIO', 'CALL_VIDEO'].includes(payload?.kind)) {
        const capability = await store.getMessageCallCapability(req.auth.user.id, parsed.data.recipientId);
        if (!capability.canCall) return sendError(res, 403, 'CALL_PLAN_REQUIRED', capability.message);
      }
      return res.status(201).json({ message: await store.createMessage({ senderId: req.auth.user.id, ...parsed.data }) });
    }
    catch (error) { if (error.message === 'USER_NOT_FOUND') return sendError(res, 404, error.message, 'El usuario destinatario no existe'); throw error; }
  });

  app.get('/api/admin/summary', authenticate, requireRole('ADMIN', 'SUPERADMIN'), async (_req, res) => res.json(await store.summary()));
  app.post('/api/admin/codes', authenticate, requireRole('ADMIN', 'SUPERADMIN'), async (req, res) => {
    const parsed = issueCodeSchema.safeParse(req.body);
    if (!parsed.success) return sendError(res, 400, 'INVALID_OFFICE_SALE', 'Selecciona el plan, la forma de pago y el importe');
    return res.status(201).json({ code: await store.issueCode({ ...parsed.data, issuedBy: req.auth.user.id }) });
  });
  app.get('/api/admin/dashboard', authenticate, requireRole('ADMIN', 'SUPERADMIN'), async (_req, res) => res.json(await store.adminDashboard()));
  app.get('/api/admin/visitors', authenticate, requireRole('ADMIN', 'SUPERADMIN'), async (req, res) => {
    const parsed = adminVisitorsQuerySchema.safeParse(req.query);
    if (!parsed.success) return sendError(res, 400, 'INVALID_ADMIN_VISITORS_QUERY', 'La búsqueda de visitantes no es válida');
    return res.json(await store.listAdminVisitors(parsed.data));
  });
  app.get('/api/admin/security/events', authenticate, requireRole('SUPERADMIN'), async (req, res) => {
    const parsed = securityEventsQuerySchema.safeParse(req.query);
    if (!parsed.success) return sendError(res, 400, 'INVALID_SECURITY_EVENTS_QUERY', 'La consulta de seguridad no es válida');
    return res.json(await store.listSecurityEvents(parsed.data));
  });
  app.get('/api/admin/categories', authenticate, requireRole('SUPERADMIN'), async (_req, res) => res.json({ categories: await store.listCategories() }));
  app.post('/api/admin/categories', authenticate, requireRole('SUPERADMIN'), async (req, res) => {
    const parsed = categorySchema.safeParse(req.body);
    if (!parsed.success) return sendError(res, 400, 'INVALID_CATEGORY', 'Indica un nombre de categoría válido');
    try { return res.status(201).json({ category: await store.createCategory(parsed.data) }); }
    catch (error) { if (error.message === 'CATEGORY_EXISTS') return sendError(res, 409, error.message, 'Ya existe una categoría con ese nombre'); throw error; }
  });
  app.put('/api/admin/categories/:categoryId', authenticate, requireRole('SUPERADMIN'), async (req, res) => {
    const parsed = categorySchema.safeParse(req.body);
    if (!parsed.success) return sendError(res, 400, 'INVALID_CATEGORY', 'Indica un nombre de categoría válido');
    try { return res.json({ category: await store.updateCategory({ categoryId: req.params.categoryId, ...parsed.data }) }); }
    catch (error) {
      if (error.message === 'CATEGORY_NOT_FOUND') return sendError(res, 404, error.message, 'La categoría no existe');
      if (error.message === 'CATEGORY_EXISTS') return sendError(res, 409, error.message, 'Ya existe una categoría con ese nombre');
      throw error;
    }
  });
  app.delete('/api/admin/categories/:categoryId', authenticate, requireRole('SUPERADMIN'), async (req, res) => {
    try { await store.deleteCategory({ categoryId: req.params.categoryId }); return res.status(204).end(); }
    catch (error) {
      if (error.message === 'CATEGORY_NOT_FOUND') return sendError(res, 404, error.message, 'La categoría no existe');
      if (error.message === 'CATEGORY_IN_USE') return sendError(res, 409, error.message, 'No puedes eliminar una categoría que todavía tiene negocios o productos asignados');
      throw error;
    }
  });
  app.put('/api/admin/network/settings', authenticate, requireRole('ADMIN', 'SUPERADMIN'), async (req, res) => {
    const parsed = networkSettingsSchema.safeParse(req.body);
    if (!parsed.success) return sendError(res, 400, 'INVALID_NETWORK_SETTINGS', 'Indica una velocidad contratada válida');
    return res.json({ settings: await store.updateNetworkSettings(parsed.data) });
  });
  app.put('/api/admin/router/settings', authenticate, requireRole('ADMIN', 'SUPERADMIN'), async (req, res) => {
    const parsed = routerSettingsSchema.safeParse(req.body);
    if (!parsed.success) return sendError(res, 400, 'INVALID_ROUTER_SETTINGS', 'Revisa el nombre, la red y el horario de la antena');
    try { return res.json({ routerSettings: await store.updateRouterSettings({ ...parsed.data, updatedBy: req.auth.user.id }) }); }
    catch (error) { console.error('[router settings]', error); return sendError(res, 500, 'ROUTER_SETTINGS_ERROR', 'No se pudo guardar la programación del router'); }
  });
  app.get('/api/admin/office-expenses', authenticate, requireRole('ADMIN', 'SUPERADMIN'), async (_req, res) => res.json(await store.listOfficeExpenses()));
  app.post('/api/admin/office-expenses', authenticate, requireRole('SUPERADMIN'), async (req, res) => {
    const parsed = officeExpenseUpdateSchema.safeParse(req.body);
    if (!parsed.success) return sendError(res, 400, 'INVALID_OFFICE_EXPENSE', 'Revisa el nombre, la descripción y el importe del gasto');
    return res.status(201).json({ expense: await store.createOfficeExpense({ ...parsed.data, createdBy: req.auth.user.id }) });
  });
  app.put('/api/admin/office-expenses/:expenseId', authenticate, requireRole('SUPERADMIN'), async (req, res) => {
    const parsed = officeExpenseUpdateSchema.safeParse(req.body);
    if (!parsed.success) return sendError(res, 400, 'INVALID_OFFICE_EXPENSE', 'Revisa el nombre, la descripción y el importe del gasto');
    try { return res.json({ expense: await store.updateOfficeExpense({ expenseId: req.params.expenseId, ...parsed.data, updatedBy: req.auth.user.id }) }); }
    catch (error) { if (error.message === 'OFFICE_EXPENSE_NOT_FOUND') return sendError(res, 404, error.message, 'El gasto de oficina no existe'); throw error; }
  });
  app.delete('/api/admin/office-expenses/:expenseId', authenticate, requireRole('SUPERADMIN'), async (req, res) => {
    try { return res.json({ expense: await store.deleteOfficeExpense({ expenseId: req.params.expenseId }) }); }
    catch (error) { if (error.message === 'OFFICE_EXPENSE_NOT_FOUND') return sendError(res, 404, error.message, 'El gasto de oficina no existe'); throw error; }
  });
  app.get('/api/admin/network/speed-test/download', authenticate, requireRole('ADMIN', 'SUPERADMIN'), (req, res) => {
    const requestedBytes = Number(req.query.bytes || 2 * 1024 * 1024);
    const bytes = Number.isInteger(requestedBytes) ? Math.min(Math.max(requestedBytes, 64 * 1024), 4 * 1024 * 1024) : 2 * 1024 * 1024;
    res.set({ 'cache-control': 'no-store, no-transform', 'content-type': 'application/octet-stream', 'content-length': String(bytes) });
    return res.send(Buffer.alloc(bytes));
  });
  app.post('/api/admin/network/speed-test/upload', authenticate, requireRole('ADMIN', 'SUPERADMIN'), express.raw({ type: 'application/octet-stream', limit: '4mb' }), (req, res) => res.json({ bytes: Buffer.isBuffer(req.body) ? req.body.length : 0 }));
  app.put('/api/admin/internet-plans/:planId', authenticate, requireRole('ADMIN', 'SUPERADMIN'), async (req, res) => {
    const parsed = internetPlanUpdateSchema.safeParse(req.body);
    if (!parsed.success) return sendError(res, 400, 'INVALID_INTERNET_PLAN', 'Revisa nombre, precio, duración, datos y ancho de banda del plan');
    try { return res.json({ plan: await store.updateInternetPlan({ planId: req.params.planId, ...parsed.data, updatedBy: req.auth.user.id }) }); }
    catch (error) { if (error.message === 'PLAN_NOT_FOUND') return sendError(res, 404, error.message, 'El plan de Internet no existe'); throw error; }
  });
  app.put('/api/admin/business-plans/:planId', authenticate, requireRole('ADMIN', 'SUPERADMIN'), async (req, res) => {
    const parsed = businessPlanUpdateSchema.safeParse(req.body);
    if (!parsed.success) return sendError(res, 400, 'INVALID_BUSINESS_PLAN', 'Revisa nombre, descripción, precio y límites del plan de suscripción');
    try { return res.json({ plan: await store.updateBusinessPlan({ planId: req.params.planId, ...parsed.data, updatedBy: req.auth.user.id }) }); }
    catch (error) { if (error.message === 'BUSINESS_PLAN_NOT_FOUND') return sendError(res, 404, error.message, 'El plan de suscripción no existe'); throw error; }
  });
  app.put('/api/admin/promo-plans/:promoId', authenticate, requireRole('ADMIN', 'SUPERADMIN'), async (req, res) => {
    const parsed = promoPlanUpdateSchema.safeParse(req.body);
    if (!parsed.success) return sendError(res, 400, 'INVALID_PROMO_PLAN', 'Revisa nombre, precio y días de publicación');
    try { return res.json({ plan: await store.updatePromoPlan({ promoId: req.params.promoId, ...parsed.data, updatedBy: req.auth.user.id }) }); }
    catch (error) { if (error.message === 'PROMO_PLAN_NOT_FOUND') return sendError(res, 404, error.message, 'El producto promocional no existe'); throw error; }
  });
  app.post('/api/admin/businesses', authenticate, requireRole('ADMIN', 'SUPERADMIN'), async (req, res) => {
    const parsed = createBusinessSchema.safeParse(req.body);
    if (!parsed.success) return sendError(res, 400, 'INVALID_BUSINESS', 'Completa el nombre, la categoría y la actividad del negocio');
    try { return res.status(201).json({ business: await store.createBusiness({ ...parsed.data, createdBy: req.auth.user.id }) }); }
    catch (error) { if (error.message === 'CATEGORY_NOT_FOUND') return sendError(res, 400, error.message, 'La categoría seleccionada ya no existe'); throw error; }
  });
  app.get('/api/admin/report', authenticate, requireRole('ADMIN', 'SUPERADMIN'), async (req, res) => {
    const parsed = adminReportQuerySchema.safeParse(req.query);
    if (!parsed.success) return sendError(res, 400, 'INVALID_REPORT_RANGE', 'El rango de fechas no es válido');
    return res.json(await store.adminReport(parsed.data));
  });
  app.post('/api/admin/bandwidth', authenticate, requireRole('ADMIN', 'SUPERADMIN'), async (req, res) => {
    const parsed = bandwidthSchema.safeParse(req.body);
    if (!parsed.success) return sendError(res, 400, 'INVALID_BANDWIDTH_ASSIGNMENT', 'Selecciona un visitante y un plan de Internet');
    try { return res.status(201).json({ assignment: await store.assignBandwidth({ ...parsed.data, assignedBy: req.auth.user.id }) }); }
    catch (error) { if (error.message === 'USER_NOT_FOUND_OR_NOT_ELIGIBLE') return sendError(res, 400, error.message, 'Solo puedes asignar ancho de banda a visitantes, no a negocios'); if (error.message === 'PLAN_NOT_FOUND') return sendError(res, 404, error.message, 'El plan de Internet no existe'); throw error; }
  });
  app.post('/api/admin/business-plans/sell', authenticate, requireRole('ADMIN', 'SUPERADMIN'), async (req, res) => {
    const parsed = businessSaleSchema.safeParse(req.body);
    if (!parsed.success) return sendError(res, 400, 'INVALID_OFFICE_SALE', 'Selecciona el negocio, el plan, la forma de pago y el importe');
    try { return res.status(201).json({ subscription: await store.sellBusinessPlan({ ...parsed.data, soldBy: req.auth.user.id }) }); }
    catch (error) { if (error.message === 'BUSINESS_NOT_FOUND') return sendError(res, 404, error.message, 'El negocio no existe'); if (error.message === 'BUSINESS_PLAN_NOT_FOUND') return sendError(res, 404, error.message, 'El plan de negocio no existe'); throw error; }
  });
  app.post('/api/admin/addons/sell', authenticate, requireRole('ADMIN', 'SUPERADMIN'), async (req, res) => {
    const parsed = addonSaleSchema.safeParse(req.body);
    if (!parsed.success) return sendError(res, 400, 'INVALID_OFFICE_SALE', 'Selecciona el negocio, el producto, la forma de pago y el importe');
    try { return res.status(201).json({ operation: await store.sellAddon({ ...parsed.data, soldBy: req.auth.user.id }) }); }
    catch (error) { if (error.message === 'BUSINESS_NOT_FOUND') return sendError(res, 404, error.message, 'El negocio no existe'); throw error; }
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
    if (!parsed.success) return sendError(res, 400, 'INVALID_USER', 'Visitante inválido');
    try { return res.json({ result: await router.suspend(parsed.data.userId) }); } catch (error) { console.error('[router suspend]', error.message); return sendError(res, 502, 'ROUTER_UNAVAILABLE', 'El router no está disponible'); }
  });

  app.use((error, _req, res, _next) => {
    if (error?.type === 'entity.too.large') return sendError(res, 413, 'PAYLOAD_TOO_LARGE', 'El archivo o contenido supera el límite permitido');
    if (error instanceof SyntaxError && error.status === 400) return sendError(res, 400, 'INVALID_JSON', 'El cuerpo JSON no es válido');
    console.error('[internal]', error);
    return sendError(res, 500, 'INTERNAL_ERROR', 'Error interno');
  });
  return app;
};

const publicUser = ({ passwordHash, ...user }) => user;
