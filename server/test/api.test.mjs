import test from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { createApp } from '../src/app.mjs';
import { createMemoryStore } from '../src/store.mjs';

const withServer = async (callback) => {
  const server = createServer(createApp({ store: await createMemoryStore() }));
  await new Promise((resolve) => server.listen(0, resolve));
  const address = server.address();
  try { return await callback(`http://127.0.0.1:${address.port}`); } finally { await new Promise((resolve) => server.close(resolve)); }
};

test('health endpoint reports isolated mode', async () => withServer(async (base) => {
  const response = await fetch(`${base}/api/health`);
  assert.equal(response.status, 200);
  assert.equal((await response.json()).mode, 'memory');
}));

test('root serves the Michelada demo', async () => withServer(async (base) => {
  const response = await fetch(`${base}/`);
  assert.equal(response.status, 200);
  assert.match(await response.text(), /Michelada/);
}));

test('demo access creates a direct role session outside production', async () => withServer(async (base) => {
  const response = await fetch(`${base}/api/demo/access`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ role: 'SUPERADMIN' }) });
  assert.equal(response.status, 200);
  const data = await response.json();
  assert.equal(data.demo, true);
  assert.equal(data.user.role, 'SUPERADMIN');
  assert.ok(data.token);
}));

test('demo business access selects a user for the requested subscription plan', async () => withServer(async (base) => {
  const response = await fetch(`${base}/api/demo/access`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ role: 'BUSINESS', planId: 'vip' }) });
  assert.equal(response.status, 200);
  const data = await response.json();
  assert.equal(data.user.role, 'BUSINESS');
  assert.equal(data.planId, 'vip');
  assert.equal(data.user.email, 'demo.negocio.vip@michelada.local');
}));

test('business dashboard follows the assigned plan and saves photos or menu content', async () => withServer(async (base) => {
  const access = await fetch(`${base}/api/demo/access`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ role: 'BUSINESS', planId: 'bisness' }) });
  const { token } = await access.json();
  const headers = { authorization: `Bearer ${token}`, 'content-type': 'application/json' };
  const dashboard = await (await fetch(`${base}/api/business/dashboard`, { headers })).json();
  assert.equal(dashboard.plan.id, 'bisness');
  assert.equal(dashboard.contentMode, 'MENU');
  const imageUpload = await fetch(`${base}/api/business/media/upload`, { method: 'POST', headers: { authorization: `Bearer ${token}`, 'content-type': 'image/png' }, body: Buffer.from([137, 80, 78, 71]) });
  assert.equal(imageUpload.status, 201);
  assert.match((await imageUpload.json()).url, /^\/uploads\/business-/);
  const videoUpload = await fetch(`${base}/api/business/media/upload`, { method: 'POST', headers: { authorization: `Bearer ${token}`, 'content-type': 'video/mp4' }, body: Buffer.from([0, 0, 0, 24, 102, 116, 121, 112]) });
  assert.equal(videoUpload.status, 201);
  assert.match((await videoUpload.json()).url, /\.mp4$/);
  const update = await fetch(`${base}/api/business/dashboard`, { method: 'PUT', headers, body: JSON.stringify({ title: 'Terraza Demo', slogan: 'Sabor frente al mar', description: 'Carta local', address: 'Malecón 1', phone: '+58 412 000 0000', hours: '08:00-22:00', priceRange: '$$', bannerUrl: 'https://images.unsplash.com/demo', photos: [], videos: [{ url: 'https://storage.googleapis.com/coverr-main/mp4/Mt_Baker.mp4', title: 'Presentación', text: '' }], menuItems: [{ name: 'Hamburguesa Caribe', description: 'Con queso y salsa de la casa', priceText: '$8.00' }] }) });
  assert.equal(update.status, 200);
  const updated = await update.json();
  assert.equal(updated.content.menuItems[0].name, 'Hamburguesa Caribe');
}));

