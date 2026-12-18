import os from 'node:os';
import { newId, hashPassword, randomCode } from './security.mjs';
import { allSeedUsers, businessPlanDemoUsers, businessSubscriptionPlans, catalogCategories, createCatalog, createSeedRatings, seedCredentials } from './catalog.mjs';
import { defaultOfficeExpenses } from './office-expenses.mjs';

const now = () => new Date().toISOString();
const categorySlug = (value) => value.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 40);
const messageThreadKey = (userId, contactId) => `${userId}:${contactId}`;
const isAdministrationRole = (role) => ['ADMIN', 'SUPERADMIN'].includes(role);
const operationStatus = (operation) => operation.expiresAt && operation.expiresAt <= now() ? 'EXPIRED' : 'ACTIVE';
const defaultPromoPlans = () => [
  { id: 'PROMO_VIDEO', name: 'Vídeos promocionales', priceUsdCents: 500, durationDays: 30 },
  { id: 'BANNER', name: 'Anuncios en banner principal', priceUsdCents: 250, durationDays: 30 },
];
const defaultBusinessPlanPrices = Object.freeze({ basico: 2500, impulso: 5000, bisness: 10000, vip: 15000, elite: 25000 });
const callRestrictionMessage = 'Las llamadas requieren un plan activo que las incluya para este tipo de contacto.';
const activePlanForUser = (state, userId) => {
  const businessId = state.businessOwners.get(userId);
  const subscription = businessId ? state.businessSubscriptions.get(businessId) : null;
  if (!subscription || subscription.status !== 'ACTIVE' || (subscription.endsAt && subscription.endsAt <= now())) return null;
  return state.businessPlans.find((plan) => plan.id === subscription.planId) || null;
};
const messageCallCapability = (state, userId, recipientId) => {
  const caller = state.users.get(userId);
  const recipient = state.users.get(recipientId);
  const callerPlan = caller?.role === 'BUSINESS' ? activePlanForUser(state, caller.id) : null;
  const recipientPlan = recipient?.role === 'BUSINESS' ? activePlanForUser(state, recipient.id) : null;
  const bothBusinesses = caller?.role === 'BUSINESS' && recipient?.role === 'BUSINESS';
  const businessAndVisitor = (caller?.role === 'BUSINESS' && recipient?.role === 'USER') || (caller?.role === 'USER' && recipient?.role === 'BUSINESS');
  const canCall = Boolean(bothBusinesses
    ? callerPlan?.allowsBusinessCalls && recipientPlan?.allowsBusinessCalls
    : businessAndVisitor
      ? (callerPlan || recipientPlan)?.allowsUserCalls
      : false);
  return { canCall, canAudioCall: canCall, canVideoCall: canCall, message: canCall ? 'Llamadas disponibles' : callRestrictionMessage };
};

const createSeedAdminOperations = (businesses, plans, businessPlans) => {
  const operations = [];
  const codeCounts = [4, 6, 5, 8, 7, 9, 11];
  const businessPlanCounts = [1, 2, 2, 3, 2, 4, 3];
  const base = new Date();
  base.setUTCHours(12, 0, 0, 0);
  codeCounts.forEach((count, dayIndex) => {
    for (let item = 0; item < count; item += 1) {
      const plan = plans[(dayIndex + item) % plans.length];
      const createdAt = new Date(base.getTime() - (6 - dayIndex) * 86400000 + item * 3600000).toISOString();
      operations.push({ id: `seed-code-${dayIndex}-${item}`, type: 'INTERNET_CODE', planId: plan.id, label: 'Código de Internet vendido', detail: `${plan.name} · MIC-DEMO-${String(dayIndex * 20 + item + 1).padStart(4, '0')}`, createdAt });
    }
  });
  businessPlanCounts.forEach((count, dayIndex) => {
    for (let item = 0; item < count; item += 1) {
      const plan = businessPlans[(dayIndex + item) % businessPlans.length];
      const business = businesses[(dayIndex * 7 + item) % businesses.length];
      const createdAt = new Date(base.getTime() - (6 - dayIndex) * 86400000 + (item + 1) * 3600000).toISOString();
      operations.push({ id: `seed-business-plan-${dayIndex}-${item}`, type: 'BUSINESS_PLAN', planId: plan.id, label: 'Plan de negocio vendido', detail: `${business.name} · ${plan.name}`, createdAt });
    }
  });
  return operations.sort((left, right) => right.createdAt.localeCompare(left.createdAt));
};

const buildSalesAnalytics = (operations, plans, businessPlans) => {
  const days = Array.from({ length: 7 }, (_, index) => {
    const date = new Date();
    date.setUTCHours(0, 0, 0, 0);
    date.setUTCDate(date.getUTCDate() - (6 - index));
    return { key: date.toISOString().slice(0, 10), label: date.toLocaleDateString('es-ES', { weekday: 'short' }).replace('.', '') };
  });
  const timeline = days.map((day) => ({ label: day.label.charAt(0).toUpperCase() + day.label.slice(1), codes: 0, businessPlans: 0 }));
  const codesByPlan = new Map(plans.map((plan) => [plan.id, { planId: plan.id, planName: plan.name, count: 0 }]));
  const businessPlansByType = new Map(businessPlans.map((plan) => [plan.id, { planId: plan.id, planName: plan.name, count: 0 }]));
  for (const operation of operations) {
    const key = String(operation.createdAt).slice(0, 10);
    const dayIndex = days.findIndex((day) => day.key === key);
    if (dayIndex < 0) continue;
    if (operation.type === 'INTERNET_CODE') {
      timeline[dayIndex].codes += 1;
      if (codesByPlan.has(operation.planId)) codesByPlan.get(operation.planId).count += 1;
    }
    if (operation.type === 'BUSINESS_PLAN') {
      timeline[dayIndex].businessPlans += 1;
      if (businessPlansByType.has(operation.planId)) businessPlansByType.get(operation.planId).count += 1;
    }
  }
  return { timeline, codesByPlan: [...codesByPlan.values()], businessPlansByType: [...businessPlansByType.values()], totals: { codes: timeline.reduce((sum, item) => sum + item.codes, 0), businessPlans: timeline.reduce((sum, item) => sum + item.businessPlans, 0) } };
};

