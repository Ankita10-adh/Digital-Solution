import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { api, parseErrors } from "../../api/client";
import { useAuth } from "../../context/AuthContext";
import { useToast } from "../../components/Toast";

export default function Profile() {
  const { user, setUser, logout } = useAuth();
  const toast = useToast();
  const nav = useNavigate();
  const [p, setP] = useState({ first_name: user.first_name, last_name: user.last_name, phone: user.phone || "", company: user.company || "" });
  const [pErr, setPErr] = useState({});
  const [pw, setPw] = useState({ old_password: "", new_password: "" });
  const [pwErr, setPwErr] = useState({});

  async function saveProfile(e) {
    e.preventDefault();
    setPErr({});
    try { const r = await api.patch("/auth/profile/", p); setUser({ ...user, ...r.data }); toast("Profile saved"); }
    catch (err) { setPErr(parseErrors(err)); }
  }
  async function savePw(e) {
    e.preventDefault();
    setPwErr({});
    try {
      await api.post("/auth/change-password/", pw);
      toast("Password changed. Please sign in again.");
      await logout();
      nav("/login", { replace: true });
    } catch (err) { setPwErr(parseErrors(err)); }
  }
  const f = (state, set, errs, k, label, props = {}) => (
    <div>
      <label htmlFor={`${k}-${props.type || "t"}`} className="label">{label}</label>
      <input id={`${k}-${props.type || "t"}`} className="input" value={state[k]} onChange={(e) => set({ ...state, [k]: e.target.value })} {...props} />
      {errs[k] && <p className="field-error">{errs[k]}</p>}
    </div>
  );
  return (
    <div className="grid gap-8 lg:grid-cols-2">
      <form onSubmit={saveProfile} className="space-y-4 rounded-2xl bg-white p-6">
        <h2 className="text-2xl font-extrabold">Your details</h2>
        <div><label className="label" htmlFor="em">Email</label><input id="em" className="input bg-paper-2" value={user.email} disabled /></div>
        <div className="grid gap-4 sm:grid-cols-2">{f(p, setP, pErr, "first_name", "First name")}{f(p, setP, pErr, "last_name", "Last name")}</div>
        {f(p, setP, pErr, "phone", "Phone", { type: "tel" })}
        {f(p, setP, pErr, "company", "Company")}
        {pErr._general && <p className="field-error">{pErr._general}</p>}
        <button className="btn btn-dark">Save changes</button>
      </form>
      <form onSubmit={savePw} className="space-y-4 self-start rounded-2xl bg-white p-6">
        <h2 className="text-2xl font-extrabold">Change password</h2>
        {f(pw, setPw, pwErr, "old_password", "Current password", { type: "password", autoComplete: "current-password" })}
        {f(pw, setPw, pwErr, "new_password", "New password", { type: "password", autoComplete: "new-password" })}
        {pwErr._general && <p className="field-error">{pwErr._general}</p>}
        <button className="btn btn-dark" disabled={!pw.old_password || !pw.new_password}>Update password</button>
        <p className="text-sm text-stone">
          Forgot your current password?{" "}
          <Link to="/forgot-password" className="font-bold text-moss underline underline-offset-2">
            Reset it by email
          </Link>
        </p>
      </form>
    </div>
  );
}
