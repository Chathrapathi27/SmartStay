// PJ's property input validation. This does not change database schema or authentication.

const TYPES = [
  "Apartment",
  "House",
  "Condo",
  "Townhouse",
  "Studio",
  "Shared Room",
];

const TYPE_TO_DB = {
  Apartment: "apartment",
  House: "house",
  Condo: "condo",
  Townhouse: "townhouse",
  Studio: "studio",
  "Shared Room": "shared_room",
};

function validateProperty(body = {}) {
  const errors = {};
  const data = {};

  const requiredStrings = [
    ["title", 150],
    ["addressLine1", 200],
    ["city", 100],
    ["state", 2],
    ["zipCode", 10],
  ];

  for (const [key, max] of requiredStrings) {
    if (
      typeof body[key] !== "string" ||
      !body[key].trim() ||
      body[key].trim().length > max
    ) {
      errors[key] = `${key} is required and must be at most ${max} characters.`;
    } else {
      data[key] = body[key].trim();
    }
  }

  if (data.title && data.title.length < 5) {
    errors.title = "Title must be at least 5 characters.";
  }

  if (
    data.state &&
    !/^[A-Za-z]{2}$/.test(data.state)
  ) {
    errors.state = "State must be a two-letter code.";
  } else if (data.state) {
    data.state = data.state.toUpperCase();
  }

  if (data.zipCode && !/^\d{5}(-\d{4})?$/.test(data.zipCode)) {
    errors.zipCode = "ZIP code must be 12345 or 12345-6789.";
  }

  if (body.addressLine2 == null || body.addressLine2 === "") {
    data.addressLine2 = null;
  } else if (
    typeof body.addressLine2 !== "string" ||
    body.addressLine2.trim().length > 200
  ) {
    errors.addressLine2 = "Address line 2 must be at most 200 characters.";
  } else {
    data.addressLine2 = body.addressLine2.trim();
  }

  if (body.description == null || body.description === "") {
    data.description = null;
  } else if (
    typeof body.description !== "string" ||
    body.description.length > 65535
  ) {
    errors.description = "Description is too long.";
  } else {
    data.description = body.description.trim();
  }

  if (
    typeof body.rent !== "number" ||
    !Number.isFinite(body.rent) ||
    body.rent <= 0 ||
    body.rent > 99999999.99
  ) {
    errors.rent = "Rent must be a positive number within the supported range.";
  } else {
    data.rent = body.rent;
  }

  for (const key of ["rooms", "availableRooms"]) {
    if (!Number.isInteger(body[key])) {
      errors[key] = `${key} must be an integer.`;
    } else {
      data[key] = body[key];
    }
  }

  if (Number.isInteger(data.rooms) && (data.rooms < 1 || data.rooms > 50)) {
    errors.rooms = "Total rooms must be between 1 and 50.";
  }

  if (
    Number.isInteger(data.availableRooms) &&
    Number.isInteger(data.rooms) &&
    (data.availableRooms < 0 || data.availableRooms > data.rooms)
  ) {
    errors.availableRooms =
      "Available rooms must be between zero and total rooms.";
  }

  if (!["AVAILABLE", "UNAVAILABLE", "DRAFT"].includes(body.availability)) {
    errors.availability = "Choose AVAILABLE, UNAVAILABLE, or DRAFT.";
  } else {
    data.availability = body.availability;
  }

  if (
    data.availability === "AVAILABLE" &&
    Number.isInteger(data.availableRooms) &&
    data.availableRooms < 1
  ) {
    errors.availableRooms = "Available listings need at least one open room.";
  }

  if (!TYPES.includes(body.propertyType)) {
    errors.propertyType = "Select a supported property type.";
  } else {
    data.propertyType = TYPE_TO_DB[body.propertyType];
  }

  if (body.bathrooms == null || body.bathrooms === "") {
    data.bathrooms = null;
  } else if (
    typeof body.bathrooms !== "number" ||
    !Number.isFinite(body.bathrooms) ||
    body.bathrooms < 0 ||
    body.bathrooms > 99.9 ||
    Math.round(body.bathrooms * 10) !== body.bathrooms * 10
  ) {
    errors.bathrooms = "Bathrooms must be a nonnegative number with at most one decimal place.";
  } else {
    data.bathrooms = body.bathrooms;
  }

  if (body.securityDeposit == null || body.securityDeposit === "") {
    data.securityDeposit = null;
  } else if (
    typeof body.securityDeposit !== "number" ||
    !Number.isFinite(body.securityDeposit) ||
    body.securityDeposit < 0 ||
    body.securityDeposit > 99999999.99
  ) {
    errors.securityDeposit = "Security deposit must be a nonnegative number or null.";
  } else {
    data.securityDeposit = body.securityDeposit;
  }

  if (body.furnished == null) {
    data.furnished = false;
  } else if (typeof body.furnished !== "boolean") {
    errors.furnished = "Furnished must be true or false.";
  } else {
    data.furnished = body.furnished;
  }

  if (!Array.isArray(body.amenities) || body.amenities.length > 20 ||
      body.amenities.some(
        (item) =>
          typeof item !== "string" ||
          !item.trim() ||
          item.trim().length > 60
      )) {
    errors.amenities = "Amenities must be a list of up to 20 short labels.";
  } else {
    data.amenities = [...new Set(body.amenities.map((item) => item.trim()))];
  }

  if (body.availableFrom == null || body.availableFrom === "") {
    data.availableFrom = null;
  } else if (
    typeof body.availableFrom !== "string" ||
    !/^\d{4}-\d{2}-\d{2}$/.test(body.availableFrom) ||
    !Number.isFinite(Date.parse(`${body.availableFrom}T00:00:00Z`)) ||
    new Date(`${body.availableFrom}T00:00:00Z`).toISOString().slice(0, 10) !== body.availableFrom
  ) {
    errors.availableFrom = "Available-from date must be a valid YYYY-MM-DD date.";
  } else {
    data.availableFrom = body.availableFrom;
  }

  if (body.leaseTermMonths == null || body.leaseTermMonths === "") {
    data.leaseTermMonths = null;
  } else if (!Number.isInteger(body.leaseTermMonths) ||
             body.leaseTermMonths < 1 ||
             body.leaseTermMonths > 255) {
    errors.leaseTermMonths = "Lease term must be a positive whole number.";
  } else {
    data.leaseTermMonths = body.leaseTermMonths;
  }

  // Media is intentionally deferred. Client-supplied IDs and ownership
  // fields are never accepted as authoritative.
  return { data, errors, valid: Object.keys(errors).length === 0 };
}
module.exports = { validateProperty };