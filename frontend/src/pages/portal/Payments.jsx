import { useState } from "react";
import { Link } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { AlertTriangle, ArrowRight } from "lucide-react";
import { api, parseErrors } from "../../api/client";
import { npr, StatusChip } from "../../components/Cards";
import { ErrorState, Loading } from "../../components/States";
import {
  PaymentChip, PaymentMethodIcon, PaymentSummaryBar, ReceiptModal, ReceiptThumb, SandboxBadge,
} from "../../components/PaymentUI";
import { useToast } from "../../components/Toast";
import PaymentSection, {
  DEFAULT_DEMO_BANK, DemoBankCard, PAYMENT_METHODS, ReceiptUploadButton, SandboxCheckoutModal,
} from "./PaymentSection";

const FILTERS = [
  ["", "All"],
  ["pending", "Pending verification"],
  ["paid", "Paid"],
  ["rejected", "Rejected"],
  ["failed", "Failed"],
];

const when = (d) =>
  new Date(d).toLocaleString("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });

export default function PortalPayments() {
  const qc = useQueryClient();
  const toast = useToast();
  const [statusFilter, setStatusFilter] = useState("");
  const [payReqId, setPayReqId] = useState(null);
  const [activeSandbox, setActiveSandbox] = useState(null);
  const [sandboxBank, setSandboxBank] = useState(null);
  const [viewReceipt, setViewReceipt] = useState(null);

  const reqsQuery = useQuery({
    queryKey: ["/portal/requests/"],
    queryFn: () => api.get("/portal/requests/").then((r) => r.data),
  });
  const payQuery = useQuery({
    queryKey: ["portal", "all-payments", statusFilter],
    queryFn: () =>
      api.get("/portal/payments/", { params: { status: statusFilter || undefined } }).then((r) => r.data),
  });

  const refresh = () => {
    qc.invalidateQueries({ queryKey: ["portal", "all-payments"] });
    qc.invalidateQueries({ queryKey: ["/portal/requests/"] });
    qc.invalidateQueries({ queryKey: ["portal", "payments"] });
    qc.invalidateQueries({ queryKey: ["portal", "request"] });
  };

  const completeSandbox = useMutation({
    mutationFn: ({ requestId, paymentId, outcome }) =>
      api.post(`/portal/requests/${requestId}/payments/${paymentId}/sandbox-complete/`, { outcome }).then((r) => r.data),
    onSuccess: (_data, vars) => {
      setActiveSandbox(null);
      setSandboxBank(null);
      refresh();
      toast(vars.outcome === "success" ? "Sandbox payment confirmed!" : "Sandbox payment marked as failed", vars.outcome === "success" ? "ok" : "err");
    },
    onError: (err) => toast(parseErrors(err)._general || "Could not update sandbox payment", "err"),
  });

  if (reqsQuery.isLoading || payQuery.isLoading) return <Loading />;
  if (reqsQuery.isError || payQuery.isError) return <ErrorState />;

  const requests = Array.isArray(reqsQuery.data) ? reqsQuery.data : [];
  const payData = payQuery.data;
  const isSandboxMode = payData.payment_mode === "sandbox";
  const bankDetails = payData.bank_details || DEFAULT_DEMO_BANK;
  const payable = requests.filter((r) => r.payment_summary?.can_pay);
  const upcoming = requests.filter(
    (r) => r.status !== "completed" && r.status !== "cancelled" && r.quote_amount && Number(r.quote_amount) > 0
  );
  const selectedReq = payReqId !== null ? requests.find((r) => r.id === payReqId) : payable[0] || null;
  const history = payData.results || [];

  return (
    <div className="space-y-8">
      {/* Sandbox notice */}
      {isSandboxMode && (
        <div className="flex flex-wrap items-start gap-3 rounded-2xl border border-sun bg-sun-soft p-4 text-sm text-[#6B4A00]">
          <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0" />
          <div>
            <p className="font-display font-bold">Demo Sandbox Mode Active</p>
            <p className="mt-0.5">
              <strong>eSewa</strong>, <strong>Khalti</strong>, and <strong>Bank transfer</strong> use simulated sandbox checkout for testing — no real money is charged. You can also record <strong>Cash</strong> payments and upload optional receipt photos.
            </p>
          </div>
        </div>
      )}

      {/* Summary KPIs */}
      <div className="grid gap-4 sm:grid-cols-3">
        <div className="rounded-2xl bg-white p-5">
          <p className="font-display text-xs font-bold uppercase tracking-wide text-stone">Total paid</p>
          <p className="mt-1 font-display text-3xl font-extrabold text-moss">{npr(payData.totals.paid_total)}</p>
        </div>
        <div className="rounded-2xl bg-white p-5">
          <p className="font-display text-xs font-bold uppercase tracking-wide text-stone">Pending verification</p>
          <p className="mt-1 font-display text-3xl font-extrabold text-[#3A2A6B]">{npr(payData.totals.pending_total)}</p>
        </div>
        <div className="rounded-2xl bg-white p-5">
          <p className="font-display text-xs font-bold uppercase tracking-wide text-stone">Remaining balance due</p>
          <p className="mt-1 font-display text-3xl font-extrabold">{npr(payData.totals.balance_due)}</p>
        </div>
      </div>

      {/* Supported payment methods + Demo bank details */}
      <div className="grid gap-6 lg:grid-cols-[1.3fr_1fr]">
        <section className="rounded-2xl bg-white p-5 sm:p-6">
          <h2 className="text-xl font-extrabold">Available payment methods</h2>
          <p className="mt-1 text-sm text-stone">
            Pay in full or partially once your requested service is marked <strong>Completed</strong>.
          </p>
          <div className="mt-4 grid gap-3 sm:grid-cols-2">
            {PAYMENT_METHODS.map((m) => (
              <div key={m.value} className="flex items-start gap-3 rounded-xl border border-mist bg-paper/60 p-3.5">
                <span className="grid h-9 w-9 shrink-0 place-items-center rounded-lg bg-white text-moss shadow-sm">
                  <PaymentMethodIcon method={m.value} />
                </span>
                <div>
                  <p className="flex flex-wrap items-center gap-1.5 font-display text-sm font-bold">
                    {m.label}
                    {m.sandbox && isSandboxMode && <SandboxBadge />}
                  </p>
                  <p className="text-xs text-stone">{m.note}</p>
                </div>
              </div>
            ))}
          </div>
        </section>
        {isSandboxMode && <DemoBankCard details={bankDetails} />}
      </div>

      {/* Ready to pay section */}
      {payable.length > 0 ? (
        <div className="space-y-4">
          <div>
            <h2 className="text-2xl font-extrabold">Ready to pay</h2>
            <p className="text-sm text-stone">Choose a completed service request below to make a partial or full payment.</p>
          </div>
          <div className="grid gap-3 md:grid-cols-2">
            {payable.map((r) => {
              const s = r.payment_summary;
              const isSelected = selectedReq?.id === r.id;
              return (
                <button
                  key={r.id}
                  type="button"
                  onClick={() => setPayReqId(r.id)}
                  className={`rounded-2xl border-2 bg-white p-5 text-left transition-all ${
                    isSelected ? "border-moss shadow-md" : "border-mist hover:border-night/40"
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="font-display text-xs font-bold text-stone">{r.reference}</p>
                      <p className="truncate font-display text-lg font-extrabold">{r.title}</p>
                    </div>
                    <PaymentChip status={s.payment_status} label={s.payment_status_label} />
                  </div>
                  <div className="mt-3 space-y-2">
                    <PaymentSummaryBar summary={s} />
                    <div className="flex flex-wrap justify-between gap-2 text-xs text-stone">
                      <span>Paid: <strong className="text-moss">{npr(s.paid_total)}</strong></span>
                      <span>Balance due: <strong className="text-night">{npr(s.balance_due)}</strong></span>
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
          {selectedReq && (
            <PaymentSection
              key={selectedReq.id}
              request={selectedReq}
              onChange={refresh}
              onSandboxStart={(payment, reqRef, bank) => {
                setSandboxBank(bank || bankDetails);
                setActiveSandbox({ ...payment, request_reference: reqRef });
              }}
            />
          )}
        </div>
      ) : (
        <section className="rounded-2xl bg-white p-6 text-center">
          <h2 className="text-xl font-extrabold">No completed requests waiting for payment</h2>
          <p className="mx-auto mt-1 max-w-lg text-sm text-stone">
            Once our team finishes a quoted service request and marks it <strong>Completed</strong>, the checkout form for eSewa, Khalti, Bank transfer, and Cash will appear right here (and inside that request).
          </p>
          <Link to="/portal" className="btn btn-dark btn-sm mt-4">
            View my requests <ArrowRight className="h-4 w-4" />
          </Link>
        </section>
      )}

      {/* Upcoming quoted requests not yet completed */}
      {upcoming.length > 0 && (
        <section className="rounded-2xl bg-white p-5 sm:p-6">
          <h2 className="text-xl font-extrabold">Quoted requests awaiting completion</h2>
          <ul className="mt-3 divide-y divide-mist">
            {upcoming.map((r) => (
              <li key={r.id} className="flex flex-wrap items-center justify-between gap-3 py-3">
                <div className="min-w-0">
                  <Link to={`/portal/requests/${r.id}`} className="font-display font-bold hover:text-moss hover:underline">
                    {r.reference} — {r.title}
                  </Link>
                  <p className="text-xs text-stone">Quote: {npr(r.quote_amount)}</p>
                </div>
                <StatusChip status={r.status} label={r.status_label} />
              </li>
            ))}
          </ul>
        </section>
      )}

      {/* All payment history & receipts */}
      <section className="rounded-2xl bg-white p-5 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-xl font-extrabold">Your payment history & receipts</h2>
          <div className="flex flex-wrap gap-2" role="group" aria-label="Filter payments">
            {FILTERS.map(([v, l]) => (
              <button
                key={v}
                onClick={() => setStatusFilter(v)}
                className={`rounded-full border px-3 py-1 font-display text-xs font-medium ${
                  statusFilter === v ? "border-night bg-night text-paper" : "border-night/20 bg-white hover:border-night"
                }`}
              >
                {l}
              </button>
            ))}
          </div>
        </div>

        {history.length === 0 ? (
          <p className="mt-4 text-sm text-stone">No payments recorded yet.</p>
        ) : (
          <ul className="mt-4 space-y-3">
            {history.map((p) => (
              <li key={p.id} className="rounded-xl border border-mist bg-paper/60 p-4">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <p className="flex flex-wrap items-center gap-2 font-display text-sm font-bold">
                      <PaymentMethodIcon method={p.method} className="h-4 w-4 text-moss" />
                      {p.method_label}
                      <span className="font-normal text-stone">· {p.kind_label}</span>
                      {p.is_sandbox && <SandboxBadge />}
                    </p>
                    <p className="mt-0.5 text-xs text-stone">
                      {p.reference} ·{" "}
                      <Link to={`/portal/requests/${p.request}`} className="font-medium text-moss underline">
                        {p.request_reference}
                      </Link>{" "}
                      ({p.request_title}) · {when(p.paid_at || p.created_at)}
                      {p.transaction_id ? ` · Txn: ${p.transaction_id}` : ""}
                    </p>
                  </div>
                  <div className="flex items-center gap-2.5">
                    <span className="font-display text-base font-extrabold">{npr(p.amount)}</span>
                    <PaymentChip status={p.status} label={p.status_label} />
                  </div>
                </div>
                {p.customer_note && <p className="mt-2 text-sm text-night/80">{p.customer_note}</p>}
                {p.admin_note && (
                  <p className="mt-2 rounded-lg bg-white px-3 py-2 text-xs text-stone">
                    <strong className="text-night">Team note:</strong> {p.admin_note}
                  </p>
                )}
                <div className="mt-3 flex flex-wrap items-center gap-2">
                  <ReceiptThumb url={p.receipt} reference={p.reference} onOpen={(url, ref) => setViewReceipt({ url, ref })} />
                  {p.status !== "failed" && (
                    <ReceiptUploadButton
                      requestId={p.request}
                      paymentId={p.id}
                      hasReceipt={!!p.receipt}
                      onUploaded={refresh}
                    />
                  )}
                  {p.status === "pending" && p.is_sandbox && isSandboxMode && (
                    <>
                      <button type="button" className="btn btn-dark btn-sm" onClick={() => setActiveSandbox(p)}>
                        Complete demo payment
                      </button>
                      <button
                        type="button"
                        className="btn btn-danger btn-sm"
                        disabled={completeSandbox.isPending}
                        onClick={() => completeSandbox.mutate({ requestId: p.request, paymentId: p.id, outcome: "failed" })}
                      >
                        Cancel
                      </button>
                    </>
                  )}
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>

      {activeSandbox && (
        <SandboxCheckoutModal
          payment={activeSandbox}
          reqRef={activeSandbox.request_reference}
          bankDetails={sandboxBank || bankDetails}
          busy={completeSandbox.isPending}
          onClose={() => { setActiveSandbox(null); setSandboxBank(null); }}
          onComplete={(outcome) =>
            completeSandbox.mutate({ requestId: activeSandbox.request, paymentId: activeSandbox.id, outcome })
          }
        />
      )}
      {viewReceipt && (
        <ReceiptModal url={viewReceipt.url} reference={viewReceipt.ref} onClose={() => setViewReceipt(null)} />
      )}
    </div>
  );
}
