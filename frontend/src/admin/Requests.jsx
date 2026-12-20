import { useEffect, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Send, X } from "lucide-react";
import { api, parseErrors } from "../api/client";
import { listOf } from "../api/hooks";
import Pagination from "../components/Pagination";
import { StatusChip, fmtDate } from "../components/Cards";
import { useToast } from "../components/Toast";

const STATUSES = [["submitted", "Submitted"], ["in_review", "In review"], ["quoted", "Quote sent"], ["in_progress", "In progress"], ["completed", "Completed"], ["cancelled", "Cancelled"]];
const PAGE_SIZE = 20;
const time = (d) => new Date(d).toLocaleString("en-GB", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });

export default function AdminRequests() {
  const [status, setStatus] = useState("");
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [openId, setOpenId] = useState(null);
  const params = { status: status || undefined, search: search || undefined, page, page_size: PAGE_SIZE };
  const list = useQuery({ queryKey: ["admin", "requests", params], queryFn: () => api.get("/admin/requests/", { params }).then((r) => r.data), placeholderData: (p) => p });
  const rows = listOf(list.data);
  return (
    <div>
      <h1 className="text-3xl font-bold">Client requests</h1>
      <p className="mt-1 text-sm text-stone">Quotes, status changes and conversations with customers who requested a service through the portal.</p>
      <div className="mt-5 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap gap-2" role="group" aria-label="Filter by status">
          {[["", "All"], ...STATUSES].map(([v, l]) => (
            <button key={v} onClick={() => { setStatus(v); setPage(1); }} className={`rounded-full border px-3.5 py-1 text-sm ${status === v ? "border-night bg-night text-paper" : "border-night/20 bg-white hover:border-night"}`}>{l}</button>
          ))}
        </div>
        <input className="input w-64" placeholder="Search reference, title or customer" aria-label="Search requests" value={search} onChange={(e) => { setSearch(e.target.value); setPage(1); }} />
      </div>
      <div className="mt-4 overflow-x-auto rounded-lg border border-mist bg-white">
        <table className="w-full min-w-[720px] text-left text-sm">
          <thead className="border-b border-mist bg-paper text-stone"><tr>{["Request", "Customer", "Status", "Assigned", "Updated"].map((h) => <th key={h} className="px-3 py-2 font-medium">{h}</th>)}</tr></thead>
          <tbody>
            {list.isLoading && <tr><td colSpan={5} className="px-3 py-6 text-stone">Loading...</td></tr>}
            {list.data && rows.length === 0 && <tr><td colSpan={5} className="px-3 py-8 text-stone">No requests here yet. They appear when a customer submits one from the portal.</td></tr>}
            {rows.map((r) => (
              <tr key={r.id} onClick={() => setOpenId(r.id)} className="cursor-pointer border-b border-mist last:border-0 hover:bg-paper/60">
                <td className="px-3 py-2"><button className="text-left font-medium" onClick={(e) => { e.stopPropagation(); setOpenId(r.id); }}>{r.title}</button><div className="text-xs text-stone">{r.reference}{r.service_name ? `, ${r.service_name}` : ""}</div></td>
                <td className="px-3 py-2">{r.customer_name}<div className="text-xs text-stone">{r.customer_email}</div></td>
                <td className="px-3 py-2"><StatusChip status={r.status} label={r.status_label} /></td>
                <td className="px-3 py-2 text-stone">{r.assigned_to_name || "Unassigned"}</td>
                <td className="px-3 py-2 text-stone">{fmtDate(r.updated_at)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {list.data?.count > 0 && <Pagination page={page} count={list.data.count} pageSize={PAGE_SIZE} onChange={setPage} />}
      {openId !== null && <Drawer key={openId} id={openId} onClose={() => setOpenId(null)} />}
    </div>
  );
}

function Drawer({ id, onClose }) {
  const qc = useQueryClient();
  const toast = useToast();
  const req = useQuery({ queryKey: ["admin", "request", id], queryFn: () => api.get(`/admin/requests/${id}/`).then((r) => r.data) });
  const staff = useQuery({ queryKey: ["admin", "staff"], queryFn: () => api.get("/admin/staff/").then((r) => r.data) });
  const msgs = useQuery({ queryKey: ["admin", "request-messages", id], queryFn: () => api.get(`/admin/requests/${id}/messages/`).then((r) => r.data), refetchInterval: 15000 });
  const [form, setForm] = useState(null);
  const [errors, setErrors] = useState({});
  const [text, setText] = useState("");
  const [internal, setInternal] = useState(false);

  useEffect(() => { if (req.data && !form) setForm({ status: req.data.status, assigned_to: req.data.assigned_to ?? "", quote_amount: req.data.quote_amount ?? "", quote_note: req.data.quote_note || "" }); }, [req.data, form]);
  useEffect(() => { const k = (e) => e.key === "Escape" && onClose(); window.addEventListener("keydown", k); return () => window.removeEventListener("keydown", k); }, [onClose]);

  const refresh = () => { qc.invalidateQueries({ queryKey: ["admin", "requests"] }); qc.invalidateQueries({ queryKey: ["admin", "request", id] }); qc.invalidateQueries({ queryKey: ["admin", "stats"] }); };
  const save = useMutation({
    mutationFn: () => api.patch(`/admin/requests/${id}/`, { status: form.status, assigned_to: form.assigned_to || null, quote_amount: form.quote_amount === "" ? null : form.quote_amount, quote_note: form.quote_note }),
    onSuccess: () => { toast("Request updated"); setErrors({}); refresh(); },
    onError: (e) => { const p = parseErrors(e); setErrors(p); toast(p._general || "Check the highlighted fields", "err"); },
  });
  const send = useMutation({
    mutationFn: () => api.post(`/admin/requests/${id}/messages/`, { body: text, is_internal: internal }),
    onSuccess: () => { setText(""); setInternal(false); qc.invalidateQueries({ queryKey: ["admin", "request-messages", id] }); },
    onError: (e) => toast(parseErrors(e).body || parseErrors(e)._general || "Couldn't send", "err"),
  });

  const r = req.data;
  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-night/50" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <aside className="flex h-full w-full max-w-2xl flex-col bg-paper shadow-xl" role="dialog" aria-modal="true" aria-label="Request details">
        <div className="flex items-center justify-between border-b border-mist bg-white px-5 py-3">
          <h2 className="text-xl font-bold">{r ? r.reference : "Request"}</h2>
          <button onClick={onClose} aria-label="Close" className="grid h-8 w-8 place-items-center rounded hover:bg-mist"><X className="h-5 w-5" /></button>
        </div>
        {!r || !form ? <p className="p-5 text-stone">Loading...</p> : (
          <div className="flex-1 space-y-5 overflow-y-auto p-5">
            <div>
              <p className="text-lg font-bold">{r.title}</p>
              <p className="text-sm text-stone">{r.service_name || "No service chosen"}, budget: {r.budget_label}{r.deadline ? `, deadline ${fmtDate(r.deadline)}` : ""}</p>
              <p className="mt-3 whitespace-pre-wrap rounded-lg border border-mist bg-white p-4">{r.description}</p>
            </div>
            <div className="rounded-lg bg-white p-4 text-sm">
              <p className="font-bold">{r.customer_name}</p>
              <p className="text-stone"><a className="text-moss underline" href={`mailto:${r.customer_email}`}>{r.customer_email}</a>{r.customer_phone ? `, ${r.customer_phone}` : ""}{r.customer_company ? `, ${r.customer_company}` : ""}</p>
            </div>

            <fieldset className="space-y-3 rounded-lg border border-mist bg-white p-4">
              <legend className="px-1 font-bold">Manage</legend>
              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label className="label" htmlFor="rs">Status</label>
                  <select id="rs" className="input" value={form.status} onChange={(e) => setForm({ ...form, status: e.target.value })}>{STATUSES.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select>
                  <p className="mt-1 text-xs text-stone">Changing the status emails the customer.</p>
                </div>
                <div>
                  <label className="label" htmlFor="ra">Assigned to</label>
                  <select id="ra" className="input" value={form.assigned_to} onChange={(e) => setForm({ ...form, assigned_to: e.target.value })}>
                    <option value="">Unassigned</option>{staff.data?.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
                  </select>
                </div>
              </div>
              <div>
                <label className="label" htmlFor="rq">Quote (NPR)</label>
                <input id="rq" type="number" min="0" step="1" className="input" value={form.quote_amount} onChange={(e) => setForm({ ...form, quote_amount: e.target.value })} />
                {errors.quote_amount && <p className="field-error">{errors.quote_amount}</p>}
              </div>
              <div>
                <label className="label" htmlFor="rn">Quote note (customer can see this)</label>
                <textarea id="rn" rows={2} className="input" value={form.quote_note} onChange={(e) => setForm({ ...form, quote_note: e.target.value })} />
              </div>
              {errors._general && <p className="field-error">{errors._general}</p>}
              <button className="btn btn-dark btn-sm" onClick={() => save.mutate()} disabled={save.isPending}>{save.isPending ? "Saving..." : "Save changes"}</button>
            </fieldset>

            <section>
              <h3 className="text-lg font-bold">Conversation</h3>
              <div className="mt-3 space-y-2.5">
                {msgs.data?.length === 0 && <p className="text-sm text-stone">No messages yet.</p>}
                {msgs.data?.map((m) => (
                  <div key={m.id} className={`rounded-lg p-3 text-sm ${m.is_internal ? "border border-dashed border-sun bg-sun-soft" : m.from_staff ? "bg-moss-soft" : "bg-white"}`}>
                    <p className="text-xs font-bold">{m.author_name}{m.is_internal ? ", internal note (hidden from customer)" : m.from_staff ? ", team" : ", customer"} <span className="font-normal text-stone">{time(m.created_at)}</span></p>
                    <p className="mt-1 whitespace-pre-wrap">{m.body}</p>
                  </div>
                ))}
              </div>
              <form className="mt-4 space-y-2" onSubmit={(e) => { e.preventDefault(); if (text.trim()) send.mutate(); }}>
                <label htmlFor="rm" className="sr-only">Reply</label>
                <textarea id="rm" rows={3} className="input" placeholder={internal ? "Private note for the team" : "Reply to the customer"} value={text} onChange={(e) => setText(e.target.value)} />
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <label className="inline-flex items-center gap-2 text-sm"><input type="checkbox" className="h-4 w-4 accent-moss" checked={internal} onChange={(e) => setInternal(e.target.checked)} /> Internal note only</label>
                  <button className="btn btn-dark btn-sm" disabled={!text.trim() || send.isPending}><Send className="h-4 w-4" /> {internal ? "Save note" : "Send reply"}</button>
                </div>
              </form>
            </section>
          </div>
        )}
      </aside>
    </div>
  );
}
