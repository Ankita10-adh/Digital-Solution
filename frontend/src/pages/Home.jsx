import { useState } from "react";
import { Link } from "react-router-dom";
import { ArrowRight, ArrowUpRight, Check, Plus } from "lucide-react";
import Seo from "../components/Seo";
import { ProjectCard } from "../components/Cards";
import { Dhaka, HeroVisual } from "../components/Visuals";
import { Loading } from "../components/States";
import { iconFor } from "../components/icons";
import { listOf, useGet, useSettings } from "../api/hooks";

const TECH = ["React", "Django", "Python", "PostgreSQL", "Flutter", "Figma", "Node.js", "Docker", "Tailwind", "REST APIs", "Cloud hosting", "Security"];

// Each bento tile gets its own colour and size, so the grid feels designed rather than stamped out.
const TILES = [
  { span: "lg:col-span-3", cls: "bg-night text-paper", chip: "bg-ember text-night", price: "text-sun" },
  { span: "lg:col-span-3", cls: "bg-ember-soft text-night", chip: "bg-night text-paper", price: "text-[#8A2A10]" },
  { span: "lg:col-span-2", cls: "bg-sun-soft text-night", chip: "bg-night text-sun", price: "text-[#6B4A00]" },
  { span: "lg:col-span-2", cls: "bg-lilac-soft text-night", chip: "bg-night text-lilac", price: "text-[#3A2A6B]" },
  { span: "lg:col-span-2", cls: "bg-moss-soft text-night", chip: "bg-moss text-paper", price: "text-moss" },
  { span: "lg:col-span-3", cls: "bg-white text-night", chip: "bg-ember text-night", price: "text-moss" },
  { span: "lg:col-span-3", cls: "bg-night-2 text-paper", chip: "bg-sun text-night", price: "text-sun" },
];

const PROCESS = [
  ["Discover", "We learn your business, users and goals, then agree on scope and a fixed quote."],
  ["Design", "Wireframes and clickable prototypes you can react to before we write code."],
  ["Build", "Short sprints with demos every week, so there are never surprises."],
  ["Launch", "Testing, security checks and deployment handled for you."],
  ["Support", "Training, monitoring and improvements long after go-live."],
];

const WHY = [
  ["Quotes in NPR, fixed upfront", "No surprise invoices. You approve the price before work starts."],
  ["Local team, same timezone", "Call, WhatsApp or visit. Replies come the same working day."],
  ["You own everything", "Source code, designs and domains are yours when the project is paid."],
];

function Faq({ item }) {
  const [open, setOpen] = useState(false);
  return (
    <div className="border-t border-night/15">
      <button className="flex w-full items-center justify-between gap-4 py-5 text-left font-display text-lg font-bold" aria-expanded={open} onClick={() => setOpen(!open)}>
        {item.question}
        <Plus className={`h-5 w-5 shrink-0 transition-transform ${open ? "rotate-45 text-ember" : ""}`} />
      </button>
      {open && <p className="max-w-2xl pb-5 text-stone">{item.answer}</p>}
    </div>
  );
}

