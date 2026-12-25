import { useEffect, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { CheckCircle2, X, XCircle } from "lucide-react";
import { api, parseErrors } from "../api/client";
import { listOf } from "../api/hooks";
import Pagination from "../components/Pagination";
import { fmtDate, npr } from "../components/Cards";
import {
  PaymentChip, PaymentMethodIcon, PaymentSummaryBar, ReceiptModal, ReceiptThumb, SandboxBadge,
} from "../components/PaymentUI";
import { useToast } from "../components/Toast";

const STATUSES = [
  ["", "All"],
  ["pending", "Pending verification"],
  ["paid", "Paid"],
  ["rejected", "Rejected"],
  ["failed", "Failed"],
];

const METHODS = [
  ["", "All methods"],
  ["esewa", "eSewa"],
  ["khalti", "Khalti"],
  ["bank_transfer", "Bank transfer"],
  ["cash", "Cash"],
];

const PAGE_SIZE = 20;
const time = (d) => new Date(d).toLocaleString("en-GB", { day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" });

export default function AdminPayments() {
  const [status, setStatus] = useState("");
  const [method, setMethod] = useState("");
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [openId, setOpenId] = useState(null);
  const [viewReceipt, setViewReceipt] = useState(null);

  const params = {
    status: status || undefined,
    method: method || undefined,
    search: search || undefined,
    page,
    page_size: PAGE_SIZE,
  };
  const list = useQuery({
    queryKey: ["admin", "payments", params],
    queryFn: () => api.get("/admin/payments/", { params }).then((r) => r.data),
    placeholderData: (p) => p,
  });
  const stats = useQuery({
    queryKey: ["admin", "stats"],
    queryFn: () => api.get("/admin/dashboard-stats/").then((r) => r.data),
  });
  const rows = listOf(list.data);

  return (
    <div>
      <h1 className="text-3xl font-bold">Payments</h1>
      <p className="mt-1 text-sm text-stone">
        Track client payments (partial and full), inspect uploaded receipt photos, and verify cash or bank transfers.
      </p>

      {stats.data?.payments && (
        <div className="mt-5 grid gap-px overflow-hidden rounded border border-mist bg-mist sm:grid-cols-3">
          <div className="bg-white p-4">
            <p className="text-3xl font-bold">{stats.data.payments.pending}</p>
            <p className="text-sm text-stone">Pending verification</p>
          </div>
          <div className="bg-white p-4">
            <p className="text-3xl font-bold text-moss">{npr(stats.data.payments.paid_total)}</p>
            <p className="text-sm text-stone">Total collected</p>
          </div>
          <div className="bg-white p-4">
            <p className="text-3xl font-bold">{stats.data.payments.unpaid_completed}</p>
            <p className="text-sm text-stone">Completed requests with balance due</p>
          </div>
        </div>
      )}

      <div className="mt-5 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap gap-2" role="group" aria-label="Filter by status">
          {STATUSES.map(([v, l]) => (
            <button
              key={v}
              onClick={() => { setStatus(v); setPage(1); }}
              className={`rounded-full border px-3.5 py-1 text-sm ${status === v ? "border-night bg-night text-paper" : "border-night/20 bg-white hover:border-night"}`}
            >
              {l}
            </button>
          ))}
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <select
            aria-label="Filter by method"
            className="input w-44"
            value={method}
            onChange={(e) => { setMethod(e.target.value); setPage(1); }}
          >
            {METHODS.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
          </select>
          <input
            className="input w-64"
            placeholder="Search reference, customer or request"
            aria-label="Search payments"
            value={search}
            onChange={(e) => { setSearch(e.target.value); setPage(1); }}
          />
        </div>
      </div>

      <div className="mt-4 overflow-x-auto rounded-lg border border-mist bg-white">
        <table className="w-full min-w-[820px] text-left text-sm">
          <thead className="border-b border-mist bg-paper text-stone">
            <tr>
              {["Payment", "Request", "Customer", "Method", "Amount", "Receipt", "Status", "Date"].map((h) => (
                <th key={h} className="px-3 py-2 font-medium">{h}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {list.isLoading && <tr><td colSpan={8} className="px-3 py-6 text-stone">Loading...</td></tr>}
            {list.data && rows.length === 0 && (
              <tr><td colSpan={8} className="px-3 py-8 text-stone">No payments found.</td></tr>
            )}
            {rows.map((p) => (
              <tr key={p.id} onClick={() => setOpenId(p.id)} className="cursor-pointer border-b border-mist last:border-0 hover:bg-paper/60">
                <td className="px-3 py-2">
                  <button className="text-left font-medium" onClick={(e) => { e.stopPropagation(); setOpenId(p.id); }}>
                    {p.reference}
                  </button>
                  <div className="text-xs text-stone">{p.kind_label}</div>
                </td>
                <td className="px-3 py-2">
                  <div className="font-medium">{p.request_reference}</div>
                  <div className="max-w-[200px] truncate text-xs text-stone">{p.request_title}</div>
                </td>
                <td className="px-3 py-2">
                  {p.customer_name}
                  <div className="text-xs text-stone">{p.customer_email}</div>
                </td>
                <td className="px-3 py-2">
                  <span className="inline-flex items-center gap-1.5 font-medium">
                    <PaymentMethodIcon method={p.method} className="h-3.5 w-3.5 text-moss" />
                    {p.method_label}
                  </span>
                  {p.is_sandbox && <div className="mt-0.5"><SandboxBadge /></div>}
                </td>
                <td className="px-3 py-2 font-bold">{npr(p.amount)}</td>
                <td className="px-3 py-2" onClick={(e) => e.stopPropagation()}>
                  {p.receipt ? (
                    <ReceiptThumb url={p.receipt} reference={p.reference} onOpen={(url, ref) => setViewReceipt({ url, ref })} />
                  ) : (
                    <span className="text-xs text-stone">None</span>
                  )}
                </td>
                <td className="px-3 py-2"><PaymentChip status={p.status} label={p.status_label} /></td>
                <td className="px-3 py-2 text-stone">{fmtDate(p.paid_at || p.created_at)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {list.data?.count > 0 && <Pagination page={page} count={list.data.count} pageSize={PAGE_SIZE} onChange={setPage} />}
      {openId !== null && (
        <PaymentDrawer
          key={openId}
          id={openId}
          onClose={() => setOpenId(null)}
          onOpenReceipt={(url, ref) => setViewReceipt({ url, ref })}
        />
      )}
      {viewReceipt && (
        <ReceiptModal url={viewReceipt.url} reference={viewReceipt.ref} onClose={() => setViewReceipt(null)} />
      )}
    </div>
  );
}

function PaymentDrawer({ id, onClose, onOpenReceipt }) {
  const qc = useQueryClient();
  const toast = useToast();
  const [adminNote, setAdminNote] = useState("");
  const payment = useQuery({
    queryKey: ["admin", "payment", id],
    queryFn: () => api.get(`/admin/payments/${id}/`).then((r) => r.data),
  });

  useEffect(() => {
    const onKey = (e) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  const verify = useMutation({
    mutationFn: (action) => api.post(`/admin/payments/${id}/verify/`, { action, admin_note: adminNote }).then((r) => r.data),
    onSuccess: (_data, action) => {
      toast(action === "approve" ? "Payment marked as paid" : "Payment rejected");
      setAdminNote("");
      qc.invalidateQueries({ queryKey: ["admin", "payments"] });
      qc.invalidateQueries({ queryKey: ["admin", "payment", id] });
      qc.invalidateQueries({ queryKey: ["admin", "requests"] });
      qc.invalidateQueries({ queryKey: ["admin", "request-payments"] });
      qc.invalidateQueries({ queryKey: ["admin", "stats"] });
    },
    onError: (err) => toast(parseErrors(err)._general || "Could not update payment", "err"),
  });

  const p = payment.data;
  const s = p?.request_payment_summary;

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-night/50" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <aside className="flex h-full w-full max-w-lg flex-col bg-paper shadow-xl" role="dialog" aria-modal="true" aria-label="Payment details">
        <div className="flex items-center justify-between border-b border-mist bg-white px-5 py-3">
          <h2 className="text-xl font-bold">{p ? p.reference : "Payment"}</h2>
          <button onClick={onClose} aria-label="Close" className="grid h-8 w-8 place-items-center rounded hover:bg-mist">
            <X className="h-5 w-5" />
          </button>
        </div>

        {!p ? (
          <p className="p-5 text-stone">Loading...</p>
        ) : (
          <div className="flex-1 space-y-4 overflow-y-auto p-5 text-sm">
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-white p-4">
              <div>
                <p className="text-3xl font-extrabold">{npr(p.amount)}</p>
                <p className="mt-1 flex flex-wrap items-center gap-2 text-stone">
                  <PaymentMethodIcon method={p.method} className="h-4 w-4 text-moss" />
                  <span>{p.method_label} · {p.kind_label}</span>
                  {p.is_sandbox && <SandboxBadge />}
                </p>
              </div>
              <PaymentChip status={p.status} label={p.status_label} />
            </div>

            {s && (
              <div className="space-y-2 rounded-lg bg-white p-4">
                <div className="flex items-center justify-between">
                  <p className="font-bold">Request {p.request_reference}</p>
                  <PaymentChip status={s.payment_status} label={s.payment_status_label} />
                </div>
                <p className="text-stone">{p.request_title}</p>
                <PaymentSummaryBar summary={s} />
                <div className="grid grid-cols-3 gap-2 pt-1 text-xs">
                  <div><span className="text-stone">Quote</span><p className="font-bold">{s.quote_amount ? npr(s.quote_amount) : "—"}</p></div>
                  <div><span className="text-stone">Paid</span><p className="font-bold text-moss">{npr(s.paid_total)}</p></div>
                  <div><span className="text-stone">Balance</span><p className="font-bold">{npr(s.balance_due)}</p></div>
                </div>
              </div>
            )}

            <dl className="space-y-2 rounded-lg bg-white p-4">
              <div><dt className="text-xs uppercase text-stone">Customer</dt><dd className="font-medium">{p.customer_name} ({p.customer_email}){p.customer_phone ? `, ${p.customer_phone}` : ""}</dd></div>
              {p.transaction_id && <div><dt className="text-xs uppercase text-stone">Reference / Txn ID</dt><dd className="font-mono text-xs">{p.transaction_id}</dd></div>}
              <div><dt className="text-xs uppercase text-stone">Submitted</dt><dd>{time(p.created_at)}</dd></div>
              {p.paid_at && <div><dt className="text-xs uppercase text-stone">Paid at</dt><dd>{time(p.paid_at)}</dd></div>}
              {p.verified_by_name && <div><dt className="text-xs uppercase text-stone">Verified by</dt><dd>{p.verified_by_name} on {time(p.verified_at)}</dd></div>}
              {p.customer_note && <div><dt className="text-xs uppercase text-stone">Customer note</dt><dd className="whitespace-pre-wrap">{p.customer_note}</dd></div>}
              {p.admin_note && <div><dt className="text-xs uppercase text-stone">Admin note</dt><dd className="whitespace-pre-wrap">{p.admin_note}</dd></div>}
            </dl>

            <div className="rounded-lg bg-white p-4">
              <p className="mb-2 text-xs font-bold uppercase text-stone">Receipt photo</p>
              {p.receipt ? (
                <button type="button" onClick={() => onOpenReceipt(p.receipt, p.reference)} className="block w-full overflow-hidden rounded-lg border border-mist">
                  <img src={p.receipt} alt={`Receipt for ${p.reference}`} className="max-h-72 w-full object-contain bg-paper" />
                </button>
              ) : (
                <p className="text-stone">No receipt photo uploaded.</p>
              )}
            </div>

            {p.status === "pending" && (
              <fieldset className="space-y-3 rounded-lg border border-mist bg-white p-4">
                <legend className="px-1 font-bold">Verify payment</legend>
                {p.is_sandbox && (
                  <p className="rounded bg-sun-soft px-3 py-2 text-xs text-[#6B4A00]">
                    This is an incomplete sandbox gateway payment. Normally the client completes or fails it in the demo checkout modal, or you can reject it here.
                  </p>
                )}
                <div>
                  <label htmlFor="admin-pay-note" className="label">Note to customer (optional)</label>
                  <textarea
                    id="admin-pay-note"
                    rows={2}
                    maxLength={500}
                    className="input"
                    placeholder="e.g. Received in NIC Asia account"
                    value={adminNote}
                    onChange={(e) => setAdminNote(e.target.value)}
                  />
                </div>
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    disabled={verify.isPending}
                    onClick={() => verify.mutate("approve")}
                    className="btn btn-dark btn-sm"
                  >
                    <CheckCircle2 className="h-4 w-4" /> Approve (Mark Paid)
                  </button>
                  <button
                    type="button"
                    disabled={verify.isPending}
                    onClick={() => verify.mutate("reject")}
                    className="btn btn-danger btn-sm"
                  >
                    <XCircle className="h-4 w-4" /> Reject
                  </button>
                </div>
              </fieldset>
            )}
          </div>
        )}
      </aside>
    </div>
  );
}