const readRuntimeUsage = () => { const totalMemory = os.totalmem(); const usedMemory = Math.max(0, totalMemory - os.freemem()); const cpuTotal = process.cpuUsage(); const cpuPercent = Math.min(100, (cpuTotal.user + cpuTotal.system) / 1000 / Math.max(1, process.uptime() * 1000 * (os.cpus().length || 1)) * 100); return { cpuPercent: Number(cpuPercent.toFixed(1)), memoryPercent: Number((usedMemory / Math.max(1, totalMemory) * 100).toFixed(1)), memoryUsedMb: Number((usedMemory / 1048576).toFixed(1)), memoryTotalMb: Number((totalMemory / 1048576).toFixed(1)) }; };
const buildNetworkPerformanceAnalytics = (networkTraffic, contractedMbps, runtime = readRuntimeUsage()) => { const contracted = Math.max(1, Number(contractedMbps || 100)); const points = networkTraffic.points.map((point, index) => { const speedMbps = Number(Math.min(contracted, Math.max(0, point.peakMbps || point.averageDailyMbps || 0)).toFixed(1)); const speedPercent = Number((speedMbps / contracted * 100).toFixed(1)); return { date: point.date, label: point.label, speedMbps, speedPercent, cpuPercent: Number(Math.min(100, Math.max(0, runtime.cpuPercent + (speedPercent * 0.12) + (index % 4))).toFixed(1)), memoryPercent: Number(Math.min(100, Math.max(0, runtime.memoryPercent + (speedPercent * 0.05) + (index % 3))).toFixed(1)) }; }); const latestPoint = points.at(-1) || { speedMbps: 0, speedPercent: 0, cpuPercent: runtime.cpuPercent, memoryPercent: runtime.memoryPercent }; return { contractedMbps: Number(contracted.toFixed(1)), runtime, latest: { ...latestPoint, speedMbps: Number(networkTraffic.currentMbps.toFixed(1)), speedPercent: Number(Math.min(100, networkTraffic.currentMbps / contracted * 100).toFixed(1)), cpuPercent: runtime.cpuPercent, memoryPercent: runtime.memoryPercent }, points }; };
const buildNetworkTrafficAnalytics = (users, contractedMbps = 100) => {
  const activeUsers = users.filter((user) => user.status === 'Con conexión activa' && Number(user.bandwidthMbps || 0) > 0);
  const allocatedMbps = activeUsers.reduce((sum, user) => sum + Number(user.bandwidthMbps || 0), 0);
  const points = Array.from({ length: 30 }, (_, index) => {
    const date = new Date(Date.now() - (29 - index) * 86400000);
    date.setUTCHours(0, 0, 0, 0);
    const averageDailyMbps = activeUsers.reduce((sum, user, userIndex) => sum + Number(user.bandwidthMbps || 0) * (0.28 + ((index + userIndex) % 5) * 0.07), 0);
    const peakMbps = Math.min(allocatedMbps, averageDailyMbps * (1.25 + (index % 3) * 0.15));
    return { date: date.toISOString().slice(0, 10), label: date.toLocaleDateString('es-ES', { day: '2-digit', month: 'short', timeZone: 'UTC' }).replace('.', ''), allocatedMbps: Number(allocatedMbps.toFixed(1)), averageDailyMbps: Number(averageDailyMbps.toFixed(1)), peakMbps: Number(peakMbps.toFixed(1)) };
  });
  const currentMbps = activeUsers.reduce((sum, user, index) => sum + Number(user.bandwidthMbps || 0) * (0.22 + ((index + 1) % 4) * 0.06), 0);
  const averageDailyMbps = points.length ? points.reduce((sum, point) => sum + point.averageDailyMbps, 0) / points.length : 0;
  const averageWeeklyMbps = points.slice(-7).reduce((sum, point) => sum + point.averageDailyMbps, 0) / Math.max(1, Math.min(7, points.length));
  const peakMbps = points.reduce((max, point) => Math.max(max, point.peakMbps), 0);
  const userConsumption = activeUsers.map((user, index) => {
    const total = Number(user.megabytesTotal || 0);
    const megabytesUsed = Math.min(total, Math.round(total * (0.24 + ((index + 2) % 5) * 0.08)));
    const dailyAverage = Number(user.bandwidthMbps || 0) * (0.28 + (index % 4) * 0.06);
    return { id: user.id, name: user.name, email: user.email, planId: user.planId, planName: user.planName, bandwidthMbps: Number(user.bandwidthMbps || 0), megabytesTotal: total, megabytesUsed, currentMbps: Number((Number(user.bandwidthMbps || 0) * (0.22 + ((index + 1) % 4) * 0.06)).toFixed(1)), dailyAverageMbps: Number(dailyAverage.toFixed(1)), weeklyAverageMbps: Number((dailyAverage * 0.92).toFixed(1)) };
  });
  return { rangeDays: 30, currentMbps: Number(currentMbps.toFixed(1)), averageDailyMbps: Number(averageDailyMbps.toFixed(1)), averageWeeklyMbps: Number(averageWeeklyMbps.toFixed(1)), peakMbps: Number(peakMbps.toFixed(1)), points, userConsumption, performance: buildNetworkPerformanceAnalytics({ currentMbps: Number(currentMbps.toFixed(1)), points }, contractedMbps) };
};

const reportRange = ({ period = 'TODAY', from, to } = {}) => {
  const today = new Date();
  const todayKey = today.toISOString().slice(0, 10);
  const startKey = period === 'WEEK'
    ? new Date(Date.now() - 6 * 86400000).toISOString().slice(0, 10)
    : period === 'LAST_30'
      ? new Date(Date.now() - 29 * 86400000).toISOString().slice(0, 10)
      : period === 'MONTH'
        ? `${todayKey.slice(0, 8)}01`
        : period === 'RANGE' && from ? from : todayKey;
  const endKey = period === 'RANGE' && to ? to : todayKey;
  const start = new Date(`${startKey}T00:00:00.000Z`);
  const end = new Date(`${endKey}T23:59:59.999Z`);
  if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime()) || start > end) throw new Error('INVALID_REPORT_RANGE');
  return { start, end, from: startKey, to: endKey };
};

const createSeedAdminPayments = (operations, plans, businessPlans) => {
  const codePlanPrices = new Map(plans.map((plan) => [plan.id, plan]));
  const businessPlanPrices = new Map([['basico', 2500], ['impulso', 5000], ['bisness', 10000], ['vip', 15000], ['elite', 25000]]);
  const methods = ['CASH', 'CARD', 'TRANSFER'];
  const businessPlanNames = new Map(businessPlans.map((plan) => [plan.id, plan.name]));
  return operations.filter((operation) => operation.type === 'INTERNET_CODE' || operation.type === 'BUSINESS_PLAN').map((operation, index) => ({ id: `seed-payment-${index}`, operationId: operation.id, saleType: operation.type, planId: operation.planId, planName: operation.type === 'INTERNET_CODE' ? codePlanPrices.get(operation.planId)?.name : businessPlanNames.get(operation.planId), paymentMethod: methods[index % methods.length], amountCents: operation.type === 'INTERNET_CODE' ? codePlanPrices.get(operation.planId)?.priceUsdCents || 100 : businessPlanPrices.get(operation.planId) || 100, paidAt: operation.createdAt }));
};
const seedPaidBusinessSubscriptions = (state) => {
  const methods = ['CASH', 'CARD', 'TRANSFER'];
  businessPlanDemoUsers.forEach((demoUser, index) => {
    const business = state.businesses.find((item) => item.id === demoUser.businessId);
    if (!business) return;
    const planId = demoUser.planId;
    const startsAt = new Date(Date.now() - (index + 1) * 86400000).toISOString();
    state.businessSubscriptions.set(business.id, { id: `seed-subscription-${business.id}`, businessId: business.id, planId, contentMode: 'PHOTOS', startsAt, endsAt: new Date(Date.now() + (365 - index) * 86400000).toISOString(), status: 'ACTIVE', soldBy: 'seed' });
    state.adminOperations.push({ id: `seed-business-payment-${business.id}`, type: 'BUSINESS_PLAN', planId, businessId: business.id, planName: state.businessPlans.find((plan) => plan.id === planId)?.name, label: 'Plan de negocio vendido', detail: `${business.name} · ${planId} · ${methods[index % methods.length]}`, createdAt: startsAt });
  });
};

const defaultBusinessContent = (business) => ({
  title: business.title || business.name,
  bannerLabel: business.promo?.title || 'Presentación del negocio',
  slogan: business.description || business.detail || '',
  description: business.description || business.detail || '',
  address: business.address || business.location?.address || '',
  phone: business.phone || '',
  hours: business.hours || '',
  priceRange: business.priceRange || '$',
  bannerUrl: business.photoUrl || '',
  photos: (business.media || []).filter((item) => item.mediaKind === 'PHOTO').map((item) => ({ id: item.id, url: item.url, label: 'Foto del catálogo', categoryId: business.categoryId, categoryName: business.category, title: business.title || business.name, priceText: item.priceText || '', text: business.description || business.detail || '' })),
  videos: (business.media || []).filter((item) => item.mediaKind === 'VIDEO').map((item) => ({ id: item.id, url: item.url, title: 'Vídeo promocional', text: '' })),
});
const contentModeForPlan = () => 'PHOTOS';

