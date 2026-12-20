import { Link } from "react-router-dom";
import { ArrowUpRight } from "lucide-react";
import { Cover } from "./Visuals";

export const fmtDate = (d) => (d ? new Date(d).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" }) : "");
export const npr = (n) => `NPR ${Number(n).toLocaleString("en-IN", { maximumFractionDigits: 0 })}`;

export function ProjectCard({ p }) {
  return (
    <Link to={`/portfolio/${p.slug}`} className="card-hover group block overflow-hidden rounded-xl bg-white">
      <div className="aspect-[4/3] overflow-hidden">
        {p.cover_image ? (
          <img src={p.cover_image} alt="" loading="lazy" className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105" />
        ) : (
          <Cover id={p.id} title={p.title} className="h-full w-full transition-transform duration-500 group-hover:scale-105" />
        )}
      </div>
      <div className="p-5">
        <div className="flex items-start justify-between gap-3">
          <div>
            {p.category && <p className="font-display text-xs font-bold uppercase tracking-wide text-moss">{p.category.name}</p>}
            <h3 className="mt-1 text-xl font-bold">{p.title}</h3>
          </div>
          <ArrowUpRight className="mt-1 h-5 w-5 shrink-0 text-stone transition-colors group-hover:text-ember" />
        </div>
        <p className="mt-2 text-stone">{p.summary}</p>
        <div className="mt-3 flex flex-wrap gap-1.5">{p.technologies?.map((t) => <span key={t.id} className="tag">{t.name}</span>)}</div>
      </div>
    </Link>
  );
}

export function PostRow({ post }) {
  return (
    <article className="group grid gap-5 border-t border-mist py-8 sm:grid-cols-[240px_1fr]">
      <Link to={`/blog/${post.slug}`} className="block aspect-[16/10] overflow-hidden rounded-lg bg-mist" tabIndex={-1} aria-hidden>
        {post.cover_image ? <img src={post.cover_image} alt="" loading="lazy" className="h-full w-full object-cover" /> : <Cover id={post.id} title={post.title} className="h-full w-full" />}
      </Link>
      <div>
        <p className="flex flex-wrap gap-x-3 font-display text-sm text-stone">
          <time dateTime={post.published_at}>{fmtDate(post.published_at)}</time>
          {post.category && <span className="font-bold text-moss">{post.category.name}</span>}
          <span>{post.reading_time} min read</span>
        </p>
        <h2 className="mt-1.5 text-2xl font-bold"><Link to={`/blog/${post.slug}`} className="hover:text-moss">{post.title}</Link></h2>
        <p className="mt-2 text-stone">{post.excerpt}</p>
      </div>
    </article>
  );
}

export const STATUS_STYLE = {
  submitted: "bg-lilac-soft text-[#3A2A6B]",
  in_review: "bg-sun-soft text-[#6B4A00]",
  quoted: "bg-ember-soft text-[#8A2A10]",
  in_progress: "bg-moss-soft text-moss",
  completed: "bg-moss text-paper",
  cancelled: "bg-mist text-stone",
};

export function StatusChip({ status, label }) {
  return <span className={`inline-block whitespace-nowrap rounded-full px-3 py-1 font-display text-xs font-bold ${STATUS_STYLE[status] || "bg-mist"}`}>{label || status}</span>;
}
