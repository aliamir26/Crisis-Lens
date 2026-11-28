import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import jwt from 'jsonwebtoken';
import { openDb } from '../src/db.js';
import { seed } from '../src/seed.js';
import { createApp } from '../src/app.js';
import { loadConfig } from '../src/config.js';

const SECRET = 'test-only-' + 'x'.repeat(40) + '-abcdefghijklmnop';
const cfg = (over = {}) => ({ port: 0, jwtSecret: SECRET, origins: ['http://localhost:5173'], timezone: 'Asia/Karachi', loginLimit: 1000, apiLimit: 100000, ...over });
const boot = (c) => { const db = openDb(':memory:'); seed(db, {}); return new Promise((r) => { const s = createApp(db, c).listen(0, () => r({ db, s, url: `http://127.0.0.1:${s.address().port}` })); }); };

let A, token;
const call = async (method, path, body, tok = token, headers = {}) => {
  const res = await fetch(A.url + path, { method, headers: { 'Content-Type': 'application/json', ...(tok ? { Authorization: 'Bearer ' + tok } : {}), ...headers }, body: body === undefined ? undefined : typeof body === 'string' ? body : JSON.stringify(body) });
  let json = null; try { json = await res.json(); } catch { /* empty */ }
  return { status: res.status, json, headers: res.headers };
};

before(async () => {
  A = await boot(cfg());
  token = (await call('POST', '/api/auth/login', { username: 'operator', password: 'crisis123' }, null)).json.token;
});
after(() => A.s.close());

test('login: real token on success, plain message on failure, no user enumeration', async () => {
  assert.ok(token && token.split('.').length === 3);
  const wrongPw = await call('POST', '/api/auth/login', { username: 'operator', password: 'nope' }, null);
  const noUser = await call('POST', '/api/auth/login', { username: 'ghost', password: 'nope' }, null);
  assert.equal(wrongPw.status, 401); assert.equal(noUser.status, 401);
  assert.equal(wrongPw.json.message, noUser.json.message);
  assert.equal((await call('POST', '/api/auth/login', { username: '', password: '' }, null)).status, 400);
  assert.equal((await call('POST', '/api/auth/login', { username: 'operator', password: 'crisis123', admin: true }, null)).status, 400, 'unknown fields rejected');
});

test('password is stored only as a bcrypt hash', () => {
  const u = A.db.prepare('SELECT password_hash FROM users').get();
  assert.match(u.password_hash, /^\$2[aby]\$10\$/);
  assert.ok(!u.password_hash.includes('crisis123'));
});

test('protected routes reject missing, forged, wrong-algorithm and expired tokens', async () => {
  assert.equal((await call('GET', '/api/hospitals', undefined, null)).status, 401);
  assert.equal((await call('GET', '/api/hospitals', undefined, 'garbage')).status, 401);
  assert.equal((await call('GET', '/api/hospitals', undefined, jwt.sign({ sub: 1 }, 'some-other-secret-that-is-long-enough-123456', { issuer: 'crisis-lens' }))).status, 401);
  const none = Buffer.from('{"alg":"none","typ":"JWT"}').toString('base64url') + '.' + Buffer.from('{"sub":1,"iss":"crisis-lens"}').toString('base64url') + '.';
  assert.equal((await call('GET', '/api/hospitals', undefined, none)).status, 401, 'alg=none must not work');
  assert.equal((await call('GET', '/api/hospitals', undefined, jwt.sign({ sub: 1 }, SECRET, { issuer: 'crisis-lens', expiresIn: -10 }))).status, 401);
  assert.equal((await call('GET', '/api/hospitals', undefined, jwt.sign({ sub: 1 }, SECRET, { issuer: 'someone-else' }))).status, 401);
});

