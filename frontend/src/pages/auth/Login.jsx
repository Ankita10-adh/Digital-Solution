import { useState } from "react";
import { Link, Navigate, useLocation, useNavigate } from "react-router-dom";
import { homeFor, useAuth } from "../../context/AuthContext";
import { parseErrors } from "../../api/client";
import AuthShell from "./AuthShell";

export default function Login() {
  const { user, login, loading } = useAuth();
  const nav = useNavigate();
  const from = useLocation().state?.from;
  const [form, setForm] = useState({ username: "", password: "" });
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  if (!loading && user) return <Navigate to={from || homeFor(user)} replace />;

  async function submit(e) {
    e.preventDefault();
    setBusy(true);
    setError("");
    try {
      const u = await login(form.username, form.password);
      nav(from || homeFor(u), { replace: true });
    } catch (err) {
      const s = err.response?.status;
      setError(s === 429 ? "Too many attempts. Wait a minute, then try again."
        : s === 401 ? "That email or password isn't right. Check them and try again."
        : err.response ? (parseErrors(err)._general || "Couldn't sign in. Please try again.")
        : "Can't reach the server. Check your connection and try again.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <AuthShell title="Welcome back" subtitle="Sign in to track your requests or manage the website."
      footer={<>New here? <Link to="/register" className="font-bold text-moss underline underline-offset-2">Create a free account</Link></>}>
      <form onSubmit={submit} className="space-y-5" noValidate>
        <div>
          <label htmlFor="u" className="label">Email or username</label>
          <input id="u" className="input" autoComplete="username" value={form.username} onChange={(e) => setForm({ ...form, username: e.target.value })} required />
        </div>
        <div>
          <div className="mb-1.5 flex items-center justify-between gap-2">
            <label htmlFor="p" className="label !mb-0">Password</label>
            <Link to="/forgot-password" className="text-sm font-medium text-moss underline underline-offset-2">
              Forgot password?
            </Link>
          </div>
          <input id="p" type="password" className="input" autoComplete="current-password" value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} required />
        </div>
        {error && <p className="field-error" role="alert">{error}</p>}
        <button className="btn btn-dark w-full" disabled={busy || !form.username || !form.password}>{busy ? "Signing in..." : "Sign in"}</button>
      </form>
    </AuthShell>
  );
}
