import { Navigate, Route, Routes } from "react-router-dom";
import AdminLayout from "./AdminLayout";
import Dashboard from "./Dashboard";
import Inquiries from "./Inquiries";
import AdminPayments from "./Payments";
import AdminRequests from "./Requests";
import SiteContent from "./SiteContent";
import {
  PostsAdmin, ProjectsAdmin, ServicesAdmin, TaxonomiesAdmin, TeamAdmin, TestimonialsAdmin, UsersAdmin,
} from "./resources";

// Loaded lazily from App.jsx so visitors never download the editor and dashboard code.
export default function AdminApp() {
  return (
    <Routes>
      <Route path="login" element={<Navigate to="/login" replace />} />
      <Route element={<AdminLayout />}>
        <Route index element={<Dashboard />} />
        <Route path="requests" element={<AdminRequests />} />
        <Route path="payments" element={<AdminPayments />} />
        <Route path="inquiries" element={<Inquiries />} />
        <Route path="posts" element={<PostsAdmin />} />
        <Route path="projects" element={<ProjectsAdmin />} />
        <Route path="services" element={<ServicesAdmin />} />
        <Route path="team" element={<TeamAdmin />} />
        <Route path="testimonials" element={<TestimonialsAdmin />} />
        <Route path="taxonomies" element={<TaxonomiesAdmin />} />
        <Route path="site" element={<SiteContent />} />
        <Route path="users" element={<UsersAdmin />} />
        <Route path="*" element={<Navigate to="/admin" replace />} />
      </Route>
    </Routes>
  );
}
