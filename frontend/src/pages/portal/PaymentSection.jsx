import { useEffect, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  AlertTriangle, Building2, Check, CheckCircle2, Copy, ImagePlus, ShieldCheck, Trash2, X,
} from "lucide-react";
import { api, parseErrors } from "../../api/client";
import { npr } from "../../components/Cards";
import {
  PaymentChip, PaymentMethodIcon, PaymentSummaryBar, ReceiptModal, ReceiptThumb, SandboxBadge,
} from "../../components/PaymentUI";
import { useToast } from "../../components/Toast";

export const PAYMENT_METHODS = [
  { value: "esewa", label: "eSewa", note: "Instant demo checkout", sandbox: true },
  { value: "khalti", label: "Khalti", note: "Instant demo checkout", sandbox: true },
  { value: "bank_transfer", label: "Bank transfer", note: "Demo bank or receipt slip", sandbox: true },
  { value: "cash", label: "Cash", note: "Verified by our team", sandbox: false },
];

export const DEFAULT_DEMO_BANK = {
  bank_name: "Digital Demo Bank Ltd. (Sandbox)",
  account_name: "Digital Solutions Pvt. Ltd. (Demo)",
  account_number: "0010-2030-4050-6070",
  branch: "Kathmandu Main Branch (Demo)",
  swift_code: "DEMONPKA",
};

const when = (d) =>
  new Date(d).toLocaleString("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });

export function DemoBankCard({ details = DEFAULT_DEMO_BANK, compact = false }) {
  const toast = useToast();
  const [copiedKey, setCopiedKey] = useState("");

  function copy(key, value) {
    if (navigator.clipboard?.writeText) {
      navigator.clipboard.writeText(value).then(() => {
        setCopiedKey(key);
        toast("Copied to clipboard");
        setTimeout(() => setCopiedKey(""), 1500);
      }).catch(() => {});
    }
  }

  const rows = [
    ["bank", "Bank", details.bank_name],
    ["name", "Account name", details.account_name],
    ["acct", "Account number", details.account_number],
    ["branch", "Branch", details.branch],
    ["swift", "SWIFT code", details.swift_code],
  ];

  return (
    <div className={`rounded-xl border border-mist bg-paper ${compact ? "p-3.5" : "p-5"}`}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="flex items-center gap-2 font-display text-sm font-bold text-night">
          <Building2 className="h-4 w-4 text-moss" />
          Bank transfer details
        </p>
        <SandboxBadge />
      </div>
      <p className="mt-1 text-xs text-stone">
        Demo bank details for testing. Replace with your real company account when launching.
      </p>
      <dl className="mt-3 space-y-1.5 text-sm">
        {rows.map(([k, label, value]) => (
          <div key={k} className="flex items-center justify-between gap-2">
            <dt className="text-stone">{label}</dt>
            <dd className="flex items-center gap-1.5 font-display font-bold">
              <span className={k === "acct" || k === "swift" ? "font-mono text-xs" : ""}>{value}</span>
              {(k === "acct" || k === "swift") && (
                <button
                  type="button"
                  onClick={() => copy(k, value)}
                  aria-label={`Copy ${label}`}
                  className="grid h-6 w-6 place-items-center rounded hover:bg-mist"
                >
                  {copiedKey === k ? <Check className="h-3.5 w-3.5 text-moss" /> : <Copy className="h-3.5 w-3.5 text-stone" />}
                </button>
              )}
            </dd>
          </div>
        ))}
      </dl>
    </div>
  );
}

export function ReceiptUploadButton({ requestId, paymentId, hasReceipt, onUploaded }) {
  const toast = useToast();
  const [busy, setBusy] = useState(false);

  async function onPick(e) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    if (file.size > 5 * 1024 * 1024) {
      toast("Image must be smaller than 5 MB.", "err");
      return;
    }
    setBusy(true);
    try {
      const fd = new FormData();
      fd.append("receipt", file);
      await api.post(`/portal/requests/${requestId}/payments/${paymentId}/receipt/`, fd);
      toast(hasReceipt ? "Receipt updated" : "Receipt uploaded");
      onUploaded?.();
    } catch (err) {
      toast(parseErrors(err).receipt || parseErrors(err)._general || "Could not upload receipt", "err");
    } finally {
      setBusy(false);
    }
  }

  return (
    <label className="btn btn-line btn-sm cursor-pointer">
      <ImagePlus className="h-3.5 w-3.5" />
      {busy ? "Uploading..." : hasReceipt ? "Replace receipt" : "Upload receipt"}
      <input
        type="file"
        accept="image/jpeg,image/png,image/webp,image/gif"
        className="sr-only"
        disabled={busy}
        onChange={onPick}
      />
    </label>
  );
}

