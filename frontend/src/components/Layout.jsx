import { useEffect, useState } from "react";
import { Link, NavLink, Outlet, useLocation } from "react-router-dom";
import { ArrowUpRight, Mail, MapPin, Menu, MessageCircle, Phone, X, Clock } from "lucide-react";
import { useSettings } from "../api/hooks";
import { homeFor, useAuth } from "../context/AuthContext";
import { Dhaka, Mark } from "./Visuals";

const LINKS = [
  ["/", "Home"],
  ["/services", "Services"],
  ["/portfolio", "Our work"],
  ["/about", "About"],
  ["/blog", "Blog"],
  ["/contact", "Contact"],
];

function Navbar() {
  const { data: s } = useSettings();
  const { user, logout, isStaff } = useAuth();
  const [open, setOpen] = useState(false);
  const { pathname } = useLocation();
  useEffect(() => setOpen(false), [pathname]);
  const linkCls = ({ isActive }) =>
    `font-display text-[15px] font-medium py-1 border-b-2 transition-colors ${isActive ? "border-ember text-paper" : "border-transparent text-paper/70 hover:text-paper"}`;

  const account = user ? (
    <>
      <Link to={homeFor(user)} className="btn btn-light btn-sm">{isStaff ? "Dashboard" : "My portal"}</Link>
      <button onClick={logout} className="font-display text-sm text-paper/70 hover:text-paper">Sign out</button>
    </>
  ) : (
    <>
      <Link to="/login" className="font-display text-[15px] font-medium text-paper/80 hover:text-paper">Sign in</Link>
      <Link to="/portal/new" className="btn btn-primary btn-sm">Get a quote</Link>
    </>
  );

  return (
    <header className="dark-section sticky top-0 z-30 border-b border-paper/10 bg-night/95 backdrop-blur">
      <div className="wrap flex h-[68px] items-center justify-between gap-6">
        <Link to="/" className="flex items-center gap-2.5 font-display text-lg font-extrabold text-paper">
          <Mark /> <span className="hidden sm:inline">{s?.company_name || "Digital Solutions"}</span>
        </Link>
        <nav className="hidden items-center gap-6 lg:flex" aria-label="Main">
          {LINKS.map(([to, label]) => <NavLink key={to} to={to} end={to === "/"} className={linkCls}>{label}</NavLink>)}
        </nav>
        <div className="hidden items-center gap-4 lg:flex">{account}</div>
        <button className="lg:hidden" onClick={() => setOpen(!open)} aria-expanded={open} aria-label="Toggle menu">{open ? <X /> : <Menu />}</button>
      </div>
      {open && (
        <nav className="wrap flex flex-col gap-4 border-t border-paper/10 py-5 lg:hidden" aria-label="Mobile">
          {LINKS.map(([to, label]) => <NavLink key={to} to={to} end={to === "/"} className={linkCls}>{label}</NavLink>)}
          <div className="flex flex-wrap items-center gap-4 pt-2">{account}</div>
        </nav>
      )}
    </header>
  );
}

