import { useId } from "react";

/** Dhaka-topi inspired band: a nod to Nepali textile, used as a divider and accent. */
export function Dhaka({ className = "", height = 14, colors = ["#FF5C39", "#FFC857", "#B8A1FF"] }) {
  const id = useId().replace(/:/g, "");
  const w = height * 2;
  return (
    <svg className={className} width="100%" height={height} aria-hidden="true" focusable="false">
      <defs>
        <pattern id={id} width={w} height={height} patternUnits="userSpaceOnUse">
          <path d={`M0 ${height} L${height / 2} 0 L${height} ${height}Z`} fill={colors[0]} />
          <path d={`M${height} ${height} L${height * 1.5} 0 L${w} ${height}Z`} fill={colors[1]} />
          <path d={`M${height / 2} ${height} L${height} ${height * 0.35} L${height * 1.5} ${height}Z`} fill={colors[2]} opacity=".85" />
        </pattern>
      </defs>
      <rect width="100%" height={height} fill={`url(#${id})`} />
    </svg>
  );
}

export function Mark({ className = "h-9 w-9" }) {
  return (
    <svg viewBox="0 0 32 32" className={className} aria-hidden="true">
      <rect width="32" height="32" rx="9" fill="#FF5C39" />
      <path d="M6 24 L12 12 L16 19 L19 15 L26 24 Z" fill="#0B2623" />
      <circle cx="22" cy="9" r="3" fill="#FFC857" />
    </svg>
  );
}

const COVERS = [
  ["#12403B", "#17695A", "#FFC857"],
  ["#3A2A6B", "#6C4FD1", "#FF5C39"],
  ["#7A2A12", "#FF5C39", "#FFEFC2"],
  ["#0B2623", "#1B5750", "#B8A1FF"],
];

/** Generated cover for projects without an uploaded image, so cards never look empty. */
export function Cover({ id = 0, title = "", className = "" }) {
  const [a, b, c] = COVERS[id % COVERS.length];
  const initials = title.split(" ").filter(Boolean).slice(0, 2).map((w) => w[0]).join("").toUpperCase();
  return (
    <div className={`relative grid place-items-center overflow-hidden ${className}`} style={{ background: `linear-gradient(135deg, ${a}, ${b})` }} aria-hidden="true">
      <svg className="absolute inset-0 h-full w-full opacity-30" preserveAspectRatio="xMidYMid slice" viewBox="0 0 200 150">
        <circle cx="160" cy="35" r="22" fill={c} />
        <path d="M0 150 L50 70 L85 115 L120 60 L200 150Z" fill="#000" opacity=".25" />
        <path d="M0 150 L30 110 L70 150Z" fill={c} opacity=".5" />
      </svg>
      <span className="relative font-display text-5xl font-extrabold text-paper/90">{initials}</span>
    </div>
  );
}

/** Decorative product mockup for the hero: a browser dashboard, a phone and floating notifications. */
export function HeroVisual() {
  return (
    <div className="relative mx-auto h-[420px] w-full max-w-xl select-none sm:h-[470px]" aria-hidden="true">
      <div className="absolute inset-x-0 top-6 rounded-xl border border-paper/15 bg-paper shadow-2xl">
        <div className="flex items-center gap-2 border-b border-mist px-4 py-3">
          <span className="h-2.5 w-2.5 rounded-full bg-ember" /><span className="h-2.5 w-2.5 rounded-full bg-sun" /><span className="h-2.5 w-2.5 rounded-full bg-moss" />
          <span className="ml-3 flex-1 rounded-full bg-mist/70 px-3 py-1 font-display text-xs text-stone">yourbusiness.com.np</span>
        </div>
        <div className="grid grid-cols-[56px_1fr] gap-4 p-4">
          <div className="space-y-2">
            {[0, 1, 2, 3, 4].map((i) => <div key={i} className={`h-7 rounded-md ${i === 0 ? "bg-night" : "bg-mist"}`} />)}
          </div>
          <div className="space-y-3">
            <div className="grid grid-cols-3 gap-2.5">
              {[["bg-ember-soft", "Orders", "128"], ["bg-sun-soft", "Revenue", "4.2L"], ["bg-lilac-soft", "Visitors", "9.1k"]].map(([bg, l, v]) => (
                <div key={l} className={`${bg} rounded-lg p-2.5`}><p className="font-display text-[10px] text-stone">{l}</p><p className="font-display text-lg font-extrabold text-night">{v}</p></div>
              ))}
            </div>
            <div className="flex h-24 items-end gap-1.5 rounded-lg bg-night p-3">
              {[40, 62, 48, 80, 58, 90, 72, 100, 84, 96].map((h, i) => <div key={i} className="flex-1 rounded-sm bg-gradient-to-t from-ember to-sun" style={{ height: `${h}%` }} />)}
            </div>
            <div className="space-y-1.5">
              {[0, 1].map((i) => <div key={i} className="flex items-center gap-2 rounded-md bg-white p-2"><span className="h-5 w-5 rounded-full bg-moss-soft" /><span className="h-2 flex-1 rounded bg-mist" /><span className="h-2 w-8 rounded bg-ember/60" /></div>)}
            </div>
          </div>
        </div>
      </div>
      <div className="absolute -bottom-2 right-2 h-64 w-32 rounded-[26px] border-4 border-night-3 bg-night-2 p-2 shadow-2xl sm:right-6 sm:h-72 sm:w-36">
        <div className="mb-2 h-1 w-10 rounded-full bg-paper/30 mx-auto" />
        <div className="h-16 rounded-xl bg-gradient-to-br from-ember to-sun" />
        <div className="mt-2 space-y-1.5">{[0, 1, 2].map((i) => <div key={i} className="flex gap-1.5"><span className="h-8 w-8 rounded-lg bg-paper/15" /><span className="flex-1 space-y-1"><span className="block h-2 rounded bg-paper/30" /><span className="block h-2 w-2/3 rounded bg-paper/15" /></span></div>)}</div>
        <div className="mt-3 h-7 rounded-full bg-ember" />
      </div>
      <div className="absolute -left-2 top-0 animate-floaty rounded-full bg-sun px-4 py-2 font-display text-sm font-bold text-night shadow-lg sm:-left-6">New order: NPR 12,400</div>
      <div className="absolute bottom-10 left-0 animate-floaty rounded-full bg-moss px-4 py-2 font-display text-sm font-bold text-paper shadow-lg [animation-delay:-3s] sm:-left-4">Live in 3 weeks</div>
    </div>
  );
}
