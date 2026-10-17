
const pool = require("../config/db");


async function findByEmail(email) {
  const [rows] = await pool.execute(
    `SELECT
       user_id,
       email,
       password_hash,
       role,
       account_status,
       email_verified
     FROM users
     WHERE email = ?
     LIMIT 1`,
    [email]
  );

  return rows[0] || null;
}


async function findById(userId) {
  const [rows] = await pool.execute(
    `SELECT
       user_id,
       first_name,
       last_name,
       email,
       phone,
       role,
       account_status,
       email_verified,
       last_login_at,
       created_at,
       updated_at
     FROM users
     WHERE user_id = ?
     LIMIT 1`,
    [userId]
  );

  return rows[0] || null;
}

async function createUser({
  firstName,
  lastName,
  email,
  passwordHash,
  phone = null,
  role = "tenant",
}) {
  const [result] = await pool.execute(
    `INSERT INTO users
       (first_name, last_name, email, password_hash, phone, role)
     VALUES (?, ?, ?, ?, ?, ?)`,
    [firstName, lastName, email, passwordHash, phone, role]
  );

  return findById(result.insertId);
}

async function updateLastLogin(userId) {
  const [result] = await pool.execute(
    `UPDATE users
     SET last_login_at = CURRENT_TIMESTAMP
     WHERE user_id = ?`,
    [userId]
  );

  return result.affectedRows === 1;
}

module.exports = {
  findByEmail,
  findById,
  createUser,
  updateLastLogin,
};
