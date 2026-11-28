import { filterProperties } from "../utils/validation.js";

const API_BASE_URL =
  import.meta.env.VITE_API_BASE_URL || "http://localhost:5000/api";

const API_ORIGIN = new URL(API_BASE_URL).origin;
export function normalizeSearchProperty(row) {
  let amenities = row.amenities || [];
  if (typeof amenities === "string") {
    try {
      amenities = JSON.parse(amenities);
    } catch {
      amenities = [];
    }
  }
  const types = {
    apartment: "Apartment",
    studio: "Apartment",
    house: "House",
    condo: "Apartment",
    townhouse: "House",
    shared_room: "Shared Housing",
  };
  return {
    id: String(row.property_id),
    title: row.title,
    description: row.description || "",
    location: [row.city, row.state].filter(Boolean).join(", "),
    rent: Number(row.monthly_rent),
    rooms: Number(row.total_rooms),
    availableRooms: Number(row.available_rooms),
    bathrooms: row.bathrooms == null ? null : Number(row.bathrooms),
    propertyType: types[row.property_type] || row.property_type,
    availability:
      row.listing_status === "available" && Number(row.available_rooms) > 0
        ? "AVAILABLE"
        : "UNAVAILABLE",
    amenities: Array.isArray(amenities) ? amenities : [],
    media: (Array.isArray(row.media) ? row.media : []).map((item) => ({
      ...item,
      url: item.url?.startsWith("http") ? item.url : `${API_ORIGIN}${item.url}`,
    })),
    createdAt: row.created_at,
  };
}

export async function searchLive(request, filters = {}) {
  // The team API uses true/false availability and snake_case database fields.
  const statuses = filters.availability
    ? [filters.availability === "AVAILABLE" ? "true" : "false"]
    : ["true", "false"];
  const groups = await Promise.all(
    statuses.map(async (availability) => {
      const params = new URLSearchParams({ availability });
      for (const key of ["location", "minRent", "maxRent"]) {
        if (filters[key] != null && String(filters[key]).trim() !== "")
          params.set(key, String(filters[key]).trim());
      }
      const rows = await request("/properties/search?" + params);
      if (!Array.isArray(rows)) throw new Error("Unexpected search response.");
      // Do not display draft or admin-removed listings returned by broad API filters.
      return rows
        .filter((row) =>
          ["available", "unavailable"].includes(row.listing_status),
        )
        .map(normalizeSearchProperty);
    }),
  );
  const rows = [...new Map(groups.flat().map((p) => [p.id, p])).values()];
  // Location/rent were already handled by the server; remaining filters are local.
  return filterProperties(rows, {
    propertyType: filters.propertyType,
    bedrooms: filters.bedrooms,
    sort: filters.sort,
  });
}
