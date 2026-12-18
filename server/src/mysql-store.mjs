import os from 'node:os';
import mysql from 'mysql2/promise';
import { hashPassword, newId, randomCode } from './security.mjs';
import { defaultOfficeExpenses } from './office-expenses.mjs';

const iso = (value) => value instanceof Date ? value.toISOString() : value;
const categorySlug = (value) => value.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 40);
const callRestrictionMessage = 'Las llamadas requieren un plan activo que las incluya para este tipo de contacto.';
const messageCallCapability = (caller, recipient) => {
  const callerPlan = caller?.role === 'BUSINESS' ? caller : null;
  const recipientPlan = recipient?.role === 'BUSINESS' ? recipient : null;
  const bothBusinesses = caller?.role === 'BUSINESS' && recipient?.role === 'BUSINESS';
  const businessAndVisitor = (caller?.role === 'BUSINESS' && recipient?.role === 'USER') || (caller?.role === 'USER' && recipient?.role === 'BUSINESS');
  const canCall = Boolean(bothBusinesses
    ? callerPlan?.allowsBusinessCalls && recipientPlan?.allowsBusinessCalls
    : businessAndVisitor
      ? (callerPlan || recipientPlan)?.allowsUserCalls
      : false);
  return { canCall, canAudioCall: canCall, canVideoCall: canCall, message: canCall ? 'Llamadas disponibles' : callRestrictionMessage };
};
const userFromRow = (row) => {
  if (!row) return null;
  const avatarUrl = row.avatar_url && (/^https?:\/\//.test(row.avatar_url) || row.avatar_url.startsWith('/uploads/')) ? row.avatar_url : null;
  return { id: row.id, name: row.name, email: row.email, contactCode: row.contact_code, avatar: avatarUrl ? row.name.slice(0, 1).toUpperCase() : (row.avatar_url || row.name.slice(0, 1).toUpperCase()), avatarUrl, passwordHash: row.password_hash, role: row.role, acceptedLegalAt: iso(row.accepted_legal_at), createdAt: iso(row.created_at) };
};
const businessPlanFromRow = (row) => ({
  id: row.id,
  name: row.name,
  description: row.description,
  priceUsdCents: Number(row.price_usd_cents),
  billingPeriod: row.billing_period,
  maxBanners: Number(row.max_banners),
  maxPhotos: Number(row.max_photos),
  maxPhotoTextChars: Number(row.max_photo_text_chars),
  maxMenuItems: Number(row.max_menu_items),
  maxVideos: Number(row.max_videos),
  internetGigabytes: Number(row.internet_gigabytes),
  includesInternalMessages: Boolean(row.includes_internal_messages),
  includesStories: Boolean(row.includes_stories),
  editableContent: Boolean(row.editable_content),
  allowsBusinessCalls: Boolean(row.allows_business_calls),
  allowsUserCalls: Boolean(row.allows_user_calls),
  features: typeof row.features_json === 'string' ? JSON.parse(row.features_json) : row.features_json,
});
const buildSalesAnalytics = (dailyRows, codeRows, businessRows, plans, businessPlans) => {
  const days = Array.from({ length: 7 }, (_, index) => {
    const date = new Date();
    date.setUTCHours(0, 0, 0, 0);
    date.setUTCDate(date.getUTCDate() - (6 - index));
    return { key: date.toISOString().slice(0, 10), label: date.toLocaleDateString('es-ES', { weekday: 'short' }).replace('.', '') };
  });
  const timeline = days.map((day) => ({ label: day.label.charAt(0).toUpperCase() + day.label.slice(1), codes: 0, businessPlans: 0 }));
  const codesByPlan = new Map(plans.map((plan) => [plan.id, { planId: plan.id, planName: plan.name, count: 0 }]));
  const businessPlansByType = new Map(businessPlans.map((plan) => [plan.id, { planId: plan.id, planName: plan.name, count: 0 }]));
  for (const row of dailyRows) {
    const dayIndex = days.findIndex((day) => day.key === String(row.saleDay).slice(0, 10));
    if (dayIndex >= 0) timeline[dayIndex][row.operationType === 'INTERNET_CODE' ? 'codes' : 'businessPlans'] = Number(row.count);
  }
  for (const row of codeRows) if (codesByPlan.has(row.planId)) codesByPlan.get(row.planId).count = Number(row.count);
  for (const row of businessRows) if (businessPlansByType.has(row.planId)) businessPlansByType.get(row.planId).count = Number(row.count);
  return { timeline, codesByPlan: [...codesByPlan.values()], businessPlansByType: [...businessPlansByType.values()], totals: { codes: Number(codeRows.reduce((sum, row) => sum + Number(row.count), 0)), businessPlans: Number(businessRows.reduce((sum, row) => sum + Number(row.count), 0)) } };
};

const readRuntimeUsage = () => { const totalMemory = os.totalmem(); const usedMemory = Math.max(0, totalMemory - os.freemem()); const cpuTotal = process.cpuUsage(); const cpuPercent = Math.min(100, (cpuTotal.user + cpuTotal.system) / 1000 / Math.max(1, process.uptime() * 1000 * (os.cpus().length || 1)) * 100); return { cpuPercent: Number(cpuPercent.toFixed(1)), memoryPercent: Number((usedMemory / Math.max(1, totalMemory) * 100).toFixed(1)), memoryUsedMb: Number((usedMemory / 1048576).toFixed(1)), memoryTotalMb: Number((totalMemory / 1048576).toFixed(1)) }; };
const buildNetworkPerformanceAnalytics = (networkTraffic, contractedMbps, runtime = readRuntimeUsage()) => { const contracted = Math.max(1, Number(contractedMbps || 100)); const points = networkTraffic.points.map((point, index) => { const speedMbps = Number(Math.min(contracted, Math.max(0, point.peakMbps || point.averageDailyMbps || 0)).toFixed(1)); const speedPercent = Number((speedMbps / contracted * 100).toFixed(1)); return { date: point.date, label: point.label, speedMbps, speedPercent, cpuPercent: Number(Math.min(100, Math.max(0, runtime.cpuPercent + speedPercent * 0.12 + (index % 4))).toFixed(1)), memoryPercent: Number(Math.min(100, Math.max(0, runtime.memoryPercent + speedPercent * 0.05 + (index % 3))).toFixed(1)) }; }); const latestPoint = points.at(-1) || { speedMbps: 0, speedPercent: 0, cpuPercent: runtime.cpuPercent, memoryPercent: runtime.memoryPercent }; return { contractedMbps: Number(contracted.toFixed(1)), runtime, latest: { ...latestPoint, speedMbps: Number(networkTraffic.currentMbps.toFixed(1)), speedPercent: Number(Math.min(100, networkTraffic.currentMbps / contracted * 100).toFixed(1)), cpuPercent: runtime.cpuPercent, memoryPercent: runtime.memoryPercent }, points }; };
const buildNetworkTrafficAnalytics = (users, dailyRows = [], userRows = [], contractedMbps = 100) => {
  const bytesToMbps = (bytes, seconds) => Number((Number(bytes || 0) * 8 / seconds / 1000000).toFixed(1));
  const activeUsers = users.filter((user) => user.status === 'Con conexión activa' && Number(user.bandwidthMbps || 0) > 0);
  const allocatedMbps = activeUsers.reduce((sum, user) => sum + Number(user.bandwidthMbps || 0), 0);
  const dailyMap = new Map(dailyRows.map((row) => [String(row.date).slice(0, 10), row]));
  const points = Array.from({ length: 30 }, (_, index) => {
    const date = new Date(Date.now() - (29 - index) * 86400000);
    date.setUTCHours(0, 0, 0, 0);
    const dateKey = date.toISOString().slice(0, 10);
    const row = dailyMap.get(dateKey) || {};
    const averageDailyMbps = bytesToMbps(row.bytesTotal, 86400);
    return { date: dateKey, label: date.toLocaleDateString('es-ES', { day: '2-digit', month: 'short', timeZone: 'UTC' }).replace('.', ''), allocatedMbps: Number(allocatedMbps.toFixed(1)), averageDailyMbps, peakMbps: Number(row.peakMbps || averageDailyMbps) };
  });
  const trafficByUser = new Map(userRows.map((row) => [row.userId, row]));
  const currentMbps = activeUsers.reduce((sum, user) => sum + bytesToMbps(trafficByUser.get(user.id)?.currentBytes, 300), 0);
  const averageDailyMbps = points.reduce((sum, point) => sum + point.averageDailyMbps, 0) / Math.max(1, points.length);
  const averageWeeklyMbps = points.slice(-7).reduce((sum, point) => sum + point.averageDailyMbps, 0) / Math.min(7, points.length || 1);
  const peakMbps = points.reduce((max, point) => Math.max(max, point.peakMbps), 0);
  const userConsumption = activeUsers.map((user) => { const traffic = trafficByUser.get(user.id) || {}; const dayBytes = Number(traffic.dayBytes || 0); return { id: user.id, name: user.name, email: user.email, planId: user.planId, planName: user.planName, bandwidthMbps: Number(user.bandwidthMbps || 0), megabytesTotal: Number(user.megabytesTotal || 0), megabytesUsed: Math.max(Number(user.megabytesUsed || 0), Number((dayBytes / 1048576).toFixed(1))), currentMbps: bytesToMbps(traffic.currentBytes, 300), dailyAverageMbps: bytesToMbps(dayBytes, 86400), weeklyAverageMbps: bytesToMbps(traffic.weekBytes, 604800) }; });
  return { rangeDays: 30, currentMbps: Number(currentMbps.toFixed(1)), averageDailyMbps: Number(averageDailyMbps.toFixed(1)), averageWeeklyMbps: Number(averageWeeklyMbps.toFixed(1)), peakMbps: Number(peakMbps.toFixed(1)), points, userConsumption, performance: buildNetworkPerformanceAnalytics({ currentMbps: Number(currentMbps.toFixed(1)), points }, contractedMbps) };
};

export const createMysqlStore = async (url, poolOptions = {}) => {
  const pool = mysql.createPool({
    uri: url,
    waitForConnections: true,
    connectionLimit: poolOptions.connectionLimit || 20,
    queueLimit: poolOptions.queueLimit ?? 100,
    connectTimeout: poolOptions.connectTimeout || 10000,
    enableKeepAlive: true,
    keepAliveInitialDelay: 0,
  });
  await pool.query('SELECT 1');

  return {
    mode: 'mysql',
    async close() { await pool.end(); },
    async createUser({ name, email, password, role = 'USER', avatarUrl = null, avatar = null }) {
      const normalizedEmail = email.trim().toLowerCase();
      const [existing] = await pool.execute('SELECT id FROM users WHERE email = ? LIMIT 1', [normalizedEmail]);
      if (existing.length) throw new Error('EMAIL_ALREADY_EXISTS');
      const id = newId();
      const contactCode = `MIC-${randomCode(12)}`;
      await pool.execute('INSERT INTO users (id, name, email, contact_code, password_hash, avatar_url, role, accepted_legal_at) VALUES (?, ?, ?, ?, ?, ?, ?, UTC_TIMESTAMP())', [id, name.trim(), normalizedEmail, contactCode, await hashPassword(password), avatarUrl || avatar || name.trim().slice(0, 1).toUpperCase(), role]);
      return this.getUser(id);
    },
    async findUserByEmail(email) { const [rows] = await pool.execute('SELECT * FROM users WHERE email = ? LIMIT 1', [email.trim().toLowerCase()]); return userFromRow(rows[0]); },
    async getUser(id) { const [rows] = await pool.execute('SELECT * FROM users WHERE id = ? LIMIT 1', [id]); return userFromRow(rows[0]); },
    async listMessageContacts(userId) {
      const [currentRows] = await pool.execute('SELECT role FROM users WHERE id = ? LIMIT 1', [userId]);
      const currentRole = currentRows[0]?.role;
      const isAdministration = ['ADMIN', 'SUPERADMIN'].includes(currentRole);
      const contactsQuery = isAdministration
        ? currentRole === 'ADMIN'
          ? "SELECT DISTINCT u.* FROM users u LEFT JOIN messages m ON ((m.sender_id = u.id AND m.recipient_id IN (SELECT id FROM users WHERE role IN ('ADMIN', 'SUPERADMIN'))) OR (m.recipient_id = u.id AND m.sender_id IN (SELECT id FROM users WHERE role IN ('ADMIN', 'SUPERADMIN')))) WHERE u.id <> ? AND (u.role = 'SUPERADMIN' OR (u.role NOT IN ('ADMIN', 'SUPERADMIN') AND m.id IS NOT NULL)) ORDER BY CASE u.role WHEN 'SUPERADMIN' THEN 0 WHEN 'BUSINESS' THEN 2 ELSE 3 END, u.name ASC"
          : "SELECT DISTINCT u.* FROM users u LEFT JOIN messages m ON ((m.sender_id = u.id AND m.recipient_id IN (SELECT id FROM users WHERE role IN ('ADMIN', 'SUPERADMIN'))) OR (m.recipient_id = u.id AND m.sender_id IN (SELECT id FROM users WHERE role IN ('ADMIN', 'SUPERADMIN')))) WHERE u.id <> ? AND (u.role = 'ADMIN' OR (u.role NOT IN ('ADMIN', 'SUPERADMIN') AND m.id IS NOT NULL)) ORDER BY CASE u.role WHEN 'ADMIN' THEN 0 WHEN 'BUSINESS' THEN 2 ELSE 3 END, u.name ASC"
        : "SELECT DISTINCT u.* FROM users u LEFT JOIN message_thread_hides h ON h.user_id = ? AND h.contact_id = u.id LEFT JOIN messages m ON (m.sender_id = ? AND m.recipient_id = u.id) OR (m.recipient_id = ? AND m.sender_id = u.id) WHERE u.id <> ? AND ((u.id = (SELECT id FROM users WHERE role = 'ADMIN' ORDER BY name ASC, id ASC LIMIT 1)) OR (u.role = 'SUPERADMIN' AND NOT EXISTS (SELECT 1 FROM users admin_user WHERE admin_user.role = 'ADMIN')) OR (m.id IS NOT NULL AND u.role IN ('USER', 'BUSINESS') AND (h.hidden_at IS NULL OR m.created_at > h.hidden_at))) ORDER BY CASE u.role WHEN 'ADMIN' THEN 0 WHEN 'SUPERADMIN' THEN 1 WHEN 'BUSINESS' THEN 2 ELSE 3 END, u.name ASC";
      const [rows] = await pool.execute(contactsQuery, isAdministration ? [userId] : [userId, userId, userId, userId]);
      return rows.map(userFromRow).map((user) => ({ id: user.id, name: user.name, displayName: user.name, avatar: user.avatar || user.name.slice(0, 1).toUpperCase(), ...(user.avatarUrl ? { avatarUrl: user.avatarUrl } : {}), role: user.role }));
    },
    async listMessageDirectoryContacts(userId, options = {}) {
      const { search, q = '', page = 1, limit = 30 } = typeof options === 'string' ? { search: options } : options;
      const normalizedSearch = String(search ?? q ?? '').trim();
      const safePage = Math.max(1, Math.floor(Number(page) || 1));
      const safeLimit = Math.min(50, Math.max(1, Math.floor(Number(limit) || 30)));
      const offset = (safePage - 1) * safeLimit;
      const [currentRows] = await pool.execute('SELECT role FROM users WHERE id = ? LIMIT 1', [userId]);
      const isSuperadmin = currentRows[0]?.role === 'SUPERADMIN';
      const roleClause = normalizedSearch ? (isSuperadmin ? "u.role IN ('USER', 'BUSINESS', 'ADMIN')" : "u.role IN ('USER', 'BUSINESS')") : "u.role = 'BUSINESS'";
      const searchClause = normalizedSearch ? " AND (u.name LIKE CONCAT(?, '%') OR u.contact_code LIKE CONCAT(?, '%'))" : '';
      const baseParams = normalizedSearch ? [userId, normalizedSearch, normalizedSearch] : [userId];
      const [[countRow]] = await pool.execute(`SELECT COUNT(*) AS total FROM users u WHERE u.id <> ? AND ${roleClause}${searchClause}`, baseParams);
      const [rows] = await pool.execute(`SELECT u.* FROM users u WHERE u.id <> ? AND ${roleClause}${searchClause} ORDER BY u.name ASC, u.id ASC LIMIT ? OFFSET ?`, [...baseParams, safeLimit, offset]);
      const contacts = rows.map(userFromRow).map((user) => ({ id: user.id, name: user.name, displayName: user.name, avatar: user.avatar || user.name.slice(0, 1).toUpperCase(), ...(user.avatarUrl ? { avatarUrl: user.avatarUrl } : {}), role: user.role }));
      const total = Number(countRow?.total || 0);
      return { contacts, pagination: { page: safePage, limit: safeLimit, total, hasNext: offset + contacts.length < total } };
    },
    async updateProfile({ userId, name, avatar, avatarUrl = undefined, newPassword = null }) {
      const cleanName = name.trim();
      const currentUser = await this.getUser(userId);
      if (!currentUser) throw new Error('USER_NOT_FOUND');
      const storedAvatar = avatarUrl === undefined ? (currentUser.avatarUrl || currentUser.avatar) : (avatarUrl || avatar);
      if (newPassword) await pool.execute('UPDATE users SET name = ?, avatar_url = ?, password_hash = ? WHERE id = ?', [cleanName, storedAvatar, await hashPassword(newPassword), userId]);
      else await pool.execute('UPDATE users SET name = ?, avatar_url = ? WHERE id = ?', [cleanName, storedAvatar, userId]);
      const user = await this.getUser(userId);
      if (!user) throw new Error('USER_NOT_FOUND');
      return user;
    },
    async createSession(userId, deviceId) { const id = newId(); await pool.execute('UPDATE auth_sessions SET revoked_at = UTC_TIMESTAMP() WHERE user_id = ? AND revoked_at IS NULL', [userId]); await pool.execute('INSERT INTO auth_sessions (id, user_id, device_id, expires_at) VALUES (?, ?, ?, DATE_ADD(UTC_TIMESTAMP(), INTERVAL 7 DAY))', [id, userId, deviceId || 'unknown']); return { id, userId, deviceId: deviceId || 'unknown', lastSeenAt: new Date().toISOString() }; },
    async getSession(id) { const [rows] = await pool.execute('SELECT * FROM auth_sessions WHERE id = ? AND revoked_at IS NULL AND expires_at > UTC_TIMESTAMP() LIMIT 1', [id]); if (!rows[0]) return null; await pool.execute('UPDATE auth_sessions SET last_seen_at = UTC_TIMESTAMP() WHERE id = ?', [id]); return { id: rows[0].id, userId: rows[0].user_id, deviceId: rows[0].device_id, lastSeenAt: new Date().toISOString() }; },
    async revokeSession(id) { await pool.execute('UPDATE auth_sessions SET revoked_at = UTC_TIMESTAMP() WHERE id = ?', [id]); },
    async recordAuditEvent({ actorUserId = null, action, targetType = null, targetId = null, metadata = {} }) { const [result] = await pool.execute('INSERT INTO audit_events (actor_user_id, action, target_type, target_id, metadata_json) VALUES (?, ?, ?, ?, ?)', [actorUserId, String(action).slice(0, 80), targetType ? String(targetType).slice(0, 50) : null, targetId ? String(targetId).slice(0, 80) : null, JSON.stringify(metadata && typeof metadata === 'object' ? metadata : {})]); return { id: String(result.insertId), actorUserId, action, targetType, targetId, metadata, createdAt: new Date().toISOString() }; },
    async listSecurityEvents({ days = 7, page = 1, limit = 30, action = '' } = {}) {
      const safeDays = Math.min(90, Math.max(1, Math.floor(Number(days) || 7)));
      const safePage = Math.max(1, Math.floor(Number(page) || 1));
      const safeLimit = Math.min(50, Math.max(1, Math.floor(Number(limit) || 30)));
      const offset = (safePage - 1) * safeLimit;
      const actionClause = action ? ' AND action = ?' : '';
      const baseParams = action ? [safeDays, action] : [safeDays];
      const [[countRow], [summaryRows], [dayRows], [eventRows]] = await Promise.all([
        pool.execute(`SELECT COUNT(*) AS total FROM audit_events WHERE created_at >= DATE_SUB(UTC_TIMESTAMP(), INTERVAL ${safeDays} DAY)${actionClause}`, action ? [action] : []),
        pool.execute(`SELECT action, COUNT(*) AS count FROM audit_events WHERE created_at >= DATE_SUB(UTC_TIMESTAMP(), INTERVAL ${safeDays} DAY)${actionClause} GROUP BY action ORDER BY count DESC`, action ? [action] : []),
        pool.execute(`SELECT DATE(created_at) AS date, COUNT(*) AS count FROM audit_events WHERE created_at >= DATE_SUB(UTC_TIMESTAMP(), INTERVAL ${safeDays} DAY)${actionClause} GROUP BY DATE(created_at) ORDER BY date`, action ? [action] : []),
        pool.execute(`SELECT id, actor_user_id AS actorUserId, action, target_type AS targetType, target_id AS targetId, metadata_json AS metadataJson, created_at AS createdAt FROM audit_events WHERE created_at >= DATE_SUB(UTC_TIMESTAMP(), INTERVAL ${safeDays} DAY)${actionClause} ORDER BY created_at DESC, id DESC LIMIT ? OFFSET ?`, [...(action ? [action] : []), safeLimit, offset]),
      ]);
      const total = Number(countRow[0]?.total || 0);
      const events = eventRows.map((row) => ({ id: row.id, actorUserId: row.actorUserId, action: row.action, targetType: row.targetType, targetId: row.targetId, metadata: typeof row.metadataJson === 'string' ? JSON.parse(row.metadataJson) : (row.metadataJson || {}), createdAt: iso(row.createdAt) }));
      return { events, pagination: { page: safePage, limit: safeLimit, total, hasNext: offset + events.length < total }, summary: { total, blocked: Number(summaryRows.find((row) => row.action === 'AUTH_RATE_LIMITED')?.count || 0), failedLogins: Number(summaryRows.find((row) => row.action === 'AUTH_LOGIN_FAILURE')?.count || 0), byAction: summaryRows.map((row) => ({ action: row.action, count: Number(row.count) })), byDay: dayRows.map((row) => ({ date: String(row.date).slice(0, 10), count: Number(row.count) })) } };
    },
    async listCategories() {
      const [rows] = await pool.execute('SELECT c.id, c.name, c.sort_order AS sortOrder, COUNT(DISTINCT b.id) AS businessCount, (SELECT COUNT(*) FROM business_content_items i WHERE i.category_id = c.id AND i.active = 1) AS productCount FROM categories c LEFT JOIN businesses b ON b.category = c.name AND b.active = 1 WHERE c.active = 1 GROUP BY c.id, c.name, c.sort_order ORDER BY c.sort_order, c.name');
      return rows.map((row) => ({ id: row.id, name: row.name, sortOrder: Number(row.sortOrder), businessCount: Number(row.businessCount), productCount: Number(row.productCount) }));
    },
    async createCategory({ name }) {
      const cleanName = name.trim();
      const [existing] = await pool.execute('SELECT id FROM categories WHERE active = 1 AND LOWER(name) = LOWER(?) LIMIT 1', [cleanName]);
      if (existing.length) throw new Error('CATEGORY_EXISTS');
      const baseId = categorySlug(cleanName) || `categoria-${Date.now()}`;
      let id = baseId;
      let suffix = 2;
      while ((await pool.execute('SELECT id FROM categories WHERE id = ? LIMIT 1', [id]))[0].length) id = `${baseId}-${suffix++}`;
      const [[sort]] = await pool.query('SELECT COALESCE(MAX(sort_order), 0) + 1 AS sortOrder FROM categories');
      await pool.execute('INSERT INTO categories (id, name, sort_order, active) VALUES (?, ?, ?, 1)', [id, cleanName, Number(sort.sortOrder)]);
      return { id, name: cleanName, sortOrder: Number(sort.sortOrder), businessCount: 0, productCount: 0 };
    },
    async updateCategory({ categoryId, name }) {
      const [[current]] = await pool.execute('SELECT id, name, sort_order AS sortOrder FROM categories WHERE id = ? AND active = 1 LIMIT 1', [categoryId]);
      if (!current) throw new Error('CATEGORY_NOT_FOUND');
      const cleanName = name.trim();
      const [existing] = await pool.execute('SELECT id FROM categories WHERE active = 1 AND id <> ? AND LOWER(name) = LOWER(?) LIMIT 1', [categoryId, cleanName]);
      if (existing.length) throw new Error('CATEGORY_EXISTS');
      await pool.execute('UPDATE categories SET name = ? WHERE id = ?', [cleanName, categoryId]);
      await pool.execute('UPDATE businesses SET category = ? WHERE category = ?', [cleanName, current.name]);
      const [[count]] = await pool.execute('SELECT COUNT(*) AS businessCount FROM businesses WHERE category = ? AND active = 1', [cleanName]);
      const [[productCount]] = await pool.execute('SELECT COUNT(*) AS productCount FROM business_content_items WHERE category_id = ? AND active = 1', [categoryId]);
      return { id: categoryId, name: cleanName, sortOrder: Number(current.sortOrder), businessCount: Number(count.businessCount), productCount: Number(productCount.productCount) };
    },
    async deleteCategory({ categoryId }) {
      const [[current]] = await pool.execute('SELECT id, name FROM categories WHERE id = ? AND active = 1 LIMIT 1', [categoryId]);
      if (!current) throw new Error('CATEGORY_NOT_FOUND');
      const [[count]] = await pool.execute('SELECT COUNT(*) AS businessCount FROM businesses WHERE category = ? AND active = 1', [current.name]);
      const [[productCount]] = await pool.execute('SELECT COUNT(*) AS productCount FROM business_content_items WHERE category_id = ? AND active = 1', [categoryId]);
      if (Number(count.businessCount) || Number(productCount.productCount)) throw new Error('CATEGORY_IN_USE');
      await pool.execute('UPDATE categories SET active = 0 WHERE id = ?', [categoryId]);
      return { id: categoryId };
    },
    async listBusinesses(userId = null) {
      const [rows] = await pool.execute(`
          SELECT id, name, COALESCE(title, name) AS title, slogan, banner_label AS bannerLabel, category, detail,
          COALESCE(description, detail) AS description, color, action,
          address, latitude, longitude, phone, hours, price_range AS priceRange,
          COALESCE((SELECT ROUND(AVG(r.score), 1) FROM business_ratings r WHERE r.business_id = b.id), b.rating, 0) AS rating,
          (SELECT COUNT(*) FROM business_ratings r WHERE r.business_id = b.id) AS ratingCount,
          (SELECT r.score FROM business_ratings r WHERE r.business_id = b.id AND r.user_id = ? LIMIT 1) AS myRating,
          photo_url AS photoUrl, avatar_url AS avatarUrl, video_url AS videoUrl, sort_order AS sortOrder
        FROM businesses b WHERE b.active = 1 ORDER BY b.sort_order, b.name
      `, [userId]);
      return rows.map((row) => ({
        ...row,
        rating: Number(row.rating),
        ratingCount: Number(row.ratingCount),
        myRating: row.myRating === null ? null : Number(row.myRating),
        location: row.address || row.latitude !== null || row.longitude !== null
          ? { address: row.address, latitude: row.latitude === null ? null : Number(row.latitude), longitude: row.longitude === null ? null : Number(row.longitude) }
          : null,
        media: [
          row.photoUrl ? { id: `${row.id}-photo`, url: row.photoUrl, storagePath: row.photoUrl, mimeType: 'image/jpeg', mediaKind: 'PHOTO', sortOrder: 1 } : null,
          row.videoUrl ? { id: `${row.id}-video`, url: row.videoUrl, storagePath: row.videoUrl, mimeType: 'video/mp4', mediaKind: 'VIDEO', sortOrder: 2 } : null,
        ].filter(Boolean),
      }));
    },
    async businessDetails(businessId, userId = null) {
      const business = (await this.listBusinesses(userId)).find((item) => item.id === businessId);
      if (!business) throw new Error('BUSINESS_NOT_FOUND');
      const [[subscription]] = await pool.execute(`SELECT s.plan_id AS planId, s.content_mode AS contentMode FROM business_subscriptions s WHERE s.business_id = ? AND s.status = 'ACTIVE' AND (s.ends_at IS NULL OR s.ends_at > UTC_TIMESTAMP()) ORDER BY s.created_at DESC LIMIT 1`, [businessId]);
      const plans = await this.listBusinessPlans();
      const plan = plans.find((item) => item.id === subscription?.planId) || null;
      const [items] = await pool.execute('SELECT i.id, i.content_kind AS contentKind, i.url, i.label, i.category_id AS categoryId, c.name AS categoryName, i.title, i.body AS text, i.price_text AS priceText, i.sort_order AS sortOrder FROM business_content_items i LEFT JOIN categories c ON c.id = i.category_id WHERE i.business_id = ? AND i.active = 1 ORDER BY i.content_kind, i.sort_order, i.created_at', [businessId]);
      const contentMode = 'PHOTOS';
      const content = { title: business.title, bannerLabel: business.bannerLabel || 'Presentación del negocio', slogan: business.slogan || business.description || '', description: business.description || business.detail || '', address: business.address || '', phone: business.phone || '', hours: business.hours || '', priceRange: business.priceRange || '$', bannerUrl: business.photoUrl || '', photos: items.filter((item) => item.contentKind === 'PHOTO'), videos: items.filter((item) => item.contentKind === 'VIDEO') };
      return { business, plan: plan ? { id: plan.id, name: plan.name } : null, contentMode, content };
    },
    async listTopBusinesses(userId = null, limit = 20) {
      const businesses = await this.listBusinesses(userId);
      return businesses.sort((left, right) => right.rating - left.rating || right.ratingCount - left.ratingCount || left.sortOrder - right.sortOrder).slice(0, limit);
    },
    async createBusiness({ name, category, detail, address = '', phone = '' }) {
      const id = newId();
      const [[categoryRow]] = await pool.execute('SELECT id, name FROM categories WHERE active = 1 AND (id = ? OR name = ?) LIMIT 1', [category.trim(), category.trim()]);
      if (!categoryRow) throw new Error('CATEGORY_NOT_FOUND');
      const [[sortRow]] = await pool.query('SELECT COALESCE(MAX(sort_order), 0) + 1 AS nextSortOrder FROM businesses');
      await pool.execute('INSERT INTO businesses (id, name, title, category, detail, description, color, action, address, phone, active, sort_order) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, ?)', [id, name.trim(), name.trim(), categoryRow.name, detail.trim(), detail.trim(), '#FFB703', 'Ver muro', address.trim(), phone.trim(), Number(sortRow.nextSortOrder)]);
      return { id, name: name.trim(), title: name.trim(), category: categoryRow.name, categoryId: categoryRow.id, detail: detail.trim(), description: detail.trim(), color: '#FFB703', action: 'Ver muro', address: address.trim(), latitude: null, longitude: null, phone: phone.trim(), hours: 'Por definir', priceRange: '$', rating: 0, ratingCount: 0, photoUrl: null, videoUrl: null, media: [], location: { address: address.trim(), latitude: null, longitude: null }, sortOrder: Number(sortRow.nextSortOrder) };
    },
    async rateBusiness({ businessId, userId, score }) {
      const [businesses] = await pool.execute('SELECT id FROM businesses WHERE id = ? AND active = 1 LIMIT 1', [businessId]);
      if (!businesses.length) throw new Error('BUSINESS_NOT_FOUND');
      await pool.execute(`
        INSERT INTO business_ratings (id, business_id, user_id, score)
        VALUES (?, ?, ?, ?)
        ON DUPLICATE KEY UPDATE score = VALUES(score), updated_at = UTC_TIMESTAMP()
      `, [newId(), businessId, userId, score]);
      return (await this.listBusinesses(userId)).find((business) => business.id === businessId);
    },
    async createStory({ userId, title = '', text = '', photoUrl = '', mediaKind = 'TEXT' }) {
      const [[owner]] = await pool.execute(`SELECT b.id AS businessId, COALESCE(b.title, b.name) AS name, b.photo_url AS businessPhotoUrl, b.category, s.plan_id AS planId, bp.includes_stories AS includesStories
        FROM business_owners o
        JOIN businesses b ON b.id = o.business_id AND b.active = 1
        LEFT JOIN business_subscriptions s ON s.business_id = b.id AND s.status = 'ACTIVE' AND s.ends_at > UTC_TIMESTAMP()
        LEFT JOIN business_plans bp ON bp.id = s.plan_id AND bp.active = 1
        WHERE o.user_id = ? LIMIT 1`, [userId]);
      if (!owner) throw new Error('BUSINESS_NOT_ASSIGNED');
      if (!owner.planId) throw new Error('BUSINESS_PLAN_REQUIRED');
      if (!owner.includesStories) throw new Error('STORIES_NOT_INCLUDED');
      const id = newId();
      const expiresAt = new Date(Date.now() + 24 * 60 * 60 * 1000);
      await pool.execute('INSERT INTO stories (id, business_id, name, title, text, photo_url, media_kind, expires_at) VALUES (?, ?, ?, ?, ?, NULLIF(?, \'\'), ?, ?)', [id, owner.businessId, owner.name, title.trim(), text.trim(), photoUrl || owner.businessPhotoUrl || '', mediaKind, expiresAt]);
      return { id, businessId: owner.businessId, name: owner.name, title: title.trim(), text: text.trim(), photoUrl: photoUrl || owner.businessPhotoUrl || '', mediaKind, category: owner.category, expiresAt: expiresAt.toISOString() };
    },
    async listStories() { const [rows] = await pool.execute("SELECT s.id, s.business_id AS businessId, s.name, COALESCE(s.title, 'Historia de la red') AS title, s.text, s.photo_url AS photoUrl, COALESCE(s.media_kind, CASE WHEN s.photo_url IS NULL OR s.photo_url = '' THEN 'TEXT' ELSE 'IMAGE' END) AS mediaKind, s.expires_at AS expiresAt, b.category FROM stories s LEFT JOIN businesses b ON b.id = s.business_id WHERE s.expires_at > UTC_TIMESTAMP() ORDER BY s.created_at DESC"); return rows.map((row) => ({ ...row, expiresAt: iso(row.expiresAt) })); },
    async listPlans() { const [rows] = await pool.execute('SELECT id, name, price_usd_cents AS priceUsdCents, duration_hours AS durationHours, megabytes, bandwidth_mbps AS bandwidthMbps FROM internet_plans WHERE active = 1 ORDER BY sort_order'); return rows.map((row) => ({ ...row, priceUsdCents: Number(row.priceUsdCents), durationHours: Number(row.durationHours), megabytes: Number(row.megabytes), bandwidthMbps: Number(row.bandwidthMbps) })); },
    async listBusinessPlans() { const [rows] = await pool.execute('SELECT id, name, description, billing_period, max_photos, max_banners, max_photo_text_chars, max_menu_items, max_videos, internet_gigabytes, includes_internal_messages, includes_stories, editable_content, allows_business_calls, allows_user_calls, features_json, price_usd_cents FROM business_plans WHERE active = 1 ORDER BY sort_order'); return rows.map(businessPlanFromRow); },
    async listPromoPlans() { const [rows] = await pool.execute('SELECT id, name, price_usd_cents AS priceUsdCents, duration_days AS durationDays FROM promo_plans WHERE active = 1 ORDER BY sort_order'); return rows.map((row) => ({ ...row, priceUsdCents: Number(row.priceUsdCents), durationDays: Number(row.durationDays) })); },
    async updateInternetPlan({ planId, name, priceUsdCents, durationHours, megabytes, bandwidthMbps }) { const [result] = await pool.execute('UPDATE internet_plans SET name = ?, price_usd_cents = ?, duration_hours = ?, megabytes = ?, bandwidth_mbps = ? WHERE id = ? AND active = 1', [name, priceUsdCents, durationHours, megabytes, bandwidthMbps, planId]); if (!result.affectedRows) throw new Error('PLAN_NOT_FOUND'); return (await this.listPlans()).find((plan) => plan.id === planId); },
    async updateNetworkSettings({ contractedMbps }) { await pool.execute('INSERT INTO network_settings (id, contracted_mbps) VALUES (1, ?) ON DUPLICATE KEY UPDATE contracted_mbps = VALUES(contracted_mbps), updated_at = UTC_TIMESTAMP()', [contractedMbps]); return { contractedMbps: Number(contractedMbps) }; },
    async updateRouterSettings({ name, mode, ssid, channel, enabled, scheduleEnabled, timezone, days, startTime, endTime, updatedBy }) {
      await pool.execute('INSERT INTO router_settings (id, name, mode, ssid, channel, enabled, schedule_enabled, timezone, days_json, start_time, end_time, updated_by) VALUES (1, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?) ON DUPLICATE KEY UPDATE name = VALUES(name), mode = VALUES(mode), ssid = VALUES(ssid), channel = VALUES(channel), enabled = VALUES(enabled), schedule_enabled = VALUES(schedule_enabled), timezone = VALUES(timezone), days_json = VALUES(days_json), start_time = VALUES(start_time), end_time = VALUES(end_time), updated_by = VALUES(updated_by), updated_at = UTC_TIMESTAMP()', [name.trim(), mode, ssid.trim(), channel, enabled ? 1 : 0, scheduleEnabled ? 1 : 0, timezone.trim(), JSON.stringify(days), startTime, endTime, updatedBy]);
      const [[row]] = await pool.query('SELECT name, mode, ssid, channel, enabled, schedule_enabled AS scheduleEnabled, timezone, days_json AS daysJson, start_time AS startTime, end_time AS endTime, updated_by AS updatedBy, updated_at AS updatedAt FROM router_settings WHERE id = 1 LIMIT 1');
      return { ...row, enabled: Boolean(row.enabled), scheduleEnabled: Boolean(row.scheduleEnabled), days: typeof row.daysJson === 'string' ? JSON.parse(row.daysJson) : row.daysJson, updatedAt: iso(row.updatedAt) };
    },
    async listOfficeExpenses() { const [rows] = await pool.query('SELECT id, name, description, amount_cents AS amountCents, is_recurring AS isRecurring, period_start AS periodStart, period_end AS periodEnd, sort_order AS sortOrder, updated_by AS updatedBy, updated_at AS updatedAt FROM office_expenses ORDER BY sort_order, name'); const expenses = rows.length ? rows.map((row) => ({ ...row, amountCents: Number(row.amountCents), isRecurring: Boolean(row.isRecurring), periodStart: row.periodStart ? String(row.periodStart).slice(0, 10) : '', periodEnd: row.periodEnd ? String(row.periodEnd).slice(0, 10) : '', sortOrder: Number(row.sortOrder), updatedAt: iso(row.updatedAt) })) : defaultOfficeExpenses(); return { expenses, totalCents: expenses.reduce((sum, expense) => sum + Number(expense.amountCents || 0), 0) }; },
    async createOfficeExpense({ name, description, amountCents, isRecurring = false, periodStart = '', periodEnd = '', createdBy }) { const id = newId(); const [[sort]] = await pool.query('SELECT COALESCE(MAX(sort_order), 0) + 1 AS sortOrder FROM office_expenses'); await pool.execute('INSERT INTO office_expenses (id, name, description, amount_cents, is_recurring, period_start, period_end, sort_order, updated_by) VALUES (?, ?, ?, ?, ?, NULLIF(?, \'\'), NULLIF(?, \'\'), ?, ?)', [id, name, description, amountCents, isRecurring ? 1 : 0, periodStart, periodEnd, Number(sort.sortOrder), createdBy]); const [rows] = await pool.execute('SELECT id, name, description, amount_cents AS amountCents, is_recurring AS isRecurring, period_start AS periodStart, period_end AS periodEnd, sort_order AS sortOrder, updated_by AS updatedBy, updated_at AS updatedAt FROM office_expenses WHERE id = ?', [id]); const expense = rows[0]; return { ...expense, amountCents: Number(expense.amountCents), isRecurring: Boolean(expense.isRecurring), periodStart: expense.periodStart ? String(expense.periodStart).slice(0, 10) : '', periodEnd: expense.periodEnd ? String(expense.periodEnd).slice(0, 10) : '', sortOrder: Number(expense.sortOrder), updatedAt: iso(expense.updatedAt) }; },
    async updateOfficeExpense({ expenseId, name, description, amountCents, isRecurring = false, periodStart = '', periodEnd = '', updatedBy }) { const [result] = await pool.execute('UPDATE office_expenses SET name = ?, description = ?, amount_cents = ?, is_recurring = ?, period_start = NULLIF(?, \'\'), period_end = NULLIF(?, \'\'), updated_by = ?, updated_at = UTC_TIMESTAMP() WHERE id = ?', [name, description, amountCents, isRecurring ? 1 : 0, periodStart, periodEnd, updatedBy, expenseId]); if (!result.affectedRows) throw new Error('OFFICE_EXPENSE_NOT_FOUND'); const [rows] = await pool.execute('SELECT id, name, description, amount_cents AS amountCents, is_recurring AS isRecurring, period_start AS periodStart, period_end AS periodEnd, sort_order AS sortOrder, updated_by AS updatedBy, updated_at AS updatedAt FROM office_expenses WHERE id = ?', [expenseId]); const expense = rows[0]; return { ...expense, amountCents: Number(expense.amountCents), isRecurring: Boolean(expense.isRecurring), periodStart: expense.periodStart ? String(expense.periodStart).slice(0, 10) : '', periodEnd: expense.periodEnd ? String(expense.periodEnd).slice(0, 10) : '', sortOrder: Number(expense.sortOrder), updatedAt: iso(expense.updatedAt) }; },
    async deleteOfficeExpense({ expenseId }) { const [result] = await pool.execute('DELETE FROM office_expenses WHERE id = ?', [expenseId]); if (!result.affectedRows) throw new Error('OFFICE_EXPENSE_NOT_FOUND'); return { id: expenseId }; },
    async updateBusinessPlan({ planId, name, description, priceUsdCents, maxPhotos, maxMenuItems, maxVideos, internetGigabytes, features }) { const [result] = await pool.execute('UPDATE business_plans SET name = ?, description = ?, price_usd_cents = ?, max_photos = ?, max_menu_items = ?, max_videos = ?, internet_gigabytes = ?, features_json = ? WHERE id = ? AND active = 1', [name, description, priceUsdCents, maxPhotos, maxMenuItems, maxVideos, internetGigabytes, JSON.stringify(features), planId]); if (!result.affectedRows) throw new Error('BUSINESS_PLAN_NOT_FOUND'); return (await this.listBusinessPlans()).find((plan) => plan.id === planId); },
    async updatePromoPlan({ promoId, name, priceUsdCents, durationDays }) { const [result] = await pool.execute('UPDATE promo_plans SET name = ?, price_usd_cents = ?, duration_days = ? WHERE id = ? AND active = 1', [name, priceUsdCents, durationDays, promoId]); if (!result.affectedRows) throw new Error('PROMO_PLAN_NOT_FOUND'); return (await this.listPromoPlans()).find((plan) => plan.id === promoId); },
    async businessDashboard(userId) {
      const [[row]] = await pool.execute(`SELECT b.id, b.name, COALESCE(b.title, b.name) AS title, b.slogan, b.banner_label AS bannerLabel, b.category, c.id AS categoryId, b.detail, COALESCE(b.description, b.detail) AS description, b.address, b.phone, b.hours, b.price_range AS priceRange, b.photo_url AS bannerUrl, b.avatar_url AS avatarUrl, b.video_url AS videoUrl, s.plan_id AS planId, s.content_mode AS contentMode, s.starts_at AS startsAt, s.ends_at AS endsAt, s.status FROM business_owners o JOIN businesses b ON b.id = o.business_id LEFT JOIN categories c ON c.name = b.category AND c.active = 1 LEFT JOIN business_subscriptions s ON s.business_id = b.id AND s.status = 'ACTIVE' AND s.ends_at > UTC_TIMESTAMP() WHERE o.user_id = ? AND b.active = 1 LIMIT 1`, [userId]);
      if (!row) throw new Error('BUSINESS_NOT_ASSIGNED');
      const plans = await this.listBusinessPlans();
      const plan = plans.find((item) => item.id === row.planId);
      if (!plan) throw new Error('BUSINESS_PLAN_REQUIRED');
      const [items] = await pool.execute('SELECT i.id, i.content_kind AS contentKind, i.url, i.label, i.category_id AS categoryId, c.name AS categoryName, i.title, i.body AS text, i.price_text AS priceText, i.sort_order AS sortOrder FROM business_content_items i LEFT JOIN categories c ON c.id = i.category_id WHERE i.business_id = ? AND i.active = 1 ORDER BY i.content_kind, i.sort_order, i.created_at', [row.id]);
      const contentMode = 'PHOTOS';
      return { business: { id: row.id, name: row.name, title: row.title, slogan: row.slogan || row.description || '', bannerLabel: row.bannerLabel || 'Presentación del negocio', category: row.category, categoryId: row.categoryId, detail: row.detail, description: row.description, address: row.address || '', phone: row.phone || '', hours: row.hours || '', priceRange: row.priceRange || '$', photoUrl: row.bannerUrl || '', avatarUrl: row.avatarUrl || '', videoUrl: row.videoUrl || '' }, plan, contentMode, content: { title: row.title, bannerLabel: row.bannerLabel || 'Presentación del negocio', slogan: row.slogan || row.description || '', description: row.description || row.detail || '', address: row.address || '', phone: row.phone || '', hours: row.hours || '', priceRange: row.priceRange || '$', bannerUrl: row.bannerUrl || '', photos: items.filter((item) => item.contentKind === 'PHOTO'), videos: items.filter((item) => item.contentKind === 'VIDEO') } };
    },
    async updateBusinessContent({ userId, content }) {
      const current = await this.businessDashboard(userId);
      const { plan } = current;
      if (content.videos.length > plan.maxVideos || content.photos.length > plan.maxPhotos) throw new Error('CONTENT_LIMIT_EXCEEDED');
      const [categoryRows] = await pool.execute('SELECT id, name FROM categories WHERE active = 1');
      const defaultCategory = categoryRows.find((category) => category.id === current.business.categoryId || category.name === current.business.category) || categoryRows[0];
      const resolveCategoryId = (value) => { const category = categoryRows.find((item) => item.id === value || item.name === value); if (value && !category) throw new Error('CATEGORY_NOT_FOUND'); return category?.id || defaultCategory?.id || null; };
      const connection = await pool.getConnection();
      try {
        await connection.beginTransaction();
        const businessId = current.business.id;
        await connection.execute('UPDATE businesses SET name = ?, title = ?, slogan = ?, banner_label = ?, detail = ?, description = ?, address = ?, phone = ?, hours = ?, price_range = ?, photo_url = ?, video_url = ? WHERE id = ?', [content.title, content.title, content.slogan, content.bannerLabel || null, content.description, content.description, content.address, content.phone, content.hours, content.priceRange, content.bannerUrl || current.business.photoUrl || null, content.videos[0]?.url || current.business.videoUrl || null, businessId]);
        await connection.execute('DELETE FROM business_content_items WHERE business_id = ?', [businessId]);
        const items = [
          ...content.photos.map((item, index) => ({ ...item, kind: 'PHOTO', sortOrder: index + 1 })),
          ...content.videos.map((item, index) => ({ ...item, kind: 'VIDEO', sortOrder: index + 1 })),
        ];
        for (const item of items) await connection.execute('INSERT INTO business_content_items (id, business_id, content_kind, url, label, category_id, title, body, price_text, sort_order) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)', [newId(), businessId, item.kind, item.url || null, item.label || null, resolveCategoryId(item.categoryId), item.title || '', item.text || '', item.priceText || null, item.sortOrder]);
        await connection.commit();
        return this.businessDashboard(userId);
      } catch (error) { await connection.rollback(); throw error; } finally { connection.release(); }
    },
    async redeemCode(userId, code) {
      const connection = await pool.getConnection();
      try {
        await connection.beginTransaction();
        const [rows] = await connection.execute('SELECT * FROM access_codes WHERE code = ? AND used_at IS NULL AND expires_at > UTC_TIMESTAMP() FOR UPDATE', [code.toUpperCase()]);
        if (!rows[0]) throw new Error('INVALID_OR_USED_CODE');
        const [[plan]] = await connection.execute('SELECT id, duration_hours AS durationHours, megabytes, bandwidth_mbps AS bandwidthMbps FROM internet_plans WHERE id = ? AND active = 1 LIMIT 1', [rows[0].plan_id]);
        if (!plan) throw new Error('PLAN_NOT_FOUND');
        const activationId = newId();
        const durationHours = Number(plan.durationHours || 720);
        const startedAt = new Date();
        const expiresAt = new Date(startedAt.getTime() + durationHours * 60 * 60 * 1000).toISOString();
        await connection.execute('UPDATE access_codes SET used_at = UTC_TIMESTAMP(), used_by = ? WHERE code = ?', [userId, code.toUpperCase()]);
        await connection.execute(`INSERT INTO internet_activations (id, user_id, plan_id, access_code, started_at, expires_at, megabytes_total, status) VALUES (?, ?, ?, ?, UTC_TIMESTAMP(), DATE_ADD(UTC_TIMESTAMP(), INTERVAL ${durationHours} HOUR), ?, 'ACTIVE')`, [activationId, userId, plan.id, code.toUpperCase(), plan.megabytes]);
        await connection.commit();
        return { ...rows[0], activation: { id: activationId, userId, planId: plan.id, accessCode: code.toUpperCase(), startedAt: startedAt.toISOString(), expiresAt, megabytesTotal: Number(plan.megabytes), bandwidthMbps: Number(plan.bandwidthMbps), status: 'ACTIVE' } };
      } catch (error) { await connection.rollback(); throw error; } finally { connection.release(); }
    },
    async issueCode({ planId, issuedBy, paymentMethod, amountCents }) { const code = `MIC-${randomCode(8)}`; const operationId = newId(); await pool.execute('INSERT INTO access_codes (code, plan_id, issued_by, expires_at) VALUES (?, ?, ?, DATE_ADD(UTC_TIMESTAMP(), INTERVAL 90 DAY))', [code, planId, issuedBy]); await pool.execute('INSERT INTO admin_operations (id, admin_user_id, operation_type, plan_id, metadata_json) VALUES (?, ?, ?, ?, ?)', [operationId, issuedBy, 'INTERNET_CODE', planId, JSON.stringify({ label: 'Código de Internet vendido', detail: `${planId} · ${code} · ${paymentMethod} · $${(amountCents / 100).toFixed(2)}` })]); await pool.execute('INSERT INTO admin_payments (id, operation_id, admin_user_id, sale_type, plan_id, payment_method, amount_cents, paid_at) VALUES (?, ?, ?, ?, ?, ?, ?, UTC_TIMESTAMP())', [newId(), operationId, issuedBy, 'INTERNET_CODE', planId, paymentMethod, amountCents]); return { code, planId, issuedBy, paymentMethod, amountCents }; },
    async assignBandwidth({ userId, planId, assignedBy }) {
      const [[user]] = await pool.execute('SELECT id, role FROM users WHERE id = ? LIMIT 1', [userId]);
      const [[plan]] = await pool.execute('SELECT id, duration_hours AS durationHours, megabytes, bandwidth_mbps AS bandwidthMbps FROM internet_plans WHERE id = ? AND active = 1 LIMIT 1', [planId]);
      if (!user || user.role !== 'USER') throw new Error('USER_NOT_FOUND_OR_NOT_ELIGIBLE');
      if (!plan) throw new Error('PLAN_NOT_FOUND');
      const activationId = newId();
      const durationHours = Number(plan.durationHours || 720);
      await pool.execute(`INSERT INTO internet_activations (id, user_id, plan_id, started_at, expires_at, megabytes_total, status) VALUES (?, ?, ?, UTC_TIMESTAMP(), DATE_ADD(UTC_TIMESTAMP(), INTERVAL ${durationHours} HOUR), ?, 'ACTIVE')`, [activationId, userId, planId, plan.megabytes]);
      await pool.execute('INSERT INTO admin_operations (id, admin_user_id, operation_type, user_id, plan_id, metadata_json) VALUES (?, ?, ?, ?, ?, ?)', [newId(), assignedBy, 'BANDWIDTH', userId, planId, JSON.stringify({ label: 'Ancho de banda asignado', detail: `${userId} · ${planId}` })]);
      return { id: activationId, userId, planId, megabytesTotal: Number(plan.megabytes), bandwidthMbps: Number(plan.bandwidthMbps), assignedBy, status: 'ACTIVE' };
    },
    async sellBusinessPlan({ businessId, planId, contentMode = 'PHOTOS', soldBy, paymentMethod, amountCents }) {
      const [[business]] = await pool.execute('SELECT id FROM businesses WHERE id = ? AND active = 1 LIMIT 1', [businessId]);
      const [[plan]] = await pool.execute('SELECT id FROM business_plans WHERE id = ? AND active = 1 LIMIT 1', [planId]);
      if (!business) throw new Error('BUSINESS_NOT_FOUND');
      if (!plan) throw new Error('BUSINESS_PLAN_NOT_FOUND');
      const id = newId();
      const assignedMode = 'PHOTOS';
      await pool.execute('INSERT INTO business_subscriptions (id, business_id, plan_id, content_mode, starts_at, ends_at, status) VALUES (?, ?, ?, ?, UTC_TIMESTAMP(), DATE_ADD(UTC_TIMESTAMP(), INTERVAL 1 YEAR), "ACTIVE") ON DUPLICATE KEY UPDATE plan_id = VALUES(plan_id), content_mode = VALUES(content_mode), starts_at = VALUES(starts_at), ends_at = VALUES(ends_at), status = "ACTIVE"', [id, businessId, planId, assignedMode]);
      const operationId = newId();
      await pool.execute('INSERT INTO admin_operations (id, admin_user_id, operation_type, business_id, plan_id, metadata_json) VALUES (?, ?, ?, ?, ?, ?)', [operationId, soldBy, 'BUSINESS_PLAN', businessId, planId, JSON.stringify({ label: 'Plan de negocio vendido', detail: `${businessId} · ${planId} · ${paymentMethod} · $${(amountCents / 100).toFixed(2)}` })]);
      await pool.execute('INSERT INTO admin_payments (id, operation_id, admin_user_id, sale_type, business_id, plan_id, payment_method, amount_cents, paid_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, UTC_TIMESTAMP())', [newId(), operationId, soldBy, 'BUSINESS_PLAN', businessId, planId, paymentMethod, amountCents]);
      return { id, businessId, planId, soldBy, startsAt: new Date().toISOString(), status: 'ACTIVE', paymentMethod, amountCents };
    },
    async sellAddon({ businessId, addonType, quantity, durationDays = 30, soldBy, paymentMethod, amountCents }) {
      const [[business]] = await pool.execute('SELECT id FROM businesses WHERE id = ? AND active = 1 LIMIT 1', [businessId]);
      if (!business) throw new Error('BUSINESS_NOT_FOUND');
      const id = newId();
      const label = addonType === 'PROMO_VIDEO' ? 'Vídeos promocionales vendidos' : 'Espacios de banner vendidos';
      const expiresAt = addonType === 'PROMO_VIDEO' ? new Date(Date.now() + durationDays * 86400000) : null;
      await pool.execute('INSERT INTO admin_operations (id, admin_user_id, operation_type, business_id, quantity, metadata_json, expires_at) VALUES (?, ?, ?, ?, ?, ?, ?)', [id, soldBy, addonType, businessId, quantity, JSON.stringify({ label, durationDays: addonType === 'PROMO_VIDEO' ? durationDays : null, detail: `${businessId} · ${quantity}${expiresAt ? ` · ${durationDays} días` : ''} · ${paymentMethod} · $${(amountCents / 100).toFixed(2)}` }), expiresAt]);
      await pool.execute('INSERT INTO admin_payments (id, operation_id, admin_user_id, sale_type, business_id, payment_method, amount_cents, paid_at) VALUES (?, ?, ?, ?, ?, ?, ?, UTC_TIMESTAMP())', [newId(), id, soldBy, addonType, businessId, paymentMethod, amountCents]);
      return { id, businessId, addonType, quantity, durationDays: addonType === 'PROMO_VIDEO' ? durationDays : null, expiresAt: expiresAt?.toISOString() || null, soldBy, createdAt: new Date().toISOString(), paymentMethod, amountCents, status: 'ACTIVE' };
    },
    async adminReport({ period = 'TODAY', from, to } = {}) {
      const today = new Date().toISOString().slice(0, 10);
      const startKey = period === 'WEEK'
        ? new Date(Date.now() - 6 * 86400000).toISOString().slice(0, 10)
        : period === 'LAST_30'
          ? new Date(Date.now() - 29 * 86400000).toISOString().slice(0, 10)
          : period === 'MONTH'
            ? `${today.slice(0, 8)}01`
            : period === 'RANGE' && from ? from : today;
      const endKey = period === 'RANGE' && to ? to : today;
      if (startKey > endKey) throw new Error('INVALID_REPORT_RANGE');
      const start = `${startKey} 00:00:00`;
      const end = `${endKey} 23:59:59`;
      const [[summary], [methods], [byDay], [sales], [codesByPlan], [businessPlansByType], [byProductSector]] = await Promise.all([
        pool.query('SELECT COUNT(*) AS salesCount, COALESCE(SUM(amount_cents), 0) AS totalCents, SUM(sale_type = \'INTERNET_CODE\') AS codesSold, SUM(sale_type = \'BUSINESS_PLAN\') AS businessPlansSold FROM admin_payments WHERE paid_at BETWEEN ? AND ?', [start, end]),
        pool.query('SELECT payment_method AS paymentMethod, COUNT(*) AS salesCount, COALESCE(SUM(amount_cents), 0) AS amountCents FROM admin_payments WHERE paid_at BETWEEN ? AND ? GROUP BY payment_method', [start, end]),
        pool.query("SELECT DATE(paid_at) AS date, SUM(sale_type = 'INTERNET_CODE') AS codesSold, SUM(sale_type = 'BUSINESS_PLAN') AS businessPlansSold, COALESCE(SUM(amount_cents), 0) AS amountCents FROM admin_payments WHERE paid_at BETWEEN ? AND ? GROUP BY DATE(paid_at) ORDER BY date", [start, end]),
        pool.query("SELECT p.id, p.sale_type AS saleType, p.plan_id AS planId, COALESCE(ip.name, bp.name, 'Extra promocional') AS planName, p.payment_method AS paymentMethod, p.amount_cents AS amountCents, p.paid_at AS paidAt, COALESCE(JSON_UNQUOTE(JSON_EXTRACT(o.metadata_json, '$.label')), p.sale_type) AS label FROM admin_payments p LEFT JOIN admin_operations o ON o.id = p.operation_id LEFT JOIN internet_plans ip ON ip.id = p.plan_id LEFT JOIN business_plans bp ON bp.id = p.plan_id WHERE p.paid_at BETWEEN ? AND ? ORDER BY p.paid_at DESC LIMIT 100", [start, end]),
        pool.query("SELECT p.plan_id AS planId, ip.name AS planName, COUNT(*) AS count FROM admin_payments p LEFT JOIN internet_plans ip ON ip.id = p.plan_id WHERE p.sale_type = 'INTERNET_CODE' AND p.paid_at BETWEEN ? AND ? GROUP BY p.plan_id, ip.name ORDER BY count DESC", [start, end]),
        pool.query("SELECT p.plan_id AS planId, bp.name AS planName, COUNT(*) AS count FROM admin_payments p LEFT JOIN business_plans bp ON bp.id = p.plan_id WHERE p.sale_type = 'BUSINESS_PLAN' AND p.paid_at BETWEEN ? AND ? GROUP BY p.plan_id, bp.name ORDER BY count DESC", [start, end]),
        pool.query("SELECT CASE WHEN sale_type IN ('INTERNET_CODE', 'BUSINESS_PLAN') THEN sale_type ELSE 'PROMOTION' END AS saleType, COUNT(*) AS count, COALESCE(SUM(amount_cents), 0) AS amountCents FROM admin_payments WHERE paid_at BETWEEN ? AND ? GROUP BY CASE WHEN sale_type IN ('INTERNET_CODE', 'BUSINESS_PLAN') THEN sale_type ELSE 'PROMOTION' END", [start, end]),
      ]);
      const sectorLabels = { INTERNET_CODE: 'Códigos de Internet', BUSINESS_PLAN: 'Planes a negocios', PROMOTION: 'Promociones' };
      return { range: { from: startKey, to: endKey }, summary: { salesCount: Number(summary[0].salesCount), totalCents: Number(summary[0].totalCents), codesSold: Number(summary[0].codesSold || 0), businessPlansSold: Number(summary[0].businessPlansSold || 0) }, byPaymentMethod: ['CASH', 'CARD', 'TRANSFER'].map((paymentMethod) => { const row = methods.find((item) => item.paymentMethod === paymentMethod); return { paymentMethod, salesCount: Number(row?.salesCount || 0), amountCents: Number(row?.amountCents || 0) }; }), byDay: byDay.map((row) => ({ date: row.date instanceof Date ? row.date.toISOString().slice(0, 10) : String(row.date).slice(0, 10), codesSold: Number(row.codesSold || 0), businessPlansSold: Number(row.businessPlansSold || 0), amountCents: Number(row.amountCents || 0) })), codesByPlan: codesByPlan.map((row) => ({ planId: row.planId, planName: row.planName || row.planId, count: Number(row.count || 0) })), businessPlansByType: businessPlansByType.map((row) => ({ planId: row.planId, planName: row.planName || row.planId, count: Number(row.count || 0) })), byProductSector: byProductSector.map((row) => ({ saleType: row.saleType, label: sectorLabels[row.saleType] || row.saleType, count: Number(row.count || 0), amountCents: Number(row.amountCents || 0) })), sales: sales.map((row) => ({ ...row, amountCents: Number(row.amountCents), amount: (Number(row.amountCents) / 100).toFixed(2), paidAt: iso(row.paidAt) })) };
    },
    async listAdminVisitors({ q = '', page = 1, limit = 30 } = {}) {
      const search = String(q || '').trim();
      const safePage = Math.max(1, Number(page) || 1);
      const safeLimit = Math.min(50, Math.max(1, Number(limit) || 30));
      const offset = (safePage - 1) * safeLimit;
      const searchClause = search ? ' AND (u.name LIKE CONCAT(?, \'%\') OR u.email LIKE CONCAT(?, \'%\'))' : '';
      const searchParams = search ? [search, search] : [];
      const [[countRow]] = await pool.query(`SELECT COUNT(*) AS total FROM users u WHERE u.role = 'USER'${searchClause}`, searchParams);
      const [rows] = await pool.query(`SELECT u.id, u.name, u.email, CASE WHEN a.user_id IS NULL THEN 'Sin conexión activa' ELSE 'Con conexión activa' END AS status, a.plan_id AS planId, COALESCE(a.megabytes_total, 0) AS megabytesTotal, COALESCE(a.megabytes_used, 0) AS megabytesUsed, COALESCE(ip.name, a.plan_id) AS planName, COALESCE(ip.bandwidth_mbps, 0) AS bandwidthMbps FROM users u LEFT JOIN (SELECT user_id, MAX(started_at) AS latest_started FROM internet_activations WHERE status = 'ACTIVE' AND (expires_at IS NULL OR expires_at > UTC_TIMESTAMP()) GROUP BY user_id) latest ON latest.user_id = u.id LEFT JOIN internet_activations a ON a.user_id = latest.user_id AND a.started_at = latest.latest_started LEFT JOIN internet_plans ip ON ip.id = a.plan_id WHERE u.role = 'USER'${searchClause} ORDER BY u.name, u.id LIMIT ? OFFSET ?`, [...searchParams, safeLimit, offset]);
      const total = Number(countRow?.total || 0);
      return { visitors: rows.map((row) => ({ ...row, megabytesTotal: Number(row.megabytesTotal || 0), megabytesUsed: Number(row.megabytesUsed || 0), bandwidthMbps: Number(row.bandwidthMbps || 0) })), pagination: { page: safePage, limit: safeLimit, total, hasNext: offset + safeLimit < total } };
    },
    async adminDashboard() {
      const [[userCount], [current], [entered], [exited], [businessCount], [paidBusinesses], [operationsToday]] = await Promise.all([
        pool.query("SELECT COUNT(*) AS count FROM users WHERE role = 'USER'"),
        pool.query("SELECT COUNT(*) AS count FROM auth_sessions s JOIN users u ON u.id = s.user_id WHERE u.role = 'USER' AND s.revoked_at IS NULL AND s.expires_at > UTC_TIMESTAMP()"),
        pool.query("SELECT COUNT(*) AS count FROM network_sessions n JOIN users u ON u.id = n.user_id WHERE u.role = 'USER' AND n.connected_at >= UTC_DATE()"),
        pool.query("SELECT COUNT(*) AS count FROM network_sessions n JOIN users u ON u.id = n.user_id WHERE u.role = 'USER' AND n.disconnected_at >= UTC_DATE()"),
        pool.query('SELECT COUNT(*) AS count FROM businesses WHERE active = 1'),
        pool.query("SELECT COUNT(DISTINCT business_id) AS count FROM business_subscriptions WHERE status = 'ACTIVE' AND ends_at > UTC_TIMESTAMP()"),
        pool.query('SELECT COUNT(*) AS count FROM admin_operations WHERE created_at >= UTC_DATE()'),
      ]);
      const [users] = await pool.query("SELECT u.id, u.name, u.email, CASE WHEN a.user_id IS NULL THEN 'Sin conexión activa' ELSE 'Con conexión activa' END AS status, a.plan_id AS planId, COALESCE(a.megabytes_total, 0) AS megabytesTotal, COALESCE(a.megabytes_used, 0) AS megabytesUsed, COALESCE(ip.name, a.plan_id) AS planName, COALESCE(ip.bandwidth_mbps, 0) AS bandwidthMbps FROM users u LEFT JOIN (SELECT user_id, MAX(started_at) AS latest_started FROM internet_activations WHERE status = 'ACTIVE' AND (expires_at IS NULL OR expires_at > UTC_TIMESTAMP()) GROUP BY user_id) latest ON latest.user_id = u.id LEFT JOIN internet_activations a ON a.user_id = latest.user_id AND a.started_at = latest.latest_started LEFT JOIN internet_plans ip ON ip.id = a.plan_id WHERE u.role = 'USER' AND a.user_id IS NOT NULL ORDER BY u.name");
      const [businesses] = await pool.query("SELECT b.id, b.name, b.category, (SELECT s.plan_id FROM business_subscriptions s WHERE s.business_id = b.id ORDER BY s.created_at DESC LIMIT 1) AS planId, (SELECT bp.name FROM business_subscriptions s JOIN business_plans bp ON bp.id = s.plan_id WHERE s.business_id = b.id ORDER BY s.created_at DESC LIMIT 1) AS planName, (SELECT s.content_mode FROM business_subscriptions s WHERE s.business_id = b.id ORDER BY s.created_at DESC LIMIT 1) AS contentMode, CASE WHEN EXISTS (SELECT 1 FROM business_subscriptions s WHERE s.business_id = b.id AND s.status = 'ACTIVE' AND s.ends_at > UTC_TIMESTAMP()) THEN 'Pagado' ELSE 'Pendiente' END AS status, (SELECT s.ends_at FROM business_subscriptions s WHERE s.business_id = b.id ORDER BY s.created_at DESC LIMIT 1) AS endsAt FROM businesses b WHERE b.active = 1 ORDER BY b.created_at DESC, b.sort_order, b.name LIMIT 80");
      const [operations] = await pool.query("SELECT id, operation_type AS type, COALESCE(JSON_UNQUOTE(JSON_EXTRACT(metadata_json, '$.label')), operation_type) AS label, COALESCE(JSON_UNQUOTE(JSON_EXTRACT(metadata_json, '$.detail')), '') AS detail, created_at AS createdAt, expires_at AS expiresAt, CASE WHEN expires_at IS NULL OR expires_at > UTC_TIMESTAMP() THEN 'ACTIVE' ELSE 'EXPIRED' END AS status FROM admin_operations ORDER BY created_at DESC LIMIT 12");
      const plans = await this.listPlans();
      const [[networkSetting]] = await pool.query('SELECT contracted_mbps AS contractedMbps FROM network_settings WHERE id = 1 LIMIT 1');
      const [[routerSetting]] = await pool.query('SELECT name, mode, ssid, channel, enabled, schedule_enabled AS scheduleEnabled, timezone, days_json AS daysJson, start_time AS startTime, end_time AS endTime, updated_by AS updatedBy, updated_at AS updatedAt FROM router_settings WHERE id = 1 LIMIT 1');
      const businessPlans = await this.listBusinessPlans();
      const promoPlans = await this.listPromoPlans();
      const [[dailySales], [codeSalesByPlan], [businessSalesByPlan]] = await Promise.all([
        pool.query("SELECT DATE(created_at) AS saleDay, operation_type AS operationType, COUNT(*) AS count FROM admin_operations WHERE created_at >= DATE_SUB(UTC_DATE(), INTERVAL 6 DAY) AND operation_type IN ('INTERNET_CODE', 'BUSINESS_PLAN') GROUP BY DATE(created_at), operation_type ORDER BY saleDay"),
        pool.query("SELECT plan_id AS planId, COUNT(*) AS count FROM admin_operations WHERE operation_type = 'INTERNET_CODE' GROUP BY plan_id"),
        pool.query("SELECT plan_id AS planId, COUNT(*) AS count FROM admin_operations WHERE operation_type = 'BUSINESS_PLAN' GROUP BY plan_id"),
      ]);
      const [[trafficByDay], [trafficByUser]] = await Promise.all([
        pool.query("SELECT DATE(t.measured_at) AS date, COALESCE(SUM(t.bytes_down + t.bytes_up), 0) AS bytesTotal, COALESCE(MAX((t.bytes_down + t.bytes_up) * 8 / 300000000), 0) AS peakMbps FROM network_traffic t JOIN network_sessions s ON s.id = t.session_id JOIN users u ON u.id = s.user_id WHERE u.role = 'USER' AND t.measured_at >= DATE_SUB(UTC_DATE(), INTERVAL 29 DAY) GROUP BY DATE(t.measured_at) ORDER BY date"),
        pool.query("SELECT u.id AS userId, COALESCE(SUM(CASE WHEN t.measured_at >= DATE_SUB(UTC_TIMESTAMP(), INTERVAL 5 MINUTE) THEN t.bytes_down + t.bytes_up ELSE 0 END), 0) AS currentBytes, COALESCE(SUM(CASE WHEN t.measured_at >= DATE_SUB(UTC_TIMESTAMP(), INTERVAL 1 DAY) THEN t.bytes_down + t.bytes_up ELSE 0 END), 0) AS dayBytes, COALESCE(SUM(CASE WHEN t.measured_at >= DATE_SUB(UTC_TIMESTAMP(), INTERVAL 7 DAY) THEN t.bytes_down + t.bytes_up ELSE 0 END), 0) AS weekBytes FROM users u LEFT JOIN network_sessions s ON s.user_id = u.id LEFT JOIN network_traffic t ON t.session_id = s.id WHERE u.role = 'USER' GROUP BY u.id"),
      ]);
      const contractedMbps = Number(networkSetting?.contractedMbps || 100);
      const networkTraffic = buildNetworkTrafficAnalytics(users.map((user) => ({ ...user, megabytesTotal: Number(user.megabytesTotal), megabytesUsed: Number(user.megabytesUsed), bandwidthMbps: Number(user.bandwidthMbps) })), trafficByDay, trafficByUser, contractedMbps);
      const enteredCount = Number(entered[0].count);
      const exitedCount = Number(exited[0].count);
      const routerSettings = routerSetting ? { ...routerSetting, enabled: Boolean(routerSetting.enabled), scheduleEnabled: Boolean(routerSetting.scheduleEnabled), days: typeof routerSetting.daysJson === 'string' ? JSON.parse(routerSetting.daysJson) : routerSetting.daysJson, updatedAt: iso(routerSetting.updatedAt) } : null;
      return { metrics: { totalUsers: Number(userCount[0].count), currentConnections: Number(current[0].count), enteredToday: enteredCount, exitedToday: exitedCount, totalBusinesses: Number(businessCount[0].count), paidBusinesses: Number(paidBusinesses[0].count), businessDebtors: Math.max(Number(businessCount[0].count) - Number(paidBusinesses[0].count), 0), businesses: Number(businessCount[0].count), operationsToday: Number(operationsToday[0].count) }, activity: [{ label: 'Hoy', entered: enteredCount, exited: exitedCount }], users, networkSettings: { contractedMbps }, routerSettings, userConsumption: networkTraffic.userConsumption, networkTraffic, businesses: businesses.map((business) => ({ ...business, endsAt: iso(business.endsAt) })), internetPlans: plans, businessPlans, promoPlans, categories: await this.listCategories(), salesAnalytics: buildSalesAnalytics(dailySales, codeSalesByPlan, businessSalesByPlan, plans, businessPlans), operations };
    },
    async getMessageCallCapability(userId, recipientId) {
      const [rows] = await pool.execute(`SELECT u.id, u.role, COALESCE(bp.allows_business_calls, 0) AS allowsBusinessCalls, COALESCE(bp.allows_user_calls, 0) AS allowsUserCalls
        FROM users u
        LEFT JOIN business_owners bo ON bo.user_id = u.id
        LEFT JOIN business_subscriptions bs ON bs.id = (SELECT s.id FROM business_subscriptions s WHERE s.business_id = bo.business_id AND s.status = 'ACTIVE' AND (s.ends_at IS NULL OR s.ends_at > UTC_TIMESTAMP()) ORDER BY s.created_at DESC LIMIT 1)
        LEFT JOIN business_plans bp ON bp.id = bs.plan_id
        WHERE u.id IN (?, ?)`, [userId, recipientId]);
      const profiles = new Map(rows.map((row) => [row.id, { ...row, allowsBusinessCalls: Boolean(row.allowsBusinessCalls), allowsUserCalls: Boolean(row.allowsUserCalls) }]));
      return messageCallCapability(profiles.get(userId), profiles.get(recipientId));
    },
    async listMessages(userId) {
      const [[roleRows]] = await pool.execute('SELECT role FROM users WHERE id = ? LIMIT 1', [userId]);
      const isAdministration = ['ADMIN', 'SUPERADMIN'].includes(roleRows[0]?.role);
      const messageWhere = isAdministration
        ? "m.sender_id = ? OR m.recipient_id = ? OR sender.role IN ('ADMIN', 'SUPERADMIN') OR recipient.role IN ('ADMIN', 'SUPERADMIN')"
        : 'm.sender_id = ? OR m.recipient_id = ?';
      const [[rows], [hiddenRows]] = await Promise.all([
        pool.execute(`SELECT m.id, m.sender_id AS senderId, m.recipient_id AS recipientId, m.body, m.created_at AS createdAt, sender.role AS senderRole, recipient.role AS recipientRole FROM messages m JOIN users sender ON sender.id = m.sender_id JOIN users recipient ON recipient.id = m.recipient_id WHERE ${messageWhere} ORDER BY m.created_at DESC LIMIT 200`, [userId, userId]),
        pool.execute('SELECT contact_id AS contactId, hidden_at AS hiddenAt FROM message_thread_hides WHERE user_id = ?', [userId]),
      ]);
      const hidden = new Map(hiddenRows.map((row) => [row.contactId, row.hiddenAt]));
      return rows.map((row) => ({ ...row, createdAt: iso(row.createdAt) })).filter((message) => { const contactId = message.senderId === userId ? message.recipientId : message.senderId; const hiddenAt = hidden.get(contactId); return !hiddenAt || new Date(message.createdAt) > new Date(hiddenAt); });
    },
    async unreadMessageCount(userId) { return (await this.unreadMessageSummary(userId)).unreadCount; },
    async unreadMessageSummary(userId) {
      const [[roleRows]] = await pool.execute('SELECT role FROM users WHERE id = ? LIMIT 1', [userId]);
      const isAdministration = ['ADMIN', 'SUPERADMIN'].includes(roleRows[0]?.role);
      const unreadWhere = isAdministration
        ? "m.sender_id <> ? AND ((m.recipient_id IN (SELECT id FROM users WHERE role IN ('ADMIN', 'SUPERADMIN')) AND m.sender_id NOT IN (SELECT id FROM users WHERE role IN ('ADMIN', 'SUPERADMIN'))) OR (m.recipient_id = ? AND m.sender_id IN (SELECT id FROM users WHERE role IN ('ADMIN', 'SUPERADMIN'))))"
        : 'm.recipient_id = ?';
      const unreadParams = isAdministration ? [userId, userId, userId] : [userId, userId];
      const [[row], [contactRows]] = await Promise.all([
        pool.execute(`SELECT COUNT(*) AS unreadCount FROM messages m LEFT JOIN message_thread_reads r ON r.user_id = ? AND r.contact_id = m.sender_id WHERE ${unreadWhere} AND (r.read_at IS NULL OR m.created_at > r.read_at)`, unreadParams),
        pool.execute(`SELECT m.sender_id AS contactId, COUNT(*) AS unreadCount FROM messages m LEFT JOIN message_thread_reads r ON r.user_id = ? AND r.contact_id = m.sender_id WHERE ${unreadWhere} AND (r.read_at IS NULL OR m.created_at > r.read_at) GROUP BY m.sender_id`, unreadParams),
      ]);
      return { unreadCount: Number(row[0].unreadCount || 0), unreadByContact: Object.fromEntries(contactRows.map((item) => [item.contactId, Number(item.unreadCount || 0)])) };
    },
    async markMessageThreadRead(userId, contactId) { const [[contact]] = await pool.execute('SELECT id FROM users WHERE id = ? LIMIT 1', [contactId]); if (!contact) throw new Error('USER_NOT_FOUND'); await pool.execute('INSERT INTO message_thread_reads (user_id, contact_id, read_at) VALUES (?, ?, UTC_TIMESTAMP()) ON DUPLICATE KEY UPDATE read_at = UTC_TIMESTAMP()', [userId, contactId]); },
    async createMessage({ senderId, recipientId, body }) { const [[recipient]] = await pool.execute('SELECT id FROM users WHERE id = ? LIMIT 1', [recipientId]); if (!recipient) throw new Error('USER_NOT_FOUND'); const id = newId(); await pool.execute('INSERT INTO messages (id, sender_id, recipient_id, body) VALUES (?, ?, ?, ?)', [id, senderId, recipientId, body.trim()]); await pool.execute('DELETE FROM message_thread_hides WHERE (user_id = ? AND contact_id = ?) OR (user_id = ? AND contact_id = ?)', [senderId, recipientId, recipientId, senderId]); return { id, senderId, recipientId, body: body.trim(), createdAt: new Date().toISOString() }; },
    async hideMessageThread(userId, contactId) { const [[contact]] = await pool.execute("SELECT id, role FROM users WHERE id = ? LIMIT 1", [contactId]); if (!contact) throw new Error('USER_NOT_FOUND'); if (['ADMIN', 'SUPERADMIN'].includes(contact.role)) throw new Error('THREAD_NOT_DELETABLE'); await pool.execute('DELETE FROM messages WHERE (sender_id = ? AND recipient_id = ?) OR (sender_id = ? AND recipient_id = ?)', [userId, contactId, contactId, userId]); await pool.execute('DELETE FROM message_thread_hides WHERE (user_id = ? AND contact_id = ?) OR (user_id = ? AND contact_id = ?)', [userId, contactId, contactId, userId]); await pool.execute('DELETE FROM message_thread_reads WHERE (user_id = ? AND contact_id = ?) OR (user_id = ? AND contact_id = ?)', [userId, contactId, contactId, userId]); },
    async summary() { const [[sessions], [users], [businesses], [codes]] = await Promise.all([pool.query('SELECT COUNT(*) AS count FROM auth_sessions WHERE revoked_at IS NULL AND expires_at > UTC_TIMESTAMP()'), pool.query('SELECT COUNT(*) AS count FROM users'), pool.query('SELECT COUNT(*) AS count FROM businesses WHERE active = 1'), pool.query('SELECT COUNT(*) AS count FROM access_codes')]); return { activeSessions: sessions[0].count, users: users[0].count, businesses: businesses[0].count, issuedCodes: codes[0].count }; },
  };
};
