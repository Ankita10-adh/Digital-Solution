import { useEffect, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowDown, ArrowUp, Pencil, Plus, Search, Trash2, X } from "lucide-react";
import { api, parseErrors } from "../api/client";
import { listOf } from "../api/hooks";
import Pagination from "../components/Pagination";
import RichTextEditor from "./RichTextEditor";
import { useToast } from "../components/Toast";

/* ---------- small helpers other admin pages reuse ---------- */
export const Badge = ({ on, yes = "Yes", no = "No" }) => (
  <span className={`rounded px-2 py-0.5 text-xs font-medium ${on ? "bg-moss/15 text-moss" : "bg-mist text-stone"}`}>{on ? yes : no}</span>
);
export const Thumb = ({ src, alt = "" }) =>
  src ? <img src={src} alt={alt} className="h-10 w-14 rounded object-cover" /> : <div className="h-10 w-14 rounded bg-mist" />;

function ImagePreview({ file, fallback }) {
  const [url, setUrl] = useState(null);
  useEffect(() => {
    if (!(file instanceof File)) { setUrl(null); return undefined; }
    const objectUrl = URL.createObjectURL(file);
    setUrl(objectUrl);
    return () => URL.revokeObjectURL(objectUrl);
  }, [file]);
  const src = url || fallback;
  return src ? <img src={src} alt="" className="h-16 w-24 rounded object-cover" /> : null;
}

const PUBLIC_KEYS = {
  services: [["/services/"]],
  projects: [["/projects/"]],
  "project-categories": [["/project-categories/"], ["/projects/"]],
  technologies: [["/projects/"]],
  "blog/posts": [["/blog/posts/"], ["/blog/categories/"]],
  "blog/categories": [["/blog/categories/"], ["/blog/posts/"]],
  "blog/tags": [["/blog/tags/"], ["/blog/posts/"]],
  team: [["/team/"]],
  testimonials: [["/testimonials/"]],
  values: [["/settings/"]],
  stats: [["/settings/"]],
  faqs: [["/faqs/"]],
};

