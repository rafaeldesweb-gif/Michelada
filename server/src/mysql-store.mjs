import mysql from 'mysql2/promise';
import { hashPassword, newId, randomCode } from './security.mjs';

const iso = (value) => value instanceof Date ? value.toISOString() : value;
const userFromRow = (row) => row ? ({ id: row.id, name: row.name, email: row.email, passwordHash: row.password_hash, role: row.role, acceptedLegalAt: iso(row.accepted_legal_at), createdAt: iso(row.created_at) }) : null;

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
    async listBusinesses() { const [rows] = await pool.execute('SELECT id, name, category, detail, color, action FROM businesses WHERE active = 1 ORDER BY sort_order, name'); return rows; },
    async listStories() { const [rows] = await pool.execute('SELECT id, business_id AS businessId, name, text, expires_at AS expiresAt FROM stories WHERE expires_at > UTC_TIMESTAMP() ORDER BY created_at DESC'); return rows.map((row) => ({ ...row, expiresAt: iso(row.expiresAt) })); },
    async listPlans() { const [rows] = await pool.execute('SELECT id, name, price_usd_cents AS priceUsdCents, duration_hours AS durationHours, megabytes FROM internet_plans WHERE active = 1 ORDER BY sort_order'); return rows; },
    async redeemCode(userId, code) {
      const connection = await pool.getConnection();
      try { await connection.beginTransaction(); const [rows] = await connection.execute('SELECT * FROM access_codes WHERE code = ? AND used_at IS NULL AND expires_at > UTC_TIMESTAMP() FOR UPDATE', [code.toUpperCase()]); if (!rows[0]) throw new Error('INVALID_OR_USED_CODE'); await connection.execute('UPDATE access_codes SET used_at = UTC_TIMESTAMP(), used_by = ? WHERE code = ?', [userId, code.toUpperCase()]); await connection.commit(); return rows[0]; } catch (error) { await connection.rollback(); throw error; } finally { connection.release(); }
    },
    async issueCode({ planId, issuedBy }) { const code = `MIC-${randomCode(8)}`; await pool.execute('INSERT INTO access_codes (code, plan_id, issued_by, expires_at) VALUES (?, ?, ?, DATE_ADD(UTC_TIMESTAMP(), INTERVAL 90 DAY))', [code, planId, issuedBy]); return { code, planId, issuedBy }; },
    async listMessages(userId) { const [rows] = await pool.execute('SELECT id, sender_id AS senderId, recipient_id AS recipientId, body, created_at AS createdAt FROM messages WHERE sender_id = ? OR recipient_id = ? ORDER BY created_at DESC LIMIT 200', [userId, userId]); return rows.map((row) => ({ ...row, createdAt: iso(row.createdAt) })); },
    async createMessage({ senderId, recipientId, body }) { const id = newId(); await pool.execute('INSERT INTO messages (id, sender_id, recipient_id, body) VALUES (?, ?, ?, ?)', [id, senderId, recipientId, body.trim()]); return { id, senderId, recipientId, body: body.trim(), createdAt: new Date().toISOString() }; },
    async summary() { const [[sessions], [users], [businesses], [codes]] = await Promise.all([pool.query('SELECT COUNT(*) AS count FROM auth_sessions WHERE revoked_at IS NULL AND expires_at > UTC_TIMESTAMP()'), pool.query('SELECT COUNT(*) AS count FROM users'), pool.query('SELECT COUNT(*) AS count FROM businesses WHERE active = 1'), pool.query('SELECT COUNT(*) AS count FROM access_codes')]); return { activeSessions: sessions[0].count, users: users[0].count, businesses: businesses[0].count, issuedCodes: codes[0].count }; },
  };
};
