import crypto from 'node:crypto';

export const hashPassword = async (password) => {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = await new Promise((resolve, reject) => {
    crypto.scrypt(password, salt, 64, (error, key) => {
      if (error) reject(error);
      else resolve(key.toString('hex'));
    });
  });
  return `scrypt$${salt}$${derived}`;
};

export const verifyPassword = async (password, stored) => {
  const [scheme, salt, expected] = String(stored).split('$');
  if (scheme !== 'scrypt' || !salt || !expected) return false;
  const actual = await new Promise((resolve, reject) => {
    crypto.scrypt(password, salt, 64, (error, key) => {
      if (error) reject(error);
      else resolve(key.toString('hex'));
    });
  });
  return expected.length === actual.length && crypto.timingSafeEqual(Buffer.from(expected), Buffer.from(actual));
};

const encode = (value) => Buffer.from(value).toString('base64url');

export const createAccessToken = (sessionId, secret) => {
  const body = encode(`${sessionId}.${Date.now()}`);
  const signature = crypto.createHmac('sha256', secret).update(body).digest('base64url');
  return `${body}.${signature}`;
};

export const readAccessToken = (token, secret) => {
  if (!token) return null;
  const [body, signature] = String(token).split('.');
  if (!body || !signature) return null;
  const expected = crypto.createHmac('sha256', secret).update(body).digest('base64url');
  if (signature.length !== expected.length || !crypto.timingSafeEqual(Buffer.from(signature), Buffer.from(expected))) return null;
  const decoded = Buffer.from(body, 'base64url').toString('utf8');
  const [sessionId] = decoded.split('.');
  return sessionId || null;
};

export const newId = () => crypto.randomUUID();
export const randomCode = (length = 8) => crypto.randomBytes(Math.ceil(length * 0.75)).toString('base64url').replace(/[^A-Z0-9]/gi, '').toUpperCase().slice(0, length).padEnd(length, '0');
