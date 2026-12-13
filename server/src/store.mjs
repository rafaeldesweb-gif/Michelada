import { newId, hashPassword, randomCode } from './security.mjs';

const now = () => new Date().toISOString();

const seed = () => ({
  users: new Map(),
  sessions: new Map(),
  businesses: [
    { id: 'business-estero', name: 'Hostería El Estero', category: 'Hospedaje', detail: 'Habitaciones y desayuno', color: '#FF5E3A', action: 'Ver muro' },
    { id: 'business-sazon', name: 'Sazón de la Abuela', category: 'Almuerzos', detail: 'Menú del día desde $3,50', color: '#00A8B5', action: 'Pedir' },
    { id: 'business-esquina', name: 'La Esquina 24/7', category: 'Abarrotes', detail: 'Delivery en el barrio', color: '#84CC16', action: 'Comprar' },
    { id: 'business-rio', name: 'Río Bonito Tours', category: 'Turismo', detail: 'Paseos y reservas', color: '#FFB703', action: 'Reservar' },
  ],
  stories: [
    { id: 'story-estero', businessId: 'business-estero', name: 'Hostería El Estero', text: 'Habitaciones disponibles hoy', expiresAt: new Date(Date.now() + 8 * 60 * 60 * 1000).toISOString() },
    { id: 'story-sazon', businessId: 'business-sazon', name: 'Sazón de la Abuela', text: 'Almuerzo del día listo', expiresAt: new Date(Date.now() + 12 * 60 * 60 * 1000).toISOString() },
  ],
  plans: [
    { id: 'day', name: 'Pase del día', priceUsdCents: 100, durationHours: 24, megabytes: null },
    { id: 'weekend', name: 'Fin de semana', priceUsdCents: 250, durationHours: 72, megabytes: null },
    { id: 'month', name: 'Mes completo', priceUsdCents: 800, durationHours: 720, megabytes: null },
  ],
  codes: new Map(),
  messages: [],
  payments: new Map(),
});

export const createMemoryStore = async () => {
  const state = seed();

  return {
    mode: 'memory',
    async createUser({ name, email, password, role = 'USER' }) {
      const normalizedEmail = email.trim().toLowerCase();
      if ([...state.users.values()].some((user) => user.email === normalizedEmail)) throw new Error('EMAIL_ALREADY_EXISTS');
      const user = { id: newId(), name: name.trim(), email: normalizedEmail, passwordHash: await hashPassword(password), role, acceptedLegalAt: now(), createdAt: now() };
      state.users.set(user.id, user);
      return publicUser(user);
    },
    async findUserByEmail(email) {
      return [...state.users.values()].find((user) => user.email === email.trim().toLowerCase()) || null;
    },
    async getUser(id) { return state.users.get(id) || null; },
    async createDemoAccess(role) {
      const email = `demo-${role.toLowerCase()}@michelada.local`;
      let user = await this.findUserByEmail(email);
      if (!user) {
        await this.createUser({ name: `Demo ${role}`, email, password: randomCode(24), role });
        user = await this.findUserByEmail(email);
      }
      const session = await this.createSession(user.id, `demo-${role.toLowerCase()}`);
      return { user, session };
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
    async listBusinesses() { return state.businesses; },
    async listStories() { return state.stories.filter((story) => story.expiresAt > now()); },
    async listPlans() { return state.plans; },
    async redeemCode(userId, code) {
      const record = state.codes.get(code.toUpperCase());
      if (!record || record.usedAt) throw new Error('INVALID_OR_USED_CODE');
      record.usedAt = now();
      record.usedBy = userId;
      return record;
    },
    async issueCode({ planId, issuedBy }) {
      const code = `MIC-${randomCode(8)}`;
      const record = { code, planId, issuedBy, issuedAt: now(), usedAt: null, usedBy: null };
      state.codes.set(code, record);
      return record;
    },
    async listMessages(userId) { return state.messages.filter((message) => message.senderId === userId || message.recipientId === userId); },
    async createMessage({ senderId, recipientId, body }) {
      const message = { id: newId(), senderId, recipientId, body: body.trim(), createdAt: now() };
      state.messages.push(message);
      return message;
    },
    async summary() { return { activeSessions: [...state.sessions.values()].filter((session) => !session.revokedAt).length, users: state.users.size, businesses: state.businesses.length, issuedCodes: state.codes.size }; },
  };
};

const publicUser = ({ id, name, email, role, acceptedLegalAt, createdAt }) => ({ id, name, email, role, acceptedLegalAt, createdAt });
