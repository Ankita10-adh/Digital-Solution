import { useState } from "react";
import { Link } from "react-router-dom";
import { ArrowRight, MessageSquare, Plus } from "lucide-react";
import { useGet } from "../../api/hooks";
import { Loading, ErrorState } from "../../components/States";
import { StatusChip, fmtDate } from "../../components/Cards";
import { PaymentChip } from "../../components/PaymentUI";

const FILTERS = [["", "All"], ["submitted", "Submitted"], ["in_review", "In review"], ["quoted", "Quote sent"], ["in_progress", "In progress"], ["completed", "Completed"]];

export default function Requests() {
  const [status, setStatus] = useState("");
  const { data, isLoading, isError } = useGet("/portal/requests/", { status: status || undefined });
  const rows = Array.isArray(data) ? data : [];
  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap gap-2" role="group" aria-label="Filter by status">
          {FILTERS.map(([v, l]) => (
            <button key={v} onClick={() => setStatus(v)} className={`rounded-full border px-4 py-1.5 font-display text-sm font-medium ${status === v ? "border-night bg-night text-paper" : "border-night/20 bg-white hover:border-night"}`}>{l}</button>
          ))}
        </div>
        <Link to="/portal/new" className="btn btn-primary btn-sm"><Plus className="h-4 w-4" /> New request</Link>
      </div>

      {isLoading && <Loading />}
      {isError && <ErrorState />}
      {data && rows.length === 0 && (
        <div className="mt-8 rounded-2xl bg-white p-10 text-center">
          <h2 className="text-2xl font-extrabold">{status ? "Nothing with that status" : "No requests yet"}</h2>
          <p className="mx-auto mt-2 max-w-md text-stone">{status ? "Try another filter." : "Tell us what you'd like to build and we'll send a fixed quote within two working days."}</p>
          {!status && <Link to="/portal/new" className="btn btn-primary mt-6">Request your first service <ArrowRight className="h-4 w-4" /></Link>}
        </div>
      )}
      <ul className="mt-6 space-y-3">
        {rows.map((r) => (
          <li key={r.id}>
            <Link to={`/portal/requests/${r.id}`} className="card-hover grid items-center gap-3 rounded-xl bg-white p-5 sm:grid-cols-[1fr_auto]">
              <div className="min-w-0">
                <p className="font-display text-xs font-bold text-stone">{r.reference}{r.service_name ? `, ${r.service_name}` : ""}</p>
                <p className="mt-0.5 truncate text-xl font-bold">{r.title}</p>
                <p className="mt-1 flex flex-wrap gap-x-4 text-sm text-stone">
                  <span>Updated {fmtDate(r.updated_at)}</span>
                  {r.message_count > 0 && <span className="inline-flex items-center gap-1"><MessageSquare className="h-3.5 w-3.5" /> {r.message_count}</span>}
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2 sm:justify-end">
                {r.payment_summary && r.payment_summary.payment_status !== "not_quoted" && (r.status === "completed" || r.payment_summary.payment_status !== "unpaid") && (
                  <PaymentChip status={r.payment_summary.payment_status} label={r.payment_summary.payment_status_label} />
                )}
                <StatusChip status={r.status} label={r.status_label} />
              </div>
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}
