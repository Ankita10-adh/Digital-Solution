import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { api, ensureCsrf, refreshSession } from "../api/client";

const AuthContext = createContext(null);
export const useAuth = () => useContext(AuthContext);

// A harmless flag (not a token) so we only ask the server "who am I?" if this browser has signed in before.
const HINT = "ds_session";
const hint = {
  get: () => { try { return localStorage.getItem(HINT) === "1"; } catch { return false; } },
  set: () => { try { localStorage.setItem(HINT, "1"); } catch { /* private mode */ } },
  clear: () => { try { localStorage.removeItem(HINT); } catch { /* private mode */ } },
};

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(hint.get());

  // Always listen for expired sessions, even if the user started as a guest and signed in later.
  useEffect(() => {
    const onLogout = () => { hint.clear(); setUser(null); };
    window.addEventListener("auth:logout", onLogout);
    return () => window.removeEventListener("auth:logout", onLogout);
  }, []);

  useEffect(() => {
    if (!hint.get()) return undefined;
    let alive = true;
    const loadMe = () => api.get("/auth/me/").then((r) => r.data);
    loadMe()
      .catch((err) => {
        if (err?.response?.status === 401) return refreshSession().then(loadMe);
        throw err;
      })
      .then((u) => alive && setUser(u))
      .catch((err) => {
        const st = err?.response?.status;
        if (st === 401 || st === 403) hint.clear(); // keep session hint on transient network errors
        if (alive) setUser(null);
      })
      .finally(() => alive && setLoading(false));
    return () => { alive = false; };
  }, []);

  const login = useCallback(async (username, password) => {
    await ensureCsrf();
    const res = await api.post("/auth/login/", { username, password });
    hint.set();
    setUser(res.data.user);
    return res.data.user;
  }, []);

  const register = useCallback(async (payload) => {
    await ensureCsrf();
    const res = await api.post("/auth/register/", payload);
    hint.set();
    setUser(res.data.user);
    return res.data.user;
  }, []);

  const logout = useCallback(async () => {
    try { await api.post("/auth/logout/"); } finally { hint.clear(); setUser(null); }
  }, []);

  const isStaffUser = (u) => !!u && (u.is_superuser || u.role === "admin" || u.role === "editor");

  const value = useMemo(
    () => ({ user, setUser, loading, login, register, logout, isStaff: isStaffUser(user) }),
    [user, loading, login, register, logout]
  );
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

/** Where a person lands after signing in. */
export const homeFor = (u) => (u && (u.is_superuser || u.role === "admin" || u.role === "editor") ? "/admin" : "/portal");
