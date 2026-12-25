import { NavLink, Outlet } from "react-router-dom";
import { Helmet } from "react-helmet-async";
import { useAuth } from "../../context/AuthContext";

export default function PortalLayout() {
  const { user, isStaff } = useAuth();
  const tab = ({ isActive }) => `border-b-2 py-3 font-display text-[15px] font-bold ${isActive ? "border-ember text-paper" : "border-transparent text-paper/60 hover:text-paper"}`;
  return (
    <>
      <Helmet><title>My portal</title><meta name="robots" content="noindex" /></Helmet>
      <section className="dark-section">
        <div className="wrap pt-10">
          <p className="font-display text-sm font-bold text-sun">Client portal</p>
          <h1 className="mt-1 text-3xl font-extrabold sm:text-4xl">Hello, {user.first_name || user.username}</h1>
          <nav className="mt-6 flex gap-7 overflow-x-auto" aria-label="Portal">
            <NavLink to="/portal" end className={tab}>My requests</NavLink>
            <NavLink to="/portal/new" className={tab}>New request</NavLink>
            <NavLink to="/portal/payments" className={tab}>Payments</NavLink>
            <NavLink to="/portal/profile" className={tab}>Profile</NavLink>
            {isStaff && <NavLink to="/admin" className={tab}>Staff dashboard</NavLink>}
          </nav>
        </div>
      </section>
      <div className="wrap py-10"><Outlet /></div>
    </>
  );
}
