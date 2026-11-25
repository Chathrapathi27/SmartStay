const db = require("../config/db");
const handleDbError = require("../utils/dbError");
const { getUserId, getUserRole } = require("../utils/authUser");

// Availability lives on the properties table:
//   available_rooms, available_from, lease_term_months, listing_status
const OWNER_STATUSES = ["draft", "available", "unavailable"];
const ADMIN_STATUSES = OWNER_STATUSES; // Moderation uses the audited /api/admin endpoints.

const validDate = (s) => {
  if (typeof s !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(s)) {
    return false;
  }

  const date = new Date(`${s}T00:00:00.000Z`);

  return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === s;
};

const parseId = (v) => {
  const n = Number(v);
  return Number.isInteger(n) && n > 0 ? n : null;
};

// GET /api/properties/:propertyId/availability   (public)
// Drafts, admin-removed and deleted listings are hidden.
exports.getPropertyAvailability = async (req, res) => {
  try {
    const id = parseId(req.params.propertyId);
    if (!id)
      return res
        .status(400)
        .json({ success: false, message: "Invalid property id" });

    const [rows] = await db.query(
      `SELECT property_id, title, monthly_rent, total_rooms, available_rooms,
              DATE_FORMAT(available_from, '%Y-%m-%d') AS available_from, lease_term_months, listing_status
         FROM properties
        WHERE property_id = ? AND listing_status IN ('available', 'unavailable')`,
      [id],
    );
    if (rows.length === 0)
      return res
        .status(404)
        .json({ success: false, message: "Property not found" });
    res.status(200).json({ success: true, data: rows[0] });
  } catch (err) {
    handleDbError(err, res);
  }
};

// PUT /api/properties/:propertyId/availability   (owner of the property, or admin)
// Body (all optional): { available_rooms, available_from, lease_term_months, listing_status }
exports.updateAvailability = async (req, res) => {
  try {
    const id = parseId(req.params.propertyId);
    if (!id)
      return res
        .status(400)
        .json({ success: false, message: "Invalid property id" });

    const [rows] = await db.query(
      `SELECT property_id, owner_id, total_rooms, available_rooms,
              DATE_FORMAT(available_from, '%Y-%m-%d') AS available_from,
              lease_term_months, listing_status
         FROM properties
        WHERE property_id = ? AND listing_status <> 'deleted'`,
      [id],
    );
    if (rows.length === 0)
      return res
        .status(404)
        .json({ success: false, message: "Property not found" });
    const current = rows[0];

    const isAdmin = getUserRole(req) === "admin";
    if (Number(current.owner_id) !== getUserId(req) && !isAdmin) {
      return res
        .status(403)
        .json({ success: false, message: "You do not own this property" });
    }
    if (current.listing_status === "removed_by_admin") {
      return res
        .status(403)
        .json({
          success: false,
          message: "This listing was removed by an administrator",
        });
    }

    const body = req.body || {};
    let available_rooms = current.available_rooms;
    let available_from = current.available_from;
    let lease_term_months = current.lease_term_months;
    let listing_status = current.listing_status;

    if (body.available_rooms !== undefined) {
      const n = Number(body.available_rooms);
      if (!Number.isInteger(n) || n < 0 || n > current.total_rooms) {
        return res
          .status(400)
          .json({
            success: false,
            message: `available_rooms must be a whole number from 0 to ${current.total_rooms}`,
          });
      }
      available_rooms = n;
    }

    if (body.available_from !== undefined) {
      if (body.available_from !== null && !validDate(body.available_from)) {
        return res
          .status(400)
          .json({
            success: false,
            message: "available_from must be YYYY-MM-DD or null",
          });
      }
      available_from = body.available_from;
    }

    if (body.lease_term_months !== undefined) {
      const n = Number(body.lease_term_months);
      if (
        body.lease_term_months !== null &&
        (!Number.isInteger(n) || n < 1 || n > 255)
      ) {
        return res
          .status(400)
          .json({
            success: false,
            message:
              "lease_term_months must be a whole number from 1 to 255 or null",
          });
      }
      lease_term_months = body.lease_term_months === null ? null : n;
    }

    if (body.listing_status !== undefined) {
      const allowed = isAdmin ? ADMIN_STATUSES : OWNER_STATUSES;
      if (!allowed.includes(body.listing_status)) {
        return res
          .status(400)
          .json({
            success: false,
            message: `listing_status must be one of: ${allowed.join(", ")}`,
          });
      }
      listing_status = body.listing_status;
    } else if (listing_status === "available" && available_rooms === 0) {
      // Last room filled: stop showing the listing as available.
      listing_status = "unavailable";
    }

    // Mirrors CHECK chk_prop_available_has_room
    if (listing_status === "available" && available_rooms === 0) {
      return res
        .status(400)
        .json({
          success: false,
          message: "A listing cannot be 'available' with 0 available rooms",
        });
    }

    const [updated] = await db.query(
      `UPDATE properties
          SET available_rooms = ?, available_from = ?, lease_term_months = ?, listing_status = ?
        WHERE property_id = ? AND listing_status NOT IN ('deleted', 'removed_by_admin')`,
      [available_rooms, available_from, lease_term_months, listing_status, id],
    );

    if (!updated.affectedRows) return res.status(409).json({ success: false, message: "The listing is no longer editable. Refresh and try again." });

    res.status(200).json({
      success: true,
      message: "Availability updated",
      data: {
        property_id: id,
        total_rooms: current.total_rooms,
        available_rooms,
        available_from,
        lease_term_months,
        listing_status,
      },
    });
  } catch (err) {
    handleDbError(err, res);
  }
};

