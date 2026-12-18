import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import mysql from 'mysql2/promise';
import { allSeedUsers, businessPlanDemoUsers, businessSubscriptionPlans, catalogCategories, createCatalog, createSeedRatings, seedCredentials } from './catalog-seeds2.mjs';
import { hashPassword } from './security.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const mysqlUrl = process.env.MYSQL_URL;
if (!mysqlUrl) throw new Error('Define MYSQL_URL antes de ejecutar npm run db:seeds2');

const parsed = new URL(mysqlUrl);
const connection = await mysql.createConnection({
  host: parsed.hostname,
  port: parsed.port ? Number(parsed.port) : 3306,
  user: decodeURIComponent(parsed.username),
  password: decodeURIComponent(parsed.password),
  database: decodeURIComponent(parsed.pathname.replace(/^\//, '')),
  ...(parsed.searchParams.get('allowPublicKeyRetrieval') === 'true' ? { allowPublicKeyRetrieval: true } : {}),
  multipleStatements: true,
});

const uuid = (value) => {
  const hex = crypto.createHash('sha256').update(value).digest('hex');
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20, 32)}`;
};
const sqlFile = async (name) => fs.readFile(path.join(root, 'database', 'mysql', name), 'utf8');
const userId = (email) => uuid(`user:${email}`);

const migrations = [
  '001_michelada.sql', '002_michelada_community.sql', '003_michelada_demo_catalog.sql', '004_michelada_ratings.sql',
  '005_michelada_business_plans.sql', '006_michelada_internet_plans.sql', '007_michelada_admin_operations.sql', '008_michelada_admin_payments.sql',
  '009_business_content_editing.sql', '010_promo_video_expiration.sql', '011_business_content_labels.sql', '012_user_profile.sql',
  '013_admin_catalog_settings.sql', '014_network_settings.sql', '015_office_expenses.sql', '016_office_expense_period.sql',
  '017_message_thread_hides.sql', '019_user_contact_codes.sql', '020_message_thread_reads.sql', '021_business_plan_name.sql',
  '022_business_item_categories.sql', '023_business_avatars.sql', '024_office_expense_recurring.sql', '025_story_media.sql', '026_story_titles_and_media.sql', '027_scalability_indexes.sql',
];

const ensureSchema = async () => {
  const [required] = await connection.query(`
    SELECT COUNT(*) AS present_columns
    FROM information_schema.columns
    WHERE table_schema = DATABASE()
      AND ((table_name = 'users' AND column_name = 'contact_code')
        OR (table_name = 'businesses' AND column_name = 'title')
        OR (table_name = 'business_content_items' AND column_name = 'category_id'))
  `);
  if (Number(required[0]?.present_columns) === 3) return;
  const [usersTable] = await connection.query("SELECT 1 FROM information_schema.tables WHERE table_schema = DATABASE() AND table_name = 'users' LIMIT 1");
  if (usersTable.length) throw new Error('SCHEMA_INCOMPLETE: la base ya contiene tablas pero no tiene todas las migraciones; aplica las migraciones pendientes con copia de seguridad');
  for (const migration of migrations) await connection.query(await sqlFile(migration));
};

/*
 * Borra los datos operativos del catálogo y conserva la configuración de
 * planes, red y oficina. Así el seed se puede repetir sin arrastrar usuarios,
 * negocios, mensajes, historias, ventas ni contenido de ejecuciones previas.
 */
const resetTables = [
  'messages', 'message_thread_hides', 'message_thread_reads', 'conversation_messages', 'conversation_members', 'conversations', 'local_calls',
  'payment_orders', 'payment_ledger', 'admin_payments', 'admin_operations', 'cash_register_entries', 'access_codes', 'internet_activations',
  'network_traffic', 'network_sessions', 'notification_events', 'audit_events', 'reservations', 'delivery_orders', 'job_applications', 'job_offers',
  'floating_ads', 'announcements', 'business_content_items', 'business_banners', 'promo_cards', 'business_media', 'business_locations',
  'business_subscriptions', 'business_owners', 'business_admins', 'business_ratings', 'stories', 'businesses', 'users', 'categories',
];

const resetSeedData = async () => {
  await connection.query('SET FOREIGN_KEY_CHECKS = 0');
  try {
    for (const table of resetTables) await connection.query(`DELETE FROM \`${table}\``);
  } finally {
    await connection.query('SET FOREIGN_KEY_CHECKS = 1');
  }
};

