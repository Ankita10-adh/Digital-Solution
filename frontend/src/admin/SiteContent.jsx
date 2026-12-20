import { useEffect, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { api, parseErrors } from "../api/client";
import { FieldControl, imageForm, toPayload, initialValues } from "./ResourceManager";
import { FaqsAdmin, StatsAdmin, ValuesAdmin } from "./resources";
import { useToast } from "../components/Toast";

const GROUPS = [
  ["Homepage", [
    { name: "company_name", label: "Company name", required: true },
    { name: "tagline", label: "Tagline", help: "Shown in the footer and in search results." },
    { name: "hero_title", label: "Hero headline" },
    { name: "hero_subtitle", label: "Hero text", type: "textarea", rows: 3 },
    { name: "intro", label: "Company introduction", type: "textarea", rows: 4 },
    { name: "logo", label: "Logo", type: "image" },
    { name: "hero_image", label: "Hero image", type: "image" },
  ]],
  ["About page", [
    { name: "background", label: "Company background", type: "textarea", rows: 6 },
    { name: "mission", label: "Mission", type: "textarea", rows: 3 },
    { name: "vision", label: "Vision", type: "textarea", rows: 3 },
  ]],
  ["Contact details", [
    { name: "email", label: "Email", type: "email" },
    { name: "phone", label: "Phone" },
    { name: "whatsapp", label: "WhatsApp number", help: "Digits only with country code, e.g. 9779800000000. Shows a chat button on the site." },
    { name: "working_hours", label: "Working hours", help: "e.g. Sun to Fri, 10:00 to 18:00" },
    { name: "address", label: "Address" },
    { name: "map_embed_url", label: "Map embed URL", type: "url", help: "From Google Maps: Share, Embed a map, copy the src address." },
  ]],
  ["Social links", [
    { name: "facebook_url", label: "Facebook", type: "url" },
    { name: "linkedin_url", label: "LinkedIn", type: "url" },
    { name: "github_url", label: "GitHub", type: "url" },
    { name: "instagram_url", label: "Instagram", type: "url" },
  ]],
  ["Search engines", [
    { name: "meta_description", label: "Site description", type: "textarea", rows: 2, help: "Up to 255 characters." },
  ]],
];
const ALL = GROUPS.flatMap(([, f]) => f);

export default function SiteContent() {
  const qc = useQueryClient();
  const toast = useToast();
  const { data } = useQuery({ queryKey: ["admin", "settings"], queryFn: () => api.get("/admin/settings/").then((r) => r.data) });
  const [values, setValues] = useState(null);
  const [errors, setErrors] = useState({});
  const [saving, setSaving] = useState(false);
  const [fileKey, setFileKey] = useState(0);

  useEffect(() => { if (data && !values) setValues(initialValues(ALL, data)); }, [data, values]);

  async function save(ev) {
    ev.preventDefault();
    setSaving(true);
    setErrors({});
    try {
      await api.patch("/admin/settings/", toPayload(ALL, values, false));
      const fd = imageForm(ALL, values);
      if (fd) await api.patch("/admin/settings/", fd);
      toast("Site content saved");
      qc.invalidateQueries({ queryKey: ["admin", "settings"] });
      qc.invalidateQueries({ queryKey: ["/settings/"] }); // refresh the public site's cache too
      setValues((v) => ({ ...v, logo: null, hero_image: null }));
      setFileKey((k) => k + 1);
    } catch (err) {
      const e = parseErrors(err);
      setErrors(e);
      toast(e._general || "Check the highlighted fields", "err");
    } finally {
      setSaving(false);
    }
  }

  if (!values) return <p className="text-stone">Loading...</p>;
  return (
    <div>
      <h1 className="text-3xl font-bold">Site content</h1>
      <p className="mt-1 text-sm text-stone">Edit the text, numbers and FAQs shown on the Homepage, About and Contact pages without touching code.</p>
      <form onSubmit={save} className="mt-6 space-y-8">
        {GROUPS.map(([title, fields]) => (
          <fieldset key={title} className="space-y-4 rounded border border-mist bg-white p-5">
            <legend className="px-1 text-lg font-bold">{title}</legend>
            {fields.map((f) => (
              <FieldControl key={f.name} field={{ ...f, current: f.type === "image" ? data?.[f.name] : undefined, resetKey: f.type === "image" ? fileKey : undefined }}
                value={values[f.name]} error={errors[f.name]} onChange={(v) => setValues((s) => ({ ...s, [f.name]: v }))} />
            ))}
          </fieldset>
        ))}
        {errors._general && <p className="field-error">{errors._general}</p>}
        <button className="btn btn-dark" disabled={saving}>{saving ? "Saving..." : "Save changes"}</button>
      </form>
      <div className="mt-12 space-y-12"><StatsAdmin /><FaqsAdmin /><ValuesAdmin /></div>
    </div>
  );
}
