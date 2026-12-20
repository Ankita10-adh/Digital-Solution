import { useState } from "react";
import { Link, Navigate, useLocation, useNavigate } from "react-router-dom";
import { homeFor, useAuth } from "../../context/AuthContext";
import { parseErrors } from "../../api/client";
import AuthShell from "./AuthShell";

export default function Register() {
  const { user, register, loading } = useAuth();
  const nav = useNavigate();
  const from = useLocation().state?.from;
  const [f, setF] = useState({ full_name: "", email: "", phone: "", company: "", password: "" });
  const [errors, setErrors] = useState({});
  const [busy, setBusy] = useState(false);
  const set = (k) => (e) => setF((s) => ({ ...s, [k]: e.target.value }));

  if (!loading && user) return <Navigate to={from || homeFor(user)} replace />;

  async function submit(e) {
    e.preventDefault();
    const local = {};
    if (f.full_name.trim().length < 2) local.full_name = "Enter your name.";
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(f.email)) local.email = "Enter a valid email, like name@example.com.";
    if (f.password.length < 10) local.password = "Use at least 10 characters.";
    setErrors(local);
    if (Object.keys(local).length) return;
    setBusy(true);
    try {
      const u = await register(f);
      nav(from || homeFor(u), { replace: true });
    } catch (err) {
      setErrors(err.response?.status === 429 ? { _general: "Too many sign-ups from this connection. Try again later." } : parseErrors(err));
    } finally {
      setBusy(false);
    }
  }

  const field = (k, label, props = {}) => (
    <div>
      <label htmlFor={k} className="label">{label}</label>
      <input id={k} className="input" value={f[k]} onChange={set(k)} aria-invalid={!!errors[k]} {...props} />
      {errors[k] && <p className="field-error">{errors[k]}</p>}
    </div>
  );

  return (
    <AuthShell title="Create your account" subtitle="Free for clients. Request services and follow every step."
      footer={<>Already registered? <Link to="/login" state={{ from }} className="font-bold text-moss underline underline-offset-2">Sign in</Link></>}>
      <form onSubmit={submit} className="space-y-4" noValidate>
        {field("full_name", "Full name", { autoComplete: "name" })}
        {field("email", "Email", { type: "email", autoComplete: "email" })}
        <div className="grid gap-4 sm:grid-cols-2">
          {field("phone", "Phone (optional)", { type: "tel", autoComplete: "tel" })}
          {field("company", "Company (optional)", { autoComplete: "organization" })}
        </div>
        {field("password", "Password", { type: "password", autoComplete: "new-password" })}
        <p className="-mt-2 text-xs text-stone">At least 10 characters. Avoid common passwords.</p>
        {errors._general && <p className="field-error" role="alert">{errors._general}</p>}
        <button className="btn btn-primary w-full" disabled={busy}>{busy ? "Creating account..." : "Create account"}</button>
      </form>
    </AuthShell>
  );
}