test('public business detail selects catalog or menu presentation', async () => withServer(async (base) => {
  const feed = await (await fetch(`${base}/api/feed`)).json();
  const catalog = await fetch(`${base}/api/businesses/${feed.businesses[0].id}`);
  assert.equal(catalog.status, 200);
  const catalogData = await catalog.json();
  assert.equal(catalogData.contentMode, 'PHOTOS');
  assert.ok(catalogData.content.bannerUrl);
  assert.ok(Array.isArray(catalogData.content.photos));

  const menu = await fetch(`${base}/api/businesses/${feed.businesses[3].id}`);
  assert.equal(menu.status, 200);
  const menuData = await menu.json();
  assert.equal(menuData.contentMode, 'MENU');
  assert.equal(menuData.plan.id, 'vip');
  assert.ok(Array.isArray(menuData.content.menuItems));

  const missing = await fetch(`${base}/api/businesses/not-a-business`);
  assert.equal(missing.status, 404);
}));

test('only business demo access requires a subscription plan', async () => withServer(async (base) => {
  for (const role of ['USER', 'ADMIN', 'SUPERADMIN']) {
    const response = await fetch(`${base}/api/demo/access`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ role }) });
    assert.equal(response.status, 200);
    assert.equal((await response.json()).planId, null);
  }
  const missingPlan = await fetch(`${base}/api/demo/access`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ role: 'BUSINESS' }) });
  assert.equal(missingPlan.status, 400);
}));

