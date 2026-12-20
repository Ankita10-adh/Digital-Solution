import { useEffect, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { Search } from "lucide-react";
import Seo from "../components/Seo";
import Pagination from "../components/Pagination";
import { ProjectCard } from "../components/Cards";
import { Empty, ErrorState, Loading } from "../components/States";
import { listOf, useGet } from "../api/hooks";

export function useDebounced(value, ms = 350) {
  const [v, setV] = useState(value);
  useEffect(() => { const t = setTimeout(() => setV(value), ms); return () => clearTimeout(t); }, [value, ms]);
  return v;
}

export default function Portfolio() {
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

  const cats = useGet("/project-categories/");
  const { data, isLoading, isError } = useGet("/projects/", { category__slug: category || undefined, search: search || undefined, page });
  const chip = (active) => `rounded-full border px-4 py-1.5 font-display text-sm font-medium ${active ? "border-night bg-night text-paper" : "border-night/20 bg-white hover:border-night"}`;

  return (
    <>
      <Seo title="Portfolio" description="Selected web and software projects." />
      <section className="wrap py-16 sm:py-20">
        <h1 className="page-title">Our work</h1><p className="mt-3 max-w-xl text-lg text-stone">A selection of websites, apps and systems we have built and shipped.</p>
        <div className="mt-8 flex flex-wrap items-center justify-between gap-4">
          <div className="flex flex-wrap gap-2" role="group" aria-label="Filter by category">
            <button className={chip(!category)} onClick={() => set({ category: "", page: "" })}>All</button>
            {listOf(cats.data).map((c) => (
              <button key={c.id} className={chip(category === c.slug)} onClick={() => set({ category: c.slug, page: "" })}>{c.name}</button>
            ))}
          </div>
          <label className="relative">
            <span className="sr-only">Search projects</span>
            <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-stone" />
            <input className="input rounded-full pl-9" placeholder="Search projects" value={q} onChange={(e) => setQ(e.target.value)} />
          </label>
        </div>

        {isLoading && <Loading />}
        {isError && <ErrorState />}
        {data && listOf(data).length === 0 && <Empty>No projects match that search. Try another category or keyword.</Empty>}
        <div className="mt-10 grid gap-x-8 gap-y-12 sm:grid-cols-2 lg:grid-cols-3">
          {listOf(data).map((p) => <ProjectCard key={p.id} p={p} />)}
        </div>
        {data?.count > 0 && <Pagination page={page} count={data.count} onChange={(n) => set({ page: n > 1 ? String(n) : "" })} />}
      </section>
    </>
  );
}