test('T1: incidents and server-side affected-area filtering', async () => {
  const inc = await call('GET', '/api/incidents');
  assert.equal(inc.json.length, 4);
  const wide = await call('GET', '/api/incidents/i1/area?radius=5');
  assert.deepEqual(wide.json.hospitals.map((h) => h[0]), ['City Hospital', 'District Hospital']);
  const narrow = await call('GET', '/api/incidents/i1/area?radius=4');
  assert.deepEqual(narrow.json.hospitals.map((h) => h[0]), ['City Hospital']);
  assert.equal((await call('GET', '/api/incidents/i1/area?radius=0')).status, 400);
  assert.equal((await call('GET', '/api/incidents/i1/area?radius=abc')).status, 400);
  assert.equal((await call('GET', '/api/incidents/zzz/area')).status, 404);
  const res = await call('GET', '/api/resources');
  assert.deepEqual(res.json.counts.hospitals, [3, 4]);
});

test('T3: conditions', async () => {
  assert.equal((await call('GET', '/api/conditions/roads')).json.length, 4);
  assert.equal((await call('GET', '/api/conditions/weather')).json.forecast.length, 3);
  assert.equal((await call('GET', '/api/conditions/secrets')).status, 400);
});

test('T2: compare validates 2-3 options and computes impact', async () => {
  const one = await call('POST', '/api/options/compare', { incidentId: 'i1', optionIds: ['A'] });
  assert.equal(one.status, 400); assert.match(one.json.message, /at least two/);
  assert.equal((await call('POST', '/api/options/compare', { incidentId: 'i1', optionIds: ['A', 'B', 'C', 'D'] })).status, 400);
  assert.equal((await call('POST', '/api/options/compare', { incidentId: 'i1', optionIds: ['A', 'A'] })).status, 400);
  assert.equal((await call('POST', '/api/options/compare', { incidentId: 'i1', optionIds: ['A', 'Q'] })).status, 400);
  A.db.prepare("INSERT INTO options VALUES ('Z','District Hospital',4.5,12,100,'Full','x')").run();
  assert.equal((await call('POST', '/api/options/compare', { incidentId: 'i1', optionIds: ['A', 'Z'] })).status, 400, 'full hospital rejected');
  A.db.prepare("DELETE FROM options WHERE id = 'Z'").run();
  const ok = await call('POST', '/api/options/compare', { incidentId: 'i1', optionIds: ['A', 'B', 'C'] });
  const [a, b, c] = ok.json.options;
  assert.equal(a.impact.extraKm, '0 km (nearest)'); assert.equal(a.impact.loadAfter, '67% full');
  assert.equal(b.impact.extraKm, '+4.1 km compared with Option A'); assert.equal(b.impact.extraMin, '+7 min'); assert.equal(b.impact.loadAfter, '53% full');
  assert.equal(c.impact.extraKm, '+2.9 km compared with Option A'); assert.equal(c.impact.extraMin, '+5 min'); assert.equal(c.impact.loadAfter, '90% full');
  assert.equal(a.impact.ambAfter, '8 of 12');
});

test('FR-14: decision is validated, server-stamped, single per incident, and can be undone once', async () => {
  assert.equal((await call('POST', '/api/decisions', { incidentId: 'i1' })).status, 400);
  assert.equal((await call('POST', '/api/decisions', { incidentId: 'nope', optionId: 'B' })).status, 404);
  assert.equal((await call('POST', '/api/decisions', { incidentId: 'i1', optionId: 'B', chosenAt: '01:00' })).status, 400, 'client-supplied time rejected');
  const made = await call('POST', '/api/decisions', { incidentId: 'i1', optionId: 'B' });
  assert.equal(made.status, 201);
  assert.match(made.json.chosenAt, /^\d\d:\d\d$/);
  assert.ok(Math.abs(Date.now() - Date.parse(made.json.chosenAtIso)) < 5000, 'time comes from the server clock');
  assert.equal((await call('POST', '/api/decisions', { incidentId: 'i1', optionId: 'A' })).status, 409);
  const undo = await call('POST', `/api/decisions/${made.json.id}/undo`);
  assert.equal(undo.status, 200); assert.equal(undo.json.undone, true);
  assert.equal((await call('POST', `/api/decisions/${made.json.id}/undo`)).status, 409);
  assert.equal((await call('POST', '/api/decisions/9999/undo')).status, 404);
  assert.equal((await call('POST', '/api/decisions/abc/undo')).status, 400);
  const log = await call('GET', '/api/decisions?incidentId=i1');
  assert.equal(log.json.length, 1); assert.equal(log.json[0].undone, true);
});