// GET /api/availability/my   (owner/admin: own listings and their availability)
exports.getMyListingsAvailability = async (req, res) => {
  try {
    const isAdmin = getUserRole(req) === "admin";

    const query = `
      SELECT property_id, title, city, monthly_rent, total_rooms, available_rooms,
             DATE_FORMAT(available_from, '%Y-%m-%d') AS available_from,
             lease_term_months, listing_status
      FROM properties
      WHERE ${isAdmin ? "listing_status <> 'deleted'" : "owner_id = ? AND listing_status <> 'deleted'"}
      ORDER BY updated_at DESC
    `;
    const [rows] = await db.query(query, isAdmin ? [] : [getUserId(req)]);
    res.status(200).json({ success: true, count: rows.length, data: rows });
  } catch (err) {
    handleDbError(err, res);
  }
};

// GET /api/availability/search   (public)
// Query: city, min_rent, max_rent, min_rooms (default 1), available_by (YYYY-MM-DD), page, limit
// Returns only listings with listing_status = 'available'.
exports.searchAvailable = async (req, res) => {
  try {
    const { city, min_rent, max_rent, min_rooms, available_by } = req.query;
    const page = Math.max(parseInt(req.query.page, 10) || 1, 1);
    const limit = Math.min(
      Math.max(parseInt(req.query.limit, 10) || 20, 1),
      50,
    );

    const where = ["listing_status = 'available'", "available_rooms >= ?"];
    const params = [];

    const rooms = min_rooms === undefined ? 1 : Number(min_rooms);
    if (!Number.isInteger(rooms) || rooms < 1) {
      return res
        .status(400)
        .json({
          success: false,
          message: "min_rooms must be a whole number of at least 1",
        });
    }
    params.push(rooms);

    if (city) {
      where.push("city = ?");
      params.push(city);
    }
    if (min_rent !== undefined) {
      const min = Number(min_rent);

      if (!Number.isFinite(min) || min < 0) {
        return res.status(400).json({
          success: false,
          message: "min_rent must be a non-negative number",
        });
      }

      where.push("monthly_rent >= ?");
      params.push(min);
    }

    if (max_rent !== undefined) {
      const max = Number(max_rent);

      if (!Number.isFinite(max) || max < 0) {
        return res.status(400).json({
          success: false,
          message: "max_rent must be a non-negative number",
        });
      }

      where.push("monthly_rent <= ?");
      params.push(max);
    }

    if (
      min_rent !== undefined &&
      max_rent !== undefined &&
      Number(min_rent) > Number(max_rent)
    ) {
      return res.status(400).json({
        success: false,
        message: "min_rent cannot be greater than max_rent",
      });
    }
    if (available_by !== undefined) {
      if (!validDate(available_by))
        return res
          .status(400)
          .json({ success: false, message: "available_by must be YYYY-MM-DD" });
      // listings with no date set are treated as available now
      where.push("(available_from IS NULL OR available_from <= ?)");
      params.push(available_by);
    }

    const [rows] = await db.query(
      `SELECT property_id, title, property_type, city, state, monthly_rent,
              total_rooms, available_rooms, DATE_FORMAT(available_from, '%Y-%m-%d') AS available_from, lease_term_months
         FROM properties
        WHERE ${where.join(" AND ")}
        ORDER BY available_from IS NULL DESC, available_from ASC, monthly_rent ASC
        LIMIT ? OFFSET ?`,
      [...params, limit, (page - 1) * limit],
    );

    res
      .status(200)
      .json({ success: true, page, limit, count: rows.length, data: rows });
  } catch (err) {
    handleDbError(err, res);
  }
};
