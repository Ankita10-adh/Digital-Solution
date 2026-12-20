import { useEffect, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { Search } from "lucide-react";
import Seo from "../components/Seo";
import Pagination from "../components/Pagination";
import { PostRow } from "../components/Cards";
import { Empty, ErrorState, Loading } from "../components/States";
import { listOf, useGet } from "../api/hooks";
import { useDebounced } from "./Portfolio";

export default function Blog() {
  const [sp, setSp] = useSearchParams();
  const category = sp.get("category") || "";
  const page = Math.max(1, Number(sp.get("page")) || 1);
  const [q, setQ] = useState(sp.get("q") || "");
  const search = useDebounced(q);

  const set = (patch) => {
    const next = new URLSearchParams(sp);
    Object.entries(patch).forEach(([k, v]) => (v ? next.set(k, v) : next.delete(k)));
    setSp(next, { replace: true });
  };
  useEffect(() => {
    if (search !== (sp.get("q") || "")) set({ q: search, page: "" });
    /* eslint-disable-next-line react-hooks/exhaustive-deps */
  }, [search]);

  const cats = useGet("/blog/categories/");
  const { data, isLoading, isError } = useGet("/blog/posts/", { category__slug: category || undefined, search: search || undefined, page });
  const chip = (active) => `rounded-full border px-4 py-1.5 font-display text-sm font-medium ${active ? "border-night bg-night text-paper" : "border-night/20 bg-white hover:border-night"}`;

  return (
    <>
      <Seo title="Blog" description="Notes on building software, design and technology." />
      <section className="wrap py-16 sm:py-20">
        <h1 className="page-title">Notes from the studio</h1><p className="mt-3 max-w-xl text-lg text-stone">Practical advice on websites, apps and running a business online.</p>
        <div className="mt-8 flex flex-wrap items-center justify-between gap-4">
          <div className="flex flex-wrap gap-2" role="group" aria-label="Filter by category">
            <button className={chip(!category)} onClick={() => set({ category: "", page: "" })}>All</button>
            {listOf(cats.data).filter((c) => c.post_count > 0).map((c) => (
              <button key={c.id} className={chip(category === c.slug)} onClick={() => set({ category: c.slug, page: "" })}>
                {c.name} ({c.post_count})
              </button>
            ))}
          </div>
          <label className="relative">
            <span className="sr-only">Search posts</span>
            <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-stone" />
            <input className="input rounded-full pl-9" placeholder="Search posts" value={q} onChange={(e) => setQ(e.target.value)} />
          </label>
        </div>
        <div className="mt-8 border-b border-mist">
          {isLoading && <Loading />}
          {isError && <ErrorState />}
          {data && listOf(data).length === 0 && <Empty>No posts found. Try a different keyword or category.</Empty>}
          {listOf(data).map((post) => <PostRow key={post.id} post={post} />)}
        </div>
        {data?.count > 0 && <Pagination page={page} count={data.count} onChange={(n) => set({ page: n > 1 ? String(n) : "" })} />}
      </section>
    </>
  );
}
