const bcrypt = require("bcrypt");
const db = require("../config/db");
const handleDbError = require("../utils/dbError");
const { getUserId } = require("../utils/authUser");

// ---------- field rules (mirror the profiles / users tables) ----------
const USER_FIELDS = ["first_name", "last_name", "phone"];

const ENUMS = {
  gender: ["male", "female", "prefer_not_to_say"],
  occupation: ["student", "working_professional", "other"],
  sleep_schedule: ["early_bird", "night_owl", "flexible"],
  study_work_schedule: ["day", "evening", "night", "mixed"],
  smoking: ["non_smoker", "outside_only", "smoker"],
  drinking: ["never", "socially", "regularly"],
  guests_frequency: ["rarely", "sometimes", "often"],
  pref_roommate_gender: ["male", "female", "any"],
};
const STRING_MAX = {
  university: 150, bio: 1000, profile_photo_url: 500,
  preferred_city: 100, preferred_area: 150, pref_notes: 1000,
};
const DECIMALS = ["budget_min", "budget_max"];
const INT_RANGE = {
  rooms_needed: [1, 20], cleanliness_level: [1, 5], pref_min_cleanliness: [1, 5],
  pref_age_min: [16, 120], pref_age_max: [16, 120],
};
const BOOLS = ["has_pets", "looking_for_roommate", "pref_smoking_ok", "pref_pets_ok"];
const DATES = ["date_of_birth", "move_in_date"];
const NOT_NULL = new Set(["looking_for_roommate", "pref_roommate_gender"]);

const PROFILE_KEYS = new Set([
  ...Object.keys(ENUMS), ...Object.keys(STRING_MAX), ...DECIMALS,
  ...Object.keys(INT_RANGE), ...BOOLS, ...DATES, "hobbies",
]);

const validDate = (s) => typeof s === "string" && /^\d{4}-\d{2}-\d{2}$/.test(s) && !isNaN(new Date(s).getTime());

// Returns { updates } or { error }.
function validateProfile(body) {
  const updates = {};
  for (const [key, val] of Object.entries(body)) {
    if (!PROFILE_KEYS.has(key)) continue;

    if (val === null || val === "") {
      if (NOT_NULL.has(key)) return { error: `${key} cannot be empty` };
      updates[key] = null;
      continue;
    }

    if (ENUMS[key]) {
      if (!ENUMS[key].includes(val)) return { error: `${key} must be one of: ${ENUMS[key].join(", ")}` };
      updates[key] = val;
    } else if (STRING_MAX[key]) {
      if (typeof val !== "string" || val.trim().length > STRING_MAX[key]) {
        return { error: `${key} must be text up to ${STRING_MAX[key]} characters` };
      }
      updates[key] = val.trim();
    } else if (DECIMALS.includes(key)) {
      const n = Number(val);
      if (!Number.isFinite(n) || n < 0 || n > 99999999.99) return { error: `${key} must be a non-negative number` };
      updates[key] = n;
    } else if (INT_RANGE[key]) {
      const [min, max] = INT_RANGE[key];
      const n = Number(val);
      if (!Number.isInteger(n) || n < min || n > max) return { error: `${key} must be a whole number from ${min} to ${max}` };
      updates[key] = n;
    } else if (BOOLS.includes(key)) {
      if (typeof val !== "boolean") return { error: `${key} must be true or false` };
      updates[key] = val ? 1 : 0;
    } else if (DATES.includes(key)) {
      if (!validDate(val)) return { error: `${key} must be a valid date (YYYY-MM-DD)` };
      if (key === "date_of_birth" && new Date(val) >= new Date()) return { error: "date_of_birth must be in the past" };
      updates[key] = val;
    } else if (key === "hobbies") {
      // The hobbies index is CHAR(40), so each item is capped at 40 characters.
      if (!Array.isArray(val) || val.length > 20 || val.some((h) => typeof h !== "string" || !h.trim() || h.length > 40)) {
        return { error: "hobbies must be an array of up to 20 non-empty strings (max 40 characters each)" };
      }
      updates[key] = JSON.stringify(val.map((h) => h.trim()));
    }
  }
  return { updates };
}

