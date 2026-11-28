import axios from "axios";
import { demo } from "./demo";
import { searchLive } from "./searchAdapter";

export const IS_DEMO = (import.meta.env.VITE_DATA_MODE || "api") === "demo";

export const http = axios.create({
  baseURL: import.meta.env.VITE_API_BASE_URL || "http://localhost:5000/api",
  timeout: 20000,
});

export class ApiError extends Error {
  constructor(message, status) {
    super(message);
    this.status = status;
  }
}

export async function request(path, { token, body, ...options } = {}) {
  try {
    const response = await http.request({
      url: path,
      ...options,
      data:
        body instanceof FormData
          ? body
          : typeof body === "string"
            ? JSON.parse(body)
            : body,
      headers: token ? { Authorization: `Bearer ${token}` } : {},
    });

    const data = response.data;
    return data?.data ?? data;
  } catch (error) {
    const status = error.response?.status;
    const message =
      status === 401
        ? "Your session has expired. Please sign in again."
        : status === 403
          ? "You do not have permission to do that."
          : status === 404
            ? "This page or service is not available yet."
            : error.response?.data?.message ||
              (error.code === "ECONNABORTED"
                ? "The server took too long to respond. Try again."
                : "Cannot reach the SmartStay server. Check that it is running.");

    throw new ApiError(message, status);
  }
}

export function normalizeUser(value) {
  const u = value?.user || value;
  const id = u?.userId ?? u?.user_id ?? u?.id;

  if (id == null || !u.role) {
    throw new Error("The sign-in response is missing user details.");
  }

  return {
    id: String(id),
    role: String(u.role || "").toUpperCase(),
    name:
      u.name ||
      [u.first_name, u.last_name].filter(Boolean).join(" ") ||
      u.email ||
      "My account",
    email: u.email || "",
  };
}

const arrayResult = (value) => {
  if (!Array.isArray(value)) {
    throw new Error("The service returned an unexpected listing response.");
  }

  return value;
};

export const properties = {
  list: (filters) =>
    IS_DEMO ? demo.list(filters) : request("/properties").then(arrayResult),

  search: (filters) =>
    IS_DEMO ? demo.list(filters) : searchLive(request, filters),

  mine: (s) =>
    IS_DEMO
      ? demo.mine(s.user)
      : request("/properties?mine=true", {
          token: s.token,
        }).then(arrayResult),

  get: (id) =>
    IS_DEMO ? demo.get(id) : request("/properties/" + encodeURIComponent(id)),

  media: (propertyId, s = {}) =>
    IS_DEMO
      ? Promise.resolve([])
      : request(`/properties/${encodeURIComponent(propertyId)}/media`, {
          token: s.token,
        })
          .then(arrayResult)
          .then((items) =>
            items.map((item) => ({
              ...item,
              url: `${http.defaults.baseURL}/properties/${encodeURIComponent(propertyId)}/media/${encodeURIComponent(item.id)}/file`,
            })),
          ),

  getMediaFile: (propertyId, mediaId, s) =>
    http
      .get(
        `/properties/${encodeURIComponent(propertyId)}/media/${encodeURIComponent(mediaId)}/file`,
        {
          headers: {
            Authorization: `Bearer ${s.token}`,
          },
          responseType: "blob",
        },
      )
      .then((response) => URL.createObjectURL(response.data)),

  create: (data, s) =>
    IS_DEMO
      ? demo.create(data, s.user)
      : request("/properties", {
          method: "POST",
          token: s.token,
          body: data,
        }),

  update: (id, data, s) =>
    IS_DEMO
      ? demo.update(id, data, s.user)
      : request("/properties/" + encodeURIComponent(id), {
          method: "PUT",
          token: s.token,
          body: data,
        }),

  remove: (id, s) =>
    IS_DEMO
      ? demo.remove(id, s.user)
      : request("/properties/" + encodeURIComponent(id), {
          method: "DELETE",
          token: s.token,
        }),

  upload: (propertyId, files, s) => {
    if (IS_DEMO) {
      return demo.upload(files);
    }

    if (!propertyId) {
      throw new Error("Save the property before uploading media.");
    }

    if (!files?.length) {
      return Promise.resolve([]);
    }

    const form = new FormData();

    files.forEach((file) => form.append("files", file));

    return request(`/properties/${encodeURIComponent(propertyId)}/media`, {
      method: "POST",
      token: s.token,
      body: form,
    }).then(arrayResult);
  },
};

export const profiles = {
  get: (s) =>
    IS_DEMO
      ? demo.profile(s.user)
      : request("/profile", {
          token: s.token,
        }),

  update: (data, s) =>
    IS_DEMO
      ? demo.saveProfile(data, s.user)
      : request("/profile", {
          method: "PUT",
          token: s.token,
          body: data,
        }),
};


export const favorites = {
  list: (s) =>
    request("/favorites", {
      token: s.token,
    }).then((result) => result),

  ids: (s) =>
    request("/favorites/ids", {
      token: s.token,
    }),

  add: (propertyId, s) =>
    request(`/favorites/${encodeURIComponent(propertyId)}`, {
      method: "POST",
      token: s.token,
    }),

  remove: (propertyId, s) =>
    request(`/favorites/${encodeURIComponent(propertyId)}`, {
      method: "DELETE",
      token: s.token,
    }),
};

