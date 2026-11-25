// Optional real HTTP + MySQL tests. Never run against a production database.
// Requires SMARTSTAY_ADMIN_DB_TESTS=1 and DB_NAME ending in _test.
const { test } = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const { createRequire } = require('node:module');
const fs = require('node:fs/promises');
const backend = path.resolve(__dirname, '../../src/backend');
const fromBackend = createRequire(path.join(backend, 'app.js'));

test('administrator system with real MySQL', { skip: process.env.SMARTSTAY_ADMIN_DB_TESTS !== '1' }, async t => {
  assert.match(process.env.DB_NAME || '', /_test$/, 'Use a dedicated database whose name ends in _test');
  assert.ok(process.env.JWT_SECRET, 'Set an isolated test JWT_SECRET');
  const db = fromBackend('./config/db');
  const jwt = fromBackend('jsonwebtoken');
  const bcrypt = fromBackend('bcrypt');
  const [identity] = await db.query('SELECT DATABASE() AS db');
  assert.equal(identity[0].db, process.env.DB_NAME);
  const prefix = `admin-test-${Date.now()}-${process.pid}`;
  const password = 'LocalTest123!';
  const hash = await bcrypt.hash(password, 4);
  let ids = [], propertyId, server, url, triggerCreated = false;
  const triggerName = `test_admin_rollback_${process.pid}`;
  const mediaFile = `${prefix}.png`;
  const tokenFor = (id, claims = {}, expiresIn = '1h') => jwt.sign(claims, process.env.JWT_SECRET, { subject: String(id), expiresIn });
  const call = async (route, token, method = 'GET', body) => {
    const response = await fetch(url + route, { method, headers: { ...(token ? { Authorization: `Bearer ${token}` } : {}), ...(body ? { 'Content-Type': 'application/json' } : {}) }, body: body ? JSON.stringify(body) : undefined });
    const data = response.status === 204 ? null : await response.json();
    return { status: response.status, data, value: data?.data ?? data };
  };
  try {
    for (const [first, role, status] of [['Admin', 'admin', 'active'], ['Owner', 'owner', 'active'], ['Tenant', 'tenant', 'active'], ['Deleted', 'tenant', 'deleted']]) {
      const [saved] = await db.query(`INSERT INTO users(first_name,last_name,email,password_hash,phone,role,account_status) VALUES (?, 'Test', ?, ?, '1234567890', ?, ?)`, [first, `${prefix}-${first.toLowerCase()}@example.test`, hash, role, status]);
      ids.push(saved.insertId);
    }
    const [admin, owner, tenant, deleted] = ids;
    const a = tokenFor(admin), o = tokenFor(owner), u = tokenFor(tenant);
    server = fromBackend('./app').listen(0, '127.0.0.1');
    await new Promise(resolve => server.once('listening', resolve));
    url = `http://127.0.0.1:${server.address().port}/api`;
    const property = { title: `${prefix} housing`, description: 'Test listing for administrator review.', propertyType: 'Apartment', addressLine1: '100 Test Street', city: 'Denton', state: 'TX', zipCode: '76201', rent: 800, rooms: 2, availableRooms: 1, availability: 'AVAILABLE', furnished: false, amenities: ['wifi'] };
    let reportId;
    await t.test('all admin reads and writes require a current database administrator', async () => {
      for (const route of ['/overview', '/users', '/users/1', '/listings', '/listings/1', '/reports', '/activity', '/listings/1/media/1']) {
        assert.equal((await call('/admin' + route)).status, 401, route);
        assert.equal((await call('/admin' + route, u)).status, 403, route);
      }
      for (const route of ['/users/1/status', '/listings/1/status', '/reports/1/status']) assert.equal((await call('/admin' + route, o, 'PATCH', {})).status, 403);
      assert.equal((await call('/admin/overview', tokenFor(tenant, { role: 'admin' }))).status, 403);
      assert.equal((await call('/admin/overview', tokenFor(admin, {}, -1))).status, 401);
      assert.equal((await call('/admin/overview', 'invalid')).status, 401);
    });
    await t.test('existing registration and login work; public registration cannot create admin', async () => {
      const data = { firstName: 'Fresh', lastName: 'Account', email: `${prefix}-fresh@example.test`, password, confirmPassword: password, phone: '9405550123', role: 'admin' };
      assert.equal((await call('/auth/register', null, 'POST', data)).status, 400);
      const saved = await call('/auth/register', null, 'POST', { ...data, role: 'tenant' });
      assert.equal(saved.status, 201); ids.push(saved.value.user.user_id);
      const login = await call('/auth/login', null, 'POST', { email: data.email, password });
      assert.equal(login.status, 200); assert.ok(login.value.token);
      assert.equal((await call('/auth/me', login.value.token)).status, 200);
    });
    await t.test('existing property create, public search, and favorites still work', async () => {
      const saved = await call('/properties', o, 'POST', property);
      assert.equal(saved.status, 201, JSON.stringify(saved.data)); propertyId = saved.value.id;
      assert.equal((await call(`/properties/${propertyId}`)).status, 200);
      assert.ok((await call('/properties/search?location=Denton')).value.some(p => p.property_id === propertyId));
      assert.equal((await call(`/favorites/${propertyId}`, u, 'POST')).status, 201);
      assert.equal((await call('/favorites', u)).status, 200);
    });
    await t.test('existing roommate profile save, directory and ranked matching remain available', async () => {
      const body = { first_name: 'Tenant', last_name: 'Test', preferred_city: 'Denton', looking_for_roommate: true, hobbies: ['reading'], budget_min: 500, budget_max: 1000 };
      assert.equal((await call('/profile/me', u, 'PUT', body)).status, 200);
      assert.equal((await call('/profile/me', u)).value.looking_for_roommate, 1);
      assert.equal((await call('/profile/roommates', u)).status, 200);
      assert.equal((await call('/profile/roommates/matches', u)).status, 200);
    });
    await t.test('existing messaging sends text, while admin activity exposes metadata only', async () => {
      const created = await call('/messages/conversations', u, 'POST', { conversationType: 'property', propertyId });
      assert.equal(created.status, 201);
      const conversationId = created.data.conversationId;
      assert.equal((await call(`/messages/conversations/${conversationId}/messages`, u, 'POST', { messageText: 'PRIVATE_FIXTURE_MESSAGE' })).status, 201);
      const activity = await call(`/admin/activity?userId=${tenant}`, a);
      assert.equal(activity.status, 200); assert.ok(activity.value.items.some(row => row.event_type === 'message_sent'));
      assert.ok(!JSON.stringify(activity.data).includes('PRIVATE_FIXTURE_MESSAGE'));
    });
    await t.test('admin user list/detail do not expose hashes; filters resist SQL injection', async () => {
      const list = await call('/admin/users?q=' + encodeURIComponent(prefix), a);
      assert.ok(list.value.items.length >= 4); assert.ok(!JSON.stringify(list.data).includes('password'));
      const detail = await call(`/admin/users/${tenant}`, a);
      assert.equal(detail.value.messages_sent, 1); assert.ok(!Object.hasOwn(detail.value, 'password_hash'));
      assert.deepEqual((await call('/admin/users?q=' + encodeURIComponent("' OR 1=1 --"), a)).value.items, []);
      for (const q of ['page=0', 'page=2.5', 'status=unknown']) assert.equal((await call('/admin/users?' + q, a)).status, 400);
      assert.equal((await call('/admin/users/999999999', a)).status, 404);
    });
    await t.test('suspension immediately invalidates an existing JWT and is audited', async () => {
      const changed = await call(`/admin/users/${tenant}/status`, a, 'PATCH', { status: 'suspended', expectedStatus: 'active', reason: 'Reported account misuse' });
      assert.equal(changed.status, 200);
      assert.equal((await call('/profile/me', u)).status, 401);
      const [audit] = await db.query("SELECT * FROM admin_audit_log WHERE actor_id=? AND action='user_status' AND target_id=?", [admin, tenant]);
      assert.equal(audit.length, 1); assert.equal(audit[0].new_status, 'suspended');
      assert.equal((await call(`/admin/users/${tenant}/status`, a, 'PATCH', { status: 'active', expectedStatus: 'active', reason: 'Stale status attempt' })).status, 409);
      assert.equal((await call(`/admin/users/${tenant}/status`, a, 'PATCH', { status: 'active', expectedStatus: 'suspended', reason: 'Investigation completed' })).status, 200);
      assert.equal((await call('/profile/me', u)).status, 200);
    });
    await t.test('self/admin suspension, deleted restoration and malformed moderation are rejected', async () => {
      for (const target of [admin]) assert.equal((await call(`/admin/users/${target}/status`, a, 'PATCH', { status: 'suspended', expectedStatus: 'active', reason: 'Invalid suspension' })).status, 403);
      assert.equal((await call(`/admin/users/${deleted}/status`, a, 'PATCH', { status: 'active', expectedStatus: 'deleted', reason: 'Invalid restoration' })).status, 409);
      assert.equal((await call(`/admin/users/${tenant}/status`, a, 'PATCH', { status: 'suspended', expectedStatus: 'active', reason: 'x' })).status, 400);
      assert.equal((await call(`/admin/users/${tenant}/status`, a, 'PATCH', { status: 'admin', expectedStatus: 'active', reason: 'Invalid promotion' })).status, 400);
    });
    await t.test('authenticated listing report is persisted with real reporter and private history', async () => {
      const saved = await call('/reports', u, 'POST', { category: 'listing', propertyId, subject: 'Incorrect listing details', description: 'The advertised rent differs from the description.', reporterId: admin });
      assert.equal(saved.status, 201); reportId = saved.value.report_id;
      const [rows] = await db.query('SELECT reporter_id FROM issue_reports WHERE report_id=?', [reportId]);
      assert.equal(rows[0].reporter_id, tenant);
      assert.equal((await call('/reports/mine', u)).value.items[0].report_id, reportId);
      assert.ok(!(await call('/reports/mine', o)).value.items.some(r => r.report_id === reportId));
      assert.equal((await call('/reports', null, 'POST', {})).status, 401);
      assert.equal((await call('/reports', u, 'POST', { category: 'listing', propertyId: 99999999, subject: 'Missing listing', description: 'This listing does not exist.' })).status, 404);
    });
    await t.test('investigation, resolution, stale updates and reopen have an audit trail', async () => {
      assert.equal((await call(`/admin/reports/${reportId}/status`, a, 'PATCH', { status: 'investigating', expectedStatus: 'open', resolution: 'Reviewing listing details' })).status, 200);
      assert.equal((await call(`/admin/reports/${reportId}/status`, a, 'PATCH', { status: 'resolved', expectedStatus: 'open', resolution: 'Stale report update' })).status, 409);
      assert.equal((await call(`/admin/reports/${reportId}/status`, a, 'PATCH', { status: 'resolved', expectedStatus: 'investigating', resolution: 'Listing reviewed and corrected' })).status, 200);
      assert.equal((await call('/reports/mine', u)).value.items[0].resolution, 'Listing reviewed and corrected');
      assert.equal((await call(`/admin/reports/${reportId}/status`, a, 'PATCH', { status: 'open', expectedStatus: 'resolved', resolution: 'New evidence supplied' })).status, 200);
      assert.equal((await call('/admin/reports?status=open', a)).status, 200);
    });
    await t.test('admin can review listing text and authorized media, including removed items', async () => {
      const uploads = fromBackend('./config/mediaStorage').uploadDirectory;
      await fs.writeFile(path.join(uploads, mediaFile), Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jRZkAAAAASUVORK5CYII=', 'base64'));
      const [saved] = await db.query("INSERT INTO property_media(property_id,file_name,file_path,media_type,mime_type,file_size) VALUES (?, 'test.png', ?, 'image','image/png',68)", [propertyId, mediaFile]);
      const detail = await call(`/admin/listings/${propertyId}`, a); assert.equal(detail.value.media.length, 1);
      const media = await fetch(`${url}/admin/listings/${propertyId}/media/${saved.insertId}`, { headers: { Authorization: `Bearer ${a}` } });
      assert.equal(media.status, 200); assert.match(media.headers.get('content-type'), /image\/png/);
      assert.equal((await call(`/admin/listings/${propertyId}/media/${saved.insertId}`, u)).status, 403);
    });
    await t.test('removal hides direct details, search including zero-room results, availability and favorites', async () => {
      assert.equal((await call(`/properties/${propertyId}/availability`, o, 'PUT', { available_rooms: 0 })).status, 200);
      assert.equal((await call(`/admin/listings/${propertyId}/status`, a, 'PATCH', { status: 'removed_by_admin', expectedStatus: 'unavailable', reason: 'Misleading housing advertisement' })).status, 200);
      for (const route of [`/properties/${propertyId}`, `/properties/${propertyId}/availability`]) assert.equal((await call(route)).status, 404);
      for (const route of ['/properties', '/properties/search?availability=false', '/availability/search']) {
        const items = (await call(route)).value; assert.ok(!items.some(row => (row.id ?? row.property_id) === propertyId), route);
      }
      assert.ok(!(await call('/favorites', u)).value.some(row => (row.id ?? row.property_id) === propertyId));
      assert.equal((await call(`/admin/listings/${propertyId}`, a)).value.listing_status, 'removed_by_admin');
      assert.equal((await call(`/properties/${propertyId}/availability`, o, 'PUT', { listing_status: 'available', available_rooms: 1 })).status, 403);
      assert.equal((await call(`/properties/${propertyId}`, o, 'PUT', property)).status, 404);
      const repo = fromBackend('./repositories/propertyRepository');
      assert.equal(await repo.updateOwned(propertyId, fromBackend('./utils/propertyValidation').validateProperty(property).data, owner), null);
      assert.equal((await call(`/properties/${propertyId}/media`, o)).status, 404);
      assert.equal((await call('/messages/conversations', u, 'POST', { conversationType: 'property', propertyId })).status, 404);
    });
    await t.test('restoration returns to draft; only then can the owner republish', async () => {
      assert.equal((await call(`/admin/listings/${propertyId}/status`, a, 'PATCH', { status: 'draft', expectedStatus: 'removed_by_admin', reason: 'Owner supplied corrected information' })).status, 200);
      assert.ok(!(await call('/properties')).value.some(p => p.id === propertyId));
      assert.equal((await call(`/properties/${propertyId}`, o, 'PUT', property)).status, 200);
      assert.ok((await call('/properties')).value.some(p => p.id === propertyId));
    });
    await t.test('moderation and audit insertion roll back together if the audit write fails', async () => {
      await db.query(`CREATE TRIGGER ${triggerName} BEFORE INSERT ON admin_audit_log FOR EACH ROW BEGIN IF NEW.reason = '${prefix}' THEN SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'fixture audit failure'; END IF; END`);
      triggerCreated = true;
      assert.equal((await call(`/admin/users/${tenant}/status`, a, 'PATCH', { status: 'suspended', expectedStatus: 'active', reason: prefix })).status, 500);
      assert.equal((await call(`/admin/users/${tenant}`, a)).value.account_status, 'active');
      await db.query(`DROP TRIGGER ${triggerName}`); triggerCreated = false;
    });
    await t.test('list pagination, role changes and operation metrics use live data', async () => {
      for (let i = 0; i < 21; i++) {
        const [saved] = await db.query("INSERT INTO users(first_name,last_name,email,password_hash) VALUES ('Page','Test',?,?)", [`${prefix}-page-${i}@example.test`, hash]); ids.push(saved.insertId);
      }
      const first = (await call('/admin/users?q=' + prefix, a)).value;
      const second = (await call('/admin/users?q=' + prefix + '&page=2', a)).value;
      assert.equal(first.items.length, 20); assert.equal(first.hasMore, true); assert.ok(second.items.length > 0);
      assert.ok(!first.items.some(a => second.items.some(b => a.user_id === b.user_id)));
      const overview = (await call('/admin/overview', a)).value;
      assert.equal(overview.database, 'connected'); assert.ok(overview.total_messages >= 1); assert.ok(overview.pending_reports >= 1);
      await db.query("UPDATE users SET role='tenant' WHERE user_id=?", [admin]);
      assert.equal((await call('/admin/overview', a)).status, 403);
      await db.query("UPDATE users SET role='admin' WHERE user_id=?", [admin]);
    });
    await t.test('report cap is enforced and invalid report input has no side effects', async () => {
      assert.equal((await call('/reports', u, 'POST', { category: 'platform', subject: 'bad', description: 'short' })).status, 400);
      for (let i = 0; i < 9; i++) assert.equal((await call('/reports', u, 'POST', { category: 'platform', subject: 'Platform issue', description: 'Test support report details.' })).status, 201);
      assert.equal((await call('/reports', u, 'POST', { category: 'platform', subject: 'Platform issue', description: 'Test support report details.' })).status, 429);
    });
  } finally {
    if (server) await new Promise(resolve => server.close(resolve));
    if (triggerCreated) await db.query(`DROP TRIGGER ${triggerName}`);
    if (ids.length) {
      await db.query('DELETE FROM admin_audit_log WHERE actor_id IN (?)', [ids]);
      await db.query('DELETE FROM issue_reports WHERE reporter_id IN (?)', [ids]);
      await db.query('DELETE FROM messages WHERE sender_id IN (?)', [ids]);
      await db.query('DELETE cp FROM conversation_participants cp JOIN conversations c USING(conversation_id) WHERE c.created_by IN (?)', [ids]);
      await db.query('DELETE FROM conversations WHERE created_by IN (?)', [ids]);
      await db.query('DELETE FROM favorites WHERE user_id IN (?)', [ids]);
      await db.query('DELETE m FROM property_media m JOIN properties p USING(property_id) WHERE p.owner_id IN (?)', [ids]);
      await db.query('DELETE FROM properties WHERE owner_id IN (?)', [ids]);
      await db.query('DELETE FROM profiles WHERE user_id IN (?)', [ids]);
      await db.query('DELETE FROM users WHERE user_id IN (?)', [ids]);
    }
    await fs.unlink(path.join(backend, 'uploads', mediaFile)).catch(() => {});
    await db.end();
  }
});