const seedInternetPlans = async () => {
  const plans = [
    ['day', 'Pase del día', 100, 24, 1024, 1],
    ['weekend', 'Fin de semana', 250, 72, 3072, 2],
    ['weekly', 'Semanal', 500, 168, 10240, 3],
    ['month', 'Mes completo', 1500, 720, 40960, 4],
  ];
  for (const plan of plans) await connection.execute('INSERT INTO internet_plans (id, name, price_usd_cents, duration_hours, megabytes, sort_order, active) VALUES (?, ?, ?, ?, ?, ?, 1) ON DUPLICATE KEY UPDATE name = VALUES(name), price_usd_cents = VALUES(price_usd_cents), duration_hours = VALUES(duration_hours), megabytes = VALUES(megabytes), sort_order = VALUES(sort_order), active = 1', plan);
};

const seedBusinessPlans = async () => {
  for (const [index, plan] of businessSubscriptionPlans.entries()) {
    await connection.execute(`
      INSERT INTO business_plans (id, name, description, billing_period, max_photos, max_banners, max_promo_cards, max_photo_text_chars, max_menu_items, max_videos, allows_gif, allows_video, allows_calls, allows_business_calls, allows_user_calls, includes_internal_messages, includes_stories, editable_content, features_json, includes_internet, internet_gigabytes, price_usd_cents, sort_order, active)
      VALUES (?, ?, ?, ?, ?, ?, 0, ?, ?, ?, 0, ?, ?, ?, ?, 1, 1, 1, ?, ?, ?, ?, ?, 1)
      ON DUPLICATE KEY UPDATE name = VALUES(name), description = VALUES(description), billing_period = VALUES(billing_period), max_photos = VALUES(max_photos), max_banners = VALUES(max_banners), max_photo_text_chars = VALUES(max_photo_text_chars), max_menu_items = VALUES(max_menu_items), max_videos = VALUES(max_videos), allows_video = VALUES(allows_video), allows_calls = VALUES(allows_calls), allows_business_calls = VALUES(allows_business_calls), allows_user_calls = VALUES(allows_user_calls), features_json = VALUES(features_json), includes_internet = VALUES(includes_internet), internet_gigabytes = VALUES(internet_gigabytes), price_usd_cents = VALUES(price_usd_cents), sort_order = VALUES(sort_order), active = 1
    `, [plan.id, plan.name, plan.description, plan.billingPeriod, plan.maxPhotos, plan.maxBanners, plan.maxPhotoTextChars, plan.maxMenuItems, plan.maxVideos, plan.maxVideos > 0 ? 1 : 0, plan.allowsBusinessCalls || plan.allowsUserCalls ? 1 : 0, plan.allowsBusinessCalls ? 1 : 0, plan.allowsUserCalls ? 1 : 0, JSON.stringify(plan.features), plan.internetGigabytes > 0 ? 1 : 0, plan.internetGigabytes, plan.priceUsdCents || 0, index + 1]);
  }
};