function validateUserFields(body) {
  const updates = {};
  // Accept camelCase (firstName, like /api/auth/register) or snake_case.
  const src = {
    first_name: body.first_name ?? body.firstName,
    last_name: body.last_name ?? body.lastName,
    phone: body.phone,
  };
  for (const key of USER_FIELDS) {
    if (src[key] === undefined) continue;
    const val = src[key];
    if (key === "phone") {
      if (val !== null && !/^[0-9+() -]{7,20}$/.test(val)) return { error: "Invalid phone number" };
      updates.phone = val;
    } else {
      if (typeof val !== "string" || val.trim().length < 2 || val.trim().length > 120) {
        return { error: `${key} must be 2-120 characters` };
      }
      updates[key] = val.trim();
    }
  }
  return { updates };
}

// ---------- queries ----------
// p.* first, then u.* fields, so users.user_id wins even when no profile row exists yet.
const fetchMyProfile = async (userId) => {
  // DATE columns are formatted in SQL so they stay 'YYYY-MM-DD' (no timezone shifts).
  const [rows] = await db.query(
    `SELECT u.user_id, u.first_name, u.last_name, u.email, u.phone, u.role,
            u.email_verified, u.created_at AS account_created_at,
            DATE_FORMAT(p.date_of_birth, '%Y-%m-%d') AS date_of_birth,
            p.gender, p.occupation, p.university, p.bio, p.profile_photo_url,
            p.budget_min, p.budget_max, p.preferred_city, p.preferred_area,
            DATE_FORMAT(p.move_in_date, '%Y-%m-%d') AS move_in_date,
            p.rooms_needed, p.cleanliness_level, p.sleep_schedule, p.study_work_schedule,
            p.smoking, p.drinking, p.has_pets, p.guests_frequency, p.hobbies,
            p.looking_for_roommate, p.pref_roommate_gender, p.pref_age_min, p.pref_age_max,
            p.pref_min_cleanliness, p.pref_smoking_ok, p.pref_pets_ok, p.pref_notes,
            p.updated_at AS profile_updated_at
       FROM users u
       LEFT JOIN profiles p ON p.user_id = u.user_id
      WHERE u.user_id = ? AND u.account_status <> 'deleted'`,
    [userId]
  );
  return rows[0] || null;
};

// GET /api/profile/me
exports.getMyProfile = async (req, res) => {
  try {
    const data = await fetchMyProfile(getUserId(req));
    if (!data) return res.status(404).json({ success: false, message: "Profile not found" });
    res.status(200).json({ success: true, data });
  } catch (err) {
    handleDbError(err, res);
  }
};

// PUT /api/profile/me
// Body can mix users fields (first_name, last_name, phone) and profiles fields.
// Only fields that are sent are changed; the profile row is created on first save.
exports.updateMyProfile = async (req, res) => {
  const userCheck = validateUserFields(req.body);
  if (userCheck.error) return res.status(400).json({ success: false, message: userCheck.error });
  const profileCheck = validateProfile(req.body);
  if (profileCheck.error) return res.status(400).json({ success: false, message: profileCheck.error });

  const userCols = Object.keys(userCheck.updates);
  const profCols = Object.keys(profileCheck.updates);
  if (userCols.length === 0 && profCols.length === 0) {
    return res.status(400).json({ success: false, message: "No valid fields to update" });
  }

  const conn = await db.getConnection();
  try {
    await conn.beginTransaction();

    if (userCols.length) {
      await conn.query(
        `UPDATE users SET ${userCols.map((c) => `${c} = ?`).join(", ")} WHERE user_id = ?`,
        [...Object.values(userCheck.updates), getUserId(req)]
      );
    }

    if (profCols.length) {
      await conn.query(
        `INSERT INTO profiles (user_id, ${profCols.join(", ")})
         VALUES (?, ${profCols.map(() => "?").join(", ")}) AS new_row
         ON DUPLICATE KEY UPDATE ${profCols.map((c) => `${c} = new_row.${c}`).join(", ")}`,
        [getUserId(req), ...Object.values(profileCheck.updates)]
      );
    }

    await conn.commit();
    const data = await fetchMyProfile(getUserId(req));
    res.status(200).json({ success: true, message: "Profile updated", data });
  } catch (err) {
    await conn.rollback();
    handleDbError(err, res);
  } finally {
    conn.release();
  }
};

