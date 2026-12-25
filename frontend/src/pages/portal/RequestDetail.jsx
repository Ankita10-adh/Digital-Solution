import { useEffect, useRef, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowLeft, Check, Send } from "lucide-react";
import { api, parseErrors } from "../../api/client";
import { ErrorState, Loading } from "../../components/States";
import { StatusChip, fmtDate, npr } from "../../components/Cards";
import { useToast } from "../../components/Toast";
import PaymentSection from "./PaymentSection";

const FLOW = [["submitted", "Submitted"], ["in_review", "In review"], ["quoted", "Quote sent"], ["in_progress", "In progress"], ["completed", "Completed"]];
const time = (d) => new Date(d).toLocaleString("en-GB", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });

export default function RequestDetail() {
  const { id } = useParams();
  const qc = useQueryClient();
  const toast = useToast();
  const [text, setText] = useState("");
  const [err, setErr] = useState("");
  const endRef = useRef(null);

  const req = useQuery({ queryKey: ["portal", "request", id], queryFn: () => api.get(`/portal/requests/${id}/`).then((r) => r.data), refetchInterval: 30000 });
  const msgs = useQuery({ queryKey: ["portal", "messages", id], queryFn: () => api.get(`/portal/requests/${id}/messages/`).then((r) => r.data), refetchInterval: 15000 });
  useEffect(() => { endRef.current?.scrollIntoView({ block: "nearest" }); }, [msgs.data?.length]);

  const send = useMutation({
    mutationFn: () => api.post(`/portal/requests/${id}/messages/`, { body: text }),
    onSuccess: () => { setText(""); setErr(""); qc.invalidateQueries({ queryKey: ["portal", "messages", id] }); qc.invalidateQueries({ queryKey: ["/portal/requests/"] }); },
    onError: (e) => setErr(parseErrors(e).body || parseErrors(e)._general),
  });
  const cancel = useMutation({
    mutationFn: () => api.post(`/portal/requests/${id}/cancel/`),
    onSuccess: () => { toast("Request cancelled"); qc.invalidateQueries({ queryKey: ["portal"] }); qc.invalidateQueries({ queryKey: ["/portal/requests/"] }); },
    onError: (e) => toast(parseErrors(e)._general || "Couldn't cancel", "err"),
  });

  if (req.isLoading) return <Loading />;
  if (req.error?.response?.status === 404) return <ErrorState message="We can't find that request. It may belong to another account." />;
  if (req.error) return <ErrorState />;
  const r = req.data;
  const at = FLOW.findIndex(([k]) => k === r.status);

  return (
    <div>
      <Link to="/portal" className="inline-flex items-center gap-1 font-display text-sm font-bold text-moss hover:underline"><ArrowLeft className="h-4 w-4" /> All requests</Link>
      <div className="mt-3 flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="font-display text-sm font-bold text-stone">{r.reference}{r.service_name ? `, ${r.service_name}` : ""}</p>
          <h2 className="text-3xl font-extrabold sm:text-4xl">{r.title}</h2>
        </div>
        <StatusChip status={r.status} label={r.status_label} />
      </div>

      {r.status === "cancelled" ? (
        <p className="mt-6 rounded-xl bg-mist p-4 font-display">This request was cancelled. <Link to="/portal/new" className="font-bold text-moss underline">Start a new one</Link> any time.</p>
      ) : (
        <ol className="mt-8 grid grid-cols-5 gap-1" aria-label="Progress">
          {FLOW.map(([k, label], i) => (
            <li key={k} className="text-center" aria-current={i === at ? "step" : undefined}>
              <div className={`mx-auto grid h-8 w-8 place-items-center rounded-full font-display text-sm font-bold ${i < at ? "bg-moss text-paper" : i === at ? "bg-ember text-night" : "bg-mist text-stone"}`}>{i < at ? <Check className="h-4 w-4" /> : i + 1}</div>
              <p className={`mt-1.5 font-display text-[11px] leading-tight sm:text-sm ${i === at ? "font-bold" : "text-stone"}`}>{label}</p>
            </li>
          ))}
        </ol>
      )}

      <div className="mt-8 grid gap-6 lg:grid-cols-[1.5fr_1fr]">
        <div className="space-y-6">
          <PaymentSection request={r} />
          <section className="flex flex-col rounded-2xl bg-white p-5 sm:p-6" aria-labelledby="conv">
          <h3 id="conv" className="text-xl font-extrabold">Conversation</h3>
          <div className="mt-4 max-h-[420px] min-h-[140px] flex-1 space-y-3 overflow-y-auto pr-1" aria-live="polite">
            {msgs.data?.length === 0 && <p className="text-stone">No messages yet. Ask a question or add details for the team below.</p>}
            {msgs.data?.map((m) => (
              <div key={m.id} className={`flex ${m.from_staff ? "justify-start" : "justify-end"}`}>
                <div className={`max-w-[85%] rounded-2xl px-4 py-2.5 ${m.from_staff ? "rounded-bl-sm bg-moss-soft" : "rounded-br-sm bg-night text-paper"}`}>
                  <p className={`font-display text-xs font-bold ${m.from_staff ? "text-moss" : "text-sun"}`}>{m.from_staff ? `${m.author_name}, Digital Solutions` : "You"}</p>
                  <p className="whitespace-pre-wrap">{m.body}</p>
                  <p className="mt-1 text-[11px] opacity-60">{time(m.created_at)}</p>
                </div>
              </div>
            ))}
            <div ref={endRef} />
          </div>
          {r.status !== "cancelled" && (
            <form onSubmit={(e) => { e.preventDefault(); if (text.trim()) send.mutate(); }} className="mt-4 border-t border-mist pt-4">
              <label htmlFor="msg" className="sr-only">Your message</label>
              <textarea id="msg" rows={3} className="input" placeholder="Write a message to the team" maxLength={3000} value={text} onChange={(e) => setText(e.target.value)} />
              {err && <p className="field-error">{err}</p>}
              <button className="btn btn-dark btn-sm mt-3" disabled={!text.trim() || send.isPending}><Send className="h-4 w-4" /> {send.isPending ? "Sending..." : "Send"}</button>
            </form>
          )}
          </section>
        </div>

        <aside className="space-y-4">
          {r.quote_amount && (
            <div className="rounded-2xl bg-ember-soft p-6">
              <p className="font-display text-xs font-bold uppercase tracking-wide text-[#8A2A10]">Our quote</p>
              <p className="mt-1 font-display text-4xl font-extrabold">{npr(r.quote_amount)}</p>
              {r.quote_note && <p className="mt-2 text-night/80">{r.quote_note}</p>}
              <p className="mt-3 text-sm text-night/70">Happy with it? Reply in the conversation and we'll get started.</p>
            </div>
          )}
          <dl className="space-y-3 rounded-2xl bg-white p-6">
            {[["Budget", r.budget_label], ["Deadline", r.deadline ? fmtDate(r.deadline) : "Flexible"], ["Submitted", fmtDate(r.created_at)], ["Your contact", r.assigned_to_name || "Being assigned"]].map(([k, v]) => (
              <div key={k}><dt className="font-display text-xs font-bold uppercase tracking-wide text-stone">{k}</dt><dd className="font-display font-bold">{v}</dd></div>
            ))}
            <div><dt className="font-display text-xs font-bold uppercase tracking-wide text-stone">Details</dt><dd className="whitespace-pre-line text-[15px]">{r.description}</dd></div>
          </dl>
          {r.can_cancel && <button className="btn btn-danger btn-sm" onClick={() => window.confirm("Cancel this request?") && cancel.mutate()}>Cancel request</button>}
        </aside>
      </div>
    </div>
  );
}
