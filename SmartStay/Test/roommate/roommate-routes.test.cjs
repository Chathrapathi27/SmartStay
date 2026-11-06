const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const { createRequire } = require('node:module');
const backend = path.resolve(__dirname, '../../src/backend');
const fromBackend = createRequire(path.join(backend, 'app.js'));
let server, url, queries = [], resultRows = [], fail = false;
let profileRow = { user_id: 7, first_name: 'Alex', last_name: 'Morgan' };
let transactionQueries = [], committed = false, released = false;
// Only the DB boundary is stubbed. Real router, JWT middleware and controller run.
const dbPath = path.join(backend, 'config/db.js');
require.cache[dbPath] = { id: dbPath, filename: dbPath, loaded: true, exports: { query: async (sql, params) => {
  if (sql.includes('SELECT user_id, role')) return [[{ user_id: 7, role: 'tenant' }]];
  if (sql.includes('LEFT JOIN profiles')) return [[profileRow]];
  if (fail) throw new Error('test database unavailable');
  queries.push({ sql, params }); return [resultRows];
}, getConnection: async () => ({
  beginTransaction: async () => { transactionQueries = []; committed = false; released = false; },
  query: async (sql, params) => { transactionQueries.push({ sql, params }); return [{ affectedRows: 1 }]; },
  commit: async () => { committed = true; }, rollback: async () => {}, release: () => { released = true; },
}) } };
const jwt = fromBackend('jsonwebtoken');
process.env.JWT_SECRET = 'local-test-only-secret';
const token = jwt.sign({}, process.env.JWT_SECRET, { subject: '7', algorithm: 'HS256' });
before(async () => {
  const express = fromBackend('express');
  const app = express(); app.use(express.json());
  app.use('/api/profile', fromBackend('./routes/profileRoutes'));
  server = app.listen(0, '127.0.0.1'); await new Promise(resolve => server.once('listening', resolve));
  url = `http://127.0.0.1:${server.address().port}/api/profile/roommates`;
});
after(() => new Promise(resolve => server.close(resolve)));
const get = (query = '', auth = token) => fetch(url + query, { headers: auth ? { Authorization: `Bearer ${auth}` } : {} });
test('requires authentication and rejects invalid JWT', async () => {
  assert.equal((await get('', null)).status, 401); assert.equal((await get('', 'invalid')).status, 401);
});
test('route resolves before /:id and provides privacy-limited paginated response', async () => {
  resultRows = Array.from({ length: 13 }, (_, i) => ({ user_id: i + 20, first_name: `Person ${i}` }));
  const response = await get(); assert.equal(response.status, 200);
  const body = await response.json(); assert.equal(body.data.items.length, 12); assert.equal(body.data.hasMore, true);
  const { sql, params } = queries.at(-1);
  assert.match(sql, /looking_for_roommate = 1/); assert.match(sql, /account_status = 'active'/); assert.match(sql, /u.user_id <> \?/);
  const projection = sql.split('FROM profiles')[0];
  for (const field of ['email', 'phone', 'date_of_birth', 'budget_min', 'budget_max', 'pref_notes', 'password_hash']) assert.ok(!projection.includes(field), field);
  assert.deepEqual(params, [7, 0]);
});
test('city remains a SQL parameter; page has a bounded offset', async () => {
  resultRows = [];
  assert.equal((await get('?city=' + encodeURIComponent("Denton' OR 1=1 --") + '&page=2')).status, 200);
  assert.deepEqual(queries.at(-1).params, [7, "Denton' OR 1=1 --", 12]);
  assert.ok(!queries.at(-1).sql.includes('OR 1=1'));
});
test('malformed filters return 400 before candidate query', async () => {
  for (const q of ['?page=0', '?page=1.5', '?page=100001', '?page=no', '?city=' + 'x'.repeat(101)]) {
    const before = queries.length; assert.equal((await get(q)).status, 400); assert.equal(queries.length, before);
  }
});
test('empty results are explicit and no more pages are offered', async () => {
  resultRows = []; const body = await (await get()).json(); assert.deepEqual(body.data, { items: [], page: 1, hasMore: false });
});
test('database failures return 500 rather than sample data', async () => {
  fail = true; const response = await get(); fail = false;
  assert.equal(response.status, 500); assert.equal((await response.json()).success, false);
});

test('frontend payload reaches existing authenticated profile upsert and response', async () => {
  const { toForm, toPayload } = await import('../../src/frontend/src/services/roommateModel.js');
  const data = toPayload({ ...toForm(profileRow), preferred_city: 'Denton', budget_min: '500', budget_max: '900', looking_for_roommate: 'true', pref_pets_ok: 'false', hobbies: 'reading, music' });
  profileRow = { ...profileRow, ...data, looking_for_roommate: 1, pref_pets_ok: 0, hobbies: JSON.stringify(data.hobbies) };
  const response = await fetch(url.replace('/roommates', '/me'), { method: 'PUT', headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' }, body: JSON.stringify(data) });
  assert.equal(response.status, 200); const saved = (await response.json()).data;
  assert.equal(saved.preferred_city, 'Denton'); assert.equal(saved.pref_pets_ok, 0);
  assert.equal(committed, true); assert.equal(released, true);
  const insert = transactionQueries.find(q => q.sql.includes('INSERT INTO profiles'));
  assert.match(insert.sql, /ON DUPLICATE KEY UPDATE/); assert.equal(insert.params[0], 7);
  assert.ok(insert.params.includes('["reading","music"]'));
  assert.ok(transactionQueries.find(q => q.sql.includes('UPDATE users')).params.includes(7));
});
test('existing profile read uses /me and returns data for the editor', async () => {
  const response = await fetch(url.replace('/roommates', '/me'), { headers: { Authorization: `Bearer ${token}` } });
  assert.equal(response.status, 200); assert.equal((await response.json()).data.first_name, 'Alex');
});
test('existing profile controller rejects invalid fields before transaction', async () => {
  const response = await fetch(url.replace('/roommates', '/me'), { method: 'PUT', headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' }, body: JSON.stringify({ rooms_needed: 0 }) });
  assert.equal(response.status, 400);
});
