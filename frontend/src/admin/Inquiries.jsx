import { useEffect, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Download, Mail, Trash2, X } from "lucide-react";
import { api, parseErrors } from "../api/client";
import { listOf } from "../api/hooks";
import Pagination from "../components/Pagination";
import { useToast } from "../components/Toast";

const STATUSES = [["", "All"], ["new", "New"], ["read", "Read"], ["replied", "Replied"], ["archived", "Archived"]];
const tone = { new: "bg-ember/25 text-[#9A2E10]", read: "bg-mist text-stone", replied: "bg-moss/15 text-moss", archived: "bg-mist text-stone" };
const when = (d) => new Date(d).toLocaleString("en-GB", { day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" });
const PAGE_SIZE = 20;

export default function Inquiries() {
  const qc = useQueryClient();
  const toast = useToast();
  const [status, setStatus] = useState("");
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [openId, setOpenId] = useState(null);

  const params = { status: status || undefined, search: search || undefined, page, page_size: PAGE_SIZE };
  const list = useQuery({
    queryKey: ["admin", "inquiries", params],
    queryFn: () => api.get("/admin/inquiries/", { params }).then((r) => r.data),
    placeholderData: (p) => p,
  });
  const refresh = () => { qc.invalidateQueries({ queryKey: ["admin", "inquiries"] }); qc.invalidateQueries({ queryKey: ["admin", "stats"] }); };

  const detail = useQuery({
    queryKey: ["admin", "inquiry", openId],
    queryFn: () => api.get(`/admin/inquiries/${openId}/`).then((r) => r.data), // opening marks it as read
    enabled: openId !== null,
    staleTime: 0,
  });
  // Keep the list row and unread badge in sync when opening a "new" inquiry marks it as read.
  useEffect(() => {
    if (detail.data && openId !== null) {
      const row = listOf(list.data).find((r) => r.id === openId);
      if (row && row.status === "new" && detail.data.status !== "new") refresh();
    }
    /* eslint-disable-next-line react-hooks/exhaustive-deps */
  }, [detail.data]);
  const setStatusM = useMutation({
    mutationFn: ({ id, status }) => api.patch(`/admin/inquiries/${id}/`, { status }),
    onSuccess: () => { toast("Status updated"); refresh(); qc.invalidateQueries({ queryKey: ["admin", "inquiry", openId] }); },
    onError: (e) => toast(parseErrors(e)._general || "Couldn't update status", "err"),
  });
  const del = useMutation({
    mutationFn: (id) => api.delete(`/admin/inquiries/${id}/`),
    onSuccess: () => { toast("Inquiry deleted"); setOpenId(null); refresh(); },
    onError: (e) => toast(parseErrors(e)._general || "Couldn't delete inquiry", "err"),
  });

  async function exportCsv() {
    try {
      const res = await api.get("/admin/inquiries/export/", { params: { status: status || undefined, search: search || undefined }, responseType: "blob" });
      const url = URL.createObjectURL(res.data);
      const a = Object.assign(document.createElement("a"), { href: url, download: "inquiries.csv" });
      a.click();
      URL.revokeObjectURL(url);
    } catch (e) {
      toast(parseErrors(e)._general || "Couldn't export CSV", "err");
    }
  }

  const rows = listOf(list.data);
  const d = detail.data;
  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-3xl font-bold">Inquiries</h1>
        <button className="btn btn-line" onClick={exportCsv}><Download className="h-4 w-4" /> Export CSV</button>
      </div>
      <div className="mt-5 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap gap-2" role="group" aria-label="Filter by status">
          {STATUSES.map(([v, label]) => (
            <button key={v} onClick={() => { setStatus(v); setPage(1); }}
              className={`rounded border px-3 py-1 text-sm ${status === v ? "border-night bg-night text-paper" : "border-mist bg-white hover:border-night"}`}>{label}</button>
          ))}
        </div>
        <input className="input w-60" placeholder="Search name, email or message" aria-label="Search inquiries" value={search} onChange={(e) => { setSearch(e.target.value); setPage(1); }} />
      </div>

      <div className="mt-4 overflow-x-auto rounded border border-mist bg-white">
        <table className="w-full min-w-[560px] text-left text-sm">
          <thead className="border-b border-mist bg-paper text-stone">
            <tr><th className="px-3 py-2 font-medium">From</th><th className="px-3 py-2 font-medium">Subject</th><th className="px-3 py-2 font-medium">Received</th><th className="px-3 py-2 font-medium">Status</th></tr>
          </thead>
          <tbody>
            {list.isLoading && <tr><td colSpan={4} className="px-3 py-6 text-stone">Loading...</td></tr>}
            {list.data && rows.length === 0 && <tr><td colSpan={4} className="px-3 py-8 text-stone">No inquiries here yet. Messages from the contact form will show up in this list.</td></tr>}
            {rows.map((r) => (
              <tr key={r.id} onClick={() => setOpenId(r.id)} className="cursor-pointer border-b border-mist last:border-0 hover:bg-paper/60">
                <td className="px-3 py-2"><button className={`text-left ${r.status === "new" ? "font-bold" : ""}`} onClick={(e) => { e.stopPropagation(); setOpenId(r.id); }}>{r.name}</button><div className="text-xs text-stone">{r.email}</div></td>
                <td className="px-3 py-2">{r.subject}</td>
                <td className="px-3 py-2 text-stone">{when(r.created_at)}</td>
                <td className="px-3 py-2"><span className={`rounded px-2 py-0.5 text-xs font-medium capitalize ${tone[r.status]}`}>{r.status}</span></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {list.data?.count > 0 && <Pagination page={page} count={list.data.count} pageSize={PAGE_SIZE} onChange={setPage} />}

      {openId !== null && (
        <div className="fixed inset-0 z-50 flex justify-end bg-night/50" onMouseDown={(e) => e.target === e.currentTarget && setOpenId(null)}>
          <aside className="flex h-full w-full max-w-xl flex-col bg-paper shadow-xl" role="dialog" aria-modal="true" aria-label="Inquiry details">
            <div className="flex items-center justify-between border-b border-mist bg-white px-5 py-3">
              <h2 className="text-xl font-bold">Inquiry</h2>
              <button onClick={() => setOpenId(null)} aria-label="Close" className="grid h-8 w-8 place-items-center rounded hover:bg-mist"><X className="h-5 w-5" /></button>
            </div>
            {!d ? <p className="p-5 text-stone">Loading...</p> : (
              <div className="flex-1 space-y-4 overflow-y-auto p-5">
                <div>
                  <p className="text-lg font-bold">{d.subject}</p>
                  <p className="text-sm text-stone">{d.name} &lt;{d.email}&gt;{d.phone ? `, ${d.phone}` : ""}</p>
                  <p className="text-xs text-stone">{when(d.created_at)}{d.ip_address ? `, from IP ${d.ip_address}` : ""}</p>
                </div>
                <p className="whitespace-pre-wrap rounded border border-mist bg-white p-4 font-text text-[17px] leading-relaxed">{d.message}</p>
                <div>
                  <label htmlFor="st" className="label">Status</label>
                  <select id="st" className="input" value={d.status} onChange={(e) => setStatusM.mutate({ id: d.id, status: e.target.value })}>
                    {STATUSES.slice(1).map(([v, l]) => <option key={v} value={v}>{l}</option>)}
                  </select>
                </div>
                <div className="flex flex-wrap gap-2">
                  <a className="btn btn-dark" href={`mailto:${d.email}?subject=${encodeURIComponent("Re: " + d.subject)}`}><Mail className="h-4 w-4" /> Reply by email</a>
                  <button className="btn btn-danger" onClick={() => window.confirm("Delete this inquiry? This can't be undone.") && del.mutate(d.id)}><Trash2 className="h-4 w-4" /> Delete</button>
                </div>
              </div>
            )}
          </aside>
        </div>
      )}
    </div>
  );
}