test('administrator dashboard exposes office operations and protects bandwidth assignments', async () => withServer(async (base) => {
  const access = await fetch(`${base}/api/demo/access`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ role: 'ADMIN' }) });
  const { token } = await access.json();
  const headers = { authorization: `Bearer ${token}`, 'content-type': 'application/json' };
  const dashboard = await fetch(`${base}/api/admin/dashboard`, { headers });
  assert.equal(dashboard.status, 200);
  const data = await dashboard.json();
  assert.ok(data.metrics.totalUsers >= 3);
   assert.equal(data.routerSettings.mode, 'ACCESS_POINT');
   const routerUpdate = await fetch(`${base}/api/admin/router/settings`, { method: 'PUT', headers, body: JSON.stringify({ name: 'Antena terraza', mode: 'REPEATER', ssid: 'Michelada-Terraza', channel: '6', enabled: true, scheduleEnabled: true, timezone: 'America/Caracas', days: ['MON', 'WED', 'FRI'], startTime: '07:30', endTime: '22:15' }) });
   assert.equal(routerUpdate.status, 200);
   assert.equal((await routerUpdate.json()).routerSettings.ssid, 'Michelada-Terraza');
   const savedRouter = await (await fetch(`${base}/api/admin/dashboard`, { headers })).json();
   assert.deepEqual(savedRouter.routerSettings.days, ['MON', 'WED', 'FRI']);
  assert.ok(data.users.every((user) => user.status === 'Sin conexión activa' || user.status === 'Con conexión activa'));
  assert.equal(data.networkTraffic.points.length, 30);
  assert.ok(data.networkTraffic.points.every((point) => Number.isFinite(point.allocatedMbps) && Number.isFinite(point.averageDailyMbps) && Number.isFinite(point.peakMbps)));
  assert.ok(Array.isArray(data.userConsumption));
  assert.ok(data.salesAnalytics.totals.codes > 0);
  assert.ok(data.salesAnalytics.totals.businessPlans > 0);
  assert.equal(data.salesAnalytics.timeline.length, 7);
  assert.equal(data.salesAnalytics.codesByPlan.length, data.internetPlans.length);
  assert.equal(data.salesAnalytics.businessPlansByType.length, data.businessPlans.length);
  assert.equal(data.promoPlans.length, 2);
  const internetPlanUpdate = await fetch(`${base}/api/admin/internet-plans/day`, { method: 'PUT', headers, body: JSON.stringify({ name: 'Pase del día Plus', priceUsdCents: 125, durationHours: 24, megabytes: 2048, bandwidthMbps: 12.5 }) });
  assert.equal(internetPlanUpdate.status, 200);
  assert.equal((await internetPlanUpdate.json()).plan.bandwidthMbps, 12.5);
  const businessPlanUpdate = await fetch(`${base}/api/admin/business-plans/basico`, { method: 'PUT', headers, body: JSON.stringify({ name: 'Básico', description: 'La presencia esencial actualizada.', priceUsdCents: 3000, maxPhotos: 6, maxMenuItems: 0, maxVideos: 0, internetGigabytes: 0, features: ['6 fotos', 'Historias'] }) });
  assert.equal(businessPlanUpdate.status, 200);
  assert.equal((await businessPlanUpdate.json()).plan.priceUsdCents, 3000);
  const promoPlanUpdate = await fetch(`${base}/api/admin/promo-plans/PROMO_VIDEO`, { method: 'PUT', headers, body: JSON.stringify({ name: 'Vídeos promocionales', priceUsdCents: 700, durationDays: 45 }) });
  assert.equal(promoPlanUpdate.status, 200);
  assert.equal((await promoPlanUpdate.json()).plan.durationDays, 45);
  const configuredDashboard = await (await fetch(`${base}/api/admin/dashboard`, { headers })).json();
  assert.equal(configuredDashboard.internetPlans.find((plan) => plan.id === 'day').megabytes, 2048);
  assert.equal(configuredDashboard.businessPlans.find((plan) => plan.id === 'basico').maxPhotos, 6);
  assert.equal(configuredDashboard.promoPlans.find((plan) => plan.id === 'PROMO_VIDEO').priceUsdCents, 700);
  assert.ok(data.businesses.some((business) => business.status === 'Pagado'));
  assert.ok(data.businesses.some((business) => business.status === 'Pendiente'));
  const createdBusiness = await fetch(`${base}/api/admin/businesses`, { method: 'POST', headers, body: JSON.stringify({ name: 'Café Nueva Ola', category: 'Desayunos', detail: 'Café, desayunos y jugos naturales.', address: 'Plaza Central, local 21', phone: '+58 412 555 9090' }) });
  assert.equal(createdBusiness.status, 201);
  const createdBusinessData = await createdBusiness.json();
  assert.equal(createdBusinessData.business.name, 'Café Nueva Ola');
  assert.equal(createdBusinessData.business.category, 'Desayunos');
  assert.equal((await (await fetch(`${base}/api/admin/dashboard`, { headers })).json()).businesses.some((business) => business.id === createdBusinessData.business.id), true);
  const assignment = await fetch(`${base}/api/admin/bandwidth`, { method: 'POST', headers, body: JSON.stringify({ userId: data.users[0].id, planId: 'day' }) });
  assert.equal(assignment.status, 201);
  const business = await fetch(`${base}/api/admin/bandwidth`, { method: 'POST', headers, body: JSON.stringify({ userId: data.businesses[0].id, planId: 'day' }) });
  assert.equal(business.status, 400);
  const missingPayment = await fetch(`${base}/api/admin/codes`, { method: 'POST', headers, body: JSON.stringify({ planId: 'day' }) });
  assert.equal(missingPayment.status, 400);
  const code = await fetch(`${base}/api/admin/codes`, { method: 'POST', headers, body: JSON.stringify({ planId: 'day', paymentMethod: 'CASH', amountCents: 100 }) });
  assert.equal(code.status, 201);
  const codeData = await code.json();
  const visitorAccess = await fetch(`${base}/api/demo/access`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ role: 'USER' }) });
  const { token: visitorToken } = await visitorAccess.json();
  const redemption = await fetch(`${base}/api/internet/redeem`, { method: 'POST', headers: { authorization: `Bearer ${visitorToken}`, 'content-type': 'application/json' }, body: JSON.stringify({ code: codeData.code.code }) });
  assert.equal(redemption.status, 200);
  assert.equal((await redemption.json()).activation.status, 'ACTIVE');
  const businessPlan = await fetch(`${base}/api/admin/business-plans/sell`, { method: 'POST', headers, body: JSON.stringify({ businessId: data.businesses[0].id, planId: data.businessPlans[0].id, paymentMethod: 'CARD', amountCents: 2500 }) });
  assert.equal(businessPlan.status, 201);
  const paymentDashboard = await (await fetch(`${base}/api/admin/dashboard`, { headers })).json();
  assert.ok(paymentDashboard.metrics.paidBusinesses >= 1);
  assert.equal(paymentDashboard.businesses.find((item) => item.id === data.businesses[0].id).status, 'Pagado');
  const addon = await fetch(`${base}/api/admin/addons/sell`, { method: 'POST', headers, body: JSON.stringify({ businessId: data.businesses[0].id, addonType: 'PROMO_VIDEO', quantity: 2, durationDays: 14, paymentMethod: 'TRANSFER', amountCents: 5000 }) });
  assert.equal(addon.status, 201);
  const addonData = await addon.json();
  assert.equal(addonData.operation.durationDays, 14);
  assert.ok(addonData.operation.expiresAt);
  assert.equal(addonData.operation.status, 'ACTIVE');
  const report = await fetch(`${base}/api/admin/report?period=TODAY`, { headers });
  assert.equal(report.status, 200);
  const reportData = await report.json();
  assert.ok(reportData.summary.codesSold >= 1);
  assert.ok(reportData.summary.businessPlansSold >= 1);
  assert.ok(reportData.summary.totalCents >= 2600);
  assert.ok(reportData.sales.some((sale) => sale.planName && sale.amountCents > 0));
  const officeExpenses = await fetch(`${base}/api/admin/office-expenses`, { headers });
  assert.equal(officeExpenses.status, 200);
  const officeExpensesData = await officeExpenses.json();
  assert.equal(officeExpensesData.expenses.length, 8);
  const adminUpdateExpense = await fetch(`${base}/api/admin/office-expenses/electricity`, { method: 'PUT', headers, body: JSON.stringify({ name: 'Luz', description: 'Consumo eléctrico actualizado.', amountCents: 12500 }) });
  assert.equal(adminUpdateExpense.status, 403);
  const superadminAccess = await fetch(`${base}/api/demo/access`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ role: 'SUPERADMIN' }) });
  const { token: superadminToken } = await superadminAccess.json();
  const superadminHeaders = { authorization: `Bearer ${superadminToken}`, 'content-type': 'application/json' };
  const updatedExpense = await fetch(`${base}/api/admin/office-expenses/electricity`, { method: 'PUT', headers: superadminHeaders, body: JSON.stringify({ name: 'Luz', description: 'Consumo eléctrico actualizado.', amountCents: 12500, periodStart: '2026-12-01', periodEnd: '2026-12-31' }) });
  assert.equal(updatedExpense.status, 200);
  const updatedExpenseData = await updatedExpense.json();
  assert.equal(updatedExpenseData.expense.amountCents, 12500);
  assert.equal(updatedExpenseData.expense.periodStart, '2026-12-01');
  assert.equal(updatedExpenseData.expense.periodEnd, '2026-12-31');
  const createdExpense = await fetch(`${base}/api/admin/office-expenses`, { method: 'POST', headers: superadminHeaders, body: JSON.stringify({ name: 'Limpieza', description: 'Limpieza general de la oficina.', amountCents: 3500, periodStart: '2026-12-01', periodEnd: '2026-12-31' }) });
  assert.equal(createdExpense.status, 201);
  const createdExpenseData = await createdExpense.json();
  assert.equal(createdExpenseData.expense.periodStart, '2026-12-01');
  assert.equal(createdExpenseData.expense.periodEnd, '2026-12-31');
  const deletedExpense = await fetch(`${base}/api/admin/office-expenses/${createdExpenseData.expense.id}`, { method: 'DELETE', headers: superadminHeaders });
  assert.equal(deletedExpense.status, 200);
}));

