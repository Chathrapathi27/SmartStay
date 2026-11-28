const pool = require("../config/db");

async function searchProperties(req, res, next) {
  try {
    const { location, minRent, maxRent, availability } = req.query;
    const conditions = ["p.deleted_at IS NULL", "p.listing_status IN ('available', 'unavailable')"];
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
          "p.listing_status = 'available' AND p.available_rooms > 0",
        );
      } else {
        conditions.push(
          "(p.listing_status = 'unavailable' OR p.available_rooms = 0)",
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

    if (properties.length > 0) {
      const propertyIds = properties.map((property) => property.property_id);
      const placeholders = propertyIds.map(() => "?").join(",");

      const [mediaRows] = await pool.execute(
        `SELECT
           pm.media_id AS id,
           pm.property_id AS propertyId,
           pm.file_name AS name,
           pm.file_path AS fileName,
           pm.media_type AS mediaType,
           pm.mime_type AS type,
           pm.file_size AS size,
           pm.display_order AS displayOrder
         FROM property_media pm
         INNER JOIN properties p
           ON p.property_id = pm.property_id
         WHERE pm.property_id IN (${placeholders})
           AND p.deleted_at IS NULL
           AND p.listing_status = 'available'
           AND p.available_rooms > 0
         ORDER BY pm.display_order ASC, pm.media_id ASC`,
        propertyIds,
      );

      const mediaByProperty = new Map();

      for (const item of mediaRows) {
        const propertyId = String(item.propertyId);

        if (!mediaByProperty.has(propertyId)) {
          mediaByProperty.set(propertyId, []);
        }

        mediaByProperty.get(propertyId).push({
          ...item,
          url: `/api/properties/${propertyId}/media/${item.id}/file`,
        });
      }

      for (const property of properties) {
        property.media =
          mediaByProperty.get(String(property.property_id)) || [];
      }
    } else {
      for (const property of properties) {
        property.media = [];
      }
    }

    return res.status(200).json({
      success: true,
      count: properties.length,
      data: properties,
    });
  } catch (error) {
    next(error);
  }
}

const defaultRepository = require("../repositories/propertyRepository");
const { validateProperty } = require("../utils/propertyValidation");
function createPropertyController(repository = defaultRepository) {
  const safe = (handler) => async (req, res) => {
    try {
      await handler(req, res);
    } catch (error) {
      if (error.status === 503)
        return res
          .status(503)
          .json({ success: false, code: error.code, message: error.message });
      console.error("Property operation failed:", error.message);
      return res.status(500).json({
        success: false,
        message: "Unable to complete the property request. Please try again.",
      });
    }
  };
  const identity = (req) => String(req.user.userId);
  async function findOwned(req, res) {
    const property = await repository.findById(req.params.id);
    if (!property) {
      res.status(404).json({ success: false, message: "Property not found." });
      return null;
    }
    if (String(property.ownerId) !== identity(req)) {
      res.status(403).json({
        success: false,
        message: "You can only change your own properties.",
      });
      return null;
    }
    return property;
  }
  return {
    list: safe(async (req, res) => {
      const data = await repository.list(
        req.query.mine === "true" ? { ownerId: identity(req) } : {},
      );
      res.json({ success: true, data });
    }),
    get: safe(async (req, res) => {
      const property = await repository.findById(req.params.id);
      if (!property)
        return res
          .status(404)
          .json({ success: false, message: "Property not found." });
      res.json({ success: true, data: property });
    }),
    create: safe(async (req, res) => {
      const checked = validateProperty(req.body);
      if (!checked.valid)
        return res.status(400).json({
          success: false,
          message: "Check the property fields.",
          errors: checked.errors,
        });
      const property = await repository.create(checked.data, identity(req));
      res.status(201).json({ success: true, data: property });
    }),
    update: safe(async (req, res) => {
      if (!(await findOwned(req, res))) return;
      const checked = validateProperty(req.body);
      if (!checked.valid)
        return res.status(400).json({
          success: false,
          message: "Check the property fields.",
          errors: checked.errors,
        });
      const property = await repository.updateOwned(
        req.params.id,
        checked.data,
        identity(req),
      );
      if (!property)
        return res.status(404).json({
          success: false,
          message: "Property is no longer available to update.",
        });
      res.json({ success: true, data: property });
    }),
    remove: safe(async (req, res) => {
      if (!(await findOwned(req, res))) return;
      const deleted = await repository.deleteOwned(
        req.params.id,
        identity(req),
      );
      if (!deleted)
        return res.status(404).json({
          success: false,
          message: "Property is no longer available to delete.",
        });
      res.status(204).end();
    }),
  };
}
module.exports = {
  searchProperties,
  ...createPropertyController(),
  createPropertyController,
};
