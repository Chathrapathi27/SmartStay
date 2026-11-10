const db = require("../config/db");
const handleDbError = require("../utils/dbError");
const { getUserId } = require("../utils/authUser");
const { ageFromDob, isCompatible, scoreMatch } = require("../utils/roommateScoring");

// Only opt-in, active tenant/owner profiles. Private fields never leave SQL.
exports.listRoommates = async (req, res) => {
  const userId = getUserId(req);
  if (!userId)
    return res
      .status(401)
      .json({ success: false, message: "Invalid authenticated user" });
  const city = req.query.city ?? "";
  const page = Number(req.query.page ?? 1);
  if (
    typeof city !== "string" ||
    city.trim().length > 100 ||
    !Number.isSafeInteger(page) ||
    page < 1 ||
    page > 100000
  ) {
    return res
      .status(400)
      .json({
        success: false,
        message: "Enter a city up to 100 characters and a valid page.",
      });
  }
  const conditions = [
    "u.account_status = 'active'",
    "u.role IN ('tenant', 'owner')",
    "p.looking_for_roommate = 1",
    "u.user_id <> ?",
  ];
  const params = [userId];
  if (city.trim()) {
    conditions.push("p.preferred_city = ?");
    params.push(city.trim());
  }
  try {
    // Fetch one extra row to provide pagination without a separate COUNT query.
    const [rows] = await db.query(
      `SELECT u.user_id, u.first_name, u.last_name,
      p.occupation, p.university, p.bio, p.preferred_city, p.preferred_area,
      p.cleanliness_level, p.sleep_schedule, p.study_work_schedule,
      p.smoking, p.drinking, p.has_pets, p.guests_frequency, p.hobbies
      FROM profiles p JOIN users u ON u.user_id = p.user_id
      WHERE ${conditions.join(" AND ")}
      ORDER BY p.updated_at DESC, u.user_id DESC LIMIT 13 OFFSET ?`,
      [...params, (page - 1) * 12],
    );
    return res.json({
      success: true,
      data: { items: rows.slice(0, 12), page, hasMore: rows.length > 12 },
    });
  } catch (err) {
    return handleDbError(err, res);
  }
};

// ---------------------------------------------------------------------------
// Ranked roommate matches
// ---------------------------------------------------------------------------
const MAX_CANDIDATES = 500;

// Columns the matcher needs. DATE columns are formatted in SQL so they stay 'YYYY-MM-DD'.
const MATCH_COLUMNS = `
  DATE_FORMAT(p.date_of_birth, '%Y-%m-%d') AS date_of_birth,
  p.gender, p.occupation, p.university, p.bio, p.profile_photo_url,
  p.budget_min, p.budget_max, p.preferred_city, p.preferred_area,
  DATE_FORMAT(p.move_in_date, '%Y-%m-%d') AS move_in_date,
  p.cleanliness_level, p.sleep_schedule, p.study_work_schedule, p.smoking, p.drinking,
  p.has_pets, p.guests_frequency, p.hobbies, p.looking_for_roommate,
  p.pref_roommate_gender, p.pref_age_min, p.pref_age_max, p.pref_min_cleanliness,
  p.pref_smoking_ok, p.pref_pets_ok`;

// GET /api/profile/roommates/matches?limit=20&min_score=0  (tenants)
// Compatible opt-in tenants ranked by match score. Candidates are tenants only because
// roommate conversations can only be started between tenants (messageController).
exports.getRoommateMatches = async (req, res) => {
  const userId = getUserId(req);
  if (!userId) {
    return res.status(401).json({ success: false, message: "Invalid authenticated user." });
  }
  if (req.user.role !== "tenant") {
    return res.status(403).json({ success: false, message: "Only tenants can view roommate matches." });
  }

  const limit = Math.min(Math.max(Number.parseInt(req.query.limit, 10) || 20, 1), 50);
  const minScore = Math.min(Math.max(Number.parseInt(req.query.min_score, 10) || 0, 0), 100);

  try {
    const [meRows] = await db.query(
      `SELECT u.user_id, p.user_id AS profile_user_id, ${MATCH_COLUMNS}
       FROM users u
       LEFT JOIN profiles p ON p.user_id = u.user_id
       WHERE u.user_id = ? AND u.account_status = 'active'`,
      [userId],
    );
    const me = meRows[0];

    if (!me) {
      return res.status(404).json({ success: false, message: "Account not found." });
    }
    if (me.profile_user_id === null) {
      return res.status(400).json({ success: false, message: "Complete your profile before looking for roommates." });
    }
    if (!me.looking_for_roommate) {
      return res.status(400).json({
        success: false,
        message: "Turn on looking_for_roommate in your profile to see matches.",
      });
    }

    // Narrow in SQL (uses idx_profiles_match), then apply the detailed rules in code.
    const params = [userId];
    let cityFilter = "";
    if (me.preferred_city) {
      cityFilter = "AND p.preferred_city = ?";
      params.push(me.preferred_city);
    }
    params.push(MAX_CANDIDATES);

    const [candidates] = await db.query(
      `SELECT u.user_id, u.first_name, u.last_name, ${MATCH_COLUMNS}
       FROM profiles p
       INNER JOIN users u ON u.user_id = p.user_id
       WHERE p.looking_for_roommate = 1
         AND u.account_status = 'active'
         AND u.role = 'tenant'
         AND u.user_id <> ?
         ${cityFilter}
       ORDER BY p.updated_at DESC
       LIMIT ?`,
      params,
    );

    const today = new Date();
    const matches = [];
    for (const candidate of candidates) {
      if (!isCompatible(me, candidate, today)) continue;
      const { score, reasons, sharedHobbies } = scoreMatch(me, candidate, today);
      if (score < minScore) continue;
      matches.push({
        user_id: candidate.user_id,
        first_name: candidate.first_name,
        last_name: candidate.last_name,
        age: ageFromDob(candidate.date_of_birth, today),
        gender: candidate.gender,
        occupation: candidate.occupation,
        university: candidate.university,
        bio: candidate.bio,
        profile_photo_url: candidate.profile_photo_url,
        preferred_city: candidate.preferred_city,
        preferred_area: candidate.preferred_area,
        hobbies: candidate.hobbies,
        shared_hobbies: sharedHobbies,
        match_score: score,
        match_reasons: reasons,
      });
    }

    matches.sort((a, b) => b.match_score - a.match_score || a.user_id - b.user_id);
    const items = matches.slice(0, limit);

    return res.status(200).json({
      success: true,
      data: { items, count: items.length, considered: candidates.length },
    });
  } catch (err) {
    return handleDbError(err, res);
  }
};