const seed = () => ({
  users: new Map(),
  sessions: new Map(),
  categories: catalogCategories.map((category) => ({ ...category })),
  businesses: createCatalog(),
  stories: createCatalog().map((business) => ({ id: `${business.id}-story`, businessId: business.id, name: business.name, title: business.promo.title, text: business.promo.title, photoUrl: business.photoUrl, mediaKind: 'IMAGE', category: business.category, expiresAt: new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString() })),
  plans: [
    { id: 'day', name: 'Pase del día', priceUsdCents: 100, durationHours: 24, megabytes: 1024, bandwidthMbps: 10 },
    { id: 'weekend', name: 'Fin de semana', priceUsdCents: 250, durationHours: 72, megabytes: 3072, bandwidthMbps: 15 },
    { id: 'weekly', name: 'Semanal', priceUsdCents: 500, durationHours: 168, megabytes: 10240, bandwidthMbps: 20 },
    { id: 'month', name: 'Mes completo', priceUsdCents: 1500, durationHours: 720, megabytes: 40960, bandwidthMbps: 25 },
  ],
  businessPlans: businessSubscriptionPlans.map((plan) => ({ ...plan, priceUsdCents: defaultBusinessPlanPrices[plan.id] ?? plan.priceUsdCents, features: [...plan.features] })),
  promoPlans: defaultPromoPlans(),
  codes: new Map(),
  messages: [],
  messageThreadHides: new Map(),
  messageThreadReads: new Map(),
  payments: new Map(),
  ratings: new Map(),
  bandwidthAssignments: new Map(),
  businessSubscriptions: new Map(),
  businessOwners: new Map(),
  businessContent: new Map(),
  adminOperations: [],
  adminPayments: [],
  auditEvents: [],
  officeExpenses: defaultOfficeExpenses(),
  networkSettings: { contractedMbps: 100 },
  routerSettings: {
    name: 'Antena principal',
    mode: 'ACCESS_POINT',
    ssid: 'Michelada-Red',
    channel: 'AUTO',
    enabled: true,
    scheduleEnabled: true,
    timezone: 'America/Caracas',
    days: ['MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT', 'SUN'],
    startTime: '06:00',
    endTime: '23:00',
    updatedAt: null,
    updatedBy: null,
  },
});