test('register, login and authenticated feed work', async () => withServer(async (base) => {
  const registration = await fetch(`${base}/api/auth/register`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ name: 'Ana Local', email: 'ana@example.com', password: 'Segura123!', acceptedLegal: true }) });
  assert.equal(registration.status, 201);
  const login = await fetch(`${base}/api/auth/login`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ email: 'ana@example.com', password: 'Segura123!', deviceId: 'test-device' }) });
  assert.equal(login.status, 200);
  const { token } = await login.json();
  const feed = await fetch(`${base}/api/feed`, { headers: { authorization: `Bearer ${token}` } });
  assert.equal(feed.status, 200);
  const feedData = await feed.json();
  assert.equal(feedData.businesses.length, 200);
  assert.equal(feedData.businesses[0].media.length, 2);
  assert.ok(feedData.businesses[0].location.address);
}));

test('authenticated profile updates name and avatar and protects password changes', async () => withServer(async (base) => {
  const headers = { 'content-type': 'application/json' };
  const registration = await fetch(`${base}/api/auth/register`, { method: 'POST', headers, body: JSON.stringify({ name: 'Perfil Local', email: 'profile@example.com', password: 'Inicial123!', acceptedLegal: true }) });
  assert.equal(registration.status, 201);
  const login = await fetch(`${base}/api/auth/login`, { method: 'POST', headers, body: JSON.stringify({ email: 'profile@example.com', password: 'Inicial123!', deviceId: 'profile-test' }) });
  const { token } = await login.json();
  const authHeaders = { ...headers, authorization: `Bearer ${token}` };
  const avatarUpload = await fetch(`${base}/api/auth/avatar/upload`, { method: 'POST', headers: { authorization: `Bearer ${token}`, 'content-type': 'image/png' }, body: Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]) });
  assert.equal(avatarUpload.status, 201);
  const avatarUploadData = await avatarUpload.json();
  assert.match(avatarUploadData.avatarUrl, /^\/uploads\/avatar-[a-f0-9-]+\.png$/);
  assert.equal(avatarUploadData.user.avatarUrl, avatarUploadData.avatarUrl);
  const profile = await fetch(`${base}/api/auth/profile`, { method: 'PUT', headers: authHeaders, body: JSON.stringify({ name: 'Perfil Editado', avatar: '☀', avatarUrl: avatarUploadData.avatarUrl, currentPassword: '', newPassword: '' }) });
  assert.equal(profile.status, 200);
  assert.equal((await profile.json()).user.name, 'Perfil Editado');
  assert.equal((await (await fetch(`${base}/api/auth/me`, { headers: authHeaders })).json()).user.avatar, '☀');
  assert.equal((await (await fetch(`${base}/api/auth/me`, { headers: authHeaders })).json()).user.avatarUrl, avatarUploadData.avatarUrl);
  const rejectedPassword = await fetch(`${base}/api/auth/profile`, { method: 'PUT', headers: authHeaders, body: JSON.stringify({ name: 'Perfil Editado', avatar: '☀', avatarUrl: avatarUploadData.avatarUrl, currentPassword: 'Incorrecta123!', newPassword: 'NuevaClave123!' }) });
  assert.equal(rejectedPassword.status, 401);
  const changedPassword = await fetch(`${base}/api/auth/profile`, { method: 'PUT', headers: authHeaders, body: JSON.stringify({ name: 'Perfil Final', avatar: '✦', avatarUrl: avatarUploadData.avatarUrl, currentPassword: 'Inicial123!', newPassword: 'NuevaClave123!' }) });
  assert.equal(changedPassword.status, 200);
  const newLogin = await fetch(`${base}/api/auth/login`, { method: 'POST', headers, body: JSON.stringify({ email: 'profile@example.com', password: 'NuevaClave123!', deviceId: 'profile-test-new' }) });
  assert.equal(newLogin.status, 200);
  const oldLogin = await fetch(`${base}/api/auth/login`, { method: 'POST', headers, body: JSON.stringify({ email: 'profile@example.com', password: 'Inicial123!', deviceId: 'profile-test-old' }) });
  assert.equal(oldLogin.status, 401);
}));