try {
  await ensureSchema();
  await connection.beginTransaction();
  await resetSeedData();
  await seedInternetPlans();
  await seedBusinessPlans();

  for (const [index, category] of catalogCategories.entries()) {
    await connection.execute('INSERT INTO categories (id, name, sort_order, active) VALUES (?, ?, ?, 1)', [category.id, category.name, index + 1]);
  }

  for (const user of allSeedUsers()) {
    await connection.execute(`
      INSERT INTO users (id, name, email, contact_code, password_hash, avatar_url, role, accepted_legal_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, UTC_TIMESTAMP())
    `, [userId(user.email), user.name, user.email, `MIC-${userId(user.email).replace(/-/g, '').slice(0, 12).toUpperCase()}`, await hashPassword(user.password), user.avatarUrl || user.avatar || user.name.slice(0, 1).toUpperCase(), user.role]);
  }

  const businesses = createCatalog();
  for (const [businessIndex, business] of businesses.entries()) {
    const owner = businessPlanDemoUsers.find((user) => user.businessId === business.id);
    await connection.execute(`
      INSERT INTO businesses (id, name, title, slogan, category, detail, description, color, action, address, latitude, longitude, phone, hours, price_range, rating, photo_url, avatar_url, video_url, active, sort_order)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, ?)
    `, [business.id, business.name, business.title, business.detail, business.category, business.detail, business.description, business.color, business.action, business.address, business.latitude, business.longitude, business.phone, business.hours, business.priceRange, business.rating, business.photoUrl, business.avatarUrl, business.videoUrl, business.sortOrder]);

    await connection.execute('INSERT INTO business_owners (business_id, user_id) VALUES (?, ?)', [business.id, userId(owner.email)]);
    await connection.execute('INSERT INTO business_locations (business_id, latitude, longitude, address) VALUES (?, ?, ?, ?)', [business.id, business.latitude, business.longitude, business.address]);
    for (const media of business.media) {
      await connection.execute('INSERT INTO business_media (id, business_id, storage_path, mime_type, media_kind, sort_order) VALUES (?, ?, ?, ?, ?, ?)', [uuid(`media:${media.id}`), business.id, media.storagePath, media.mimeType, media.mediaKind, media.sortOrder]);
    }
    await connection.execute('INSERT INTO business_banners (id, business_id, media_id, title, body, sort_order) VALUES (?, ?, ?, ?, ?, 1)', [uuid(`banner:${business.id}`), business.id, uuid(`media:${business.media[0].id}`), business.title, business.description]);
    await connection.execute('INSERT INTO promo_cards (id, business_id, title, body, price_text, sort_order) VALUES (?, ?, ?, ?, ?, 1)', [uuid(`promo:${business.id}`), business.id, business.promo.title, business.promo.body, business.promo.priceText]);

    const subscriptionId = uuid(`subscription:${business.id}`);
    await connection.execute('INSERT INTO business_subscriptions (id, business_id, plan_id, content_mode, starts_at, ends_at, status) VALUES (?, ?, ?, ?, DATE_SUB(UTC_TIMESTAMP(), INTERVAL ? DAY), DATE_ADD(UTC_TIMESTAMP(), INTERVAL 1 YEAR), "ACTIVE")', [subscriptionId, business.id, owner.planId, owner.contentMode, businessIndex + 1]);
    const adminUserId = userId(seedCredentials.administration.email);
    const operationId = uuid(`seed-business-payment:${business.id}`);
    await connection.execute('INSERT INTO admin_operations (id, admin_user_id, operation_type, business_id, plan_id, metadata_json) VALUES (?, ?, "BUSINESS_PLAN", ?, ?, ?)', [operationId, adminUserId, business.id, owner.planId, JSON.stringify({ label: 'Plan de negocio vendido', detail: `${business.name} · ${owner.planId}` })]);
    await connection.execute('INSERT INTO admin_payments (id, operation_id, admin_user_id, sale_type, business_id, plan_id, payment_method, amount_cents, paid_at) VALUES (?, ?, ?, "BUSINESS_PLAN", ?, ?, ?, ?, DATE_SUB(UTC_TIMESTAMP(), INTERVAL ? DAY))', [uuid(`seed-business-payment-record:${business.id}`), operationId, adminUserId, business.id, owner.planId, ['CASH', 'CARD', 'TRANSFER'][businessIndex % 3], { basico: 2500, impulso: 5000, bisness: 10000, vip: 15000, elite: 25000 }[owner.planId], businessIndex + 1]);

    for (const [contentIndex, media] of business.media.entries()) {
      await connection.execute('INSERT INTO business_content_items (id, business_id, content_kind, url, label, category_id, title, body, price_text, sort_order) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)', [uuid(`content:${business.id}:${media.id}`), business.id, media.mediaKind === 'VIDEO' ? 'VIDEO' : 'PHOTO', media.url, media.mediaKind === 'VIDEO' ? 'Vídeo promocional' : 'Foto del catálogo', business.categoryId, media.mediaKind === 'VIDEO' ? 'Presentación del negocio' : `${business.name} · foto ${contentIndex + 1}`, media.mediaKind === 'VIDEO' ? '' : business.description, media.mediaKind === 'VIDEO' ? null : media.priceText || null, contentIndex + 1]);
    }
      await connection.execute('INSERT INTO stories (id, business_id, name, title, text, photo_url, media_kind, expires_at) VALUES (?, ?, ?, ?, ?, ?, ?, DATE_ADD(UTC_TIMESTAMP(), INTERVAL 30 DAY))', [uuid(`story:${business.id}`), business.id, business.name, business.story.title || business.story.text, business.story.text, business.story.photoUrl || business.photoUrl || '', 'IMAGE']);
  }

  for (const rating of createSeedRatings(businesses)) {
    await connection.execute('INSERT INTO business_ratings (id, business_id, user_id, score) VALUES (?, ?, ?, ?)', [uuid(`rating:${rating.businessId}:${rating.userEmail}`), rating.businessId, userId(rating.userEmail), rating.score]);
  }
  await connection.commit();
  console.log(`Seed completado: ${seedCredentials.users.length} visitantes, ${businessPlanDemoUsers.length} negocios y cuentas de negocio, ${businesses.length} negocios, 1 administrador y 1 superadmin.`);
} catch (error) {
  await connection.rollback();
  throw error;
} finally {
  await connection.end();
}