function Footer() {
  const { data: s } = useSettings();
  const socials = [[s?.facebook_url, "Facebook"], [s?.linkedin_url, "LinkedIn"], [s?.github_url, "GitHub"], [s?.instagram_url, "Instagram"]].filter(([u]) => u);
  return (
    <footer className="dark-section mt-0">
      <Dhaka height={16} />
      <div className="wrap grid gap-12 py-16 md:grid-cols-[1.5fr_1fr_1fr_1.3fr]">
        <div>
          <p className="flex items-center gap-2.5 font-display text-xl font-extrabold text-paper"><Mark /> {s?.company_name || "Digital Solutions"}</p>
          <p className="mt-4 max-w-xs text-paper/70">{s?.tagline || "Websites, apps and custom software for businesses in Nepal."}</p>
          <div className="mt-5 flex flex-wrap gap-x-5 gap-y-1 font-display text-sm">
            {socials.map(([url, label]) => <a key={label} href={url} target="_blank" rel="noopener noreferrer" className="text-paper/70 underline-offset-4 hover:text-sun hover:underline">{label}</a>)}
          </div>
        </div>
        <nav aria-label="Footer">
          <p className="font-display text-sm font-bold text-sun">Explore</p>
          <ul className="mt-4 space-y-2.5">{LINKS.map(([to, label]) => <li key={to}><Link to={to} className="text-paper/75 hover:text-paper">{label}</Link></li>)}</ul>
        </nav>
        <div>
          <p className="font-display text-sm font-bold text-sun">Clients</p>
          <ul className="mt-4 space-y-2.5">
            <li><Link to="/portal/new" className="text-paper/75 hover:text-paper">Request a service</Link></li>
            <li><Link to="/portal" className="text-paper/75 hover:text-paper">Client portal</Link></li>
            <li><Link to="/register" className="text-paper/75 hover:text-paper">Create account</Link></li>
            <li><Link to="/login" className="text-paper/75 hover:text-paper">Sign in</Link></li>
          </ul>
        </div>
        <div>
          <p className="font-display text-sm font-bold text-sun">Get in touch</p>
          <ul className="mt-4 space-y-3 text-paper/80">
            {s?.email && <li className="flex gap-2.5"><Mail className="mt-1 h-4 w-4 shrink-0 text-ember" /><a href={`mailto:${s.email}`} className="hover:text-paper">{s.email}</a></li>}
            {s?.phone && <li className="flex gap-2.5"><Phone className="mt-1 h-4 w-4 shrink-0 text-ember" /><a href={`tel:${s.phone}`} className="hover:text-paper">{s.phone}</a></li>}
            {s?.address && <li className="flex gap-2.5"><MapPin className="mt-1 h-4 w-4 shrink-0 text-ember" />{s.address}</li>}
            {s?.working_hours && <li className="flex gap-2.5"><Clock className="mt-1 h-4 w-4 shrink-0 text-ember" />{s.working_hours}</li>}
          </ul>
        </div>
      </div>
      <div className="border-t border-paper/10">
        <div className="wrap flex flex-wrap justify-between gap-2 py-5 font-display text-sm text-paper/60">
          <span>&copy; {new Date().getFullYear()} {s?.company_name || "Digital Solutions"}. All rights reserved.</span>
          <span className="inline-flex items-center gap-1">Built in Pokhara <ArrowUpRight className="h-3.5 w-3.5" /></span>
        </div>
      </div>
    </footer>
  );
}

function WhatsApp() {
  const { data: s } = useSettings();
  const num = (s?.whatsapp || "").replace(/\D/g, "");
  if (!num) return null;
  return (
    <a href={`https://wa.me/${num}`} target="_blank" rel="noopener noreferrer" aria-label="Chat with us on WhatsApp"
      className="fixed bottom-5 left-5 z-40 inline-flex items-center gap-2 rounded-full bg-ember py-3 pl-4 pr-5 font-display text-sm font-bold text-night shadow-xl transition-transform hover:-translate-y-0.5">
      <MessageCircle className="h-5 w-5" /> <span className="hidden sm:inline">Chat with us</span>
    </a>
  );
}

export default function Layout() {
  const { pathname, hash } = useLocation();
  useEffect(() => {
    if (!hash) {
      window.scrollTo(0, 0);
      return undefined;
    }
    const id = hash.slice(1);
    const tryScroll = () => {
      const el = document.getElementById(id);
      if (el) { el.scrollIntoView({ behavior: "smooth" }); return true; }
      return false;
    };
    if (tryScroll()) return undefined;
    // Retry briefly in case the target section loads asynchronously (e.g. /services#slug)
    const t = setTimeout(tryScroll, 300);
    return () => clearTimeout(t);
  }, [pathname, hash]);
  return (
    <>
      <a href="#main" className="sr-only focus:not-sr-only focus:fixed focus:left-3 focus:top-3 focus:z-50 focus:rounded focus:bg-ember focus:px-3 focus:py-2">Skip to content</a>
      <Navbar />
      <main id="main"><Outlet /></main>
      <Footer />
      <WhatsApp />
    </>
  );
}
