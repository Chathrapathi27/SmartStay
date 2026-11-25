const db = require('../config/db');
const { AdminError, id, text, choice, filters, report } = require('../utils/adminValidation');
const USER_STATUSES = ['active', 'suspended', 'deleted'];
const LISTING_STATUSES = ['draft', 'available', 'unavailable', 'removed_by_admin', 'deleted'];
const REPORT_STATUSES = ['open', 'investigating', 'resolved', 'dismissed'];
const USER_FIELDS = 'user_id, first_name, last_name, email, role, account_status, created_at, last_login_at';
const safe = handler => async (req, res, next) => {
  try { await handler(req, res); }
  catch (error) {
    if (error instanceof AdminError) return res.status(error.status).json({ success: false, message: error.message });
    if (['ER_NO_SUCH_TABLE', 'ER_BAD_FIELD_ERROR'].includes(error.code)) {
      console.error('Admin migration required:', error.message);
      return res.status(503).json({ success: false, message: 'The administration database is not ready. Apply the Phase 3 migration.' });
    }
    next(error);
  }
};
function page(res, rows, number) {
  res.json({ success: true, data: { items: rows.slice(0, 20), page: number, hasMore: rows.length > 20 } });
}
async function transaction(work) {
  const conn = await db.getConnection();
  try {
    await conn.beginTransaction();
    const data = await work(conn);
    await conn.commit();
    return data;
  } catch (error) { await conn.rollback(); throw error; }
  finally { conn.release(); }
}
async function audit(conn, req, action, target, oldStatus, newStatus, reason) {
  await conn.query(`INSERT INTO admin_audit_log
    (actor_id, action, target_id, previous_status, new_status, reason) VALUES (?, ?, ?, ?, ?, ?)`,
  [req.user.userId, action, target, oldStatus, newStatus, reason]);
}
exports.overview = safe(async (req, res) => {
  const started = Date.now();
  const [rows] = await db.query(`SELECT
    (SELECT COUNT(*) FROM users) AS total_users,
    (SELECT COUNT(*) FROM users WHERE account_status = 'active') AS active_users,
    (SELECT COUNT(*) FROM users WHERE account_status = 'suspended') AS suspended_users,
    (SELECT COUNT(*) FROM users WHERE last_login_at >= NOW() - INTERVAL 7 DAY) AS recent_logins,
    (SELECT COUNT(*) FROM properties WHERE listing_status <> 'deleted') AS total_listings,
    (SELECT COUNT(*) FROM properties WHERE listing_status = 'available') AS available_listings,
    (SELECT COUNT(*) FROM properties WHERE listing_status = 'removed_by_admin') AS removed_listings,
    (SELECT COUNT(*) FROM issue_reports WHERE status IN ('open','investigating')) AS pending_reports,
    (SELECT COUNT(*) FROM messages) AS total_messages,
    (SELECT COUNT(*) FROM conversations) AS total_conversations,
    (SELECT MAX(created_at) FROM admin_audit_log) AS last_moderation_at`);
  res.json({ success: true, data: { ...rows[0], database: 'connected', database_ms: Date.now() - started,
    uptime_seconds: Math.floor(process.uptime()), checked_at: new Date().toISOString() } });
});
exports.users = safe(async (req, res) => {
  const f = filters(req.query, USER_STATUSES), params = [], where = ['1=1'];
  if (f.status) { where.push('account_status = ?'); params.push(f.status); }
  if (f.q) { where.push("(CONCAT(first_name, ' ', last_name) LIKE ? OR email LIKE ?)"); params.push(`%${f.q}%`, `%${f.q}%`); }
  const [rows] = await db.query(`SELECT ${USER_FIELDS} FROM users WHERE ${where.join(' AND ')} ORDER BY user_id DESC LIMIT 21 OFFSET ?`, [...params, f.offset]);
  page(res, rows, f.page);
});
exports.user = safe(async (req, res) => {
  const userId = id(req.params.id);
  const [rows] = await db.query(`SELECT ${USER_FIELDS},
    (SELECT COUNT(*) FROM properties WHERE owner_id = u.user_id) AS listings,
    (SELECT COUNT(*) FROM messages WHERE sender_id = u.user_id) AS messages_sent,
    (SELECT COUNT(*) FROM favorites WHERE user_id = u.user_id) AS favorites,
    (SELECT COUNT(*) FROM issue_reports WHERE reporter_id = u.user_id) AS reports_submitted
    FROM users u WHERE user_id = ?`, [userId]);
  if (!rows[0]) throw new AdminError(404, 'User not found.');
  res.json({ success: true, data: rows[0] });
});
exports.userStatus = safe(async (req, res) => {
  const userId = id(req.params.id), body = req.body || {};
  const status = choice(body.status, ['active', 'suspended'], 'account status');
  const expected = choice(body.expectedStatus, USER_STATUSES, 'previous status');
  const reason = text(body.reason, 'Reason', 5, 2000);
  const data = await transaction(async conn => {
    const [rows] = await conn.query('SELECT user_id, role, account_status FROM users WHERE user_id = ? FOR UPDATE', [userId]);
    const current = rows[0];
    if (!current) throw new AdminError(404, 'User not found.');
    if (String(userId) === String(req.user.userId) || current.role === 'admin') throw new AdminError(403, 'Administrator accounts cannot be suspended here.');
    if (current.account_status === 'deleted') throw new AdminError(409, 'Deleted accounts cannot be reactivated.');
    if (current.account_status !== expected || current.account_status === status) throw new AdminError(409, 'The account status changed. Refresh before trying again.');
    await conn.query('UPDATE users SET account_status = ? WHERE user_id = ?', [status, userId]);
    await audit(conn, req, 'user_status', userId, current.account_status, status, reason);
    return { user_id: userId, account_status: status };
  });
  res.json({ success: true, data });
});
exports.listings = safe(async (req, res) => {
  const f = filters(req.query, LISTING_STATUSES), params = [], where = ['1=1'];
  if (f.status) { where.push('p.listing_status = ?'); params.push(f.status); }
  if (f.q) { where.push('(p.title LIKE ? OR p.city LIKE ?)'); params.push(`%${f.q}%`, `%${f.q}%`); }
  const [rows] = await db.query(`SELECT p.property_id, p.title, p.city, p.monthly_rent, p.listing_status,
    p.owner_id, p.updated_at, CONCAT(u.first_name, ' ', u.last_name) AS owner_name
    FROM properties p JOIN users u ON u.user_id = p.owner_id WHERE ${where.join(' AND ')}
    ORDER BY p.property_id DESC LIMIT 21 OFFSET ?`, [...params, f.offset]);
  page(res, rows, f.page);
});
exports.listing = safe(async (req, res) => {
  const [rows] = await db.query(`SELECT p.*, CONCAT(u.first_name, ' ', u.last_name) AS owner_name,
    u.email AS owner_email FROM properties p JOIN users u ON u.user_id = p.owner_id WHERE p.property_id = ?`, [id(req.params.id)]);
  if (!rows[0]) throw new AdminError(404, 'Listing not found.');
  const [media] = await db.query(`SELECT media_id, file_name, media_type, mime_type, file_size FROM property_media WHERE property_id = ? ORDER BY display_order, media_id`, [rows[0].property_id]);
  res.json({ success: true, data: { ...rows[0], media } });
});
exports.listingStatus = safe(async (req, res) => {
  const propertyId = id(req.params.id), body = req.body || {};
  const status = choice(body.status, ['removed_by_admin', 'draft'], 'listing status');
  const expected = choice(body.expectedStatus, LISTING_STATUSES, 'previous status');
  const reason = text(body.reason, 'Reason', 5, 2000);
  const data = await transaction(async conn => {
    const [rows] = await conn.query('SELECT listing_status FROM properties WHERE property_id = ? FOR UPDATE', [propertyId]);
    if (!rows[0]) throw new AdminError(404, 'Listing not found.');
    const old = rows[0].listing_status;
    if (old !== expected || old === 'deleted' || old === status || (status === 'draft' && old !== 'removed_by_admin')) {
      throw new AdminError(409, 'The listing status changed or this transition is not allowed. Refresh before trying again.');
    }
    await conn.query('UPDATE properties SET listing_status = ? WHERE property_id = ?', [status, propertyId]);
    await audit(conn, req, 'listing_status', propertyId, old, status, reason);
    return { property_id: propertyId, listing_status: status };
  });
  res.json({ success: true, data });
});
exports.reports = safe(async (req, res) => {
  const f = filters(req.query, REPORT_STATUSES), params = [], where = ['1=1'];
  if (f.status) { where.push('r.status = ?'); params.push(f.status); }
  if (f.q) { where.push('(r.subject LIKE ? OR r.description LIKE ?)'); params.push(`%${f.q}%`, `%${f.q}%`); }
  const [rows] = await db.query(`SELECT r.*, CONCAT(u.first_name, ' ', u.last_name) AS reporter_name,
    p.title AS property_title, CONCAT(t.first_name, ' ', t.last_name) AS target_user_name
    FROM issue_reports r JOIN users u ON r.reporter_id = u.user_id
    LEFT JOIN properties p ON p.property_id = r.property_id LEFT JOIN users t ON t.user_id = r.target_user_id
    WHERE ${where.join(' AND ')} ORDER BY r.report_id DESC LIMIT 21 OFFSET ?`, [...params, f.offset]);
  page(res, rows, f.page);
});
exports.reportStatus = safe(async (req, res) => {
  const reportId = id(req.params.id), body = req.body || {};
  const status = choice(body.status, REPORT_STATUSES, 'report status');
  const expected = choice(body.expectedStatus, REPORT_STATUSES, 'previous status');
  const resolution = text(body.resolution, 'Investigation note', 5, 2000);
  const data = await transaction(async conn => {
    const [rows] = await conn.query('SELECT status FROM issue_reports WHERE report_id = ? FOR UPDATE', [reportId]);
    if (!rows[0]) throw new AdminError(404, 'Report not found.');
    if (rows[0].status !== expected || rows[0].status === status) throw new AdminError(409, 'The report status changed. Refresh before trying again.');
    await conn.query('UPDATE issue_reports SET status = ?, resolution = ?, reviewed_by = ? WHERE report_id = ?', [status, resolution, req.user.userId, reportId]);
    await audit(conn, req, 'report_status', reportId, rows[0].status, status, resolution);
    return { report_id: reportId, status };
  });
  res.json({ success: true, data });
});
// An observed activity feed, not a claim to retain every historic login or page view.
exports.activity = safe(async (req, res) => {
  const f = filters(req.query);
  const actor = req.query.userId === undefined || req.query.userId === '' ? null : id(req.query.userId, 'user ID');
  const [rows] = await db.query(`SELECT e.*, CONCAT(u.first_name, ' ', u.last_name) AS actor_name FROM (
    SELECT 'registration' AS event_type, user_id AS event_id, user_id AS actor_id, user_id AS target_id,
      'Account registered' AS summary, created_at AS occurred_at FROM users
    UNION ALL SELECT 'last_login', user_id, user_id, user_id, 'Most recent successful login', last_login_at FROM users WHERE last_login_at IS NOT NULL
    UNION ALL SELECT 'listing_created', property_id, owner_id, property_id, 'Housing listing created', created_at FROM properties
    UNION ALL SELECT 'message_sent', message_id, sender_id, conversation_id, 'Message sent (content private)', created_at FROM messages
    UNION ALL SELECT 'issue_reported', report_id, reporter_id, report_id, subject, created_at FROM issue_reports
    UNION ALL SELECT action, audit_id, actor_id, target_id, CONCAT(previous_status, ' → ', new_status, ': ', reason), created_at FROM admin_audit_log
    ) e JOIN users u ON u.user_id = e.actor_id WHERE (? IS NULL OR e.actor_id = ?)
    ORDER BY e.occurred_at DESC, e.event_type, e.event_id DESC LIMIT 21 OFFSET ?`, [actor, actor, f.offset]);
  page(res, rows, f.page);
});
exports.createReport = safe(async (req, res) => {
  const data = report(req.body);
  const result = await transaction(async conn => {
    // Serialize submissions by the same reporter so the hourly cap cannot race.
    const [recent] = await conn.query('SELECT user_id FROM users WHERE user_id = ? FOR UPDATE', [req.user.userId]);
    if (!recent[0]) throw new AdminError(401, 'Account no longer exists.');
    if (data.propertyId) {
      const [rows] = await conn.query("SELECT property_id FROM properties WHERE property_id = ? AND listing_status IN ('available','unavailable') FOR SHARE", [data.propertyId]);
      if (!rows[0]) throw new AdminError(404, 'Listing not found or no longer public.');
    }
    if (data.targetUserId) {
      const [rows] = await conn.query("SELECT user_id FROM users WHERE user_id = ? AND account_status = 'active' FOR SHARE", [data.targetUserId]);
      if (!rows[0]) throw new AdminError(404, 'User not found.');
    }
    const [counts] = await conn.query('SELECT COUNT(*) AS total FROM issue_reports WHERE reporter_id = ? AND created_at >= NOW() - INTERVAL 1 HOUR', [req.user.userId]);
    if (counts[0].total >= 10) throw new AdminError(429, 'You have submitted 10 reports this hour. Please try again later.');
    const [saved] = await conn.query(`INSERT INTO issue_reports
      (reporter_id, category, property_id, target_user_id, subject, description) VALUES (?, ?, ?, ?, ?, ?)`,
    [req.user.userId, data.category, data.propertyId, data.targetUserId, data.subject, data.description]);
    return { report_id: saved.insertId, status: 'open' };
  });
  res.status(201).json({ success: true, data: result });
});
exports.listingMedia = safe(async (req, res) => {
  const [rows] = await db.query('SELECT file_path, mime_type FROM property_media WHERE property_id = ? AND media_id = ?', [id(req.params.id), id(req.params.mediaId)]);
  if (!rows[0]) throw new AdminError(404, 'Media not found.');
  const path = require('path');
  const { uploadDirectory } = require('../config/mediaStorage');
  const file = rows[0].file_path;
  if (path.basename(file) !== file) throw new AdminError(404, 'Media not found.');
  res.type(rows[0].mime_type);
  res.sendFile(path.resolve(uploadDirectory, file), error => {
    if (error && !res.headersSent) res.status(404).json({ success: false, message: 'Media file is not available on this server.' });
  });
});
exports.myReports = safe(async (req, res) => {
  const f = filters(req.query);
  const [rows] = await db.query(`SELECT report_id, category, property_id, target_user_id, subject, description,
    status, resolution, created_at, updated_at FROM issue_reports WHERE reporter_id = ? ORDER BY report_id DESC LIMIT 21 OFFSET ?`, [req.user.userId, f.offset]);
  page(res, rows, f.page);
});
