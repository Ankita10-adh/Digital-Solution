import { useEffect, useRef } from "react";

const SITE_KEY = import.meta.env.VITE_TURNSTILE_SITE_KEY;

/** Cloudflare Turnstile widget. Renders nothing if no site key is configured (dev). */
export default function Turnstile({ onToken }) {
  const ref = useRef(null);
  const cbRef = useRef(onToken);
  cbRef.current = onToken;
  useEffect(() => {
    if (!SITE_KEY) return;
    const render = () => window.turnstile?.render(ref.current, {
      sitekey: SITE_KEY,
      callback: (t) => cbRef.current(t),
      "expired-callback": () => cbRef.current(""),
    });
    if (window.turnstile) return render();
    const s = document.createElement("script");
    s.src = "https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit";
    s.async = true;
    s.onload = render;
    document.head.appendChild(s);
  }, []);
  return SITE_KEY ? <div ref={ref} /> : null;
}
export const turnstileEnabled = Boolean(SITE_KEY);