test('business subscription plans expose the requested limits', async () => withServer(async (base) => {
  const response = await fetch(`${base}/api/business/plans`);
  assert.equal(response.status, 200);
  const { plans } = await response.json();
  assert.deepEqual(plans.map((plan) => plan.name), ['Básico', 'Impulso', 'Bisness', 'VIP', 'Elite']);
  assert.deepEqual(plans.map((plan) => plan.maxPhotos), [5, 10, 20, 30, 50]);
  assert.deepEqual(plans.map((plan) => plan.maxVideos), [0, 1, 3, 5, 10]);
  assert.deepEqual(plans.map((plan) => plan.internetGigabytes), [0, 0, 20, 30, 50]);
  assert.equal(plans[2].maxMenuItems, 20);
  assert.equal(plans[4].allowsUserCalls, true);
}));

test('internet plans expose the requested prices and data allowances', async () => withServer(async (base) => {
  const response = await fetch(`${base}/api/internet/plans`);
  assert.equal(response.status, 200);
  const { plans } = await response.json();
  assert.deepEqual(plans.map((plan) => plan.name), ['Pase del día', 'Fin de semana', 'Semanal', 'Mes completo']);
  assert.deepEqual(plans.map((plan) => plan.priceUsdCents), [100, 250, 500, 1500]);
  assert.deepEqual(plans.map((plan) => plan.megabytes), [1024, 3072, 10240, 40960]);
}));

