import { useEffect } from "react";
import { Banknote, Building2, Image as ImageIcon, Smartphone, Wallet, X } from "lucide-react";

export const PAYMENT_STATUS_STYLE = {
  paid: "bg-moss text-paper",
  partial: "bg-sun-soft text-[#6B4A00]",
  pending: "bg-lilac-soft text-[#3A2A6B]",
  pending_verification: "bg-lilac-soft text-[#3A2A6B]",
  unpaid: "bg-ember-soft text-[#8A2A10]",
  failed: "bg-red-100 text-red-800",
  rejected: "bg-red-100 text-red-800",
  not_quoted: "bg-mist text-stone",
};

export function PaymentChip({ status, label }) {
  return (
    <span className={`inline-block whitespace-nowrap rounded-full px-3 py-1 font-display text-xs font-bold ${PAYMENT_STATUS_STYLE[status] || "bg-mist text-stone"}`}>
      {label || status}
    </span>
  );
}

export function PaymentMethodIcon({ method, className = "h-4 w-4" }) {
  if (method === "esewa") return <Wallet className={className} />;
  if (method === "khalti") return <Smartphone className={className} />;
  if (method === "bank_transfer") return <Building2 className={className} />;
  return <Banknote className={className} />;
}

export function ReceiptModal({ url, reference, onClose }) {
  useEffect(() => {
    const onKey = (e) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  if (!url) return null;
  return (
    <div
      className="fixed inset-0 z-[70] grid place-items-center bg-night/80 p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Receipt preview"
      onMouseDown={(e) => e.target === e.currentTarget && onClose()}
    >
      <div className="relative max-h-[90vh] max-w-3xl overflow-hidden rounded-2xl bg-white p-3 shadow-2xl">
        <div className="mb-2 flex items-center justify-between gap-4 px-2">
          <p className="font-display text-sm font-bold text-night">Receipt {reference ? `— ${reference}` : ""}</p>
          <div className="flex items-center gap-2">
            <a href={url} target="_blank" rel="noopener noreferrer" className="text-xs font-bold text-moss underline">
              Open original
            </a>
            <button onClick={onClose} aria-label="Close receipt preview" className="grid h-8 w-8 place-items-center rounded-full hover:bg-mist">
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>
        <img src={url} alt={`Payment receipt ${reference || ""}`} className="max-h-[75vh] w-auto rounded-lg object-contain" />
      </div>
    </div>
  );
}

export function ReceiptThumb({ url, reference, onOpen }) {
  if (!url) return null;
  return (
    <button
      type="button"
      onClick={() => onOpen(url, reference)}
      className="group inline-flex items-center gap-2 rounded-lg border border-mist bg-paper px-2.5 py-1.5 text-xs font-bold text-moss hover:border-moss"
    >
      <img src={url} alt="" className="h-7 w-7 rounded object-cover" />
      <span className="inline-flex items-center gap-1">
        <ImageIcon className="h-3.5 w-3.5" /> View receipt
      </span>
    </button>
  );
}

export function SandboxBadge() {
  return (
    <span className="inline-block rounded-full border border-sun bg-sun-soft px-2 py-0.5 font-display text-[10px] font-bold uppercase tracking-wide text-[#6B4A00]">
      Sandbox
    </span>
  );
}

export function PaymentSummaryBar({ summary }) {
  if (!summary || summary.payment_status === "not_quoted") return null;
  const quote = Number(summary.quote_amount || 0);
  const paid = Number(summary.paid_total || 0);
  const pending = Number(summary.pending_total || 0);
  const paidPct = quote > 0 ? Math.min(100, (paid / quote) * 100) : 0;
  const pendingPct = quote > 0 ? Math.min(100 - paidPct, (pending / quote) * 100) : 0;

  return (
    <div className="h-2.5 w-full overflow-hidden rounded-full bg-mist" role="progressbar" aria-valuenow={Math.round(paidPct)} aria-valuemin={0} aria-valuemax={100}>
      <div className="flex h-full w-full">
        {paidPct > 0 && <div className="h-full bg-moss transition-all" style={{ width: `${paidPct}%` }} />}
        {pendingPct > 0 && <div className="h-full bg-sun transition-all" style={{ width: `${pendingPct}%` }} />}
      </div>
    </div>
  );
}