test('FR-10/11: alerts come from thresholds; acknowledge, dismiss and restore are saved', async () => {
  const l = (await call('GET', '/api/alerts')).json;
  assert.deepEqual(l.map((a) => a.title), ['Hospital full: District Hospital', 'Road closed: Canal Road', 'Power outage: Feeder 4']);
  assert.ok(l.every((a) => a.state === 'new'));
  assert.equal((await call('POST', '/api/alerts/ack', { id: l[0].id })).json.state, 'ack');
  assert.equal((await call('POST', '/api/alerts/dismiss', { id: l[1].id })).json.state, 'dismissed');
  assert.equal((await call('GET', '/api/alerts')).json[1].state, 'dismissed');
  assert.equal((await call('POST', '/api/alerts/restore', { id: l[1].id })).json.state, 'new');
  assert.equal((await call('POST', '/api/alerts/ack', { id: 'made-up' })).status, 404);
  assert.equal((await call('POST', '/api/alerts/explode', { id: l[0].id })).status, 404);
});

test('security: headers, CORS allow-list, size limit, injection, no stack traces, no leaks', async () => {
  const h = await call('GET', '/api/health', undefined, null);
  assert.equal(h.headers.get('x-powered-by'), null);
  assert.ok(h.headers.get('x-content-type-options'));
  const evil = await call('GET', '/api/health', undefined, null, { Origin: 'https://evil.example' });
  assert.equal(evil.headers.get('access-control-allow-origin'), null, 'unknown origin gets no CORS permission');
  const good = await call('GET', '/api/health', undefined, null, { Origin: 'http://localhost:5173' });
  assert.equal(good.headers.get('access-control-allow-origin'), 'http://localhost:5173');
  assert.equal((await call('POST', '/api/auth/login', 'x'.repeat(20000), null)).status, 413);
  assert.equal((await call('POST', '/api/auth/login', '{bad json', null)).status, 400);
  const inj = await call('POST', '/api/auth/login', { username: "' OR 1=1 --", password: 'x' }, null);
  assert.equal(inj.status, 401);
  const inj2 = await call('GET', "/api/incidents/i1'%20OR%201=1--/area");
  assert.equal(inj2.status, 404);
  for (const p of ['/.env', '/server/.env', '/api/.env', '/crisislens.db', '/package.json', '/src/config.js']) {
    const r = await call('GET', p, undefined, null);
    assert.ok([401, 404].includes(r.status), p);
    assert.ok(!JSON.stringify(r.json).includes(SECRET), 'never echoes the secret');
  }
  const body = JSON.stringify((await call('GET', '/api/nothing')).json);
  assert.ok(!/at .*\.js|node_modules|stack/i.test(body));
});

test('security: login is rate limited after repeated failures', async () => {
  const L = await boot(cfg({ loginLimit: 3 }));
  const codes = [];
  for (let i = 0; i < 5; i++) codes.push((await fetch(L.url + '/api/auth/login', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ username: 'operator', password: 'wrong' }) })).status);
  L.s.close();
  assert.deepEqual(codes, [401, 401, 401, 429, 429]);
});

test('security: the server refuses to start with a missing, short or placeholder secret', () => {
  assert.throws(() => loadConfig({}), /JWT_SECRET/);
  assert.throws(() => loadConfig({ JWT_SECRET: 'short' }), /JWT_SECRET/);
  assert.throws(() => loadConfig({ JWT_SECRET: 'change-me-change-me-change-me-change-me' }), /JWT_SECRET/);
  assert.doesNotThrow(() => loadConfig({ JWT_SECRET: 'a1b2c3d4e5f6a7b8c9d0a1b2c3d4e5f6a7b8c9d0' }));
});
