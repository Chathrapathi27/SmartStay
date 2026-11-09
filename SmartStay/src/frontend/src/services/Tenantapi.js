// API calls for favorites and roommates.
// Uses the same base URL variable and token key as the rest of the app.
const API_BASE_URL = (import.meta.env.VITE_API_BASE_URL || "http://localhost:5000/api").replace(/\/$/, "");

async function request(path, { method = "GET" } = {}) {
  const token = localStorage.getItem("smartstay_token");
  const response = await fetch(`${API_BASE_URL}${path}`, {
    method,
    headers: {
      "Content-Type": "application/json",
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
  });

  const contentType = response.headers.get("content-type") || "";
  if (!contentType.includes("application/json")) {
    throw new Error("The server returned an unexpected response. Check the backend URL and that the backend is running.");
  }
  const result = await response.json();
  if (!response.ok) throw new Error(result.message || "Request failed.");
  return result;
}

/* Favorites */
export const getFavorites = () => request("/favorites").then((r) => r.data);
export const getFavoriteIds = () => request("/favorites/ids").then((r) => r.data);
export const addFavorite = (propertyId) => request(`/favorites/${propertyId}`, { method: "POST" });
export const removeFavorite = (propertyId) => request(`/favorites/${propertyId}`, { method: "DELETE" });

/* Roommates */
export const getRoommateMatches = ({ limit = 20, minScore = 0 } = {}) =>
  request(`/profile/roommates/matches?limit=${limit}&min_score=${minScore}`).then((r) => r.data);