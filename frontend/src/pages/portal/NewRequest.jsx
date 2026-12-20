import { useEffect, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { ArrowLeft, ArrowRight, Check } from "lucide-react";
import { api, parseErrors } from "../../api/client";
import { listOf, useGet } from "../../api/hooks";
import { Loading } from "../../components/States";
import { iconFor } from "../../components/icons";
import { useToast } from "../../components/Toast";

const BUDGETS = [["under_50k", "Under NPR 50,000"], ["50k_150k", "NPR 50,000 to 150,000"], ["150k_500k", "NPR 150,000 to 500,000"], ["500k_plus", "Above NPR 500,000"], ["not_sure", "Not sure yet"]];
const STEPS = ["Service", "Details", "Review"];

const todayLocal = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
};

export default function NewRequest() {
  const nav = useNavigate();
  const qc = useQueryClient();
  const toast = useToast();
  const [sp] = useSearchParams();
  const services = useGet("/services/");
  const list = listOf(services.data);
  const [step, setStep] = useState(1);
  const [f, setF] = useState({ service: "", title: "", description: "", budget: "not_sure", deadline: "" });
  const [errors, setErrors] = useState({});
  const set = (k, v) => setF((s) => ({ ...s, [k]: v }));

  // Arriving from "Request this service": preselect it and jump to the details step.
  useEffect(() => {
    const slug = sp.get("service");
    const hit = slug && list.find((s) => s.slug === slug);
    if (hit) { setF((s) => (s.service ? s : { ...s, service: hit.id, title: s.title || hit.title })); setStep((st) => (st === 1 ? 2 : st)); }
  }, [services.data]); // eslint-disable-line react-hooks/exhaustive-deps

  const create = useMutation({
    mutationFn: () => api.post("/portal/requests/", { ...f, service: f.service || null, deadline: f.deadline || null }).then((r) => r.data),
    onSuccess: (r) => { qc.invalidateQueries({ queryKey: ["/portal/requests/"] }); toast(`Request ${r.reference} sent`); nav(`/portal/requests/${r.id}`, { replace: true }); },
    onError: (e) => {
      const err = e.response?.status === 429 ? { _general: "You've sent a lot of requests. Please try again in a while." } : parseErrors(e);
      setErrors(err);
      if (err.title || err.description || err.deadline) setStep(2);
    },
  });

  function next() {
    if (step === 2) {
      const e = {};
      if (f.title.trim().length < 5) e.title = "Give your request a short title (at least 5 characters).";
      if (f.description.trim().length < 20) e.description = "Tell us a bit more (at least 20 characters) so we can quote accurately.";
      setErrors(e);
      if (Object.keys(e).length) return;
    }
    setStep(step + 1);
  }
  const chosen = list.find((s) => s.id === f.service);

  return (
    <div className="mx-auto max-w-3xl">
      <ol className="mb-8 flex items-center gap-2 font-display text-sm font-bold" aria-label="Progress">
        {STEPS.map((s, i) => (
          <li key={s} className="flex items-center gap-2" aria-current={step === i + 1 ? "step" : undefined}>
            <span className={`grid h-7 w-7 place-items-center rounded-full ${step > i + 1 ? "bg-moss text-paper" : step === i + 1 ? "bg-ember text-night" : "bg-mist text-stone"}`}>{step > i + 1 ? <Check className="h-4 w-4" /> : i + 1}</span>
            <span className={step === i + 1 ? "" : "text-stone"}>{s}</span>
            {i < STEPS.length - 1 && <span className="mx-1 h-px w-6 bg-mist sm:w-12" />}
          </li>
        ))}
      </ol>

      {step === 1 && (
        <section>
          <h2 className="text-3xl font-extrabold">What do you need?</h2>
          <p className="mt-1 text-stone">Choose the closest match. You can describe the details next.</p>
          {services.isLoading ? <Loading /> : (
            <div className="mt-6 grid gap-3 sm:grid-cols-2" role="radiogroup" aria-label="Service">
              {[...list, { id: "", title: "Something else", short_description: "Not sure which service fits? Describe it and we'll advise.", icon: "Lightbulb" }].map((s) => {
                const Icon = iconFor(s.icon);
                const on = f.service === s.id;
                return (
                  <button key={s.id || "other"} role="radio" aria-checked={on} onClick={() => { set("service", s.id); if (s.id && !f.title) set("title", s.title); }}
                    className={`flex items-start gap-3 rounded-xl border-2 bg-white p-4 text-left transition-colors ${on ? "border-ember" : "border-transparent hover:border-night/20"}`}>
                    <span className={`grid h-10 w-10 shrink-0 place-items-center rounded-full ${on ? "bg-ember text-night" : "bg-night text-paper"}`}><Icon className="h-5 w-5" /></span>
                    <span><span className="block font-display text-lg font-bold">{s.title}</span><span className="block text-sm text-stone">{s.short_description}</span></span>
                  </button>
                );
              })}
            </div>
          )}
        </section>
      )}

      {step === 2 && (
        <section className="space-y-5">
          <h2 className="text-3xl font-extrabold">Tell us about it</h2>
          <div>
            <label htmlFor="title" className="label">Request title</label>
            <input id="title" className="input" value={f.title} onChange={(e) => set("title", e.target.value)} aria-invalid={!!errors.title} placeholder="e.g. Website for my trading company" />
            {errors.title && <p className="field-error">{errors.title}</p>}
          </div>
          <div>
            <label htmlFor="desc" className="label">What should it do?</label>
            <textarea id="desc" rows={7} className="input" maxLength={5000} value={f.description} onChange={(e) => set("description", e.target.value)} aria-invalid={!!errors.description}
              placeholder="Who is it for, what features do you need, and anything similar you like?" />
            {errors.description && <p className="field-error">{errors.description}</p>}
          </div>
          <div className="grid gap-5 sm:grid-cols-2">
            <div>
              <label htmlFor="budget" className="label">Budget</label>
              <select id="budget" className="input" value={f.budget} onChange={(e) => set("budget", e.target.value)}>{BUDGETS.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select>
            </div>
            <div>
              <label htmlFor="deadline" className="label">Ideal deadline (optional)</label>
              <input id="deadline" type="date" className="input" min={todayLocal()} value={f.deadline} onChange={(e) => set("deadline", e.target.value)} />
              {errors.deadline && <p className="field-error">{errors.deadline}</p>}
            </div>
          </div>
        </section>
      )}

      {step === 3 && (
        <section>
          <h2 className="text-3xl font-extrabold">Review and send</h2>
          <dl className="mt-6 space-y-4 rounded-xl bg-white p-6">
            {[["Service", chosen?.title || "Something else"], ["Title", f.title], ["Budget", BUDGETS.find(([v]) => v === f.budget)[1]], ["Deadline", f.deadline || "Flexible"]].map(([k, v]) => (
              <div key={k}><dt className="font-display text-xs font-bold uppercase tracking-wide text-stone">{k}</dt><dd className="font-display text-lg font-bold">{v}</dd></div>
            ))}
            <div><dt className="font-display text-xs font-bold uppercase tracking-wide text-stone">Details</dt><dd className="whitespace-pre-line">{f.description}</dd></div>
          </dl>
          {errors._general && <p className="field-error mt-3" role="alert">{errors._general}</p>}
          <p className="mt-4 text-sm text-stone">We'll email a confirmation and reply with a fixed quote within two working days.</p>
        </section>
      )}

      <div className="mt-8 flex items-center justify-between">
        <button className="btn btn-line btn-sm" onClick={() => setStep(step - 1)} disabled={step === 1}><ArrowLeft className="h-4 w-4" /> Back</button>
        {step < 3
          ? <button className="btn btn-dark" onClick={next}>Continue <ArrowRight className="h-4 w-4" /></button>
          : <button className="btn btn-primary" onClick={() => create.mutate()} disabled={create.isPending}>{create.isPending ? "Sending..." : "Send request"}</button>}
      </div>
    </div>
  );
}
