import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import mysql from 'mysql2/promise';
import { businessPlanDemoUsers, createAdminCredentials, createCatalog, createSeedRatings, seedCredentials, catalogCategories } from './catalog.mjs';
import { hashPassword } from './security.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const mysqlUrl = process.env.MYSQL_URL;
if (!mysqlUrl) throw new Error('Define MYSQL_URL antes de ejecutar npm run db:seed');

const parsed = new URL(mysqlUrl);
const connection = await mysql.createConnection({
  host: parsed.hostname,
  port: parsed.port ? Number(parsed.port) : 3306,
  user: decodeURIComponent(parsed.username),
  password: decodeURIComponent(parsed.password),
  database: decodeURIComponent(parsed.pathname.replace(/^\//, '')),
  multipleStatements: true,
});

const uuid = (value) => {
  const hex = crypto.createHash('sha256').update(value).digest('hex');
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20, 32)}`;
};
const sqlFile = async (name) => fs.readFile(path.join(root, 'database', 'mysql', name), 'utf8');
const userId = (email) => uuid(`user:${email}`);

try {
  for (const migration of ['001_michelada.sql', '002_michelada_community.sql', '003_michelada_demo_catalog.sql', '004_michelada_ratings.sql', '005_michelada_business_plans.sql', '006_michelada_internet_plans.sql', '007_michelada_admin_operations.sql', '008_michelada_admin_payments.sql', '009_business_content_editing.sql', '010_promo_video_expiration.sql', '011_business_content_labels.sql', '012_user_profile.sql', '013_admin_catalog_settings.sql', '014_network_settings.sql', '015_office_expenses.sql', '016_office_expense_period.sql']) {
    await connection.query(await sqlFile(migration));
  }

  await connection.beginTransaction();
  const users = [
    ...seedCredentials.users.map((user) => ({ ...user, role: 'USER' })),
    ...businessPlanDemoUsers.map((user) => ({ ...user, role: 'BUSINESS' })),
    { ...seedCredentials.superadmin, role: 'SUPERADMIN' },
    ...createAdminCredentials().map(({ user }) => ({ ...user, role: 'ADMIN' })),
  ];
  for (const user of users) {
    await connection.execute(`
      INSERT INTO users (id, name, email, password_hash, role, accepted_legal_at)
      VALUES (?, ?, ?, ?, ?, UTC_TIMESTAMP())
      ON DUPLICATE KEY UPDATE name = VALUES(name), password_hash = VALUES(password_hash), role = VALUES(role)
    `, [userId(user.email), user.name, user.email, await hashPassword(user.password), user.role]);
  }

  for (const category of catalogCategories) {
    await connection.execute('INSERT INTO categories (id, name, sort_order) VALUES (?, ?, ?) ON DUPLICATE KEY UPDATE name = VALUES(name), sort_order = VALUES(sort_order)', [category.id, category.name, category.sortOrder]);
  }

  const businesses = createCatalog();
  const adminCredentials = createAdminCredentials();
  const demoBusinessPlanIds = ['basico', 'impulso', 'bisness', 'vip', 'elite'];
  const demoBusinessPlanPrices = { basico: 2500, impulso: 5000, bisness: 10000, vip: 15000, elite: 25000 };
  const demoPaymentMethods = ['CASH', 'CARD', 'TRANSFER'];
  const demoBusinessModes = ['PHOTOS', 'PHOTOS', 'MENU', 'PHOTOS', 'MENU'];
  for (const [businessIndex, business] of businesses.entries()) {
    await connection.execute(`
      INSERT INTO businesses (id, name, title, slogan, category, detail, description, color, action, address, latitude, longitude, phone, hours, price_range, rating, photo_url, video_url, active, sort_order)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, ?)
      ON DUPLICATE KEY UPDATE name = VALUES(name), title = VALUES(title), slogan = VALUES(slogan), category = VALUES(category), detail = VALUES(detail), description = VALUES(description), color = VALUES(color), action = VALUES(action), address = VALUES(address), latitude = VALUES(latitude), longitude = VALUES(longitude), phone = VALUES(phone), hours = VALUES(hours), price_range = VALUES(price_range), rating = VALUES(rating), photo_url = VALUES(photo_url), video_url = VALUES(video_url), active = 1, sort_order = VALUES(sort_order)
    `, [business.id, business.name, business.title, business.description, business.category, business.detail, business.description, business.color, business.action, business.address, business.latitude, business.longitude, business.phone, business.hours, business.priceRange, business.rating, business.photoUrl, business.videoUrl, business.sortOrder]);

    const admin = adminCredentials.find((entry) => entry.business.id === business.id).user;
    await connection.execute('INSERT INTO business_admins (business_id, user_id) VALUES (?, ?) ON DUPLICATE KEY UPDATE user_id = VALUES(user_id)', [business.id, userId(admin.email)]);
    if (businessIndex < businessPlanDemoUsers.length) await connection.execute('INSERT INTO business_owners (business_id, user_id) VALUES (?, ?) ON DUPLICATE KEY UPDATE user_id = VALUES(user_id)', [business.id, userId(businessPlanDemoUsers[businessIndex].email)]);
    await connection.execute('INSERT INTO business_locations (business_id, latitude, longitude, address) VALUES (?, ?, ?, ?) ON DUPLICATE KEY UPDATE latitude = VALUES(latitude), longitude = VALUES(longitude), address = VALUES(address)', [business.id, business.latitude, business.longitude, business.address]);
    for (const media of business.media) {
      await connection.execute('INSERT INTO business_media (id, business_id, storage_path, mime_type, media_kind, sort_order) VALUES (?, ?, ?, ?, ?, ?) ON DUPLICATE KEY UPDATE storage_path = VALUES(storage_path), mime_type = VALUES(mime_type), media_kind = VALUES(media_kind), sort_order = VALUES(sort_order)', [uuid(`media:${media.id}`), business.id, media.storagePath, media.mimeType, media.mediaKind, media.sortOrder]);
    }
    const photoId = uuid(`media:${business.id}-photo`);
    await connection.execute('INSERT INTO business_banners (id, business_id, media_id, title, body, sort_order) VALUES (?, ?, ?, ?, ?, 1) ON DUPLICATE KEY UPDATE title = VALUES(title), body = VALUES(body)', [uuid(`banner:${business.id}`), business.id, photoId, business.title, business.description]);
    await connection.execute('INSERT INTO promo_cards (id, business_id, title, body, price_text, sort_order) VALUES (?, ?, ?, ?, ?, 1) ON DUPLICATE KEY UPDATE title = VALUES(title), body = VALUES(body), price_text = VALUES(price_text)', [uuid(`promo:${business.id}`), business.id, business.promo.title, business.promo.body, business.promo.priceText]);
    const seededSubscriptionId = uuid(`subscription:${business.id}`);
    await connection.execute('DELETE FROM business_subscriptions WHERE id = ?', [seededSubscriptionId]);
    if (businessIndex < 12) {
      const planId = demoBusinessPlanIds[businessIndex % demoBusinessPlanIds.length];
      const operationId = uuid(`seed-business-payment:${business.id}`);
      const adminId = userId(admin.email);
      const paymentMethod = demoPaymentMethods[businessIndex % demoPaymentMethods.length];
      await connection.execute(`INSERT INTO business_subscriptions (id, business_id, plan_id, content_mode, starts_at, ends_at, status) VALUES (?, ?, ?, ?, DATE_SUB(UTC_TIMESTAMP(), INTERVAL ${businessIndex + 1} DAY), DATE_ADD(UTC_TIMESTAMP(), INTERVAL 1 YEAR), "ACTIVE") ON DUPLICATE KEY UPDATE plan_id = VALUES(plan_id), content_mode = VALUES(content_mode), starts_at = VALUES(starts_at), ends_at = VALUES(ends_at), status = VALUES(status)`, [seededSubscriptionId, business.id, planId, demoBusinessModes[businessIndex % demoBusinessModes.length]]);
      await connection.execute('INSERT INTO admin_operations (id, admin_user_id, operation_type, business_id, plan_id, metadata_json) VALUES (?, ?, "BUSINESS_PLAN", ?, ?, ?) ON DUPLICATE KEY UPDATE plan_id = VALUES(plan_id), metadata_json = VALUES(metadata_json)', [operationId, adminId, business.id, planId, JSON.stringify({ label: 'Plan de negocio vendido', detail: `${business.name} · ${planId} · ${paymentMethod}` })]);
      await connection.execute(`INSERT INTO admin_payments (id, operation_id, admin_user_id, sale_type, business_id, plan_id, payment_method, amount_cents, paid_at) VALUES (?, ?, ?, "BUSINESS_PLAN", ?, ?, ?, ?, DATE_SUB(UTC_TIMESTAMP(), INTERVAL ${businessIndex + 1} DAY)) ON DUPLICATE KEY UPDATE plan_id = VALUES(plan_id), payment_method = VALUES(payment_method), amount_cents = VALUES(amount_cents), paid_at = VALUES(paid_at)`, [uuid(`seed-business-payment-record:${business.id}`), operationId, adminId, business.id, planId, paymentMethod, demoBusinessPlanPrices[planId]]);
    }
    for (const [contentIndex, media] of business.media.entries()) await connection.execute('INSERT INTO business_content_items (id, business_id, content_kind, url, title, body, sort_order) VALUES (?, ?, ?, ?, ?, ?, ?) ON DUPLICATE KEY UPDATE url = VALUES(url), title = VALUES(title), body = VALUES(body), sort_order = VALUES(sort_order)', [uuid(`content:${business.id}:${media.mediaKind}:${contentIndex}`), business.id, media.mediaKind === 'VIDEO' ? 'VIDEO' : 'PHOTO', media.url, media.mediaKind === 'VIDEO' ? 'Vídeo promocional' : business.title, media.mediaKind === 'VIDEO' ? '' : business.description, media.sortOrder]);
    await connection.execute('INSERT INTO stories (id, business_id, name, text, expires_at) VALUES (?, ?, ?, ?, DATE_ADD(UTC_TIMESTAMP(), INTERVAL 30 DAY)) ON DUPLICATE KEY UPDATE name = VALUES(name), text = VALUES(text), expires_at = VALUES(expires_at)', [uuid(`story:${business.id}`), business.id, business.name, business.promo.title]);
  }
  for (const rating of createSeedRatings(businesses)) {
    await connection.execute(`
      INSERT INTO business_ratings (id, business_id, user_id, score)
      VALUES (?, ?, ?, ?)
      ON DUPLICATE KEY UPDATE score = VALUES(score), updated_at = UTC_TIMESTAMP()
    `, [uuid(`rating:${rating.businessId}:${rating.userEmail}`), rating.businessId, userId(rating.userEmail), rating.score]);
  }
  await connection.commit();
  console.log(`Seed completado: ${seedCredentials.users.length} visitantes, ${businessPlanDemoUsers.length} perfiles de negocio por plan, ${businesses.length} negocios, ${adminCredentials.length} administradores y 1 superadmin (Adarvel).`);
} catch (error) {
  await connection.rollback();
  throw error;
} finally {
  await connection.end();
}