export function SandboxCheckoutModal({ payment, reqRef, bankDetails, onClose, onComplete, busy }) {
  const isEsewa = payment.method === "esewa";
  const isKhalti = payment.method === "khalti";
  const isBank = payment.method === "bank_transfer";
  const [demoId, setDemoId] = useState(isEsewa ? "9806800001" : "9800000001");

  useEffect(() => {
    const onKey = (e) => !busy && e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [busy, onClose]);

  const headerClass = isEsewa ? "bg-[#60BB46]" : isKhalti ? "bg-[#5C2D91]" : "bg-night";
  const btnClass = isEsewa ? "bg-[#60BB46]" : isKhalti ? "bg-[#5C2D91]" : "bg-moss";

  return (
    <div
      className="fixed inset-0 z-[60] grid place-items-center bg-night/60 p-4"
      role="dialog"
      aria-modal="true"
      aria-label={`${payment.method_label} sandbox checkout`}
      onMouseDown={(e) => !busy && e.target === e.currentTarget && onClose()}
    >
      <div className="max-h-[92vh] w-full max-w-md overflow-y-auto rounded-2xl bg-white shadow-2xl">
        <div className={`px-6 py-4 text-white ${headerClass}`}>
          <div className="flex items-start justify-between gap-3">
            <div>
              <p className="inline-flex items-center gap-1.5 rounded-full bg-white/20 px-2.5 py-0.5 font-display text-[11px] font-bold uppercase tracking-wide">
                <AlertTriangle className="h-3.5 w-3.5" /> Sandbox Demo Mode
              </p>
              <h3 className="mt-2 font-display text-2xl font-extrabold text-white">
                {payment.method_label} Checkout
              </h3>
            </div>
            <button onClick={onClose} disabled={busy} aria-label="Close checkout" className="grid h-8 w-8 place-items-center rounded-full bg-white/15 hover:bg-white/25">
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        <div className="space-y-4 p-6">
          <p className="rounded-lg border border-sun bg-sun-soft px-3 py-2 text-xs text-[#6B4A00]">
            This is a simulated <strong>{payment.method_label}</strong> sandbox payment for demo testing. No real money will be charged.
          </p>

          <dl className="space-y-2 rounded-xl bg-paper p-4 text-sm">
            <div className="flex justify-between gap-2">
              <dt className="text-stone">Service Request</dt>
              <dd className="font-display font-bold">{reqRef}</dd>
            </div>
            <div className="flex justify-between gap-2">
              <dt className="text-stone">Payment Ref</dt>
              <dd className="font-display font-bold">{payment.reference}</dd>
            </div>
            <div className="flex justify-between gap-2">
              <dt className="text-stone">Sandbox Txn ID</dt>
              <dd className="font-mono text-xs font-semibold">{payment.transaction_id}</dd>
            </div>
            <div className="flex justify-between gap-2 border-t border-mist pt-2">
              <dt className="font-display font-bold">Amount</dt>
              <dd className="font-display text-xl font-extrabold">{npr(payment.amount)}</dd>
            </div>
          </dl>

          {isBank ? (
            <DemoBankCard details={bankDetails || DEFAULT_DEMO_BANK} compact />
          ) : (
            <div>
              <label htmlFor="sandbox-id" className="label">
                {isEsewa ? "Demo eSewa ID (simulated)" : "Demo Khalti mobile (simulated)"}
              </label>
              <input
                id="sandbox-id"
                className="input"
                value={demoId}
                onChange={(e) => setDemoId(e.target.value)}
              />
            </div>
          )}

          <div className="space-y-2 pt-1">
            <button
              type="button"
              disabled={busy}
              onClick={() => onComplete("success")}
              className={`btn w-full text-white hover:opacity-95 ${btnClass}`}
            >
              <ShieldCheck className="h-4 w-4" />
              {busy ? "Processing..." : `Simulate successful ${isBank ? "transfer" : "payment"} (${npr(payment.amount)})`}
            </button>
            {isBank && (
              <button
                type="button"
                disabled={busy}
                onClick={onClose}
                className="btn btn-line w-full btn-sm"
              >
                Keep pending for admin verification
              </button>
            )}
            <button
              type="button"
              disabled={busy}
              onClick={() => onComplete("failed")}
              className="btn btn-danger w-full btn-sm"
            >
              Simulate failed {isBank ? "transfer" : "payment"}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

export default function PaymentSection({ request, onChange, onSandboxStart }) {
  const qc = useQueryClient();
  const toast = useToast();
  const summary = request.payment_summary;
  const available = Number(summary?.available_to_pay || 0);
  const isSandboxMode = summary?.payment_mode === "sandbox";

  const [kind, setKind] = useState("full");
  const [amount, setAmount] = useState("");
  const [method, setMethod] = useState("esewa");
  const [txnId, setTxnId] = useState("");
  const [note, setNote] = useState("");
  const [receipt, setReceipt] = useState(null);
  const [previewUrl, setPreviewUrl] = useState("");
  const [fileKey, setFileKey] = useState(0);
  const [errors, setErrors] = useState({});
  const [activeSandbox, setActiveSandbox] = useState(null);
  const [sandboxBank, setSandboxBank] = useState(null);
  const [viewReceipt, setViewReceipt] = useState(null);

  const payments = useQuery({
    queryKey: ["portal", "payments", String(request.id)],
    queryFn: () => api.get(`/portal/requests/${request.id}/payments/`).then((r) => r.data),
    enabled: !!request.quote_amount || request.status === "completed",
  });

  useEffect(() => {
    return () => {
      if (previewUrl) URL.revokeObjectURL(previewUrl);
    };
  }, [previewUrl]);

  const refresh = () => {
    qc.invalidateQueries({ queryKey: ["portal", "request", String(request.id)] });
    qc.invalidateQueries({ queryKey: ["portal", "payments", String(request.id)] });
    qc.invalidateQueries({ queryKey: ["portal", "all-payments"] });
    qc.invalidateQueries({ queryKey: ["/portal/requests/"] });
    onChange?.();
  };

  function handleFile(e) {
    const file = e.target.files?.[0] || null;
    if (previewUrl) URL.revokeObjectURL(previewUrl);
    if (!file) {
      setReceipt(null);
      setPreviewUrl("");
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      setErrors((prev) => ({ ...prev, receipt: "Image must be smaller than 5 MB." }));
      setReceipt(null);
      setPreviewUrl("");
      setFileKey((k) => k + 1);
      return;
    }
    setErrors((prev) => ({ ...prev, receipt: "" }));
    setReceipt(file);
    setPreviewUrl(URL.createObjectURL(file));
  }

  function clearFile() {
    if (previewUrl) URL.revokeObjectURL(previewUrl);
    setReceipt(null);
    setPreviewUrl("");
    setFileKey((k) => k + 1);
  }

  function resetForm() {
    setKind("full");
    setAmount("");
    setTxnId("");
    setNote("");
    clearFile();
    setErrors({});
  }

  const createPayment = useMutation({
    mutationFn: () => {
      const fd = new FormData();
      fd.append("method", method);
      fd.append("kind", kind);
      if (kind === "partial") fd.append("amount", amount);
      if (txnId.trim()) fd.append("transaction_id", txnId.trim());
      if (note.trim()) fd.append("customer_note", note.trim());
      if (receipt) fd.append("receipt", receipt);
      return api.post(`/portal/requests/${request.id}/payments/`, fd).then((r) => r.data);
    },
    onSuccess: (data) => {
      resetForm();
      if (data.sandbox) {
        if (onSandboxStart) {
          // Lift modal to parent so refetching request state never unmounts checkout mid-flow.
          onSandboxStart(data.payment, request.reference, data.sandbox.bank_details || null);
          refresh();
          return;
        }
        setSandboxBank(data.sandbox.bank_details || null);
        setActiveSandbox(data.payment);
      } else {
        toast("Payment submitted for verification");
      }
      refresh();
    },
    onError: (err) => setErrors(parseErrors(err)),
  });

  const completeSandbox = useMutation({
    mutationFn: ({ paymentId, outcome }) =>
      api.post(`/portal/requests/${request.id}/payments/${paymentId}/sandbox-complete/`, { outcome }).then((r) => r.data),
    onSuccess: (_data, vars) => {
      setActiveSandbox(null);
      setSandboxBank(null);
      refresh();
      if (vars.outcome === "success") {
        toast("Sandbox payment confirmed!");
      } else {
        toast("Sandbox payment marked as failed", "err");
      }
    },
    onError: (err) => {
      toast(parseErrors(err)._general || "Could not update sandbox payment", "err");
    },
  });

  function onSubmit(e) {
    e.preventDefault();
    const local = {};
    if (kind === "partial") {
      const num = Number(amount);
      if (!amount || Number.isNaN(num) || num <= 0) local.amount = "Enter a valid amount greater than 0.";
      else if (num > available) local.amount = `Cannot exceed ${npr(available)}.`;
    }
    setErrors(local);
    if (Object.keys(local).length) return;
    createPayment.mutate();
  }

  // Always show a clear payments card even before a quote exists or before completion.
  if (!request.quote_amount || Number(request.quote_amount) <= 0) {
    return (
      <section className="rounded-2xl bg-white p-5 sm:p-6" aria-labelledby="pay-heading">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <h3 id="pay-heading" className="text-xl font-extrabold">Payments</h3>
            {isSandboxMode && <SandboxBadge />}
          </div>
          <PaymentChip status="not_quoted" label="No quote yet" />
        </div>
        <p className="mt-2 text-sm text-stone">
          Once our team sends a quote and marks your service <strong>Completed</strong>, you can pay in full or partially using{" "}
          <strong>eSewa</strong>, <strong>Khalti</strong>, <strong>Bank transfer</strong>, or <strong>Cash</strong> and upload your receipt photo.
        </p>
      </section>
    );
  }

  if (request.status !== "completed" && (payments.data?.length || 0) === 0) {
    return (
      <section className="rounded-2xl bg-white p-5 sm:p-6" aria-labelledby="pay-heading">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <h3 id="pay-heading" className="text-xl font-extrabold">Payments</h3>
            {isSandboxMode && <SandboxBadge />}
          </div>
          <PaymentChip status={summary.payment_status} label={summary.payment_status_label} />
        </div>
        <p className="mt-2 text-sm text-stone">
          Quote: <strong>{npr(request.quote_amount)}</strong>. Once your service is marked <strong>Completed</strong>, you can pay in full or partially using{" "}
          <strong>eSewa</strong>, <strong>Khalti</strong>, <strong>Bank transfer</strong>, or <strong>Cash</strong> and upload your receipt photo.
        </p>
      </section>
    );
  }

  const isWallet = method === "esewa" || method === "khalti";

  return (
    <section className="rounded-2xl bg-white p-5 sm:p-6" aria-labelledby="pay-heading">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <h3 id="pay-heading" className="text-xl font-extrabold">Payments</h3>
          {isSandboxMode && <SandboxBadge />}
        </div>
        <PaymentChip status={summary.payment_status} label={summary.payment_status_label} />
      </div>

      {/* Summary metrics */}
      <div className="mt-4 space-y-3 rounded-xl bg-paper p-4">
        <PaymentSummaryBar summary={summary} />
        <dl className="grid grid-cols-2 gap-3 text-sm sm:grid-cols-4">
          <div>
            <dt className="font-display text-xs font-bold uppercase tracking-wide text-stone">Total quote</dt>
            <dd className="font-display text-lg font-extrabold">{npr(summary.quote_amount)}</dd>
          </div>
          <div>
            <dt className="font-display text-xs font-bold uppercase tracking-wide text-stone">Paid</dt>
            <dd className="font-display text-lg font-extrabold text-moss">{npr(summary.paid_total)}</dd>
          </div>
          {Number(summary.pending_total) > 0 && (
            <div>
              <dt className="font-display text-xs font-bold uppercase tracking-wide text-stone">Pending</dt>
              <dd className="font-display text-lg font-extrabold text-[#3A2A6B]">{npr(summary.pending_total)}</dd>
            </div>
          )}
          <div>
            <dt className="font-display text-xs font-bold uppercase tracking-wide text-stone">Balance due</dt>
            <dd className="font-display text-lg font-extrabold">{npr(summary.balance_due)}</dd>
          </div>
        </dl>
      </div>

      {summary.payment_status === "paid" && (
        <div className="mt-4 flex items-center gap-2.5 rounded-xl bg-moss-soft px-4 py-3 text-sm font-medium text-moss">
          <CheckCircle2 className="h-5 w-5 shrink-0" />
          Thank you! This service request is paid in full.
        </div>
      )}

      {summary.payment_status !== "paid" && !summary.can_pay && request.status === "completed" && Number(summary.pending_total) > 0 && (
        <p className="mt-4 rounded-xl bg-lilac-soft px-4 py-3 text-sm text-[#3A2A6B]">
          Your pending payment(s) cover the remaining balance. Our team will verify manual payments shortly, or you can complete any pending sandbox payment below.
        </p>
      )}

      {summary.can_pay && (
        <form onSubmit={onSubmit} className="mt-5 space-y-5 border-t border-mist pt-5" noValidate>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h4 className="font-display text-base font-extrabold">Make a payment</h4>
            <span className="text-xs text-stone">Up to {npr(available)} remaining</span>
          </div>

          <div className="grid gap-2.5 sm:grid-cols-2" role="radiogroup" aria-label="Payment type">
            {[
              ["full", "Full payment", npr(available)],
              ["partial", "Partial payment", "Choose an amount"],
            ].map(([val, label, sub]) => (
              <button
                key={val}
                type="button"
                role="radio"
                aria-checked={kind === val}
                onClick={() => { setKind(val); setErrors({}); }}
                className={`rounded-xl border-2 px-4 py-3 text-left transition-colors ${
                  kind === val ? "border-night bg-paper" : "border-mist hover:border-night/40"
                }`}
              >
                <p className="font-display text-sm font-bold">{label}</p>
                <p className="text-xs text-stone">{sub}</p>
              </button>
            ))}
          </div>

          {kind === "partial" && (
            <div>
              <label htmlFor={`pay-amount-${request.id}`} className="label">Amount (NPR)</label>
              <input
                id={`pay-amount-${request.id}`}
                type="number"
                min="1"
                step="0.01"
                max={available}
                className="input"
                placeholder={`e.g. ${Math.max(1, Math.round(available / 2))}`}
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                aria-invalid={!!errors.amount}
              />
              {errors.amount && <p className="field-error" role="alert">{errors.amount}</p>}
            </div>
          )}

          <div>
            <p className="label">Payment method</p>
            <div className="grid gap-2.5 sm:grid-cols-2" role="radiogroup" aria-label="Payment method">
              {PAYMENT_METHODS.map((m) => (
                <button
                  key={m.value}
                  type="button"
                  role="radio"
                  aria-checked={method === m.value}
                  onClick={() => setMethod(m.value)}
                  className={`flex items-center gap-3 rounded-xl border-2 px-3.5 py-3 text-left transition-colors ${
                    method === m.value ? "border-moss bg-moss-soft/50" : "border-mist hover:border-night/40"
                  }`}
                >
                  <span className="grid h-9 w-9 shrink-0 place-items-center rounded-lg bg-white text-night shadow-sm">
                    <PaymentMethodIcon method={m.value} />
                  </span>
                  <div className="min-w-0">
                    <p className="flex flex-wrap items-center gap-1.5 font-display text-sm font-bold">
                      {m.label}
                      {m.sandbox && isSandboxMode && <SandboxBadge />}
                    </p>
                    <p className="text-xs text-stone">{m.note}</p>
                  </div>
                </button>
              ))}
            </div>
          </div>

          {method === "bank_transfer" && (
            <DemoBankCard details={DEFAULT_DEMO_BANK} compact />
          )}
          {method === "cash" && (
            <p className="rounded-lg bg-paper px-3.5 py-2.5 text-xs text-stone">
              Paid cash in person? Submit the amount below with an optional receipt photo and our team will mark it paid.
            </p>
          )}

          {!isWallet && (
            <div>
              <label htmlFor={`pay-ref-${request.id}`} className="label">Reference / Transaction ID (optional)</label>
              <input
                id={`pay-ref-${request.id}`}
                className="input"
                maxLength={120}
                placeholder={method === "bank_transfer" ? "e.g. bank voucher or reference number" : "e.g. receipt book number"}
                value={txnId}
                onChange={(e) => setTxnId(e.target.value)}
              />
            </div>
          )}

          <div>
            <label htmlFor={`pay-receipt-${request.id}`} className="label">Receipt photo (optional)</label>
            <div className="flex flex-wrap items-center gap-3">
              <label
                htmlFor={`pay-receipt-${request.id}`}
                className="inline-flex cursor-pointer items-center gap-2 rounded-lg border border-dashed border-night/30 bg-paper px-3.5 py-2 text-sm font-medium hover:border-moss"
              >
                <ImagePlus className="h-4 w-4 text-moss" />
                {receipt ? "Change image" : "Upload receipt photo"}
              </label>
              <input
                key={fileKey}
                id={`pay-receipt-${request.id}`}
                type="file"
                accept="image/jpeg,image/png,image/webp,image/gif"
                className="sr-only"
                onChange={handleFile}
              />
              {previewUrl && (
                <div className="flex items-center gap-2 rounded-lg border border-mist bg-paper p-1.5 pr-2.5">
                  <img src={previewUrl} alt="Selected receipt preview" className="h-10 w-10 rounded object-cover" />
                  <span className="max-w-[160px] truncate text-xs text-stone">{receipt?.name}</span>
                  <button type="button" onClick={clearFile} aria-label="Remove receipt photo" className="text-red-700 hover:opacity-80">
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              )}
            </div>
            <p className="mt-1 text-xs text-stone">JPEG, PNG, WEBP, or GIF up to 5 MB.</p>
            {errors.receipt && <p className="field-error" role="alert">{errors.receipt}</p>}
          </div>

          <div>
            <label htmlFor={`pay-note-${request.id}`} className="label">Note (optional)</label>
            <textarea
              id={`pay-note-${request.id}`}
              rows={2}
              maxLength={500}
              className="input"
              placeholder="Any helpful detail for our team"
              value={note}
              onChange={(e) => setNote(e.target.value)}
            />
          </div>

          {errors._general && <p className="field-error" role="alert">{errors._general}</p>}

          <button className="btn btn-primary w-full sm:w-auto" disabled={createPayment.isPending}>
            {createPayment.isPending
              ? "Processing..."
              : method === "esewa"
                ? `Continue to eSewa${isSandboxMode ? " (Sandbox)" : ""}`
                : method === "khalti"
                  ? `Continue to Khalti${isSandboxMode ? " (Sandbox)" : ""}`
                  : method === "bank_transfer" && isSandboxMode
                    ? "Continue to Bank transfer (Sandbox)"
                    : "Submit payment for verification"}
          </button>
        </form>
      )}

      {payments.data?.length > 0 && (
        <div className="mt-6 border-t border-mist pt-5">
          <h4 className="font-display text-base font-extrabold">Payment history</h4>
          <ul className="mt-3 space-y-3">
            {payments.data.map((p) => (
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
                      {p.reference} · {when(p.paid_at || p.created_at)}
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
                      requestId={request.id}
                      paymentId={p.id}
                      hasReceipt={!!p.receipt}
                      onUploaded={refresh}
                    />
                  )}
                  {p.status === "pending" && p.is_sandbox && isSandboxMode && (
                    <>
                      <button
                        type="button"
                        className="btn btn-dark btn-sm"
                        onClick={() => {
                          setSandboxBank(p.method === "bank_transfer" ? DEFAULT_DEMO_BANK : null);
                          setActiveSandbox(p);
                        }}
                      >
                        Complete demo payment
                      </button>
                      <button
                        type="button"
                        className="btn btn-danger btn-sm"
                        disabled={completeSandbox.isPending}
                        onClick={() => completeSandbox.mutate({ paymentId: p.id, outcome: "failed" })}
                      >
                        Cancel
                      </button>
                    </>
                  )}
                </div>
              </li>
            ))}
          </ul>
        </div>
      )}

      {activeSandbox && (
        <SandboxCheckoutModal
          payment={activeSandbox}
          reqRef={request.reference}
          bankDetails={sandboxBank}
          busy={completeSandbox.isPending}
          onClose={() => { setActiveSandbox(null); setSandboxBank(null); }}
          onComplete={(outcome) => completeSandbox.mutate({ paymentId: activeSandbox.id, outcome })}
        />
      )}
      {viewReceipt && (
        <ReceiptModal
          url={viewReceipt.url}
          reference={viewReceipt.ref}
          onClose={() => setViewReceipt(null)}
        />
      )}
    </section>
  );
}
