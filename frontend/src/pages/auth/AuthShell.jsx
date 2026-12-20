import { Link } from "react-router-dom";
import { Check } from "lucide-react";
import { Helmet } from "react-helmet-async";
import { Dhaka, Mark } from "../../components/Visuals";

const POINTS = ["Request any service and get a fixed quote in NPR", "Follow progress step by step, any time", "Message the team directly, no more lost emails"];

export default function AuthShell({ title, subtitle, children, footer }) {
  return (
    <div className="grid min-h-screen lg:grid-cols-[1fr_1.1fr]">
      <Helmet><title>{title}</title><meta name="robots" content="noindex" /></Helmet>
      <aside className="dark-section relative hidden flex-col justify-between overflow-hidden p-12 lg:flex">
        <div className="pointer-events-none absolute -bottom-32 -left-32 h-96 w-96 rounded-full bg-moss/40 blur-3xl" aria-hidden />
        <Link to="/" className="relative flex items-center gap-2.5 font-display text-xl font-extrabold text-paper"><Mark /> Digital Solutions</Link>
        <div className="relative">
          <h2 className="max-w-md text-5xl font-extrabold">Your projects, in one place.</h2>
          <ul className="mt-8 space-y-4">
            {POINTS.map((p) => <li key={p} className="flex items-start gap-3 text-paper/80"><span className="mt-1 grid h-5 w-5 shrink-0 place-items-center rounded-full bg-ember text-night"><Check className="h-3 w-3" /></span>{p}</li>)}
          </ul>
        </div>
        <div className="relative"><Dhaka height={14} /></div>
      </aside>
      <main className="grid place-items-center bg-paper px-5 py-12">
        <div className="w-full max-w-md">
          <Link to="/" className="mb-8 flex items-center gap-2 font-display font-extrabold lg:hidden"><Mark className="h-8 w-8" /> Digital Solutions</Link>
          <h1 className="text-4xl font-extrabold">{title}</h1>
          <p className="mt-2 text-stone">{subtitle}</p>
          <div className="mt-8">{children}</div>
          <p className="mt-8 text-sm text-stone">{footer}</p>
        </div>
      </main>
    </div>
  );
}