test('legal acceptance and invalid login are rejected', async () => withServer(async (base) => {
  const registration = await fetch(`${base}/api/auth/register`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ name: 'Ana Local', email: 'ana2@example.com', password: 'Segura123!', acceptedLegal: false }) });
  assert.equal(registration.status, 400);
  const login = await fetch(`${base}/api/auth/login`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ email: 'missing@example.com', password: 'bad' }) });
  assert.equal(login.status, 401);
}));

test('authenticated users can rate multiple businesses and receive the top twenty', async () => withServer(async (base) => {
  const login = await fetch(`${base}/api/auth/login`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ email: 'ana@michelada.local', password: 'Usuario123!', deviceId: 'rating-test' }) });
  assert.equal(login.status, 200);
  const { token } = await login.json();
  const headers = { authorization: `Bearer ${token}`, 'content-type': 'application/json' };
  const before = await fetch(`${base}/api/feed`, { headers });
  const feedBefore = await before.json();
  assert.equal(feedBefore.topBusinesses.length, 20);
  const first = feedBefore.businesses[0].id;
  const second = feedBefore.businesses[1].id;
  assert.equal((await fetch(`${base}/api/businesses/${first}/ratings`, { method: 'POST', headers, body: JSON.stringify({ score: 5 }) })).status, 200);
  assert.equal((await fetch(`${base}/api/businesses/${second}/ratings`, { method: 'POST', headers, body: JSON.stringify({ score: 4 }) })).status, 200);
  const after = await (await fetch(`${base}/api/feed`, { headers })).json();
  assert.equal(after.businesses.find((business) => business.id === first).myRating, 5);
  assert.equal(after.businesses.find((business) => business.id === second).myRating, 4);
}));

test('role-protected operations and payments fail closed when unconfigured', async () => withServer(async (base) => {
  await fetch(`${base}/api/auth/register`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ name: 'Usuario Test', email: 'protected@example.com', password: 'Segura123!', acceptedLegal: true }) });
  const login = await fetch(`${base}/api/auth/login`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ email: 'protected@example.com', password: 'Segura123!', deviceId: 'test-device' }) });
  const { token } = await login.json();
  const admin = await fetch(`${base}/api/admin/summary`, { headers: { authorization: `Bearer ${token}` } });
  assert.equal(admin.status, 403);
  const payment = await fetch(`${base}/api/payments/paypal/order`, { method: 'POST', headers: { authorization: `Bearer ${token}`, 'content-type': 'application/json' }, body: JSON.stringify({ planId: 'day', returnUrl: 'https://example.com/ok', cancelUrl: 'https://example.com/cancel' }) });
  assert.equal(payment.status, 503);
}));
