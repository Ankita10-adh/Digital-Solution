import { Mail } from "lucide-react";
import Seo from "../components/Seo";
import { Loading } from "../components/States";
import { listOf, useGet, useSettings } from "../api/hooks";

export default function About() {
  const { data: s } = useSettings();
  const team = useGet("/team/");
  return (
    <>
      <Seo title="About us" description={s?.background?.slice(0, 160)} />
      <section className="wrap py-16 sm:py-20">
        <h1 className="page-title max-w-3xl">About {s?.company_name || "us"}</h1>
        <p className="mt-6 max-w-2xl whitespace-pre-line text-xl leading-relaxed">
          {s?.background || "We are a small studio building web and software products for businesses in Nepal and beyond."}
        </p>
      </section>

      <section className="wrap grid gap-10 border-t border-night py-14 md:grid-cols-2">
        <div>
          <h2 className="text-3xl font-bold">Mission</h2>
          <p className="mt-3 max-w-md text-xl">{s?.mission || "Deliver reliable, human-centred software."}</p>
        </div>
        <div>
          <h2 className="text-3xl font-bold">Vision</h2>
          <p className="mt-3 max-w-md text-xl">{s?.vision || "Be the most trusted technology partner we can be."}</p>
        </div>
      </section>

      {s?.values?.length > 0 && (
        <section className="bg-night-2 py-16 text-paper">
          <div className="wrap">
            <h2 className="text-3xl font-extrabold !text-paper">What we value</h2>
            <dl className="mt-8 grid gap-x-10 gap-y-6 sm:grid-cols-2">
              {s.values.map((v) => (
                <div key={v.id} className="border-t border-paper/20 pt-4">
                  <dt className="font-display text-xl font-bold text-sun">{v.title}</dt>
                  <dd className="mt-1 text-paper/75">{v.description}</dd>
                </div>
              ))}
            </dl>
          </div>
        </section>
      )}

      <section className="wrap py-16">
        <h2 className="section-title">Meet the team</h2>
        {team.isLoading ? <Loading /> : (
          <div className="mt-8 grid gap-x-8 gap-y-10 sm:grid-cols-2 lg:grid-cols-3">
            {listOf(team.data).map((m) => (
              <article key={m.id}>
                <div className="aspect-square overflow-hidden rounded-xl bg-mist">
                  {m.photo ? <img src={m.photo} alt={m.name} loading="lazy" className="h-full w-full object-cover" /> : (
                    <div className="grid h-full place-items-center font-display text-5xl text-stone">{m.name[0]}</div>
                  )}
                </div>
                <h3 className="mt-3 text-xl font-bold">{m.name}</h3>
                <p className="font-display text-moss">{m.role}</p>
                {m.bio && <p className="mt-2 text-stone">{m.bio}</p>}
                <div className="mt-2 flex flex-wrap items-center gap-x-4 font-display text-sm text-moss">
                  {m.linkedin_url && <a href={m.linkedin_url} target="_blank" rel="noopener noreferrer" className="hover:underline">LinkedIn</a>}
                  {m.github_url && <a href={m.github_url} target="_blank" rel="noopener noreferrer" className="hover:underline">GitHub</a>}
                  {m.email && <a href={`mailto:${m.email}`} className="inline-flex items-center gap-1 hover:underline"><Mail className="h-4 w-4" /> Email</a>}
                </div>
              </article>
            ))}
          </div>
        )}
      </section>
    </>
  );
}
