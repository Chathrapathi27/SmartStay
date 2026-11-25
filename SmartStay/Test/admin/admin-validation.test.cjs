const { test } = require('node:test');
const assert = require('node:assert/strict');
const { id, text, choice, filters, report } = require('../../src/backend/utils/adminValidation');
test('identifiers reject invalid and unsafe values', () => {
  for (const value of ['', 0, -1, '1.5', 'abc', '1 OR 1=1', '9007199254740992']) assert.throws(() => id(value), { status: 400 });
  assert.equal(id('42'), 42);
});
test('text is trimmed with bounded length and type', () => {
  assert.equal(text('  fraud report  ', 'Reason', 5, 2000), 'fraud report');
  for (const value of [null, {}, 'tiny', 'x'.repeat(2001)]) assert.throws(() => text(value, 'Reason', 5, 2000), { status: 400 });
});
test('enumerated status cannot accept arbitrary SQL or a role change', () => {
  assert.equal(choice('suspended', ['active', 'suspended'], 'status'), 'suspended');
  assert.throws(() => choice('admin', ['active', 'suspended'], 'status'), { status: 400 });
});
test('pagination is bounded with a fixed twenty item offset', () => {
  assert.deepEqual(filters({}), { page: 1, q: '', status: '', offset: 0 });
  assert.equal(filters({ page: '3' }).offset, 40);
  for (const page of ['0', '10001', '2.5', '-1']) assert.throws(() => filters({ page }), { status: 400 });
});
test('search and status filter validation reject arrays and unknown states', () => {
  assert.throws(() => filters({ q: ['a', 'b'] }), { status: 400 });
  assert.throws(() => filters({ status: 'admin' }, ['active']), { status: 400 });
  assert.throws(() => filters({ q: 'x'.repeat(101) }), { status: 400 });
});
test('listing reports require a real identifier and minimum evidence', () => {
  const body = { category: 'listing', propertyId: '3', subject: 'Misleading listing', description: 'Photos show a different property.' };
  assert.equal(report(body).propertyId, 3);
  assert.throws(() => report({ ...body, propertyId: '' }), { status: 400 });
  assert.throws(() => report({ ...body, description: 'short' }), { status: 400 });
});
test('platform reports cannot smuggle an unrelated target or reporter', () => {
  const data = report({ category: 'platform', propertyId: 2, targetUserId: 8, reporterId: 999, subject: 'Search issue', description: 'The search screen keeps loading.' });
  assert.deepEqual(data, { category: 'platform', propertyId: null, targetUserId: null, subject: 'Search issue', description: 'The search screen keeps loading.' });
});
test('account reports validate the reported account', () => {
  assert.equal(report({ category: 'account', targetUserId: '9', subject: 'Account issue', description: 'This account is impersonating a user.' }).targetUserId, 9);
  assert.throws(() => report({ category: 'account', subject: 'Account issue', description: 'This account is impersonating a user.' }), { status: 400 });
});
