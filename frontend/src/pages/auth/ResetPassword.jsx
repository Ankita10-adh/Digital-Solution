import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { AlertCircle, CheckCircle2 } from "lucide-react";
import { api, parseErrors } from "../../api/client";
import AuthShell from "./AuthShell";

export default function ResetPassword() {
  const { uid, token } = useParams();
  const [status, setStatus] = useState("checking"); // checking | valid | invalid | ratelimited | done
  const [message, setMessage] = useState("");
  const [form, setForm] = useState({ new_password: "", confirm_password: "" });
  const [errors, setErrors] = useState({});
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let alive = true;
    setStatus("checking");
    setMessage("");
    api
      .post("/auth/password-reset/validate/", { uid, token })
      .then(() => {
        if (alive) setStatus("valid");
      })
      .catch((err) => {
        if (!alive) return;
        if (err.response?.status === 429) {
          setStatus("ratelimited");
          setMessage("Too many attempts. Please wait a while and refresh this page.");
        } else if (!err.response) {
          setStatus("ratelimited");
          setMessage("Can't reach the server. Check your connection and refresh this page.");
        } else {
          setStatus("invalid");
          setMessage(parseErrors(err)._general || "This reset link is invalid or has expired. Please request a new one.");
        }
      });
    return () => { alive = false; };
  }, [uid, token]);

  async function submit(e) {
    e.preventDefault();
    const local = {};
    if (form.new_password.length < 10) local.new_password = "Use at least 10 characters.";
    if (form.confirm_password !== form.new_password) local.confirm_password = "Passwords do not match.";
    setErrors(local);
    if (Object.keys(local).length) return;

    setBusy(true);
    try {
      await api.post("/auth/password-reset/confirm/", {
        uid,
        token,
        new_password: form.new_password,
      });
      // Any existing session in this browser has been revoked on the server.
      window.dispatchEvent(new Event("auth:logout"));
      setStatus("done");
    } catch (err) {
      const s = err.response?.status;
      if (s === 429) {
        setErrors({ _general: "Too many attempts. Please wait a while, then try again." });
      } else {
        const parsed = parseErrors(err);
        if (!parsed.new_password && parsed._general && /expired|invalid/i.test(parsed._general)) {
          setStatus("invalid");
          setMessage(parsed._general);
        } else {
          setErrors(parsed);
        }
      }
    } finally {
      setBusy(false);
    }
  }

  const title =
    status === "done"
      ? "Password updated"
      : status === "invalid"
        ? "Link expired"
        : status === "ratelimited"
          ? "Please try again"
          : "Choose a new password";

  const subtitle =
    status === "done"
      ? "Your password has been reset and you've been signed out of all devices."
      : status === "invalid"
        ? "We couldn't verify this password reset link."
        : status === "ratelimited"
          ? "We couldn't check your reset link right now."
          : "Pick a strong password you haven't used elsewhere.";

  return (
    <AuthShell
      title={title}
      subtitle={subtitle}
      footer={
        <>
          <Link to="/login" className="font-bold text-moss underline underline-offset-2">
            Back to sign in
          </Link>
        </>
      }
    >
      {status === "checking" && (
        <div className="rounded-xl border border-mist bg-white p-6 text-sm text-stone" role="status">
          Checking your reset link...
        </div>
      )}

      {(status === "invalid" || status === "ratelimited") && (
        <div className="space-y-5 rounded-xl border border-mist bg-white p-6">
          <div className="flex items-start gap-3">
            <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-red-50 text-red-700">
              <AlertCircle className="h-5 w-5" aria-hidden />
            </span>
            <p className="text-sm text-stone" role="alert">{message}</p>
          </div>
          {status === "invalid" && (
            <Link to="/forgot-password" className="btn btn-dark w-full">
              Request a new link
            </Link>
          )}
        </div>
      )}

      {status === "done" && (
        <div className="space-y-5 rounded-xl border border-mist bg-white p-6">
          <div className="flex items-start gap-3">
            <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-moss/10 text-moss">
              <CheckCircle2 className="h-5 w-5" aria-hidden />
            </span>
            <p className="text-sm text-stone">You can now sign in using your new password.</p>
          </div>
          <Link to="/login" className="btn btn-primary w-full">
            Sign in
          </Link>
        </div>
      )}

      {status === "valid" && (
        <form onSubmit={submit} className="space-y-5" noValidate>
          <div>
            <label htmlFor="new-password" className="label">New password</label>
            <input
              id="new-password"
              type="password"
              className="input"
              autoComplete="new-password"
              value={form.new_password}
              onChange={(e) => setForm((s) => ({ ...s, new_password: e.target.value }))}
              aria-invalid={!!errors.new_password}
              required
            />
            {errors.new_password && <p className="field-error" role="alert">{errors.new_password}</p>}
          </div>
          <div>
            <label htmlFor="confirm-password" className="label">Confirm new password</label>
            <input
              id="confirm-password"
              type="password"
              className="input"
              autoComplete="new-password"
              value={form.confirm_password}
              onChange={(e) => setForm((s) => ({ ...s, confirm_password: e.target.value }))}
              aria-invalid={!!errors.confirm_password}
              required
            />
            {errors.confirm_password && <p className="field-error" role="alert">{errors.confirm_password}</p>}
          </div>
          <p className="-mt-2 text-xs text-stone">At least 10 characters. Avoid common passwords.</p>
          {errors._general && <p className="field-error" role="alert">{errors._general}</p>}
          <button className="btn btn-dark w-full" disabled={busy || !form.new_password || !form.confirm_password}>
            {busy ? "Resetting password..." : "Reset password"}
          </button>
        </form>
      )}
    </AuthShell>
  );
}
