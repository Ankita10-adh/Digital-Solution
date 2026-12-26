import axios from "axios";

const rawBase = (import.meta.env.VITE_API_URL || "/api").trim().replace(/\/+$/, "");
// Guard against an absolute host URL configured without /api (e.g. https://xxx.onrender.com)
const baseURL = /^https?:\/\//i.test(rawBase) && !/\/api$/i.test(rawBase) ? `${rawBase}/api` : rawBase;
export const api = axios.create({ baseURL, withCredentials: true });

// --- CSRF: the API sets a cookie and returns a token we echo back on writes ---
let csrfPromise = null;
export function ensureCsrf(force = false) {
  if (!csrfPromise || force) {
    csrfPromise = api
      .get("/auth/csrf/")
      .then((r) => {
        api.defaults.headers.common["X-CSRFToken"] = r.data.csrfToken;
      })
      .catch((err) => {
        csrfPromise = null; // allow retrying after a transient failure
        throw err;
      });
  }
  return csrfPromise;
}

api.interceptors.request.use(async (config) => {
  const method = (config.method || "get").toLowerCase();
  if (!["get", "head", "options"].includes(method)) await ensureCsrf();
  return config;
});

// --- Auto-refresh: on a 401 try the refresh cookie once, then retry the request ---
let refreshing = null;
export function refreshSession() {
  refreshing = refreshing || api.post("/auth/refresh/").finally(() => (refreshing = null));
  return refreshing;
}

api.interceptors.response.use(
  (res) => res,
  async (error) => {
    const { config, response } = error;
    const isAuthCall = config?.url?.startsWith("/auth/");
    if (response?.status === 401 && config && !config._retry && !isAuthCall) {
      config._retry = true;
      try {
        await refreshSession();
        return api(config);
      } catch {
        window.dispatchEvent(new Event("auth:logout"));
      }
    }
    return Promise.reject(error);
  }
);

/** Turns a DRF error response into { fieldName: "message" } plus a general message. */
export function parseErrors(error) {
  const data = error?.response?.data;
  const out = { _general: "" };
  if (!data) {
    out._general = "Can't reach the server. Check your connection and try again.";
    return out;
  }
  if (typeof data === "string") {
    out._general = "Something went wrong on the server.";
    return out;
  }
  if (Array.isArray(data)) {
    out._general = data.join(" ");
    return out;
  }
  if (data.detail) out._general = String(data.detail);
  for (const [key, val] of Object.entries(data)) {
    if (key === "detail") continue;
    out[key === "non_field_errors" ? "_general" : key] = Array.isArray(val) ? val.join(" ") : String(val);
  }
  return out;
}