export default function Home() {
  const { data: s } = useSettings();
  const services = useGet("/services/");
  const featured = useGet("/projects/", { is_featured: true, page_size: 3 });
  const testimonials = useGet("/testimonials/");
  const faqs = useGet("/faqs/");
  const quotes = listOf(testimonials.data).slice(0, 3);
  const stats = s?.stats || [];

  return (
    <>
      <Seo />
      {/* ---------- Hero ---------- */}
      <section className="dark-section relative overflow-hidden">
        <div className="pointer-events-none absolute -right-40 -top-40 h-[34rem] w-[34rem] rounded-full bg-moss/40 blur-3xl" aria-hidden />
        <div className="wrap relative grid items-center gap-12 pb-20 pt-14 lg:grid-cols-[1.05fr_1fr] lg:pb-28 lg:pt-20">
          <div>
            <p className="kicker text-sun"><span className="h-2 w-2 rounded-full bg-ember" /> {s?.tagline || "Software studio in Pokhara, Nepal"}</p>
            <h1 className="mt-6 text-5xl font-extrabold sm:text-7xl">{s?.hero_title || "Software your business can grow on."}</h1>
            <p className="mt-6 max-w-lg text-lg text-paper/75 sm:text-xl">
              {s?.hero_subtitle || "Websites, mobile apps and custom systems for Nepali businesses, built by a team you can actually talk to."}
            </p>
            <div className="mt-9 flex flex-wrap gap-3">
              <Link to="/portal/new" className="btn btn-primary">Start your project <ArrowRight className="h-4 w-4" /></Link>
              <Link to="/portfolio" className="btn btn-line-light">See our work</Link>
            </div>
            {stats.length > 0 && (
              <dl className="mt-12 grid max-w-lg grid-cols-2 gap-x-8 gap-y-5 sm:grid-cols-4">
                {stats.map((st) => (
                  <div key={st.id}>
                    <dt className="sr-only">{st.label}</dt>
                    <dd><span className="block font-display text-3xl font-extrabold text-sun">{st.value}</span><span className="text-sm text-paper/65">{st.label}</span></dd>
                  </div>
                ))}
              </dl>
            )}
          </div>
          <HeroVisual />
        </div>
        <Dhaka height={16} />
      </section>

      {/* ---------- Tech strip ---------- */}
      <section className="overflow-hidden border-b border-mist bg-paper-2 py-5" aria-label="Technologies we work with">
        <div className="flex w-max animate-marquee gap-3">
          {[...TECH, ...TECH].map((t, i) => <span key={i} className="rounded-full border border-night/15 bg-paper px-4 py-1.5 font-display text-sm font-medium" aria-hidden={i >= TECH.length}>{t}</span>)}
        </div>
      </section>

      {/* ---------- Services (bento) ---------- */}
      <section className="wrap py-20 sm:py-28">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="font-display text-sm font-bold uppercase tracking-wide text-moss">What we do</p>
            <h2 className="section-title mt-2 max-w-xl">Everything a growing business needs to go digital</h2>
          </div>
          <Link to="/services" className="btn btn-line btn-sm">All services <ArrowRight className="h-4 w-4" /></Link>
        </div>
        {services.isLoading ? <Loading /> : (
          <div className="mt-12 grid gap-4 sm:grid-cols-2 lg:grid-cols-6">
            {listOf(services.data).slice(0, 7).map((svc, i) => {
              const t = TILES[i % TILES.length];
              const Icon = iconFor(svc.icon);
              return (
                <Link key={svc.id} to={`/services#${svc.slug}`} className={`card-hover group flex flex-col justify-between rounded-xl p-6 sm:p-7 ${t.span} ${t.cls}`}>
                  <div>
                    <span className={`grid h-11 w-11 place-items-center rounded-full ${t.chip}`}><Icon className="h-5 w-5" aria-hidden /></span>
                    <h3 className={`mt-5 text-2xl font-bold ${t.cls.includes("text-paper") ? "text-paper" : ""}`}>{svc.title}</h3>
                    <p className="mt-2 opacity-80">{svc.short_description}</p>
                  </div>
                  <div className="mt-6 flex items-center justify-between">
                    <span className={`font-display text-sm font-bold ${t.price}`}>{svc.starting_price}</span>
                    <ArrowUpRight className="h-5 w-5 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
                  </div>
                </Link>
              );
            })}
          </div>
        )}
      </section>

      {/* ---------- Process ---------- */}
      <section className="dark-section py-20 sm:py-28">
        <div className="wrap">
          <p className="font-display text-sm font-bold uppercase tracking-wide text-sun">How we work</p>
          <h2 className="section-title mt-2 max-w-2xl">A clear process from first call to launch day</h2>
          <ol className="mt-14 grid gap-10 md:grid-cols-5 md:gap-6">
            {PROCESS.map(([title, text], i) => (
              <li key={title} className="relative">
                <span className="font-display text-6xl font-extrabold text-ember">{String(i + 1).padStart(2, "0")}</span>
                <h3 className="mt-2 text-xl font-bold">{title}</h3>
                <p className="mt-2 text-paper/70">{text}</p>
              </li>
            ))}
          </ol>
        </div>
      </section>

      {/* ---------- Featured work ---------- */}
      <section className="wrap py-20 sm:py-28">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="font-display text-sm font-bold uppercase tracking-wide text-moss">Selected work</p>
            <h2 className="section-title mt-2">Projects we're proud of</h2>
          </div>
          <Link to="/portfolio" className="btn btn-line btn-sm">Full portfolio <ArrowRight className="h-4 w-4" /></Link>
        </div>
        {featured.isLoading ? <Loading /> : (
          <div className="mt-12 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">{listOf(featured.data).map((p) => <ProjectCard key={p.id} p={p} />)}</div>
        )}
      </section>

      {/* ---------- Why us ---------- */}
      <section className="relative overflow-hidden border-y border-moss/15 bg-gradient-to-br from-[#E3EEE9] via-[#EDF3EF] to-[#DCE8E2] py-20 sm:py-24">
        <div className="pointer-events-none absolute -left-24 -top-24 h-72 w-72 rounded-full bg-moss/10 blur-3xl" aria-hidden />
        <div className="pointer-events-none absolute -bottom-24 -right-24 h-72 w-72 rounded-full bg-night/5 blur-3xl" aria-hidden />
        <div className="wrap relative">
          <p className="font-display text-sm font-bold uppercase tracking-wide text-moss">Our promise</p>
          <h2 className="section-title mt-2 max-w-2xl">Why businesses choose us</h2>
          <div className="mt-12 grid gap-6 md:grid-cols-3">
            {WHY.map(([t, d]) => (
              <div key={t} className="rounded-2xl border border-night/10 bg-white/80 p-7 shadow-sm backdrop-blur-sm transition-all duration-300 hover:-translate-y-0.5 hover:border-moss/30 hover:shadow-md">
                <span className="grid h-9 w-9 place-items-center rounded-full bg-moss text-paper shadow-sm"><Check className="h-4 w-4" /></span>
                <h3 className="mt-5 text-2xl font-bold text-night">{t}</h3>
                <p className="mt-2 text-stone">{d}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ---------- Testimonials ---------- */}
      {quotes.length > 0 && (
        <section className="wrap py-20 sm:py-28">
          <h2 className="section-title">What clients say</h2>
          <div className="mt-12 grid gap-6 md:grid-cols-3">
            {quotes.map((t, i) => (
              <figure key={t.id} className={`rounded-xl p-7 ${["bg-lilac-soft", "bg-ember-soft", "bg-moss-soft"][i % 3]}`}>
                <blockquote className="font-display text-xl font-medium leading-snug">&ldquo;{t.message}&rdquo;</blockquote>
                <figcaption className="mt-6 flex items-center gap-3 font-display">
                  {t.photo ? <img src={t.photo} alt="" className="h-11 w-11 rounded-full object-cover" /> : <span className="grid h-11 w-11 place-items-center rounded-full bg-night font-bold text-paper">{t.client_name[0]}</span>}
                  <span><span className="block font-bold">{t.client_name}</span><span className="block text-sm text-night/70">{[t.position, t.company].filter(Boolean).join(", ")}</span></span>
                </figcaption>
              </figure>
            ))}
          </div>
        </section>
      )}

      {/* ---------- FAQ ---------- */}
      {listOf(faqs.data).length > 0 && (
        <section className="wrap grid gap-10 pb-20 md:grid-cols-[1fr_1.6fr] sm:pb-28">
          <div><h2 className="section-title">Questions we hear a lot</h2><p className="mt-4 text-stone">Can't find yours? <Link to="/contact" className="font-bold text-moss underline underline-offset-2">Ask us directly</Link>.</p></div>
          <div className="border-b border-night/15">{listOf(faqs.data).map((f) => <Faq key={f.id} item={f} />)}</div>
        </section>
      )}

      {/* ---------- Call to action ---------- */}
      <section className="dark-section relative overflow-hidden bg-gradient-to-br from-[#0F3D37] via-[#134E44] to-[#0B2A26]">
        <div className="pointer-events-none absolute -right-28 -top-28 h-80 w-80 rounded-full bg-moss/40 blur-3xl" aria-hidden />
        <div className="pointer-events-none absolute -bottom-24 left-1/4 h-64 w-64 rounded-full bg-ember/15 blur-3xl" aria-hidden />
        <Dhaka height={14} colors={["#17695A", "#FFC857", "#F1F4EA"]} />
        <div className="wrap relative flex flex-wrap items-center justify-between gap-8 py-16 sm:py-20">
          <div>
            <p className="font-display text-sm font-bold uppercase tracking-wide text-sun">Start today</p>
            <h2 className="mt-2 max-w-xl text-4xl font-extrabold text-paper sm:text-5xl">Ready to build something that works?</h2>
            <p className="mt-3 max-w-lg text-paper/75">Create a free account, tell us what you need and track your quote and progress online.</p>
          </div>
          <div className="flex flex-wrap gap-3">
            <Link to="/portal/new" className="btn btn-primary">Request a quote <ArrowRight className="h-4 w-4" /></Link>
            <Link to="/contact" className="btn btn-line-light">Talk to us first</Link>
          </div>
        </div>
      </section>
    </>
  );
}
