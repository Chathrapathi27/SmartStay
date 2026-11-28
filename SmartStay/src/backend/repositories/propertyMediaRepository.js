
const pool = require("../config/db");

async function findOwnedProperty(propertyId, ownerId) {
  const [rows] = await pool.execute(
    `SELECT property_id
     FROM properties
     WHERE property_id = ?
       AND owner_id = ?
       AND deleted_at IS NULL
       AND listing_status NOT IN ('deleted', 'removed_by_admin')
     LIMIT 1`,
    [propertyId, ownerId],
  );

  return rows[0] || null;
}


async function findPublicProperty(propertyId) {
  const [rows] = await pool.execute(
    `SELECT property_id
     FROM properties
     WHERE property_id = ?
       AND deleted_at IS NULL
       AND listing_status = 'available'
       AND available_rooms > 0
     LIMIT 1`,
    [propertyId],
  );

  return rows[0] || null;
}


async function createMany(propertyId, files) {
  if (!files.length) return [];

  const connection = await pool.getConnection();

  try {
    await connection.beginTransaction();

    const saved = [];

    for (let index = 0; index < files.length; index++) {
      const file = files[index];
      const mediaType = file.mimetype.startsWith("image/")
        ? "image"
        : "video";

      const [result] = await connection.execute(
        `INSERT INTO property_media (
          property_id,
          file_name,
          file_path,
          media_type,
          mime_type,
          file_size,
          display_order
        ) VALUES (?, ?, ?, ?, ?, ?, ?)`,
        [
          propertyId,
          file.originalname,
          file.filename,
          mediaType,
          file.mimetype,
          file.size,
          index,
        ],
      );

      saved.push({
        id: result.insertId,
        propertyId: Number(propertyId),
        name: file.originalname,
        fileName: file.filename,
        type: file.mimetype,
        mediaType,
        size: file.size,
      });
    }

    await connection.commit();
    return saved;
  } catch (error) {
    await connection.rollback();
    throw error;
  } finally {
    connection.release();
  }
}

async function listByProperty(propertyId) {
  const [rows] = await pool.execute(
    `SELECT
       media_id AS id,
       property_id AS propertyId,
       file_name AS name,
       file_path AS fileName,
       media_type AS mediaType,
       mime_type AS type,
       file_size AS size,
       display_order AS displayOrder,
       created_at AS createdAt
     FROM property_media
     WHERE property_id = ?
     ORDER BY display_order ASC, media_id ASC`,
    [propertyId],
  );

  return rows;
}

async function findById(propertyId, mediaId) {
  const [rows] = await pool.execute(
    `SELECT
       media_id AS id,
       property_id AS propertyId,
       file_name AS name,
       file_path AS fileName,
       media_type AS mediaType,
       mime_type AS type,
       file_size AS size
     FROM property_media
     WHERE property_id = ?
       AND media_id = ?
     LIMIT 1`,
    [propertyId, mediaId],
  );

  return rows[0] || null;
}



module.exports = {
  findOwnedProperty,
  findPublicProperty,
  createMany,
  listByProperty,
  findById,
};
