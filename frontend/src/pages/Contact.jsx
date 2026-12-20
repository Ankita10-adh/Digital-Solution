import { useCallback, useState } from "react";
import { Link } from "react-router-dom";
import { CheckCircle2, Mail, MapPin, Phone } from "lucide-react";
import Seo from "../components/Seo";
import Turnstile, { turnstileEnabled } from "../components/Turnstile";
import { api, parseErrors } from "../api/client";
import { useSettings } from "../api/hooks";

const EMPTY = { name: "", email: "", phone: "", subject: "", message: "", website: "" };

function validate(f) {
  const e = {};
  if (f.name.trim().length < 2) e.name = "Enter your name.";
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(f.email)) e.email = "Enter a valid email address, like name@example.com.";
  if (f.phone && !/^[+()\-\s\d]{7,20}$/.test(f.phone)) e.phone = "Use digits, spaces, + or - only (7 to 20 characters).";
  if (!f.subject.trim()) e.subject = "Add a short subject.";
  if (f.message.trim().length < 10) e.message = "Write at least 10 characters so we know how to help.";
  if (f.message.length > 3000) e.message = "Keep the message under 3000 characters.";
  return e;
}

export default function Contact() {
  const { data: s } = useSettings();
  const [form, setForm] = useState(EMPTY);
  const [errors, setErrors] = useState({});
  const [token, setToken] = useState("");
  const [sending, setSending] = useState(false);
  const [done, setDone] = useState(false);
  const onToken = useCallback((t) => setToken(t), []);

  const update = (k) => (ev) => setForm((f) => ({ ...f, [k]: ev.target.value }));

  async function submit(ev) {
    ev.preventDefault();
    const local = validate(form);
    if (turnstileEnabled && !token) local._general = "Please complete the spam check.";
    setErrors(local);
    if (Object.keys(local).length) return;
    setSending(true);
    try {
      await api.post("/contact/", { ...form, captcha_token: token });
      setDone(true);
      setForm(EMPTY);
    } catch (err) {
      setErrors(err.response?.status === 429
        ? { _general: "You've sent several messages recently. Please try again later." }
        : parseErrors(err));
    } finally {
      setSending(false);
    }
  }

  const field = (k, label, props = {}) => (
    <div>
      <label htmlFor={k} className="label">{label}</label>
      <input id={k} className="input" value={form[k]} onChange={update(k)} aria-invalid={!!errors[k]} aria-describedby={errors[k] ? `${k}-err` : undefined} {...props} />
      {errors[k] && <p id={`${k}-err`} className="field-error">{errors[k]}</p>}
    </div>
  );

  return (
    <>
      <Seo title="Contact" description="Tell us about your project." />
      <section className="wrap grid gap-14 py-16 sm:py-20 lg:grid-cols-[1.4fr_1fr]">
        <div>
          <h1 className="page-title">Tell us about your project</h1>
          <p className="mt-4 max-w-xl text-xl text-stone">Share a few details and we'll reply within two working days. Want to track progress online? <Link to="/portal/new" className="font-bold text-moss underline underline-offset-2">Request a quote from your account</Link>.</p>

          {done ? (
            <div className="mt-10 flex max-w-xl items-start gap-3 rounded-xl border-l-4 border-moss bg-white p-5 font-display" role="status">
              <CheckCircle2 className="mt-0.5 h-6 w-6 shrink-0 text-moss" />
              <div>
                <p className="text-lg font-bold">Message sent</p>
                <p className="text-stone">Thanks for reaching out. A confirmation is on its way to your inbox.</p>
                <button className="btn btn-line mt-4" onClick={() => setDone(false)}>Send another message</button>
              </div>
            </div>
          ) : (
            <form onSubmit={submit} noValidate className="mt-10 max-w-xl space-y-5">
              <div className="grid gap-5 sm:grid-cols-2">
                {field("name", "Your name", { autoComplete: "name" })}
                {field("email", "Email", { type: "email", autoComplete: "email" })}
              </div>
              <div className="grid gap-5 sm:grid-cols-2">
                {field("phone", "Phone (optional)", { type: "tel", autoComplete: "tel" })}
                {field("subject", "Subject")}
              </div>
              <div>
                <label htmlFor="message" className="label">Message</label>
                <textarea id="message" rows={6} className="input" value={form.message} onChange={update("message")} aria-invalid={!!errors.message} aria-describedby={errors.message ? "message-err" : undefined} maxLength={3000} />
                {errors.message && <p id="message-err" className="field-error">{errors.message}</p>}
              </div>
              {/* Honeypot: hidden from people, bots fill it in */}
              <div className="absolute -left-[9999px]" aria-hidden="true">
                <label>Website <input tabIndex={-1} autoComplete="off" value={form.website} onChange={update("website")} /></label>
              </div>
              <Turnstile onToken={onToken} />
              {errors._general && <p className="field-error" role="alert">{errors._general}</p>}
              <button className="btn btn-dark" disabled={sending}>{sending ? "Sending..." : "Send message"}</button>
            </form>
          )}
        </div>

        <aside className="self-start rounded-2xl bg-night p-7 font-display text-paper">
          <h2 className="text-2xl font-extrabold !text-paper">Contact details</h2>
          <ul className="mt-4 space-y-3 text-paper/80">
            {s?.email && <li className="flex gap-2"><Mail className="mt-1 h-4 w-4 shrink-0" /><a href={`mailto:${s.email}`} className="hover:text-paper">{s.email}</a></li>}
            {s?.phone && <li className="flex gap-2"><Phone className="mt-1 h-4 w-4 shrink-0" /><a href={`tel:${s.phone}`} className="hover:text-paper">{s.phone}</a></li>}
            {s?.address && <li className="flex gap-2"><MapPin className="mt-1 h-4 w-4 shrink-0" />{s.address}</li>}
          </ul>
          {s?.map_embed_url && (
            <iframe title="Our location" src={s.map_embed_url} loading="lazy" className="mt-6 h-64 w-full rounded-lg border-0" referrerPolicy="no-referrer-when-downgrade" />
          )}
        </aside>
      </section>
    </>
  );
}
