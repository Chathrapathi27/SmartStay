const pool = require("../config/db");
const PROPERTY_COLUMNS = `
  p.property_id AS id,
  p.owner_id AS ownerId,
  p.title,
  p.description,
  p.property_type AS propertyType,
  p.address_line1 AS addressLine1,
  p.address_line2 AS addressLine2,
  p.city,
  p.state,
  p.zip_code AS zipCode,
  p.monthly_rent AS rent,
  p.security_deposit AS securityDeposit,
  p.total_rooms AS rooms,
  p.available_rooms AS availableRooms,
  p.bathrooms,
  p.furnished,
  p.amenities,
  p.available_from AS availableFrom,
  p.lease_term_months AS leaseTermMonths,
  p.listing_status AS listingStatus,
  p.created_at AS createdAt,
  p.updated_at AS updatedAt
`;

async function list({ ownerId } = {}) {
  let sql = `
    SELECT ${PROPERTY_COLUMNS}
    FROM properties p
    WHERE p.deleted_at IS NULL
      AND p.listing_status <> 'deleted'
  `;
  const params = [];

  if (ownerId !== undefined) {
    sql += " AND p.owner_id = ?";
    params.push(ownerId);
  } else {
    sql += " AND p.listing_status = 'available'";
    sql += " AND p.available_rooms > 0";
  }

  sql += " ORDER BY p.created_at DESC";

  const [rows] = await pool.execute(sql, params);
  return rows;
}

async function findById(id) {
  const [rows] = await pool.execute(
    `SELECT ${PROPERTY_COLUMNS}
     FROM properties p
     WHERE p.property_id = ?
       AND p.deleted_at IS NULL
       AND p.listing_status NOT IN ('deleted', 'removed_by_admin')
     LIMIT 1`,
    [id],
  );

  return rows[0] || null;
}

async function create(data, ownerId) {
  const statusMap = {
    AVAILABLE: "available",
    UNAVAILABLE: "unavailable",
    DRAFT: "draft",
  };

  const [result] = await pool.execute(
    `INSERT INTO properties (
      owner_id,
      title,
      description,
      property_type,
      address_line1,
      address_line2,
      city,
      state,
      zip_code,
      monthly_rent,
      security_deposit,
      total_rooms,
      available_rooms,
      bathrooms,
      furnished,
      amenities,
      available_from,
      lease_term_months,
      listing_status
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      ownerId,
      data.title,
      data.description,
      data.propertyType,
      data.addressLine1,
      data.addressLine2,
      data.city,
      data.state,
      data.zipCode,
      data.rent,
      data.securityDeposit,
      data.rooms,
      data.availableRooms,
      data.bathrooms,
      data.furnished,
      JSON.stringify(data.amenities),
      data.availableFrom,
      data.leaseTermMonths,
      statusMap[data.availability],
    ],
  );

  return findById(result.insertId);
}

async function updateOwned(id, data, ownerId) {
  const statusMap = {
    AVAILABLE: "available",
    UNAVAILABLE: "unavailable",
    DRAFT: "draft",
  };

  const propertyTypeMap = {
    Apartment: "apartment",
    House: "house",
    Condo: "condo",
    Townhouse: "townhouse",
    Studio: "studio",
    "Shared Room": "shared_room",
  };

  const propertyType = propertyTypeMap[data.propertyType] || data.propertyType;

  const availability = statusMap[data.availability] || data.availability;

  const values = [
    data.title,
    data.description,
    propertyType,
    data.addressLine1,
    data.addressLine2 || null,
    data.city,
    data.state,
    data.zipCode,
    data.rent,
    data.securityDeposit ?? null,
    data.rooms,
    data.availableRooms,
    data.bathrooms ?? null,
    data.furnished,
    JSON.stringify(data.amenities || []),
    data.availableFrom || null,
    data.leaseTermMonths ?? null,
    availability,
    id,
    ownerId,
  ];

  console.log(
    "Undefined update parameters:",
    values
      .map((value, index) => (value === undefined ? index : -1))
      .filter((index) => index !== -1),
  );
  const [result] = await pool.execute(
    `UPDATE properties
     SET
       title = ?,
       description = ?,
       property_type = ?,
       address_line1 = ?,
       address_line2 = ?,
       city = ?,
       state = ?,
       zip_code = ?,
       monthly_rent = ?,
       security_deposit = ?,
       total_rooms = ?,
       available_rooms = ?,
       bathrooms = ?,
       furnished = ?,
       amenities = ?,
       available_from = ?,
       lease_term_months = ?,
       listing_status = ?
     WHERE property_id = ?
       AND owner_id = ?
       AND deleted_at IS NULL
       AND listing_status NOT IN ('deleted', 'removed_by_admin')`,
    [
      data.title,
      data.description,
      propertyType,
      data.addressLine1,
      data.addressLine2 || null,
      data.city,
      data.state,
      data.zipCode,
      data.rent,
      data.securityDeposit ?? null,
      data.rooms,
      data.availableRooms,
      data.bathrooms ?? null,
      data.furnished,
      JSON.stringify(data.amenities || []),
      data.availableFrom || null,
      data.leaseTermMonths ?? null,
      availability,
      id,
      ownerId,
    ],
  );

  if (result.affectedRows === 0) {
    return null;
  }

  return findById(id);
}

async function deleteOwned(id, ownerId) {
  const [result] = await pool.execute(
    `UPDATE properties
     SET
       deleted_at = CURRENT_TIMESTAMP,
       listing_status = 'deleted'
     WHERE property_id = ?
       AND owner_id = ?
       AND deleted_at IS NULL
       AND listing_status NOT IN ('deleted', 'removed_by_admin')`,
    [id, ownerId],
  );

  return result.affectedRows > 0;
}

function pending() {
  const error = new Error("Property storage operation is not implemented yet.");
  error.status = 503;
  error.code = "PROPERTY_STORAGE_PENDING";
  throw error;
}
module.exports = {
  list,
  findById,
  create,
  updateOwned,
  deleteOwned,
};
