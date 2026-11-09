const db = require("../config/db");
const handleDbError = require("../utils/dbError");
const { getUserId } = require("../utils/authUser");

// Same visibility rule everywhere: not deleted, and publicly listed.
const VISIBLE = "p.deleted_at IS NULL AND p.listing_status IN ('available', 'unavailable')";

function parsePropertyId(value) {
  const id = Number(value);
  return Number.isSafeInteger(id) && id > 0 ? id : null;
}

// POST /api/favorites/:propertyId  (tenants)
exports.addFavorite = async (req, res) => {
  const userId = getUserId(req);
  if (!userId) {
    return res.status(401).json({ success: false, message: "Invalid authenticated user." });
  }
  const propertyId = parsePropertyId(req.params.propertyId);
  if (!propertyId) {
    return res.status(400).json({ success: false, message: "A valid property ID is required." });
  }

  try {
    const [properties] = await db.query(
      `SELECT p.property_id FROM properties p WHERE p.property_id = ? AND ${VISIBLE}`,
      [propertyId],
    );
    if (properties.length === 0) {
      return res.status(404).json({ success: false, message: "Property not found." });
    }

    try {
      await db.query("INSERT INTO favorites (user_id, property_id) VALUES (?, ?)", [userId, propertyId]);
    } catch (error) {
      if (error.code === "ER_DUP_ENTRY") {
        return res.status(200).json({ success: true, message: "Property is already in your favorites." });
      }
      throw error;
    }

    return res.status(201).json({
      success: true,
      message: "Property saved to favorites.",
      data: { propertyId },
    });
  } catch (error) {
    return handleDbError(error, res);
  }
};

// DELETE /api/favorites/:propertyId  (tenants)
exports.removeFavorite = async (req, res) => {
  const userId = getUserId(req);
  if (!userId) {
    return res.status(401).json({ success: false, message: "Invalid authenticated user." });
  }
  const propertyId = parsePropertyId(req.params.propertyId);
  if (!propertyId) {
    return res.status(400).json({ success: false, message: "A valid property ID is required." });
  }

  try {
    const [result] = await db.query("DELETE FROM favorites WHERE user_id = ? AND property_id = ?", [
      userId,
      propertyId,
    ]);
    if (result.affectedRows === 0) {
      return res.status(404).json({ success: false, message: "Property is not in your favorites." });
    }
    return res.status(200).json({ success: true, message: "Property removed from favorites." });
  } catch (error) {
    return handleDbError(error, res);
  }
};

// GET /api/favorites  (tenants)
// Same fields as GET /api/properties search, so the frontend can reuse the listing card.
exports.getFavorites = async (req, res) => {
  const userId = getUserId(req);
  if (!userId) {
    return res.status(401).json({ success: false, message: "Invalid authenticated user." });
  }

  try {
    const [rows] = await db.query(
      `SELECT
         p.property_id, p.title, p.description, p.property_type,
         p.address_line1, p.address_line2, p.city, p.state, p.zip_code,
         p.monthly_rent, p.security_deposit, p.total_rooms, p.available_rooms,
         p.bathrooms, p.furnished, p.amenities, p.available_from,
         p.lease_term_months, p.listing_status, p.created_at,
         f.created_at AS saved_at
       FROM favorites f
       INNER JOIN properties p ON p.property_id = f.property_id
       WHERE f.user_id = ? AND ${VISIBLE}
       ORDER BY f.created_at DESC, p.property_id DESC
       LIMIT 200`,
      [userId],
    );
    return res.status(200).json({ success: true, count: rows.length, data: rows });
  } catch (error) {
    return handleDbError(error, res);
  }
};

// GET /api/favorites/ids  (tenants)
// Only the saved property IDs, so listing cards can show a filled heart.
exports.getFavoriteIds = async (req, res) => {
  const userId = getUserId(req);
  if (!userId) {
    return res.status(401).json({ success: false, message: "Invalid authenticated user." });
  }

  try {
    const [rows] = await db.query("SELECT property_id FROM favorites WHERE user_id = ?", [userId]);
    return res.status(200).json({ success: true, data: rows.map((row) => row.property_id) });
  } catch (error) {
    return handleDbError(error, res);
  }
};
