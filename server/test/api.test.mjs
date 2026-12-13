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

test('register, login and authenticated feed work', async () => withServer(async (base) => {
  const registration = await fetch(`${base}/api/auth/register`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ name: 'Ana Local', email: 'ana@example.com', password: 'Segura123!', acceptedLegal: true }) });
  assert.equal(registration.status, 201);
  const login = await fetch(`${base}/api/auth/login`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ email: 'ana@example.com', password: 'Segura123!', deviceId: 'test-device' }) });
  assert.equal(login.status, 200);
  const { token } = await login.json();
  const feed = await fetch(`${base}/api/feed`, { headers: { authorization: `Bearer ${token}` } });
  assert.equal(feed.status, 200);
  assert.equal((await feed.json()).businesses.length, 4);
}));

test('legal acceptance and invalid login are rejected', async () => withServer(async (base) => {
  const registration = await fetch(`${base}/api/auth/register`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ name: 'Ana Local', email: 'ana2@example.com', password: 'Segura123!', acceptedLegal: false }) });
  assert.equal(registration.status, 400);
  const login = await fetch(`${base}/api/auth/login`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ email: 'missing@example.com', password: 'bad' }) });
  assert.equal(login.status, 401);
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
