import mysql from 'mysql2/promise';
import { hashPassword, newId, randomCode } from './security.mjs';

const iso = (value) => value instanceof Date ? value.toISOString() : value;
const userFromRow = (row) => row ? ({ id: row.id, name: row.name, email: row.email, passwordHash: row.password_hash, role: row.role, acceptedLegalAt: iso(row.accepted_legal_at), createdAt: iso(row.created_at) }) : null;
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

export const createMysqlStore = async (url) => {
  const pool = mysql.createPool(url);
  await pool.query('SELECT 1');

  return {
    mode: 'mysql',
    async createUser({ name, email, password, role = 'USER' }) {
      const normalizedEmail = email.trim().toLowerCase();
      const [existing] = await pool.execute('SELECT id FROM users WHERE email = ? LIMIT 1', [normalizedEmail]);
      if (existing.length) throw new Error('EMAIL_ALREADY_EXISTS');
      const id = newId();
      await pool.execute('INSERT INTO users (id, name, email, password_hash, role, accepted_legal_at) VALUES (?, ?, ?, ?, ?, UTC_TIMESTAMP())', [id, name.trim(), normalizedEmail, await hashPassword(password), role]);
      return this.getUser(id);
    },
    async findUserByEmail(email) { const [rows] = await pool.execute('SELECT * FROM users WHERE email = ? LIMIT 1', [email.trim().toLowerCase()]); return userFromRow(rows[0]); },
    async getUser(id) { const [rows] = await pool.execute('SELECT * FROM users WHERE id = ? LIMIT 1', [id]); return userFromRow(rows[0]); },
    async createSession(userId, deviceId) { const id = newId(); await pool.execute('UPDATE auth_sessions SET revoked_at = UTC_TIMESTAMP() WHERE user_id = ? AND revoked_at IS NULL', [userId]); await pool.execute('INSERT INTO auth_sessions (id, user_id, device_id, expires_at) VALUES (?, ?, ?, DATE_ADD(UTC_TIMESTAMP(), INTERVAL 7 DAY))', [id, userId, deviceId || 'unknown']); return { id, userId, deviceId: deviceId || 'unknown', lastSeenAt: new Date().toISOString() }; },
    async getSession(id) { const [rows] = await pool.execute('SELECT * FROM auth_sessions WHERE id = ? AND revoked_at IS NULL AND expires_at > UTC_TIMESTAMP() LIMIT 1', [id]); if (!rows[0]) return null; await pool.execute('UPDATE auth_sessions SET last_seen_at = UTC_TIMESTAMP() WHERE id = ?', [id]); return { id: rows[0].id, userId: rows[0].user_id, deviceId: rows[0].device_id, lastSeenAt: new Date().toISOString() }; },
    async revokeSession(id) { await pool.execute('UPDATE auth_sessions SET revoked_at = UTC_TIMESTAMP() WHERE id = ?', [id]); },
    async listBusinesses(userId = null) {
      const [rows] = await pool.execute(`
        SELECT id, name, COALESCE(title, name) AS title, slogan, category, detail,
          COALESCE(description, detail) AS description, color, action,
          address, latitude, longitude, phone, hours, price_range AS priceRange,
          COALESCE((SELECT ROUND(AVG(r.score), 1) FROM business_ratings r WHERE r.business_id = b.id), b.rating, 0) AS rating,
          (SELECT COUNT(*) FROM business_ratings r WHERE r.business_id = b.id) AS ratingCount,
          (SELECT r.score FROM business_ratings r WHERE r.business_id = b.id AND r.user_id = ? LIMIT 1) AS myRating,
          photo_url AS photoUrl, video_url AS videoUrl, sort_order AS sortOrder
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
    async listTopBusinesses(userId = null, limit = 20) {
      const businesses = await this.listBusinesses(userId);
      return businesses.sort((left, right) => right.rating - left.rating || right.ratingCount - left.ratingCount || left.sortOrder - right.sortOrder).slice(0, limit);
    },
    async createBusiness({ name, category, detail, address = '', phone = '' }) {
      const id = newId();
      const [[sortRow]] = await pool.query('SELECT COALESCE(MAX(sort_order), 0) + 1 AS nextSortOrder FROM businesses');
      await pool.execute('INSERT INTO businesses (id, name, title, category, detail, description, color, action, address, phone, active, sort_order) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, ?)', [id, name.trim(), name.trim(), category.trim(), detail.trim(), detail.trim(), '#FFB703', 'Ver muro', address.trim(), phone.trim(), Number(sortRow.nextSortOrder)]);
      return { id, name: name.trim(), title: name.trim(), category: category.trim(), detail: detail.trim(), description: detail.trim(), color: '#FFB703', action: 'Ver muro', address: address.trim(), latitude: null, longitude: null, phone: phone.trim(), hours: 'Por definir', priceRange: '$', rating: 0, ratingCount: 0, photoUrl: null, videoUrl: null, media: [], location: { address: address.trim(), latitude: null, longitude: null }, sortOrder: Number(sortRow.nextSortOrder) };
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
    async listStories() { const [rows] = await pool.execute('SELECT id, business_id AS businessId, name, text, expires_at AS expiresAt FROM stories WHERE expires_at > UTC_TIMESTAMP() ORDER BY created_at DESC'); return rows.map((row) => ({ ...row, expiresAt: iso(row.expiresAt) })); },
    async listPlans() { const [rows] = await pool.execute('SELECT id, name, price_usd_cents AS priceUsdCents, duration_hours AS durationHours, megabytes FROM internet_plans WHERE active = 1 ORDER BY sort_order'); return rows; },
    async listBusinessPlans() { const [rows] = await pool.execute('SELECT id, name, description, billing_period, max_photos, max_banners, max_photo_text_chars, max_menu_items, max_videos, internet_gigabytes, includes_internal_messages, includes_stories, editable_content, allows_business_calls, allows_user_calls, features_json, price_usd_cents FROM business_plans WHERE active = 1 ORDER BY sort_order'); return rows.map(businessPlanFromRow); },
    async businessDashboard(userId) {
      const [[row]] = await pool.execute(`SELECT b.id, b.name, COALESCE(b.title, b.name) AS title, b.slogan, b.banner_label AS bannerLabel, b.category, b.detail, COALESCE(b.description, b.detail) AS description, b.address, b.phone, b.hours, b.price_range AS priceRange, b.photo_url AS bannerUrl, b.video_url AS videoUrl, s.plan_id AS planId, s.content_mode AS contentMode, s.starts_at AS startsAt, s.ends_at AS endsAt, s.status FROM business_owners o JOIN businesses b ON b.id = o.business_id LEFT JOIN business_subscriptions s ON s.business_id = b.id AND s.status = 'ACTIVE' AND s.ends_at > UTC_TIMESTAMP() WHERE o.user_id = ? AND b.active = 1 LIMIT 1`, [userId]);
      if (!row) throw new Error('BUSINESS_NOT_ASSIGNED');
      const plans = await this.listBusinessPlans();
      const plan = plans.find((item) => item.id === row.planId);
      if (!plan) throw new Error('BUSINESS_PLAN_REQUIRED');
      const [items] = await pool.execute('SELECT id, content_kind AS contentKind, url, label, title, body AS text, price_text AS priceText, sort_order AS sortOrder FROM business_content_items WHERE business_id = ? AND active = 1 ORDER BY content_kind, sort_order, created_at', [row.id]);
      const contentMode = plan.maxMenuItems && row.contentMode === 'MENU' ? 'MENU' : 'PHOTOS';
      return { business: { id: row.id, name: row.name, title: row.title, slogan: row.slogan || row.description || '', bannerLabel: row.bannerLabel || 'Presentación del negocio', category: row.category, detail: row.detail, description: row.description, address: row.address || '', phone: row.phone || '', hours: row.hours || '', priceRange: row.priceRange || '$', photoUrl: row.bannerUrl || '', videoUrl: row.videoUrl || '' }, plan, contentMode, content: { title: row.title, bannerLabel: row.bannerLabel || 'Presentación del negocio', slogan: row.slogan || row.description || '', description: row.description || row.detail || '', address: row.address || '', phone: row.phone || '', hours: row.hours || '', priceRange: row.priceRange || '$', bannerUrl: row.bannerUrl || '', photos: items.filter((item) => item.contentKind === 'PHOTO'), videos: items.filter((item) => item.contentKind === 'VIDEO'), menuItems: items.filter((item) => item.contentKind === 'MENU') } };
    },
    async updateBusinessContent({ userId, content }) {
      const current = await this.businessDashboard(userId);
      const { plan, contentMode } = current;
      if (content.videos.length > plan.maxVideos || (contentMode === 'PHOTOS' && content.photos.length > plan.maxPhotos) || (contentMode === 'MENU' && content.menuItems.length > plan.maxMenuItems)) throw new Error('CONTENT_LIMIT_EXCEEDED');
      const connection = await pool.getConnection();
      try {
        await connection.beginTransaction();
        const businessId = current.business.id;
        await connection.execute('UPDATE businesses SET name = ?, title = ?, slogan = ?, banner_label = ?, detail = ?, description = ?, address = ?, phone = ?, hours = ?, price_range = ?, photo_url = ?, video_url = ? WHERE id = ?', [content.title, content.title, content.slogan, content.bannerLabel || null, content.description, content.description, content.address, content.phone, content.hours, content.priceRange, content.bannerUrl || current.business.photoUrl || null, content.videos[0]?.url || current.business.videoUrl || null, businessId]);
        await connection.execute('DELETE FROM business_content_items WHERE business_id = ?', [businessId]);
        const items = [
          ...content.photos.map((item, index) => ({ ...item, kind: 'PHOTO', sortOrder: index + 1 })),
          ...content.videos.map((item, index) => ({ ...item, kind: 'VIDEO', sortOrder: index + 1 })),
          ...content.menuItems.map((item, index) => ({ url: '', label: item.label, title: item.name, text: item.description, priceText: item.priceText, kind: 'MENU', sortOrder: index + 1 })),
        ];
        for (const item of items) await connection.execute('INSERT INTO business_content_items (id, business_id, content_kind, url, label, title, body, price_text, sort_order) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)', [newId(), businessId, item.kind, item.url || null, item.label || null, item.title || '', item.text || '', item.priceText || null, item.sortOrder]);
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
        const [[plan]] = await connection.execute('SELECT id, duration_hours AS durationHours, megabytes FROM internet_plans WHERE id = ? AND active = 1 LIMIT 1', [rows[0].plan_id]);
        if (!plan) throw new Error('PLAN_NOT_FOUND');
        const activationId = newId();
        const durationHours = Number(plan.durationHours || 720);
        const startedAt = new Date();
        const expiresAt = new Date(startedAt.getTime() + durationHours * 60 * 60 * 1000).toISOString();
        await connection.execute('UPDATE access_codes SET used_at = UTC_TIMESTAMP(), used_by = ? WHERE code = ?', [userId, code.toUpperCase()]);
        await connection.execute(`INSERT INTO internet_activations (id, user_id, plan_id, access_code, started_at, expires_at, megabytes_total, status) VALUES (?, ?, ?, ?, UTC_TIMESTAMP(), DATE_ADD(UTC_TIMESTAMP(), INTERVAL ${durationHours} HOUR), ?, 'ACTIVE')`, [activationId, userId, plan.id, code.toUpperCase(), plan.megabytes]);
        await connection.commit();
        return { ...rows[0], activation: { id: activationId, userId, planId: plan.id, accessCode: code.toUpperCase(), startedAt: startedAt.toISOString(), expiresAt, megabytesTotal: Number(plan.megabytes), status: 'ACTIVE' } };
      } catch (error) { await connection.rollback(); throw error; } finally { connection.release(); }
    },
    async issueCode({ planId, issuedBy, paymentMethod, amountCents }) { const code = `MIC-${randomCode(8)}`; const operationId = newId(); await pool.execute('INSERT INTO access_codes (code, plan_id, issued_by, expires_at) VALUES (?, ?, ?, DATE_ADD(UTC_TIMESTAMP(), INTERVAL 90 DAY))', [code, planId, issuedBy]); await pool.execute('INSERT INTO admin_operations (id, admin_user_id, operation_type, plan_id, metadata_json) VALUES (?, ?, ?, ?, ?)', [operationId, issuedBy, 'INTERNET_CODE', planId, JSON.stringify({ label: 'Código de Internet vendido', detail: `${planId} · ${code} · ${paymentMethod} · $${(amountCents / 100).toFixed(2)}` })]); await pool.execute('INSERT INTO admin_payments (id, operation_id, admin_user_id, sale_type, plan_id, payment_method, amount_cents, paid_at) VALUES (?, ?, ?, ?, ?, ?, ?, UTC_TIMESTAMP())', [newId(), operationId, issuedBy, 'INTERNET_CODE', planId, paymentMethod, amountCents]); return { code, planId, issuedBy, paymentMethod, amountCents }; },
    async assignBandwidth({ userId, planId, assignedBy }) {
      const [[user]] = await pool.execute('SELECT id, role FROM users WHERE id = ? LIMIT 1', [userId]);
      const [[plan]] = await pool.execute('SELECT id, duration_hours AS durationHours, megabytes FROM internet_plans WHERE id = ? AND active = 1 LIMIT 1', [planId]);
      if (!user || user.role !== 'USER') throw new Error('USER_NOT_FOUND_OR_NOT_ELIGIBLE');
      if (!plan) throw new Error('PLAN_NOT_FOUND');
      const activationId = newId();
      const durationHours = Number(plan.durationHours || 720);
      await pool.execute(`INSERT INTO internet_activations (id, user_id, plan_id, started_at, expires_at, megabytes_total, status) VALUES (?, ?, ?, UTC_TIMESTAMP(), DATE_ADD(UTC_TIMESTAMP(), INTERVAL ${durationHours} HOUR), ?, 'ACTIVE')`, [activationId, userId, planId, plan.megabytes]);
      await pool.execute('INSERT INTO admin_operations (id, admin_user_id, operation_type, user_id, plan_id, metadata_json) VALUES (?, ?, ?, ?, ?, ?)', [newId(), assignedBy, 'BANDWIDTH', userId, planId, JSON.stringify({ label: 'Ancho de banda asignado', detail: `${userId} · ${planId}` })]);
      return { id: activationId, userId, planId, megabytesTotal: Number(plan.megabytes), assignedBy, status: 'ACTIVE' };
    },
    async sellBusinessPlan({ businessId, planId, contentMode = 'PHOTOS', soldBy, paymentMethod, amountCents }) {
      const [[business]] = await pool.execute('SELECT id FROM businesses WHERE id = ? AND active = 1 LIMIT 1', [businessId]);
      const [[plan]] = await pool.execute('SELECT id FROM business_plans WHERE id = ? AND active = 1 LIMIT 1', [planId]);
      if (!business) throw new Error('BUSINESS_NOT_FOUND');
      if (!plan) throw new Error('BUSINESS_PLAN_NOT_FOUND');
      const id = newId();
      const assignedMode = plan.max_menu_items && contentMode === 'MENU' ? 'MENU' : 'PHOTOS';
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
      const startKey = period === 'WEEK' ? new Date(Date.now() - 6 * 86400000).toISOString().slice(0, 10) : period === 'RANGE' && from ? from : today;
      const endKey = period === 'RANGE' && to ? to : today;
      if (startKey > endKey) throw new Error('INVALID_REPORT_RANGE');
      const start = `${startKey} 00:00:00`;
      const end = `${endKey} 23:59:59`;
      const [[summary], [methods], [byDay], [sales]] = await Promise.all([
        pool.query('SELECT COUNT(*) AS salesCount, COALESCE(SUM(amount_cents), 0) AS totalCents, SUM(sale_type = \'INTERNET_CODE\') AS codesSold, SUM(sale_type = \'BUSINESS_PLAN\') AS businessPlansSold FROM admin_payments WHERE paid_at BETWEEN ? AND ?', [start, end]),
        pool.query('SELECT payment_method AS paymentMethod, COUNT(*) AS salesCount, COALESCE(SUM(amount_cents), 0) AS amountCents FROM admin_payments WHERE paid_at BETWEEN ? AND ? GROUP BY payment_method', [start, end]),
        pool.query("SELECT DATE(paid_at) AS date, SUM(sale_type = 'INTERNET_CODE') AS codesSold, SUM(sale_type = 'BUSINESS_PLAN') AS businessPlansSold, COALESCE(SUM(amount_cents), 0) AS amountCents FROM admin_payments WHERE paid_at BETWEEN ? AND ? GROUP BY DATE(paid_at) ORDER BY date", [start, end]),
        pool.query("SELECT p.id, p.sale_type AS saleType, p.plan_id AS planId, COALESCE(ip.name, bp.name, 'Extra promocional') AS planName, p.payment_method AS paymentMethod, p.amount_cents AS amountCents, p.paid_at AS paidAt, COALESCE(JSON_UNQUOTE(JSON_EXTRACT(o.metadata_json, '$.label')), p.sale_type) AS label FROM admin_payments p LEFT JOIN admin_operations o ON o.id = p.operation_id LEFT JOIN internet_plans ip ON ip.id = p.plan_id LEFT JOIN business_plans bp ON bp.id = p.plan_id WHERE p.paid_at BETWEEN ? AND ? ORDER BY p.paid_at DESC LIMIT 100", [start, end]),
      ]);
      return { range: { from: startKey, to: endKey }, summary: { salesCount: Number(summary[0].salesCount), totalCents: Number(summary[0].totalCents), codesSold: Number(summary[0].codesSold || 0), businessPlansSold: Number(summary[0].businessPlansSold || 0) }, byPaymentMethod: ['CASH', 'CARD', 'TRANSFER'].map((paymentMethod) => { const row = methods.find((item) => item.paymentMethod === paymentMethod); return { paymentMethod, salesCount: Number(row?.salesCount || 0), amountCents: Number(row?.amountCents || 0) }; }), byDay: byDay.map((row) => ({ date: row.date instanceof Date ? row.date.toISOString().slice(0, 10) : String(row.date).slice(0, 10), codesSold: Number(row.codesSold || 0), businessPlansSold: Number(row.businessPlansSold || 0), amountCents: Number(row.amountCents || 0) })), sales: sales.map((row) => ({ ...row, amountCents: Number(row.amountCents), amount: (Number(row.amountCents) / 100).toFixed(2), paidAt: iso(row.paidAt) })) };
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
      const [users] = await pool.query("SELECT u.id, u.name, u.email, CASE WHEN a.user_id IS NULL THEN 'Sin conexión activa' ELSE 'Con conexión activa' END AS status, a.plan_id AS planId, COALESCE(a.megabytes_total, 0) AS megabytesTotal FROM users u LEFT JOIN (SELECT user_id, MAX(started_at) AS latest_started FROM internet_activations WHERE status = 'ACTIVE' AND (expires_at IS NULL OR expires_at > UTC_TIMESTAMP()) GROUP BY user_id) latest ON latest.user_id = u.id LEFT JOIN internet_activations a ON a.user_id = latest.user_id AND a.started_at = latest.latest_started WHERE u.role = 'USER' ORDER BY u.name");
      const [businesses] = await pool.query("SELECT b.id, b.name, b.category, (SELECT s.plan_id FROM business_subscriptions s WHERE s.business_id = b.id ORDER BY s.created_at DESC LIMIT 1) AS planId, (SELECT bp.name FROM business_subscriptions s JOIN business_plans bp ON bp.id = s.plan_id WHERE s.business_id = b.id ORDER BY s.created_at DESC LIMIT 1) AS planName, (SELECT s.content_mode FROM business_subscriptions s WHERE s.business_id = b.id ORDER BY s.created_at DESC LIMIT 1) AS contentMode, CASE WHEN EXISTS (SELECT 1 FROM business_subscriptions s WHERE s.business_id = b.id AND s.status = 'ACTIVE' AND s.ends_at > UTC_TIMESTAMP()) THEN 'Pagado' ELSE 'Pendiente' END AS status, (SELECT s.ends_at FROM business_subscriptions s WHERE s.business_id = b.id ORDER BY s.created_at DESC LIMIT 1) AS endsAt FROM businesses b WHERE b.active = 1 ORDER BY b.created_at DESC, b.sort_order, b.name LIMIT 80");
      const [operations] = await pool.query("SELECT id, operation_type AS type, COALESCE(JSON_UNQUOTE(JSON_EXTRACT(metadata_json, '$.label')), operation_type) AS label, COALESCE(JSON_UNQUOTE(JSON_EXTRACT(metadata_json, '$.detail')), '') AS detail, created_at AS createdAt, expires_at AS expiresAt, CASE WHEN expires_at IS NULL OR expires_at > UTC_TIMESTAMP() THEN 'ACTIVE' ELSE 'EXPIRED' END AS status FROM admin_operations ORDER BY created_at DESC LIMIT 12");
      const plans = await this.listPlans();
      const businessPlans = await this.listBusinessPlans();
      const [[dailySales], [codeSalesByPlan], [businessSalesByPlan]] = await Promise.all([
        pool.query("SELECT DATE(created_at) AS saleDay, operation_type AS operationType, COUNT(*) AS count FROM admin_operations WHERE created_at >= DATE_SUB(UTC_DATE(), INTERVAL 6 DAY) AND operation_type IN ('INTERNET_CODE', 'BUSINESS_PLAN') GROUP BY DATE(created_at), operation_type ORDER BY saleDay"),
        pool.query("SELECT plan_id AS planId, COUNT(*) AS count FROM admin_operations WHERE operation_type = 'INTERNET_CODE' GROUP BY plan_id"),
        pool.query("SELECT plan_id AS planId, COUNT(*) AS count FROM admin_operations WHERE operation_type = 'BUSINESS_PLAN' GROUP BY plan_id"),
      ]);
      const enteredCount = Number(entered[0].count);
      const exitedCount = Number(exited[0].count);
      return { metrics: { totalUsers: Number(userCount[0].count), currentConnections: Number(current[0].count), enteredToday: enteredCount, exitedToday: exitedCount, totalBusinesses: Number(businessCount[0].count), paidBusinesses: Number(paidBusinesses[0].count), businessDebtors: Math.max(Number(businessCount[0].count) - Number(paidBusinesses[0].count), 0), businesses: Number(businessCount[0].count), operationsToday: Number(operationsToday[0].count) }, activity: [{ label: 'Hoy', entered: enteredCount, exited: exitedCount }], users, businesses: businesses.map((business) => ({ ...business, endsAt: iso(business.endsAt) })), internetPlans: plans, businessPlans, salesAnalytics: buildSalesAnalytics(dailySales, codeSalesByPlan, businessSalesByPlan, plans, businessPlans), operations };
    },
    async listMessages(userId) { const [rows] = await pool.execute('SELECT id, sender_id AS senderId, recipient_id AS recipientId, body, created_at AS createdAt FROM messages WHERE sender_id = ? OR recipient_id = ? ORDER BY created_at DESC LIMIT 200', [userId, userId]); return rows.map((row) => ({ ...row, createdAt: iso(row.createdAt) })); },
    async createMessage({ senderId, recipientId, body }) { const id = newId(); await pool.execute('INSERT INTO messages (id, sender_id, recipient_id, body) VALUES (?, ?, ?, ?)', [id, senderId, recipientId, body.trim()]); return { id, senderId, recipientId, body: body.trim(), createdAt: new Date().toISOString() }; },
    async summary() { const [[sessions], [users], [businesses], [codes]] = await Promise.all([pool.query('SELECT COUNT(*) AS count FROM auth_sessions WHERE revoked_at IS NULL AND expires_at > UTC_TIMESTAMP()'), pool.query('SELECT COUNT(*) AS count FROM users'), pool.query('SELECT COUNT(*) AS count FROM businesses WHERE active = 1'), pool.query('SELECT COUNT(*) AS count FROM access_codes')]); return { activeSessions: sessions[0].count, users: users[0].count, businesses: businesses[0].count, issuedCodes: codes[0].count }; },
  };
};