export const createMemoryStore = async () => {
  const state = seed();

  const store = {
    mode: 'memory',
    async close() {},
    async createUser({ name, email, password, role = 'USER', avatarUrl = null, avatar = null }) {
      const normalizedEmail = email.trim().toLowerCase();
      if ([...state.users.values()].some((user) => user.email === normalizedEmail)) throw new Error('EMAIL_ALREADY_EXISTS');
      const passwordHash = await hashPassword(password);
      let contactCode;
      do contactCode = `MIC-${randomCode(12)}`; while ([...state.users.values()].some((existing) => existing.contactCode === contactCode));
      const user = { id: newId(), name: name.trim(), email: normalizedEmail, contactCode, passwordHash, avatar: avatar || name.trim().slice(0, 1).toUpperCase(), avatarUrl: avatarUrl || null, role, acceptedLegalAt: now(), createdAt: now() };
      state.users.set(user.id, user);
      return publicUser(user);
    },
    async findUserByEmail(email) {
      return [...state.users.values()].find((user) => user.email === email.trim().toLowerCase()) || null;
    },
    async getUser(id) { return state.users.get(id) || null; },
    async listMessageContacts(userId) {
      const currentUser = state.users.get(userId);
      const allUsers = [...state.users.values()];
      const administrationContact = allUsers.filter((user) => user.role === 'ADMIN').sort((left, right) => left.name.localeCompare(right.name, 'es', { sensitivity: 'base' }) || left.id.localeCompare(right.id))[0] || allUsers.find((user) => user.role === 'SUPERADMIN');
      const administrationIds = new Set(allUsers.filter((user) => isAdministrationRole(user.role)).map((user) => user.id));
      const conversationIds = new Set();
      for (const message of state.messages) {
        const belongsToAdministration = administrationIds.has(message.senderId) || administrationIds.has(message.recipientId);
        if (message.senderId !== userId && message.recipientId !== userId && !(isAdministrationRole(currentUser?.role) && belongsToAdministration)) continue;
        const contactId = message.senderId === userId ? message.recipientId : message.recipientId === userId ? message.senderId : administrationIds.has(message.senderId) ? message.recipientId : message.senderId;
        conversationIds.add(contactId);
      }
      const visibleUsers = isAdministrationRole(currentUser?.role)
        ? allUsers.filter((user) => (currentUser?.role === 'ADMIN' && user.role === 'SUPERADMIN') || (currentUser?.role === 'SUPERADMIN' && user.role === 'ADMIN') || (!isAdministrationRole(user.role) && conversationIds.has(user.id)))
        : allUsers.filter((user) => {
          const hiddenAt = state.messageThreadHides.get(messageThreadKey(userId, user.id));
          return (!hiddenAt && user.id === administrationContact?.id) || (conversationIds.has(user.id) && ['USER', 'BUSINESS'].includes(user.role) && (!hiddenAt || state.messages.some((message) => (message.senderId === userId && message.recipientId === user.id || message.recipientId === userId && message.senderId === user.id) && message.createdAt > hiddenAt)));
        });
      return visibleUsers
        .filter((user) => user.id !== userId)
        .sort((left, right) => ({ SUPERADMIN: 0, ADMIN: 1, BUSINESS: 2, USER: 3 }[left.role] ?? 4) - ({ SUPERADMIN: 0, ADMIN: 1, BUSINESS: 2, USER: 3 }[right.role] ?? 4) || left.name.localeCompare(right.name))
        .map((user) => ({ id: user.id, name: user.name, displayName: user.name, avatar: user.avatar || user.name.slice(0, 1).toUpperCase(), ...(user.avatarUrl ? { avatarUrl: user.avatarUrl } : {}), role: user.role }));
    },
    async listMessageDirectoryContacts(userId, options = {}) {
      const currentUser = state.users.get(userId);
      const { search, q = '', page = 1, limit = 30 } = typeof options === 'string' ? { search: options } : options;
      const normalizedSearch = String(search ?? q ?? '').trim().toLocaleLowerCase();
      const safePage = Math.max(1, Math.floor(Number(page) || 1));
      const safeLimit = Math.min(50, Math.max(1, Math.floor(Number(limit) || 30)));
      const contacts = [...state.users.values()]
        .filter((user) => user.id !== userId && (user.role === 'BUSINESS' || (normalizedSearch && (user.role === 'USER' || (currentUser?.role === 'SUPERADMIN' && user.role === 'ADMIN')))) && (!normalizedSearch || `${user.name} ${user.contactCode}`.toLocaleLowerCase().includes(normalizedSearch)))
        .sort((left, right) => left.name.localeCompare(right.name, 'es', { sensitivity: 'base' }))
        .map((user) => ({ id: user.id, name: user.name, displayName: user.name, avatar: user.avatar || user.name.slice(0, 1).toUpperCase(), ...(user.avatarUrl ? { avatarUrl: user.avatarUrl } : {}), role: user.role }));
      const offset = (safePage - 1) * safeLimit;
      return { contacts: contacts.slice(offset, offset + safeLimit), pagination: { page: safePage, limit: safeLimit, total: contacts.length, hasNext: offset + safeLimit < contacts.length } };
    },
    async updateProfile({ userId, name, avatar, avatarUrl = undefined, newPassword = null }) {
      const user = state.users.get(userId);
      if (!user) throw new Error('USER_NOT_FOUND');
      user.name = name.trim();
      user.avatar = avatar;
      user.avatarUrl = avatarUrl === undefined ? (user.avatarUrl || null) : (avatarUrl || null);
      if (newPassword) user.passwordHash = await hashPassword(newPassword);
      return user;
    },
    async createDemoAccess(role, planId = null) {
      const selectedPlanUser = role === 'BUSINESS' ? businessPlanDemoUsers.find((user) => user.planId === planId) : null;
      if (role === 'BUSINESS' && !selectedPlanUser) throw new Error('DEMO_BUSINESS_PLAN_NOT_FOUND');
      const systemDemoUser = role === 'SUPERADMIN' ? seedCredentials.superadmin : role === 'ADMIN' ? seedCredentials.administration : null;
      const demoUser = selectedPlanUser || systemDemoUser || { name: `Demo ${role}`, email: `demo-${role.toLowerCase()}@michelada.local`, password: randomCode(24) };
      const email = demoUser.email;
      let user = await this.findUserByEmail(email);
      if (!user) {
        await this.createUser({ ...demoUser, role });
        user = await this.findUserByEmail(email);
      }
      if (role === 'BUSINESS' && selectedPlanUser) {
        const business = state.businesses.find((item) => item.id === selectedPlanUser.businessId) || state.businesses[0];
        const plan = state.businessPlans.find((item) => item.id === selectedPlanUser.planId);
        state.businessOwners.set(user.id, business.id);
        state.businessSubscriptions.set(business.id, { id: `demo-subscription-${business.id}`, businessId: business.id, planId: selectedPlanUser.planId, contentMode: contentModeForPlan(plan, selectedPlanUser.contentMode), startsAt: now(), endsAt: new Date(Date.now() + 365 * 86400000).toISOString(), status: 'ACTIVE', soldBy: 'demo' });
        if (!state.businessContent.has(business.id)) state.businessContent.set(business.id, defaultBusinessContent(business));
        user.businessId = business.id;
      }
      const session = await this.createSession(user.id, `demo-${role.toLowerCase()}${planId ? `-${planId}` : ''}`);
      return { user, session, planId: selectedPlanUser?.planId || null };
    },
    async createSession(userId, deviceId) {
      for (const existing of state.sessions.values()) {
        if (existing.userId === userId && !existing.revokedAt) existing.revokedAt = now();
      }
      const session = { id: newId(), userId, deviceId: deviceId || 'unknown', createdAt: now(), lastSeenAt: now(), expiresAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString(), revokedAt: null };
      state.sessions.set(session.id, session);
      return session;
    },
    async getSession(id) {
      const session = state.sessions.get(id);
      if (!session || session.revokedAt || session.expiresAt <= now()) return null;
      session.lastSeenAt = now();
      return session;
    },
    async revokeSession(id) {
      const session = state.sessions.get(id);
      if (session) session.revokedAt = now();
    },
    async recordAuditEvent({ actorUserId = null, action, targetType = null, targetId = null, metadata = {} }) {
      const event = { id: newId(), actorUserId, action: String(action).slice(0, 80), targetType: targetType ? String(targetType).slice(0, 50) : null, targetId: targetId ? String(targetId).slice(0, 80) : null, metadata: metadata && typeof metadata === 'object' ? metadata : {}, createdAt: now() };
      state.auditEvents.unshift(event);
      if (state.auditEvents.length > 10000) state.auditEvents.length = 10000;
      return event;
    },
    async listSecurityEvents({ days = 7, page = 1, limit = 30, action = '' } = {}) {
      const safeDays = Math.min(90, Math.max(1, Math.floor(Number(days) || 7)));
      const safePage = Math.max(1, Math.floor(Number(page) || 1));
      const safeLimit = Math.min(50, Math.max(1, Math.floor(Number(limit) || 30)));
      const cutoff = Date.now() - safeDays * 86400000;
      const normalizedAction = String(action || '').trim().slice(0, 80);
      const filtered = state.auditEvents.filter((event) => new Date(event.createdAt).getTime() >= cutoff && (!normalizedAction || event.action === normalizedAction));
      const offset = (safePage - 1) * safeLimit;
      const byAction = new Map();
      const byDay = new Map();
      for (const event of filtered) {
        byAction.set(event.action, (byAction.get(event.action) || 0) + 1);
        const day = event.createdAt.slice(0, 10);
        byDay.set(day, (byDay.get(day) || 0) + 1);
      }
      return { events: filtered.slice(offset, offset + safeLimit), pagination: { page: safePage, limit: safeLimit, total: filtered.length, hasNext: offset + safeLimit < filtered.length }, summary: { total: filtered.length, blocked: filtered.filter((event) => event.action === 'AUTH_RATE_LIMITED').length, failedLogins: filtered.filter((event) => event.action === 'AUTH_LOGIN_FAILURE').length, byAction: [...byAction.entries()].map(([eventAction, count]) => ({ action: eventAction, count })).sort((left, right) => right.count - left.count), byDay: [...byDay.entries()].sort(([left], [right]) => left.localeCompare(right)).map(([date, count]) => ({ date, count })) } };
    },
    async listCategories() {
      return state.categories.map((category) => ({ ...category, businessCount: state.businesses.filter((business) => business.categoryId === category.id || business.category === category.name).length, productCount: [...state.businessContent.values()].reduce((count, content) => count + (content.photos || []).filter((item) => item.categoryId === category.id).length, 0) }));
    },
    async createCategory({ name }) {
      const cleanName = name.trim();
      if (state.categories.some((category) => category.name.localeCompare(cleanName, 'es', { sensitivity: 'base' }) === 0)) throw new Error('CATEGORY_EXISTS');
      const baseId = categorySlug(cleanName) || `categoria-${state.categories.length + 1}`;
      let id = baseId;
      let suffix = 2;
      while (state.categories.some((category) => category.id === id)) id = `${baseId}-${suffix++}`;
      const category = { id, name: cleanName, sortOrder: Math.max(0, ...state.categories.map((item) => Number(item.sortOrder) || 0)) + 1 };
      state.categories.push(category);
      return { ...category, businessCount: 0, productCount: 0 };
    },
    async updateCategory({ categoryId, name }) {
      const category = state.categories.find((item) => item.id === categoryId);
      if (!category) throw new Error('CATEGORY_NOT_FOUND');
      const cleanName = name.trim();
      if (state.categories.some((item) => item.id !== categoryId && item.name.localeCompare(cleanName, 'es', { sensitivity: 'base' }) === 0)) throw new Error('CATEGORY_EXISTS');
      const previousName = category.name;
      category.name = cleanName;
      state.businesses.forEach((business) => {
        if (business.categoryId === categoryId || business.category === previousName) {
          business.categoryId = categoryId;
          business.category = cleanName;
        }
      });
      return { ...category, businessCount: state.businesses.filter((business) => business.categoryId === categoryId || business.category === cleanName).length, productCount: [...state.businessContent.values()].reduce((count, content) => count + (content.photos || []).filter((item) => item.categoryId === categoryId).length, 0) };
    },
    async deleteCategory({ categoryId }) {
      const index = state.categories.findIndex((item) => item.id === categoryId);
      if (index < 0) throw new Error('CATEGORY_NOT_FOUND');
      const category = state.categories[index];
      const businessCount = state.businesses.filter((business) => business.categoryId === categoryId || business.category === category.name).length;
      const productCount = [...state.businessContent.values()].reduce((count, content) => count + (content.photos || []).filter((item) => item.categoryId === categoryId).length, 0);
      if (businessCount || productCount) throw new Error('CATEGORY_IN_USE');
      state.categories.splice(index, 1);
      return { id: categoryId };
    },
    async listBusinesses(userId = null) {
      return state.businesses.map((business) => {
        const ratings = [...state.ratings.values()].filter((rating) => rating.businessId === business.id);
        const average = ratings.length ? ratings.reduce((total, rating) => total + rating.score, 0) / ratings.length : business.rating;
        return { ...business, rating: Number(average.toFixed(1)), ratingCount: ratings.length, myRating: ratings.find((rating) => rating.userId === userId)?.score || null };
      });
    },
    async businessDetails(businessId, userId = null) {
      const business = (await this.listBusinesses(userId)).find((item) => item.id === businessId);
      if (!business) throw new Error('BUSINESS_NOT_FOUND');
      const subscription = state.businessSubscriptions.get(businessId);
      const plan = subscription ? state.businessPlans.find((item) => item.id === subscription.planId) : null;
      const source = state.businessContent.get(businessId) || defaultBusinessContent(business);
      const contentMode = contentModeForPlan(plan, subscription?.contentMode);
      const content = { ...source, photos: [...(source.photos || [])], videos: [...(source.videos || [])] };
      return { business, plan: plan ? { id: plan.id, name: plan.name } : null, contentMode, content };
    },
    async listTopBusinesses(userId = null, limit = 20) {
      const businesses = await this.listBusinesses(userId);
      return businesses.sort((left, right) => right.rating - left.rating || right.ratingCount - left.ratingCount || left.sortOrder - right.sortOrder).slice(0, limit);
    },
    async createBusiness({ name, category, detail, address = '', phone = '' }) {
      const cleanName = name.trim();
      const requestedCategory = category.trim();
      const categoryRecord = state.categories.find((item) => item.id === requestedCategory || item.name.localeCompare(requestedCategory, 'es', { sensitivity: 'base' }) === 0);
      if (!categoryRecord) throw new Error('CATEGORY_NOT_FOUND');
      const cleanCategory = categoryRecord.name;
      const cleanDetail = detail.trim();
      const cleanAddress = address.trim();
      const business = {
        id: newId(), name: cleanName, title: cleanName, category: cleanCategory, categoryId: categoryRecord.id, detail: cleanDetail, description: cleanDetail, color: '#FFB703', action: 'Ver muro', address: cleanAddress, latitude: null, longitude: null, phone: phone.trim(), hours: 'Por definir', priceRange: '$', rating: 0, ratingCount: 0, photoUrl: null, videoUrl: null, media: [], location: { address: cleanAddress, latitude: null, longitude: null }, promo: { title: 'Nuevo negocio', body: 'Completa la presentación de tu negocio.', priceText: 'Consultar' }, sortOrder: state.businesses.length + 1,
      };
      state.businesses.unshift(business);
      return business;
    },
    async rateBusiness({ businessId, userId, score }) {
      if (!state.businesses.some((business) => business.id === businessId)) throw new Error('BUSINESS_NOT_FOUND');
      const rating = { id: state.ratings.get(`${businessId}:${userId}`)?.id || newId(), businessId, userId, score, createdAt: now(), updatedAt: now() };
      state.ratings.set(`${businessId}:${userId}`, rating);
      return (await this.listBusinesses(userId)).find((business) => business.id === businessId);
    },
    async createStory({ userId, title = '', text = '', photoUrl = '', mediaKind = 'TEXT' }) {
      const businessId = state.businessOwners.get(userId);
      const business = state.businesses.find((item) => item.id === businessId);
      const subscription = businessId ? state.businessSubscriptions.get(businessId) : null;
      const plan = subscription ? state.businessPlans.find((item) => item.id === subscription.planId) : null;
      if (!business) throw new Error('BUSINESS_NOT_ASSIGNED');
      if (!plan || !subscription || subscription.status !== 'ACTIVE' || (subscription.endsAt && subscription.endsAt <= now())) throw new Error('BUSINESS_PLAN_REQUIRED');
      if (!plan.includesStories) throw new Error('STORIES_NOT_INCLUDED');
      const story = { id: newId(), businessId: business.id, name: business.title || business.name, title: title.trim(), text: text.trim(), photoUrl: photoUrl || business.photoUrl || '', mediaKind, category: business.category, expiresAt: new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString() };
      state.stories.unshift(story);
      return { ...story };
    },
    async listStories() { return state.stories.filter((story) => story.expiresAt > now()); },
    async listPlans() { return state.plans; },
    async listBusinessPlans() { return state.businessPlans; },
    async listPromoPlans() { return state.promoPlans; },
    async updateInternetPlan({ planId, name, priceUsdCents, durationHours, megabytes, bandwidthMbps }) { const plan = state.plans.find((item) => item.id === planId); if (!plan) throw new Error('PLAN_NOT_FOUND'); Object.assign(plan, { name, priceUsdCents, durationHours, megabytes, bandwidthMbps }); return plan; },
    async updateNetworkSettings({ contractedMbps }) { state.networkSettings.contractedMbps = Number(contractedMbps); return { ...state.networkSettings }; },
    async updateRouterSettings({ name, mode, ssid, channel, enabled, scheduleEnabled, timezone, days, startTime, endTime, updatedBy }) {
      Object.assign(state.routerSettings, { name: name.trim(), mode, ssid: ssid.trim(), channel, enabled: Boolean(enabled), scheduleEnabled: Boolean(scheduleEnabled), timezone: timezone.trim(), days: [...days], startTime, endTime, updatedBy, updatedAt: now() });
      return { ...state.routerSettings, days: [...state.routerSettings.days] };
    },
    async listOfficeExpenses() { const expenses = state.officeExpenses.map((expense) => ({ ...expense })); return { expenses, totalCents: expenses.reduce((sum, expense) => sum + Number(expense.amountCents || 0), 0) }; },
    async createOfficeExpense({ name, description, amountCents, isRecurring = false, periodStart = '', periodEnd = '', createdBy }) { const expense = { id: newId(), name: name.trim(), description: description.trim(), amountCents: Number(amountCents), isRecurring: Boolean(isRecurring), periodStart, periodEnd, sortOrder: Math.max(0, ...state.officeExpenses.map((item) => Number(item.sortOrder || 0))) + 1, createdBy, updatedBy: createdBy, updatedAt: now() }; state.officeExpenses.push(expense); return { ...expense }; },
    async updateOfficeExpense({ expenseId, name, description, amountCents, isRecurring = false, periodStart = '', periodEnd = '', updatedBy }) { const expense = state.officeExpenses.find((item) => item.id === expenseId); if (!expense) throw new Error('OFFICE_EXPENSE_NOT_FOUND'); Object.assign(expense, { name: name.trim(), description: description.trim(), amountCents: Number(amountCents), isRecurring: Boolean(isRecurring), periodStart, periodEnd, updatedBy, updatedAt: now() }); return { ...expense }; },
    async deleteOfficeExpense({ expenseId }) { const index = state.officeExpenses.findIndex((item) => item.id === expenseId); if (index < 0) throw new Error('OFFICE_EXPENSE_NOT_FOUND'); const [expense] = state.officeExpenses.splice(index, 1); return { ...expense }; },
    async updateBusinessPlan({ planId, name, description, priceUsdCents, maxPhotos, maxMenuItems, maxVideos, internetGigabytes, features }) { const plan = state.businessPlans.find((item) => item.id === planId); if (!plan) throw new Error('BUSINESS_PLAN_NOT_FOUND'); Object.assign(plan, { name, description, priceUsdCents, maxPhotos, maxMenuItems, maxVideos, internetGigabytes, features: [...features] }); return plan; },
    async updatePromoPlan({ promoId, name, priceUsdCents, durationDays }) { const plan = state.promoPlans.find((item) => item.id === promoId); if (!plan) throw new Error('PROMO_PLAN_NOT_FOUND'); Object.assign(plan, { name, priceUsdCents, durationDays }); return plan; },
    async businessDashboard(userId) {
      const businessId = state.businessOwners.get(userId);
      const business = state.businesses.find((item) => item.id === businessId);
      const subscription = businessId ? state.businessSubscriptions.get(businessId) : null;
      const plan = subscription ? state.businessPlans.find((item) => item.id === subscription.planId) : null;
      if (!business || !subscription) throw new Error('BUSINESS_NOT_ASSIGNED');
      if (!plan || subscription.status !== 'ACTIVE' || (subscription.endsAt && subscription.endsAt <= now())) throw new Error('BUSINESS_PLAN_REQUIRED');
      const content = state.businessContent.get(business.id) || defaultBusinessContent(business);
      return { business: { ...business }, plan, contentMode: 'PHOTOS', content: { ...content, photos: [...(content.photos || [])], videos: [...(content.videos || [])] } };
    },
    async updateBusinessContent({ userId, content }) {
      const businessId = state.businessOwners.get(userId);
      const business = state.businesses.find((item) => item.id === businessId);
      const subscription = businessId ? state.businessSubscriptions.get(businessId) : null;
      const plan = subscription ? state.businessPlans.find((item) => item.id === subscription.planId) : null;
      if (!business) throw new Error('BUSINESS_NOT_ASSIGNED');
      if (!plan || !subscription || subscription.status !== 'ACTIVE' || (subscription.endsAt && subscription.endsAt <= now())) throw new Error('BUSINESS_PLAN_REQUIRED');
      if (content.videos.length > plan.maxVideos || content.photos.length > plan.maxPhotos) throw new Error('CONTENT_LIMIT_EXCEEDED');
      business.title = content.title; business.name = content.title; business.slogan = content.slogan; business.description = content.description; business.detail = content.description; business.address = content.address; business.phone = content.phone; business.hours = content.hours; business.priceRange = content.priceRange; business.photoUrl = content.bannerUrl || business.photoUrl;
      const defaultCategoryId = business.categoryId || state.categories.find((category) => category.name === business.category)?.id || state.categories[0]?.id || '';
      const resolveCategory = (value) => { const candidate = state.categories.find((category) => category.id === value || category.name === value); if (value && !candidate) throw new Error('CATEGORY_NOT_FOUND'); return candidate || state.categories.find((category) => category.id === defaultCategoryId); };
      const normalized = { ...content, bannerLabel: content.bannerLabel || 'Presentación del negocio', bannerUrl: business.photoUrl || '', photos: content.photos.map((item, index) => { const category = resolveCategory(item.categoryId); return { id: item.id || newId(), url: item.url, label: item.label || '', categoryId: category?.id || '', categoryName: category?.name || '', title: item.title, priceText: item.priceText || '', text: item.text || '', sortOrder: index + 1 }; }), videos: content.videos.map((item, index) => ({ id: item.id || newId(), url: item.url, label: item.label || '', title: item.title, text: item.text || '', sortOrder: index + 1 })) };
      business.videoUrl = normalized.videos[0]?.url || business.videoUrl || null;
      state.businessContent.set(business.id, normalized);
      return this.businessDashboard(userId);
    },
    async redeemCode(userId, code) {
      const record = state.codes.get(code.toUpperCase());
      if (!record || record.usedAt || (record.expiresAt && record.expiresAt <= now())) throw new Error('INVALID_OR_USED_CODE');
      const plan = state.plans.find((item) => item.id === record.planId);
      if (!plan) throw new Error('PLAN_NOT_FOUND');
      record.usedAt = now();
      record.usedBy = userId;
      const startedAt = now();
      const expiresAt = new Date(Date.now() + plan.durationHours * 60 * 60 * 1000).toISOString();
      const activation = { id: newId(), userId, planId: plan.id, accessCode: record.code, startedAt, expiresAt, megabytesTotal: plan.megabytes, bandwidthMbps: plan.bandwidthMbps || 10, megabytesUsed: 0, status: 'ACTIVE' };
      state.bandwidthAssignments.set(userId, activation);
      return { ...record, activation };
    },
    async issueCode({ planId, issuedBy, paymentMethod, amountCents }) {
      const code = `MIC-${randomCode(8)}`;
      const plan = state.plans.find((item) => item.id === planId);
      if (!plan) throw new Error('PLAN_NOT_FOUND');
      const record = { code, planId, issuedBy, issuedAt: now(), expiresAt: new Date(Date.now() + 90 * 24 * 60 * 60 * 1000).toISOString(), usedAt: null, usedBy: null };
      state.codes.set(code, record);
      const operation = { id: newId(), type: 'INTERNET_CODE', planId, planName: plan.name, label: 'Código de Internet vendido', detail: `${plan.name} · ${code} · ${paymentMethod} · $${(amountCents / 100).toFixed(2)}`, createdAt: record.issuedAt };
      state.adminOperations.unshift(operation);
      state.adminPayments.unshift({ id: newId(), operationId: operation.id, saleType: operation.type, planId, planName: plan.name, paymentMethod, amountCents, paidAt: record.issuedAt });
      return { ...record, paymentMethod, amountCents };
    },
    async assignBandwidth({ userId, planId, assignedBy }) {
      const user = state.users.get(userId);
      const plan = state.plans.find((item) => item.id === planId);
      if (!user || user.role !== 'USER') throw new Error('USER_NOT_FOUND_OR_NOT_ELIGIBLE');
      if (!plan) throw new Error('PLAN_NOT_FOUND');
      const assignment = { userId, planId, megabytesTotal: plan.megabytes, megabytesUsed: 0, bandwidthMbps: plan.bandwidthMbps || 10, assignedBy, assignedAt: now(), status: 'ACTIVE' };
      state.bandwidthAssignments.set(userId, assignment);
      state.adminOperations.unshift({ id: newId(), type: 'BANDWIDTH', label: 'Ancho de banda asignado', detail: `${user.name} · ${plan.name}`, createdAt: assignment.assignedAt });
      return assignment;
    },
    async sellBusinessPlan({ businessId, planId, contentMode = 'PHOTOS', soldBy, paymentMethod, amountCents }) {
      const business = state.businesses.find((item) => item.id === businessId);
      const plan = state.businessPlans.find((item) => item.id === planId);
      if (!business) throw new Error('BUSINESS_NOT_FOUND');
      if (!plan) throw new Error('BUSINESS_PLAN_NOT_FOUND');
      const startsAt = now();
      const subscription = { id: newId(), businessId, planId, contentMode: 'PHOTOS', soldBy, startsAt, endsAt: new Date(Date.now() + 365 * 24 * 60 * 60 * 1000).toISOString(), status: 'ACTIVE' };
      state.businessSubscriptions.set(businessId, subscription);
      const operation = { id: newId(), type: 'BUSINESS_PLAN', planId, planName: plan.name, businessId, label: 'Plan de negocio vendido', detail: `${business.name} · ${plan.name} · ${paymentMethod} · $${(amountCents / 100).toFixed(2)}`, createdAt: subscription.startsAt };
      state.adminOperations.unshift(operation);
      state.adminPayments.unshift({ id: newId(), operationId: operation.id, saleType: operation.type, businessId, planId, planName: plan.name, paymentMethod, amountCents, paidAt: subscription.startsAt });
      return subscription;
    },
    async sellAddon({ businessId, addonType, quantity, durationDays = 30, soldBy, paymentMethod, amountCents }) {
      const business = state.businesses.find((item) => item.id === businessId);
      if (!business) throw new Error('BUSINESS_NOT_FOUND');
      const createdAt = now();
      const expiresAt = addonType === 'PROMO_VIDEO' ? new Date(Date.parse(createdAt) + durationDays * 86400000).toISOString() : null;
      const operation = { id: newId(), type: addonType, businessId, quantity, durationDays: addonType === 'PROMO_VIDEO' ? durationDays : null, expiresAt, soldBy, createdAt, status: 'ACTIVE' };
      state.adminOperations.unshift({ ...operation, label: addonType === 'PROMO_VIDEO' ? 'Vídeos promocionales vendidos' : 'Espacios de banner vendidos', detail: `${business.name} · ${quantity}${expiresAt ? ` · ${durationDays} días` : ''} · ${paymentMethod} · $${(amountCents / 100).toFixed(2)}` });
      state.adminPayments.unshift({ id: newId(), operationId: operation.id, saleType: addonType, businessId, paymentMethod, amountCents, paidAt: operation.createdAt });
      return operation;
    },
    async adminReport(filters = {}) {
      const range = reportRange(filters);
      const payments = state.adminPayments.filter((payment) => { const paidAt = new Date(payment.paidAt); return paidAt >= range.start && paidAt <= range.end; });
      const operationsById = new Map(state.adminOperations.map((operation) => [operation.id, operation]));
      const methods = ['CASH', 'CARD', 'TRANSFER'];
      const byPaymentMethod = methods.map((paymentMethod) => ({ paymentMethod, amountCents: payments.filter((payment) => payment.paymentMethod === paymentMethod).reduce((sum, payment) => sum + payment.amountCents, 0), salesCount: payments.filter((payment) => payment.paymentMethod === paymentMethod).length }));
      const byDayMap = new Map();
      const codesByPlan = new Map(state.plans.map((plan) => [plan.id, { planId: plan.id, planName: plan.name, count: 0 }]));
      const businessPlansByType = new Map(state.businessPlans.map((plan) => [plan.id, { planId: plan.id, planName: plan.name, count: 0 }]));
      const byProductSector = new Map([['INTERNET_CODE', { saleType: 'INTERNET_CODE', label: 'Códigos de Internet', count: 0, amountCents: 0 }], ['BUSINESS_PLAN', { saleType: 'BUSINESS_PLAN', label: 'Planes a negocios', count: 0, amountCents: 0 }], ['PROMOTION', { saleType: 'PROMOTION', label: 'Promociones', count: 0, amountCents: 0 }]]);
      for (const payment of payments) { const key = payment.paidAt.slice(0, 10); const current = byDayMap.get(key) || { date: key, codesSold: 0, businessPlansSold: 0, amountCents: 0 }; current.amountCents += payment.amountCents; if (payment.saleType === 'INTERNET_CODE') { current.codesSold += 1; if (codesByPlan.has(payment.planId)) codesByPlan.get(payment.planId).count += 1; } if (payment.saleType === 'BUSINESS_PLAN') { current.businessPlansSold += 1; if (businessPlansByType.has(payment.planId)) businessPlansByType.get(payment.planId).count += 1; } byDayMap.set(key, current); }
      for (const payment of payments) { const sector = payment.saleType === 'INTERNET_CODE' || payment.saleType === 'BUSINESS_PLAN' ? payment.saleType : 'PROMOTION'; const current = byProductSector.get(sector); if (current) { current.count += 1; current.amountCents += Number(payment.amountCents || 0); } }
      const sales = payments.map((payment) => ({ ...payment, amount: (payment.amountCents / 100).toFixed(2), planName: payment.planName || operationsById.get(payment.operationId)?.planName || 'Extra promocional', label: operationsById.get(payment.operationId)?.label || payment.saleType }));
      return { range: { from: range.from, to: range.to }, summary: { salesCount: payments.length, totalCents: payments.reduce((sum, payment) => sum + payment.amountCents, 0), codesSold: payments.filter((payment) => payment.saleType === 'INTERNET_CODE').length, businessPlansSold: payments.filter((payment) => payment.saleType === 'BUSINESS_PLAN').length }, byPaymentMethod, byDay: [...byDayMap.values()].sort((left, right) => left.date.localeCompare(right.date)), codesByPlan: [...codesByPlan.values()], businessPlansByType: [...businessPlansByType.values()], byProductSector: [...byProductSector.values()], sales: sales.slice(0, 100) };
    },
    async listAdminVisitors({ q = '', page = 1, limit = 30 } = {}) {
      const search = String(q || '').trim().toLocaleLowerCase();
      const safePage = Math.max(1, Number(page) || 1);
      const safeLimit = Math.min(50, Math.max(1, Number(limit) || 30));
      const visitors = [...state.users.values()]
        .filter((user) => user.role === 'USER')
        .filter((user) => !search || [user.name, user.email].some((value) => String(value || '').toLocaleLowerCase().startsWith(search)))
        .sort((left, right) => left.name.localeCompare(right.name) || left.id.localeCompare(right.id));
      const assigned = state.bandwidthAssignments;
      const visitorRows = visitors.map((user) => {
        const activation = assigned.get(user.id);
        const active = Boolean(activation && (!activation.expiresAt || activation.expiresAt > now()));
        const plan = state.plans.find((item) => item.id === activation?.planId);
        return { id: user.id, name: user.name, email: user.email, status: active ? 'Con conexión activa' : 'Sin conexión activa', planId: active ? activation.planId : null, planName: active ? plan?.name || activation.planId : null, megabytesTotal: active ? activation.megabytesTotal || 0 : 0, megabytesUsed: active ? activation.megabytesUsed || 0 : 0, bandwidthMbps: active ? activation.bandwidthMbps || plan?.bandwidthMbps || 0 : 0 };
      });
      const offset = (safePage - 1) * safeLimit;
      const total = visitorRows.length;
      return { visitors: visitorRows.slice(offset, offset + safeLimit), pagination: { page: safePage, limit: safeLimit, total, hasNext: offset + safeLimit < total } };
    },
    async adminDashboard() {
      const users = [...state.users.values()].filter((user) => user.role === 'USER');
      const assigned = state.bandwidthAssignments;
      const currentConnections = [...state.sessions.values()].filter((session) => !session.revokedAt && users.some((user) => user.id === session.userId)).length;
      const businessPlanNames = new Map(state.businessPlans.map((plan) => [plan.id, plan.name]));
      const hasActiveBusinessPlan = (business) => { const subscription = state.businessSubscriptions.get(business.id); return Boolean(subscription && subscription.status === 'ACTIVE' && (!subscription.endsAt || subscription.endsAt > now())); };
      const paidBusinesses = state.businesses.filter(hasActiveBusinessPlan).length;
      const activity = ['Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb', 'Hoy'].map((label, index) => ({ label, entered: 8 + index * 3, exited: 3 + index * 2 }));
      const salesAnalytics = buildSalesAnalytics(state.adminOperations, state.plans, state.businessPlans);
      const todayKey = new Date().toISOString().slice(0, 10);
      const adminUsers = users.map((user) => { const activation = assigned.get(user.id); const active = Boolean(activation && (!activation.expiresAt || activation.expiresAt > now())); const plan = state.plans.find((item) => item.id === activation?.planId); return { id: user.id, name: user.name, email: user.email, status: active ? 'Con conexión activa' : 'Sin conexión activa', planId: active ? activation.planId : null, planName: active ? plan?.name || activation.planId : null, megabytesTotal: active ? activation.megabytesTotal || 0 : 0, megabytesUsed: active ? activation.megabytesUsed || 0 : 0, bandwidthMbps: active ? activation.bandwidthMbps || plan?.bandwidthMbps || 0 : 0 }; });
      const activeAdminUsers = adminUsers.filter((user) => user.status === 'Con conexión activa');
      const networkTraffic = buildNetworkTrafficAnalytics(activeAdminUsers, state.networkSettings.contractedMbps);
      return {
        metrics: { totalUsers: users.length, currentConnections, enteredToday: activity.at(-1).entered, exitedToday: activity.at(-1).exited, totalBusinesses: state.businesses.length, paidBusinesses, businessDebtors: Math.max(state.businesses.length - paidBusinesses, 0), businesses: state.businesses.length, operationsToday: state.adminOperations.filter((operation) => operation.createdAt.slice(0, 10) === todayKey).length },
        activity,
        users: activeAdminUsers,
        networkSettings: { ...state.networkSettings },
        routerSettings: { ...state.routerSettings, days: [...state.routerSettings.days] },
        networkTraffic,
        userConsumption: networkTraffic.userConsumption,
        businesses: state.businesses.slice(0, 80).map((business) => { const subscription = state.businessSubscriptions.get(business.id); const paid = hasActiveBusinessPlan(business); return { id: business.id, name: business.name, category: business.category, status: paid ? 'Pagado' : 'Pendiente', planId: paid ? subscription.planId : null, planName: paid ? businessPlanNames.get(subscription.planId) : null, contentMode: paid ? subscription.contentMode || 'PHOTOS' : null, endsAt: subscription?.endsAt || null }; }),
        internetPlans: state.plans,
        businessPlans: state.businessPlans,
        promoPlans: state.promoPlans,
        categories: await this.listCategories(),
        salesAnalytics,
        operations: state.adminOperations.slice(0, 12).map((operation) => ({ ...operation, status: operationStatus(operation) })),
      };
    },
    async listMessages(userId) {
      const currentUser = state.users.get(userId);
      const administrationIds = new Set([...state.users.values()].filter((user) => isAdministrationRole(user.role)).map((user) => user.id));
      return state.messages.filter((message) => {
        const belongsToAdministration = administrationIds.has(message.senderId) || administrationIds.has(message.recipientId);
        if (isAdministrationRole(currentUser?.role) && belongsToAdministration) return true;
        if (message.senderId !== userId && message.recipientId !== userId) return false;
        const contactId = message.senderId === userId ? message.recipientId : message.senderId;
        const hiddenAt = state.messageThreadHides.get(messageThreadKey(userId, contactId));
        return !hiddenAt || message.createdAt > hiddenAt;
      }).map((message) => ({ ...message, senderRole: state.users.get(message.senderId)?.role || null, recipientRole: state.users.get(message.recipientId)?.role || null }));
    },
    async unreadMessageCount(userId) { return (await this.unreadMessageSummary(userId)).unreadCount; },
    async unreadMessageSummary(userId) {
      const currentUser = state.users.get(userId);
      const administrationIds = new Set([...state.users.values()].filter((user) => isAdministrationRole(user.role)).map((user) => user.id));
      const unreadByContact = {};
      for (const message of state.messages) {
        const isSharedAdministrationMessage = isAdministrationRole(currentUser?.role) && administrationIds.has(message.recipientId) && !administrationIds.has(message.senderId);
        const isDirectIncomingAdministrationMessage = isAdministrationRole(currentUser?.role) && message.recipientId === userId && administrationIds.has(message.senderId) && message.senderId !== userId;
        if (isAdministrationRole(currentUser?.role) ? message.senderId === userId || !(isSharedAdministrationMessage || isDirectIncomingAdministrationMessage) : message.recipientId !== userId) continue;
        const readAt = state.messageThreadReads.get(messageThreadKey(userId, message.senderId));
        if (!readAt || message.createdAt > readAt) unreadByContact[message.senderId] = (unreadByContact[message.senderId] || 0) + 1;
      }
      return { unreadCount: Object.values(unreadByContact).reduce((total, count) => total + count, 0), unreadByContact };
    },
    async markMessageThreadRead(userId, contactId) {
      if (!state.users.has(contactId)) throw new Error('USER_NOT_FOUND');
      state.messageThreadReads.set(messageThreadKey(userId, contactId), now());
    },
    async getMessageCallCapability(userId, recipientId) { return messageCallCapability(state, userId, recipientId); },
    async createMessage({ senderId, recipientId, body }) {
      if (!state.users.has(recipientId)) throw new Error('USER_NOT_FOUND');
      const message = { id: newId(), senderId, recipientId, body: body.trim(), createdAt: now() };
      state.messages.push(message);
      state.messageThreadHides.delete(messageThreadKey(senderId, recipientId));
      state.messageThreadHides.delete(messageThreadKey(recipientId, senderId));
      return message;
    },
    async hideMessageThread(userId, contactId) {
      const contact = state.users.get(contactId);
      if (!contact) throw new Error('USER_NOT_FOUND');
      if (['ADMIN', 'SUPERADMIN'].includes(contact.role)) throw new Error('THREAD_NOT_DELETABLE');
      state.messages = state.messages.filter((message) => !((message.senderId === userId && message.recipientId === contactId) || (message.senderId === contactId && message.recipientId === userId)));
      state.messageThreadHides.delete(messageThreadKey(userId, contactId));
      state.messageThreadHides.delete(messageThreadKey(contactId, userId));
      state.messageThreadReads.delete(messageThreadKey(userId, contactId));
      state.messageThreadReads.delete(messageThreadKey(contactId, userId));
    },
    async summary() { return { activeSessions: [...state.sessions.values()].filter((session) => !session.revokedAt).length, users: state.users.size, businesses: state.businesses.length, issuedCodes: state.codes.size }; },
  };

  for (const user of allSeedUsers()) {
    if (!await store.findUserByEmail(user.email)) await store.createUser(user);
  }
  for (const demoUser of businessPlanDemoUsers) {
    const user = await store.findUserByEmail(demoUser.email);
    const business = state.businesses.find((item) => item.id === demoUser.businessId);
    if (user && business) { state.businessOwners.set(user.id, business.id); state.businessContent.set(business.id, defaultBusinessContent(business)); }
  }
  for (const rating of createSeedRatings(state.businesses)) {
    const user = await store.findUserByEmail(rating.userEmail);
    state.ratings.set(`${rating.businessId}:${user.id}`, { id: newId(), businessId: rating.businessId, userId: user.id, score: rating.score, createdAt: now(), updatedAt: now() });
  }
  seedPaidBusinessSubscriptions(state);
  state.adminOperations.push(...createSeedAdminOperations(state.businesses, state.plans, state.businessPlans));
  state.adminPayments.push(...createSeedAdminPayments(state.adminOperations, state.plans, state.businessPlans));
  // Mantiene disponible una cuenta de acceso fácil de recordar en desarrollo.
  if (!await store.findUserByEmail(seedCredentials.superadmin.email)) {
    await store.createUser({ ...seedCredentials.superadmin, role: 'SUPERADMIN' });
  }
  return store;
};

const publicUser = ({ id, name, email, contactCode, avatar, avatarUrl, role, businessId, acceptedLegalAt, createdAt }) => ({ id, name, email, contactCode, avatar: avatar || name.slice(0, 1).toUpperCase(), ...(avatarUrl ? { avatarUrl } : {}), role, ...(businessId ? { businessId } : {}), acceptedLegalAt, createdAt });
