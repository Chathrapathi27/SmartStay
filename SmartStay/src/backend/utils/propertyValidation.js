// PJ's property input validation. This does not change database schema or authentication.
const TYPES = ["Apartment", "House", "Room", "Shared Housing"];
function validateProperty(body = {}) {
  const errors = {};
  const data = {};
  for (const [key, max] of [
    ["title", 100],
    ["description", 3000],
    ["location", 255],
  ]) {
    if (
      typeof body[key] !== "string" ||
      !body[key].trim() ||
      body[key].trim().length > max
    )
      errors[key] = `${key} is required and must be at most ${max} characters.`;
    else data[key] = body[key].trim();
  }
  for (const key of ["rent", "rooms", "availableRooms"]) {
    if (typeof body[key] !== "number" || !Number.isFinite(body[key]))
      errors[key] = `${key} must be a number.`;
    else data[key] = body[key];
  }
  if (data.rent <= 0) errors.rent = "Rent must be greater than zero.";
  if (!Number.isInteger(data.rooms) || data.rooms < 1)
    errors.rooms = "Total rooms must be a positive integer.";
  if (
    !Number.isInteger(data.availableRooms) ||
    data.availableRooms < 0 ||
    data.availableRooms > data.rooms
  )
    errors.availableRooms =
      "Available rooms must be between zero and total rooms.";
  if (!["AVAILABLE", "UNAVAILABLE"].includes(body.availability))
    errors.availability = "Choose AVAILABLE or UNAVAILABLE.";
  else data.availability = body.availability;
  if (data.availability === "AVAILABLE" && data.availableRooms < 1)
    errors.availableRooms = "Available listings need at least one open room.";
  if (!TYPES.includes(body.propertyType))
    errors.propertyType = "Select a supported property type.";
  else data.propertyType = body.propertyType;
  for (const key of ["bathrooms", "area"]) {
    if (body[key] == null || body[key] === "") data[key] = null;
    else if (
      typeof body[key] !== "number" ||
      !Number.isFinite(body[key]) ||
      body[key] < 0
    )
      errors[key] = `${key} must be a nonnegative number or null.`;
    else data[key] = body[key];
  }
  if (
    !Array.isArray(body.amenities) ||
    body.amenities.length > 20 ||
    body.amenities.some(
      (a) => typeof a !== "string" || !a.trim() || a.length > 60,
    )
  )
    errors.amenities = "Amenities must be a list of up to 20 short labels.";
  else data.amenities = [...new Set(body.amenities.map((a) => a.trim()))];
  if (!Array.isArray(body.media) || body.media.length > 8)
    errors.media = "Media must be a list with at most eight items.";
  else {
    const valid = body.media.every(
      (m) =>
        m &&
        typeof m.id === "string" &&
        m.id.length > 0 &&
        m.id.length <= 128 &&
        typeof m.url === "string" &&
        /^https?:\/\//.test(m.url) &&
        m.url.length <= 2048 &&
        [
          "image/jpeg",
          "image/png",
          "image/webp",
          "video/mp4",
          "video/webm",
        ].includes(m.type) &&
        typeof m.name === "string" &&
        m.name.length <= 255,
    );
    if (!valid)
      errors.media =
        "Use saved media IDs with HTTP(S) URLs and supported media types.";
    else
      data.media = body.media.map(({ id, url, type, name }) => ({
        id,
        url,
        type,
        name,
      }));
  }
  // ownerId/id/createdAt from clients are deliberately excluded. Identity comes from the verified JWT.
  return { data, errors, valid: Object.keys(errors).length === 0 };
}
module.exports = { validateProperty };
