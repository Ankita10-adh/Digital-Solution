import { Link } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { api } from "../api/client";
import { npr } from "../components/Cards";
import { useAuth } from "../context/AuthContext";

const when = (d) => new Date(d).toLocaleDateString("en-GB", { day: "numeric", month: "short" });

export default function Dashboard() {
  const { user } = useAuth();
  const { data, isLoading, isError } = useQuery({ queryKey: ["admin", "stats"], queryFn: () => api.get("/admin/dashboard-stats/").then((r) => r.data) });
  if (isLoading) return <p className="text-stone">Loading...</p>;
  if (isError) return <p className="text-red-700">Couldn't load the dashboard. Refresh to try again.</p>;

  const tiles = [
    [data.requests.new, "new client requests", `${data.requests.active} in progress or quoted`, "/admin/requests"],
    [data.payments?.pending ?? 0, "pending payments", `${npr(data.payments?.paid_total ?? 0)} collected · ${data.payments?.unpaid_completed ?? 0} unpaid`, "/admin/payments"],
    [data.inquiries.new, "new inquiries", `${data.inquiries.total} in total`, "/admin/inquiries"],
    [data.posts.published, "published posts", `${data.posts.drafts} drafts`, "/admin/posts"],
    [data.projects, "projects", "in the portfolio", "/admin/projects"],
    [data.services, "services", "listed", "/admin/services"],
    [data.team_members, "team members", "on the About page", "/admin/team"],
  ];
  return (
    <div>
      <h1 className="text-3xl font-bold">Hello, {user?.first_name || user?.username}</h1>
      <p className="mt-1 text-stone">Here's where the site stands today.</p>

      <div className="mt-6 grid gap-px overflow-hidden rounded border border-mist bg-mist sm:grid-cols-2 lg:grid-cols-3">
        {tiles.map(([n, label, sub, to]) => (
          <Link key={label} to={to} className="bg-white p-5 hover:bg-paper">
            <p className="text-4xl font-bold">{n}</p>
            <p className="font-medium">{label}</p>
            <p className="text-sm text-stone">{sub}</p>
          </Link>
        ))}
      </div>

      <div className="mt-10 grid gap-8 lg:grid-cols-[2fr_1fr]">
        <section>
          <div className="flex items-center justify-between">
            <h2 className="text-xl font-bold">Latest inquiries</h2>
            <Link to="/admin/inquiries" className="text-sm text-moss hover:underline">View all</Link>
          </div>
          <ul className="mt-3 divide-y divide-mist rounded border border-mist bg-white">
            {data.recent_inquiries.length === 0 && <li className="p-4 text-stone">Nothing yet. Messages from the contact form appear here.</li>}
            {data.recent_inquiries.map((i) => (
              <li key={i.id} className="flex items-center justify-between gap-3 p-3">
                <div className="min-w-0">
                  <p className={`truncate ${i.status === "new" ? "font-bold" : ""}`}>{i.subject}</p>
                  <p className="text-sm text-stone">{i.name}, {when(i.created_at)}</p>
                </div>
                {i.status === "new" && <span className="rounded bg-ember/25 px-2 py-0.5 text-xs font-medium text-[#9A2E10]">New</span>}
              </li>
            ))}
          </ul>
        </section>
        <section>
          <h2 className="text-xl font-bold">Quick actions</h2>
          <div className="mt-3 flex flex-col items-start gap-2">
            <Link to="/admin/requests" className="btn btn-dark">Review client requests</Link>
            <Link to="/admin/posts" className="btn btn-line">Write a blog post</Link>
            <Link to="/admin/projects" className="btn btn-line">Add a project</Link>
            <Link to="/admin/site" className="btn btn-line">Edit site content</Link>
            <a href="/" target="_blank" rel="noopener noreferrer" className="btn btn-line">View the website</a>
          </div>
        </section>
      </div>
    </div>
  );
}
