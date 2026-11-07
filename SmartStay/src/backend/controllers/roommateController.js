const db = require("../config/db");
const handleDbError = require("../utils/dbError");
const { getUserId } = require("../utils/authUser");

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
