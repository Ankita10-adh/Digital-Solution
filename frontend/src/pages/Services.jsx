import { Link } from "react-router-dom";
import { ArrowRight, Check } from "lucide-react";
import Seo from "../components/Seo";
import { Empty, ErrorState, Loading } from "../components/States";
import { Dhaka } from "../components/Visuals";
import { iconFor } from "../components/icons";
import { listOf, useGet } from "../api/hooks";

const TINTS = ["bg-ember-soft", "bg-sun-soft", "bg-lilac-soft", "bg-moss-soft"];

export default function Services() {
  const { data, isLoading, isError } = useGet("/services/");
  const items = listOf(data);
  return (
    <>
      <Seo title="Services" description="Web development, mobile apps, UI/UX design, custom software, e-commerce, cloud and cybersecurity." />
      <section className="dark-section">
        <div className="wrap py-16 sm:py-24">
          <p className="kicker text-sun">Services</p>
          <h1 className="page-title mt-5 max-w-3xl">From first sketch to production server</h1>
          <p className="mt-5 max-w-xl text-lg text-paper/75">Pick a service to see what's included and what it typically costs. Every project gets a fixed quote before work starts.</p>
        </div>
        <Dhaka height={14} />
      </section>

      <section className="wrap py-16">
        {isLoading && <Loading />}
        {isError && <ErrorState />}
        {!isLoading && !isError && items.length === 0 && <Empty>No services are listed yet.</Empty>}
        <div className="space-y-6">
          {items.map((svc, i) => {
            const Icon = iconFor(svc.icon);
            return (
              <article key={svc.id} id={svc.slug} className={`scroll-mt-24 grid gap-8 rounded-2xl p-7 sm:p-10 md:grid-cols-[1fr_1.2fr] ${TINTS[i % TINTS.length]}`}>
                <div>
                  <span className="grid h-14 w-14 place-items-center rounded-full bg-night text-paper"><Icon className="h-6 w-6" aria-hidden /></span>
                  <h2 className="mt-5 text-3xl font-extrabold sm:text-4xl">{svc.title}</h2>
                  <p className="mt-3 text-lg text-night/80">{svc.short_description}</p>
                  {svc.starting_price && <p className="mt-5 font-display text-xl font-bold">{svc.starting_price}</p>}
                  <Link to={`/portal/new?service=${svc.slug}`} className="btn btn-dark mt-6">Request this service <ArrowRight className="h-4 w-4" /></Link>
                </div>
                <div>
                  {svc.description && <p className="whitespace-pre-line text-night/85">{svc.description}</p>}
                  {svc.feature_list.length > 0 && (
                    <>
                      <p className="mt-6 font-display text-sm font-bold uppercase tracking-wide">What's included</p>
                      <ul className="mt-3 grid gap-2.5 sm:grid-cols-2">
                        {svc.feature_list.map((f) => <li key={f} className="flex items-start gap-2"><Check className="mt-1 h-4 w-4 shrink-0 text-moss" aria-hidden /> {f}</li>)}
                      </ul>
                    </>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      </section>
    </>
  );
}
