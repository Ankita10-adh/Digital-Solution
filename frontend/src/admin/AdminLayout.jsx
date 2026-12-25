import { useState } from "react";
import { Navigate, NavLink, Outlet, useLocation } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { Helmet } from "react-helmet-async";
import {
  Briefcase, ClipboardList, CreditCard, ExternalLink, FileText, Inbox, LayoutDashboard, Layers, LogOut, Menu, Quote, Settings, Tags, Users, UserSquare2, X,
} from "lucide-react";
import { api } from "../api/client";
import { useAuth } from "../context/AuthContext";

export default function AdminLayout() {
  const { user, loading, logout, isStaff } = useAuth();
  const [open, setOpen] = useState(false);
  const loc = useLocation();
  const stats = useQuery({ queryKey: ["admin", "stats"], queryFn: () => api.get("/admin/dashboard-stats/").then((r) => r.data), enabled: !!user && isStaff, refetchInterval: 60_000 });

  if (loading) return <p className="p-8 font-display text-stone">Loading...</p>;
  if (!user) return <Navigate to="/login" replace state={{ from: loc.pathname }} />;
  if (!isStaff) return <Navigate to="/portal" replace />; // customers never see the staff dashboard

  const items = [
    ["/admin", "Dashboard", LayoutDashboard, true],
    ["/admin/requests", "Client requests", ClipboardList, false, stats.data?.requests?.new],
    ["/admin/payments", "Payments", CreditCard, false, stats.data?.payments?.pending],
    ["/admin/inquiries", "Inquiries", Inbox, false, stats.data?.inquiries?.new],
    ["/admin/posts", "Blog posts", FileText],
    ["/admin/projects", "Projects", Briefcase],
    ["/admin/services", "Services", Layers],
    ["/admin/team", "Team", UserSquare2],
    ["/admin/testimonials", "Testimonials", Quote],
    ["/admin/taxonomies", "Categories and tags", Tags],
    ["/admin/site", "Site content", Settings],
    ...(user.role === "admin" || user.is_superuser ? [["/admin/users", "Users", Users]] : []),
  ];

  const nav = (
    <nav className="flex-1 space-y-0.5 overflow-y-auto p-3" aria-label="Dashboard">
      {items.map(([to, label, Icon, end, badge]) => (
        <NavLink key={to} to={to} end={end} onClick={() => setOpen(false)}
          className={({ isActive }) => `flex items-center gap-3 rounded px-3 py-2 text-[15px] ${isActive ? "bg-paper/15 text-paper" : "text-paper/70 hover:bg-paper/10 hover:text-paper"}`}>
          <Icon className="h-4 w-4" /> <span className="flex-1">{label}</span>
          {badge > 0 && <span className="rounded bg-ember px-1.5 text-xs font-bold text-night">{badge}</span>}
        </NavLink>
      ))}
    </nav>
  );
  const sidebar = (
    <div className="flex h-full flex-col bg-night text-paper">
      <div className="px-5 py-4 text-lg font-bold">Dashboard</div>
      {nav}
      <div className="space-y-1 border-t border-paper/10 p-3 text-sm">
        <a href="/" target="_blank" rel="noopener noreferrer" className="flex items-center gap-3 rounded px-3 py-2 text-paper/70 hover:text-paper"><ExternalLink className="h-4 w-4" /> View website</a>
        <button onClick={logout} className="flex w-full items-center gap-3 rounded px-3 py-2 text-left text-paper/70 hover:text-paper"><LogOut className="h-4 w-4" /> Sign out ({user.username})</button>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-paper font-display text-night">
      <Helmet><title>Dashboard</title><meta name="robots" content="noindex" /></Helmet>
      <aside className="fixed inset-y-0 left-0 hidden w-60 lg:block">{sidebar}</aside>
      <header className="sticky top-0 z-30 flex items-center justify-between bg-night px-4 py-3 text-paper lg:hidden">
        <span className="font-bold">Dashboard</span>
        <button onClick={() => setOpen(true)} aria-label="Open menu"><Menu /></button>
      </header>
      {open && (
        <div className="fixed inset-0 z-40 lg:hidden" onMouseDown={(e) => e.target === e.currentTarget && setOpen(false)}>
          <div className="absolute inset-0 bg-night/50" />
          <div className="relative h-full w-64">
            {sidebar}
            <button className="absolute right-2 top-3 text-paper" onClick={() => setOpen(false)} aria-label="Close menu"><X /></button>
          </div>
        </div>
      )}
      <main className="p-5 lg:ml-60 lg:p-8"><Outlet /></main>
    </div>
  );
}
