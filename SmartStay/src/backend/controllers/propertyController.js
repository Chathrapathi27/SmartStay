const pool = require("../config/db");

async function searchProperties(req, res, next) {
  try {
    const { location, minRent, maxRent, availability } = req.query;
    const conditions = ["p.deleted_at IS NULL"];
    const params = [];

    if (location !== undefined) {
      if (!location.trim()) {
        return res.status(400).json({
          success: false,
          message: "Location cannot be empty.",
        });
      }

      conditions.push(`(
        p.city LIKE ? OR
        p.state LIKE ? OR
        p.zip_code LIKE ? OR
        p.address_line1 LIKE ?
      )`);

      const term = `%${location.trim()}%`;
      params.push(term, term, term, term);
    }

    for (const [name, value] of [
      ["minRent", minRent],
      ["maxRent", maxRent],
    ]) {
      if (
        value !== undefined &&
        (value.trim() === "" ||
          !Number.isFinite(Number(value)) ||
          Number(value) < 0)
      ) {
        return res.status(400).json({
          success: false,
          message: `${name} must be a non-negative number.`,
        });
      }
    }

    if (
      minRent !== undefined &&
      maxRent !== undefined &&
      Number(minRent) > Number(maxRent)
    ) {
      return res.status(400).json({
        success: false,
        message: "minRent cannot be greater than maxRent.",
      });
    }

    if (minRent !== undefined) {
      conditions.push("p.monthly_rent >= ?");
      params.push(Number(minRent));
    }

    if (maxRent !== undefined) {
      conditions.push("p.monthly_rent <= ?");
      params.push(Number(maxRent));
    }

    if (availability !== undefined) {
      if (!["true", "false"].includes(availability)) {
        return res.status(400).json({
          success: false,
          message: "availability must be true or false.",
        });
      }

      if (availability === "true") {
        conditions.push(
          "p.listing_status = 'available' AND p.available_rooms > 0"
        );
      } else {
        conditions.push(
          "(p.listing_status = 'unavailable' OR p.available_rooms = 0)"
        );
      }
    } else {
      conditions.push("p.listing_status = 'available'");
      conditions.push("p.available_rooms > 0");
    }

    const sql = `
      SELECT
        p.property_id,
        p.title,
        p.description,
        p.property_type,
        p.address_line1,
        p.address_line2,
        p.city,
        p.state,
        p.zip_code,
        p.monthly_rent,
        p.security_deposit,
        p.total_rooms,
        p.available_rooms,
        p.bathrooms,
        p.furnished,
        p.amenities,
        p.available_from,
        p.lease_term_months,
        p.listing_status,
        p.created_at
      FROM properties p
      WHERE ${conditions.join(" AND ")}
      ORDER BY p.created_at DESC
    `;

    const [properties] = await pool.execute(sql, params);

    return res.status(200).json({
      success: true,
      count: properties.length,
      data: properties,
    });
  } catch (error) {
    next(error);
  }
}

module.exports = { searchProperties };
