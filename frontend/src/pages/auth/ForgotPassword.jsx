import { useState } from "react";
import { Link } from "react-router-dom";
import { MailCheck } from "lucide-react";
import { api, parseErrors } from "../../api/client";
import AuthShell from "./AuthShell";

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export default function ForgotPassword() {
  const [email, setEmail] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [sent, setSent] = useState(false);

  async function submit(e) {
    e.preventDefault();
    const cleaned = email.trim();
    if (!EMAIL_RE.test(cleaned)) {
      setError("Enter a valid email, like name@example.com.");
      return;
    }
    setBusy(true);
    setError("");
    try {
      await api.post("/auth/password-reset/", { email: cleaned });
      setEmail(cleaned);
      setSent(true);
    } catch (err) {
      const s = err.response?.status;
      setError(
        s === 429
          ? "Too many reset requests. Please wait a while, then try again."
          : err.response
            ? (parseErrors(err).email || parseErrors(err)._general || "Couldn't send reset link. Please try again.")
            : "Can't reach the server. Check your connection and try again."
      );
    } finally {
      setBusy(false);
    }
  }

  return (
    <AuthShell
      title={sent ? "Check your inbox" : "Reset your password"}
      subtitle={
        sent
          ? `If an account exists for ${email}, we've sent a password reset link.`
          : "Enter your account email and we'll send you a link to choose a new password."
      }
      footer={
        <>
          Remembered your password?{" "}
          <Link to="/login" className="font-bold text-moss underline underline-offset-2">
            Back to sign in
          </Link>
        </>
      }
    >
      {sent ? (
        <div className="space-y-5 rounded-xl border border-mist bg-white p-6">
          <div className="flex items-start gap-3">
            <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-moss/10 text-moss">
              <MailCheck className="h-5 w-5" aria-hidden />
            </span>
            <div className="space-y-1 text-sm text-stone">
              <p className="font-medium text-night">The link expires in 1 hour.</p>
              <p>If you don't see the email, check your spam folder or try another address.</p>
            </div>
          </div>
          <button type="button" className="btn btn-line w-full" onClick={() => setSent(false)}>
            Send another link
          </button>
        </div>
      ) : (
        <form onSubmit={submit} className="space-y-5" noValidate>
          <div>
            <label htmlFor="reset-email" className="label">Email</label>
            <input
              id="reset-email"
              type="email"
              className="input"
              autoComplete="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              aria-invalid={!!error}
              required
            />
            {error && <p className="field-error" role="alert">{error}</p>}
          </div>
          <button className="btn btn-dark w-full" disabled={busy || !email.trim()}>
            {busy ? "Sending link..." : "Send reset link"}
          </button>
        </form>
      )}
    </AuthShell>
  );
}
