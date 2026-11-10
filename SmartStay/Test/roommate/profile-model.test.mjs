import { test } from 'node:test';
import assert from 'node:assert/strict';
import { toForm, toPayload, hobbyList } from '../../src/frontend/src/services/roommateModel.js';
const valid = () => toForm({ first_name: 'Alex', last_name: 'Morgan' });
test('empty optional values become null; required booleans/default enum survive', () => {
  const p = toPayload(valid());
  assert.equal(p.phone, null); assert.equal(p.budget_min, null);
  assert.equal(p.looking_for_roommate, false); assert.equal(p.pref_roommate_gender, 'any');
  assert.equal(p.pref_smoking_ok, null); assert.deepEqual(p.hobbies, []);
  assert.ok(!('name' in p)); assert.ok(!('email' in p)); assert.ok(!('role' in p));
});
test('MySQL booleans, decimals and JSON normalize and round trip', () => {
  const p = toPayload(toForm({ first_name: 'Alex', last_name: 'Morgan', budget_min: '500.00', has_pets: 0, looking_for_roommate: 1, pref_pets_ok: '0', hobbies: '["reading","music"]' }));
  assert.equal(p.budget_min, 500); assert.equal(p.has_pets, false); assert.equal(p.looking_for_roommate, true); assert.equal(p.pref_pets_ok, false);
  assert.deepEqual(p.hobbies, ['reading', 'music']);
});
test('reject reversed budgets and ages before a request', () => {
  assert.throws(() => toPayload({ ...valid(), budget_min: '900', budget_max: '500' }), /Budget minimum/);
  assert.throws(() => toPayload({ ...valid(), pref_age_min: '35', pref_age_max: '20' }), /Age minimum/);
});
test('reject out of range or non-integer values', () => {
  for (const [key, value] of [['rooms_needed', '0'], ['cleanliness_level', '6'], ['pref_age_min', '15'], ['rooms_needed', '1.5'], ['budget_max', 'Infinity']]) assert.throws(() => toPayload({ ...valid(), [key]: value }));
});
test('validate names, phone, dates, enums and hobbies', () => {
  for (const change of [{ first_name: 'A' }, { phone: 'hello there' }, { date_of_birth: '2025-02-30' }, { date_of_birth: '2999-01-01' }, { occupation: 'hacker' }, { hobbies: 'a'.repeat(41) }, { hobbies: Array(21).fill('a').join(',') }]) assert.throws(() => toPayload({ ...valid(), ...change }));
});
test('clear saved fields and trim hobbies without losing false preferences', () => {
  const p = toPayload({ ...valid(), bio: ' ', hobbies: ' reading, , music ', has_pets: 'false', pref_pets_ok: 'false' });
  assert.equal(p.bio, null); assert.equal(p.has_pets, false); assert.equal(p.pref_pets_ok, false); assert.deepEqual(p.hobbies, ['reading', 'music']);
  assert.deepEqual(hobbyList('bad json'), []);
});
