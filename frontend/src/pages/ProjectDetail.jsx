import { Link, useParams } from "react-router-dom";
import { ArrowLeft, Code2, ExternalLink } from "lucide-react";
import Seo from "../components/Seo";
import { ErrorState, Loading } from "../components/States";
import { useGet } from "../api/hooks";
import NotFound from "./NotFound";

export default function ProjectDetail() {
  const { slug } = useParams();
  const { data: p, isLoading, error } = useGet(`/projects/${slug}/`);
  if (isLoading) return <div className="wrap"><Loading /></div>;
  if (error?.response?.status === 404) return <NotFound />;
  if (error) return <div className="wrap"><ErrorState /></div>;
  return (
    <>
      <Seo title={p.title} description={p.summary} image={p.cover_image} />
      <article className="wrap py-14">
        <Link to="/portfolio" className="inline-flex items-center gap-1 font-display text-moss hover:underline"><ArrowLeft className="h-4 w-4" /> All projects</Link>
        <h1 className="page-title mt-4 max-w-3xl">{p.title}</h1>
        <p className="mt-3 max-w-2xl text-xl text-stone">{p.summary}</p>
        {p.cover_image && <img src={p.cover_image} alt="" className="mt-8 max-h-[32rem] w-full rounded-xl object-cover" />}
        <div className="mt-10 grid gap-10 md:grid-cols-[2fr_1fr]">
          <div className="whitespace-pre-line text-lg leading-relaxed">{p.description}</div>
          <dl className="space-y-4 self-start rounded-xl bg-white p-6 font-display">
            {p.client && <div><dt className="text-sm text-stone">Client</dt><dd>{p.client}</dd></div>}
            {p.category && <div><dt className="text-sm text-stone">Category</dt><dd>{p.category.name}</dd></div>}
            {p.technologies.length > 0 && (
              <div><dt className="text-sm text-stone">Built with</dt>
                <dd className="mt-1 flex flex-wrap gap-1.5">{p.technologies.map((t) => <span key={t.id} className="tag">{t.name}</span>)}</dd></div>
            )}
            <div className="flex flex-wrap gap-3 pt-2">
              {p.live_url && <a className="btn btn-dark" href={p.live_url} target="_blank" rel="noopener noreferrer"><ExternalLink className="h-4 w-4" /> Visit site</a>}
              {p.repo_url && <a className="btn btn-line" href={p.repo_url} target="_blank" rel="noopener noreferrer"><Code2 className="h-4 w-4" /> Source</a>}
            </div>
          </dl>
        </div>
        {p.images.length > 0 && (
          <div className="mt-12 grid gap-4 sm:grid-cols-2">
            {p.images.map((im) => (
              <figure key={im.id}>
                <img src={im.image} alt={im.caption || ""} loading="lazy" className="w-full rounded-lg object-cover" />
                {im.caption && <figcaption className="mt-1 font-display text-sm text-stone">{im.caption}</figcaption>}
              </figure>
            ))}
          </div>
        )}
      </article>
    </>
  );
}
