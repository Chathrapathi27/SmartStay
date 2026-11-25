class AdminError extends Error {
  constructor(status, message) { super(message); this.status = status; }
}
function id(value, label = 'ID') {
  const text = String(value ?? '');
  if (!/^[1-9]\d*$/.test(text) || !Number.isSafeInteger(Number(text))) {
    throw new AdminError(400, `Invalid ${label}.`);
  }
  return Number(text);
}
function text(value, label, min, max) {
  if (typeof value !== 'string' || value.trim().length < min || value.trim().length > max) {
    throw new AdminError(400, `${label} must be ${min}-${max} characters.`);
  }
  return value.trim();
}
function choice(value, allowed, label) {
  if (!allowed.includes(value)) throw new AdminError(400, `Invalid ${label}.`);
  return value;
}
function filters(query, statuses = []) {
  const page = query.page === undefined ? 1 : id(query.page, 'page');
  if (page > 10000) throw new AdminError(400, 'Page is too large.');
  const q = query.q === undefined ? '' : text(query.q, 'Search', 0, 100);
  const status = query.status === undefined || query.status === '' ? '' : choice(query.status, statuses, 'status');
  return { page, q, status, offset: (page - 1) * 20 };
}
function report(body = {}) {
  const category = choice(body.category, ['listing', 'account', 'platform'], 'category');
  return {
    category,
    propertyId: category === 'listing' ? id(body.propertyId, 'property ID') : null,
    targetUserId: category === 'account' ? id(body.targetUserId, 'user ID') : null,
    subject: text(body.subject, 'Subject', 5, 150),
    description: text(body.description, 'Description', 10, 2000),
  };
}
module.exports = { AdminError, id, text, choice, filters, report };
