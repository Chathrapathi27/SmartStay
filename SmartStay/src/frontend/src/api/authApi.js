
const API_BASE_URL = (import.meta.env.VITE_API_BASE_URL || "http://localhost:5000/api").replace(/\/$/, "");

async function sendAuthRequest(endpoint, payload) {
  const response = await fetch(`${API_BASE_URL}/auth/${endpoint}`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify(payload),
  });

  const contentType = response.headers.get("content-type") || "";

  if (!contentType.includes("application/json")) {
    throw new Error(
      "The server returned HTML instead of JSON. Check the backend URL and make sure the backend is running."
    );
  }

  const result = await response.json();

  if (!response.ok) {
    const details = Array.isArray(result.errors)
        ? result.errors.join(" ")
        : result.message;

    throw new Error(details || "Authentication request failed.");
  }


  return result;
}

export function registerUser(userData) {
  return sendAuthRequest("register", userData);
}

export function loginUser(credentials) {
  return sendAuthRequest("login", credentials);
}
