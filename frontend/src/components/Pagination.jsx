import { ChevronLeft, ChevronRight } from "lucide-react";

export default function Pagination({ page, count, pageSize = 9, onChange }) {
  const pages = Math.ceil(count / pageSize);
  if (pages <= 1) return null;
  const nums = Array.from({ length: pages }, (_, i) => i + 1);
  const btn = "grid h-9 min-w-9 place-items-center rounded border px-2 font-display text-sm";
  return (
    <nav className="mt-10 flex flex-wrap items-center gap-2" aria-label="Pagination">
      <button className={`${btn} border-mist disabled:opacity-40`} disabled={page <= 1} onClick={() => onChange(page - 1)} aria-label="Previous page">
        <ChevronLeft className="h-4 w-4" />
      </button>
      {nums.map((n) => (
        <button
          key={n}
          onClick={() => onChange(n)}
          aria-current={n === page ? "page" : undefined}
          className={`${btn} ${n === page ? "border-night bg-night text-paper" : "border-mist hover:border-night"}`}
        >
          {n}
        </button>
      ))}
      <button className={`${btn} border-mist disabled:opacity-40`} disabled={page >= pages} onClick={() => onChange(page + 1)} aria-label="Next page">
        <ChevronRight className="h-4 w-4" />
      </button>
    </nav>
  );
}