/* ---------- one form control per field type ---------- */
export function FieldControl({ field, value, onChange, error }) {
  const id = `f-${field.name}`;
  const optsQ = useQuery({
    queryKey: ["admin-options", field.optionsEndpoint],
    queryFn: () => api.get(`/admin/${field.optionsEndpoint}/`).then((r) => listOf(r.data)),
    enabled: !!field.optionsEndpoint,
  });
  const options = field.options || (optsQ.data || []).map((o) => ({ value: o.id, label: o[field.labelKey || "name"] }));
  const common = { id, "aria-invalid": !!error };

  let control;
  switch (field.type) {
    case "textarea":
      control = <textarea {...common} rows={field.rows || 4} className="input" value={value ?? ""} onChange={(e) => onChange(e.target.value)} />;
      break;
    case "richtext":
      control = <RichTextEditor value={value} onChange={onChange} />;
      break;
    case "checkbox":
      control = (
        <label className="inline-flex items-center gap-2">
          <input {...common} type="checkbox" className="h-4 w-4 accent-moss" checked={!!value} onChange={(e) => onChange(e.target.checked)} />
          <span className="font-display text-sm">{field.checkboxLabel || field.label}</span>
        </label>
      );
      break;
    case "select":
      control = (
        <select {...common} className="input" value={value ?? ""} onChange={(e) => onChange(e.target.value)}>
          <option value="">{field.blank || "None"}</option>
          {options.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
        </select>
      );
      break;
    case "multiselect":
      control = (
        <div className="flex flex-wrap gap-2 rounded border border-mist bg-white p-2">
          {options.length === 0 && <span className="text-sm text-stone">Nothing to pick yet. Add some under Categories and tags.</span>}
          {options.map((o) => {
            const on = (value || []).includes(o.value);
            return (
              <button type="button" key={o.value} aria-pressed={on}
                onClick={() => onChange(on ? value.filter((v) => v !== o.value) : [...(value || []), o.value])}
                className={`rounded border px-2.5 py-1 text-sm ${on ? "border-night bg-night text-paper" : "border-mist hover:border-night"}`}>
                {o.label}
              </button>
            );
          })}
        </div>
      );
      break;
    case "image":
      control = (
        <div className="flex items-center gap-3">
          <ImagePreview file={value} fallback={field.current} />
          <input key={field.resetKey} {...common} type="file" accept="image/png,image/jpeg,image/webp,image/gif" className="text-sm"
            onChange={(e) => onChange(e.target.files?.[0] || null)} />
        </div>
      );
      break;
    default:
      control = (
        <input {...common} type={field.type || "text"} className="input" value={value ?? ""} min={field.min} max={field.max}
          autoComplete={field.type === "password" ? "new-password" : undefined}
          onChange={(e) => onChange(e.target.value)} />
      );
  }
  return (
    <div>
      {field.type !== "checkbox" && <label htmlFor={id} className="label">{field.label}{field.required && <span className="text-red-700"> *</span>}</label>}
      {control}
      {field.help && <p className="mt-1 text-xs text-stone">{field.help}</p>}
      {error && <p className="field-error">{error}</p>}
    </div>
  );
}

/** Starting values for a form from a record (or defaults). Image fields start empty (File only). */
export function initialValues(fields, item, defaults = {}) {
  const v = {};
  for (const f of fields) {
    if (f.type === "image") v[f.name] = null;
    else if (f.type === "multiselect") v[f.name] = item?.[f.name]?.map((x) => (typeof x === "object" ? x.id : x)) || [];
    else if (f.type === "checkbox") v[f.name] = item ? !!item[f.name] : defaults[f.name] ?? false;
    else v[f.name] = item?.[f.name] ?? defaults[f.name] ?? "";
  }
  return v;
}

/** JSON body for non-image fields. */
export function toPayload(fields, values, creating) {
  const body = {};
  for (const f of fields) {
    if (f.type === "image") continue;
    if (f.createOnly && !creating) continue;
    let v = values[f.name];
    if (f.type === "date" && v === "") v = null;
    if (f.type === "number") v = v === "" ? null : Number(v);
    if (f.type === "select" && v === "") v = f.nullable === false ? "" : null;
    body[f.name] = v;
  }
  return body;
}

/** Images go in a second multipart PATCH, so list fields (tags etc.) can still be cleared via JSON. */
export function imageForm(fields, values) {
  const fd = new FormData();
  let any = false;
  for (const f of fields) if (f.type === "image" && values[f.name] instanceof File) { fd.append(f.name, values[f.name]); any = true; }
  return any ? fd : null;
}

/* ---------- the generic list + form ---------- */
export default function ResourceManager({
  title, singular, endpoint, columns, fields, reorder = false, renderExtra, defaults = {}, compact = false, intro,
}) {
  const qc = useQueryClient();
  const toast = useToast();
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [editing, setEditing] = useState(null); // null | "new" | id
  const base = `/admin/${endpoint}/`;

  const list = useQuery({
    queryKey: ["admin", endpoint, search, page],
    queryFn: () => api.get(base, { params: { search: search || undefined, page } }).then((r) => r.data),
    placeholderData: (prev) => prev,
  });
  const rows = listOf(list.data);
  const paged = list.data && !Array.isArray(list.data);
  const refresh = () => {
    qc.invalidateQueries({ queryKey: ["admin", endpoint] });
    qc.invalidateQueries({ queryKey: ["admin", "stats"] });
    qc.invalidateQueries({ queryKey: ["admin-options", endpoint] });
    if (endpoint === "staff") qc.invalidateQueries({ queryKey: ["admin", "staff"] });
    if (endpoint === "users") qc.invalidateQueries({ queryKey: ["admin", "staff"] });
    (PUBLIC_KEYS[endpoint] || []).forEach((key) => qc.invalidateQueries({ queryKey: key }));
  };

  const del = useMutation({
    mutationFn: (id) => api.delete(`${base}${id}/`),
    onSuccess: () => { toast(`${singular} deleted`); refresh(); },
    onError: (e) => toast(parseErrors(e)._general || "Delete failed", "err"),
  });
  const move = useMutation({
    mutationFn: (ids) => api.post(`${base}reorder/`, { ids }),
    onSuccess: refresh,
    onError: () => toast("Couldn't change the order", "err"),
  });

  const shift = (index, dir) => {
    const ids = rows.map((r) => r.id);
    const j = index + dir;
    if (j < 0 || j >= ids.length) return;
    [ids[index], ids[j]] = [ids[j], ids[index]];
    move.mutate(ids);
  };
  const current = typeof editing === "number" ? rows.find((r) => r.id === editing) : null;

  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-3">
        {compact ? <h2 className="text-xl font-bold">{title}</h2> : <h1 className="text-3xl font-bold">{title}</h1>}
        <div className="flex items-center gap-2">
          {!reorder && (
            <label className="relative">
              <span className="sr-only">Search {title}</span>
              <Search className="pointer-events-none absolute left-2.5 top-2.5 h-4 w-4 text-stone" />
              <input className="input w-48 pl-8" placeholder="Search" value={search} onChange={(e) => { setSearch(e.target.value); setPage(1); }} />
            </label>
          )}
          <button className="btn btn-dark" onClick={() => setEditing("new")}><Plus className="h-4 w-4" /> Add {singular.toLowerCase()}</button>
        </div>
      </div>
      {intro && <p className="mt-2 text-sm text-stone">{intro}</p>}

      <div className="mt-5 overflow-x-auto rounded border border-mist bg-white">
        <table className="w-full min-w-[560px] text-left text-sm">
          <thead className="border-b border-mist bg-paper text-stone">
            <tr>
              {columns.map((c) => <th key={c.label} className="px-3 py-2 font-medium">{c.label}</th>)}
              <th className="px-3 py-2 text-right font-medium">Actions</th>
            </tr>
          </thead>
          <tbody>
            {list.isLoading && <tr><td className="px-3 py-6 text-stone" colSpan={columns.length + 1}>Loading...</td></tr>}
            {list.isError && <tr><td className="px-3 py-6 text-red-700" colSpan={columns.length + 1}>Couldn't load {title.toLowerCase()}. Refresh to try again.</td></tr>}
            {!list.isLoading && !list.isError && rows.length === 0 && (
              <tr><td className="px-3 py-8 text-stone" colSpan={columns.length + 1}>
                {search ? "Nothing matches that search." : `No ${title.toLowerCase()} yet. Use "Add ${singular.toLowerCase()}" to create the first one.`}
              </td></tr>
            )}
            {rows.map((row, i) => (
              <tr key={row.id} className="border-b border-mist last:border-0 hover:bg-paper/60">
                {columns.map((c) => <td key={c.label} className="px-3 py-2 align-middle">{c.render ? c.render(row) : row[c.key]}</td>)}
                <td className="px-3 py-2">
                  <div className="flex items-center justify-end gap-1">
                    {reorder && !search && (
                      <>
                        <button className="grid h-8 w-8 place-items-center rounded hover:bg-mist disabled:opacity-30" disabled={i === 0} onClick={() => shift(i, -1)} aria-label="Move up"><ArrowUp className="h-4 w-4" /></button>
                        <button className="grid h-8 w-8 place-items-center rounded hover:bg-mist disabled:opacity-30" disabled={i === rows.length - 1} onClick={() => shift(i, 1)} aria-label="Move down"><ArrowDown className="h-4 w-4" /></button>
                      </>
                    )}
                    <button className="grid h-8 w-8 place-items-center rounded hover:bg-mist" onClick={() => setEditing(row.id)} aria-label={`Edit ${row.title || row.name || row.client_name || row.username || ""}`}><Pencil className="h-4 w-4" /></button>
                    <button className="grid h-8 w-8 place-items-center rounded text-red-700 hover:bg-red-50" aria-label="Delete"
                      onClick={() => window.confirm(`Delete this ${singular.toLowerCase()}? This can't be undone.`) && del.mutate(row.id)}><Trash2 className="h-4 w-4" /></button>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {paged && <Pagination page={page} count={list.data.count} pageSize={9} onChange={setPage} />}

      {editing !== null && (editing === "new" || current) && (
        <RecordForm
          key={editing}
          singular={singular}
          fields={fields}
          item={current}
          defaults={defaults}
          base={base}
          extra={renderExtra && current ? renderExtra(current, refresh) : null}
          onClose={() => setEditing(null)}
          onSaved={(saved, creating) => {
            refresh();
            if (creating && renderExtra) setEditing(saved.id); // stay open so images/gallery can be added
            else setEditing(null);
          }}
        />
      )}
    </div>
  );
}

function RecordForm({ singular, fields, item, defaults, base, extra, onClose, onSaved }) {
  const toast = useToast();
  const [createdItem, setCreatedItem] = useState(null);
  const activeItem = item || createdItem;
  const creating = !activeItem;
  const [values, setValues] = useState(() => initialValues(fields, item, defaults));
  const [errors, setErrors] = useState({});
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    const onKey = (e) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  async function save(ev) {
    ev.preventDefault();
    setSaving(true);
    setErrors({});
    try {
      const wasCreating = creating;
      const body = toPayload(fields, values, wasCreating);
      const res = wasCreating ? await api.post(base, body) : await api.patch(`${base}${activeItem.id}/`, body);
      let saved = res.data;
      if (wasCreating) setCreatedItem(saved); // prevent duplicate POST if image upload fails and user retries
      const fd = imageForm(fields, values);
      if (fd) saved = (await api.patch(`${base}${saved.id}/`, fd)).data;
      toast(`${singular} saved`);
      onSaved(saved, !item);
    } catch (err) {
      const e = parseErrors(err);
      setErrors(e);
      toast(e._general || "Check the highlighted fields", "err");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-night/50" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <form onSubmit={save} className="flex h-full w-full max-w-2xl flex-col bg-paper shadow-xl" role="dialog" aria-modal="true" aria-label={`${creating ? "Add" : "Edit"} ${singular}`}>
        <div className="flex items-center justify-between border-b border-mist bg-white px-5 py-3">
          <h2 className="text-xl font-bold">{creating ? `Add ${singular.toLowerCase()}` : `Edit ${singular.toLowerCase()}`}</h2>
          <button type="button" onClick={onClose} aria-label="Close" className="grid h-8 w-8 place-items-center rounded hover:bg-mist"><X className="h-5 w-5" /></button>
        </div>
        <div className="flex-1 space-y-4 overflow-y-auto p-5">
          {errors._general && <p className="field-error" role="alert">{errors._general}</p>}
          {fields.filter((f) => !(f.createOnly && !creating)).map((f) => (
            <FieldControl key={f.name} field={{ ...f, current: f.type === "image" ? item?.[f.name] : undefined }}
              value={values[f.name]} error={errors[f.name]} onChange={(v) => setValues((s) => ({ ...s, [f.name]: v }))} />
          ))}
          {extra}
        </div>
        <div className="flex justify-end gap-2 border-t border-mist bg-white px-5 py-3">
          <button type="button" className="btn btn-line" onClick={onClose}>Cancel</button>
          <button className="btn btn-dark" disabled={saving}>{saving ? "Saving..." : "Save"}</button>
        </div>
      </form>
    </div>
  );
}