// GET /api/profile/:id  (public: no email, phone, birth date or budget)
exports.getProfileById = async (req, res) => {
  try {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id < 1) {
      return res.status(400).json({ success: false, message: "Invalid user id" });
    }
    const [rows] = await db.query(
      `SELECT u.user_id, u.first_name, u.last_name, u.role,
              p.gender, p.occupation, p.university, p.bio, p.profile_photo_url,
              TIMESTAMPDIFF(YEAR, p.date_of_birth, CURDATE()) AS age,
              p.preferred_city, p.preferred_area,
              p.cleanliness_level, p.sleep_schedule, p.study_work_schedule,
              p.smoking, p.drinking, p.has_pets, p.guests_frequency, p.hobbies,
              p.looking_for_roommate
         FROM users u
         LEFT JOIN profiles p ON p.user_id = u.user_id
        WHERE u.user_id = ? AND u.account_status = 'active'`,
      [id]
    );
    if (rows.length === 0) return res.status(404).json({ success: false, message: "Profile not found" });
    res.status(200).json({ success: true, data: rows[0] });
  } catch (err) {
    handleDbError(err, res);
  }
};

// PUT /api/profile/change-password
exports.changePassword = async (req, res) => {
  try {
    const { currentPassword, newPassword } = req.body;
    if (!currentPassword || !newPassword) {
      return res.status(400).json({ success: false, message: "Both passwords are required" });
    }
    if (newPassword.length < 8) {
      return res.status(400).json({ success: false, message: "New password must be at least 8 characters" });
    }

    const [rows] = await db.query(
      "SELECT password_hash FROM users WHERE user_id = ? AND account_status = 'active'",
      [getUserId(req)]
    );
    if (rows.length === 0) return res.status(404).json({ success: false, message: "User not found" });

    if (!(await bcrypt.compare(currentPassword, rows[0].password_hash))) {
      return res.status(400).json({ success: false, message: "Current password is incorrect" });
    }

    const hash = await bcrypt.hash(newPassword, 10);
    await db.query("UPDATE users SET password_hash = ? WHERE user_id = ?", [hash, getUserId(req)]);
    res.status(200).json({ success: true, message: "Password changed" });
  } catch (err) {
    handleDbError(err, res);
  }
};

// DELETE /api/profile/me   body: { password }
// Soft delete: the account is marked 'deleted' and its listings are taken down.
// (A hard delete is blocked anyway: properties.owner_id is ON DELETE RESTRICT.)
exports.deleteMyProfile = async (req, res) => {
  const conn = await db.getConnection();
  try {
    const { password } = req.body || {};
    if (!password) return res.status(400).json({ success: false, message: "Password is required to delete your account" });

    const [rows] = await conn.query(
      "SELECT password_hash FROM users WHERE user_id = ? AND account_status <> 'deleted'",
      [getUserId(req)]
    );
    if (rows.length === 0) return res.status(404).json({ success: false, message: "User not found" });
    if (!(await bcrypt.compare(password, rows[0].password_hash))) {
      return res.status(400).json({ success: false, message: "Password is incorrect" });
    }

    await conn.beginTransaction();
    // listing_status = 'deleted' and deleted_at must be set together (CHECK chk_prop_deleted)
    await conn.query(
      "UPDATE properties SET listing_status = 'deleted', deleted_at = NOW() WHERE owner_id = ? AND listing_status <> 'deleted'",
      [getUserId(req)]
    );
    await conn.query("UPDATE users SET account_status = 'deleted' WHERE user_id = ?", [getUserId(req)]);
    await conn.commit();

    res.status(200).json({ success: true, message: "Account deleted" });
  } catch (err) {
    await conn.rollback();
    handleDbError(err, res);
  } finally {
    conn.release();
  }
};
