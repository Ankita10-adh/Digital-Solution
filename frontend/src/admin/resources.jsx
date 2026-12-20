import { useState } from "react";
import { useMutation } from "@tanstack/react-query";
import { Trash2 } from "lucide-react";
import { api, parseErrors } from "../api/client";
import { ICON_NAMES } from "../components/icons";
import ResourceManager, { Badge, Thumb } from "./ResourceManager";
import { useToast } from "../components/Toast";

const iconOptions = ICON_NAMES.map((n) => ({ value: n, label: n }));
const date = (d) => (d ? new Date(d).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" }) : "Not yet");

export const ServicesAdmin = () => (
  <ResourceManager
    title="Services" singular="Service" endpoint="services" reorder defaults={{ is_active: true }}
    intro="Use the arrows to change the order services appear on the site."
    columns={[
      { label: "Service", render: (r) => <span className="font-medium">{r.title}</span> },
      { label: "Price", key: "starting_price" },
      { label: "Visible", render: (r) => <Badge on={r.is_active} yes="Live" no="Hidden" /> },
    ]}
    fields={[
      { name: "title", label: "Title", required: true },
      { name: "short_description", label: "Short description", required: true, help: "One line shown on the homepage." },
      { name: "description", label: "Full description", type: "textarea", rows: 5 },
      { name: "features", label: "What's included", type: "textarea", rows: 5, help: "One item per line. Shown as a checklist on the Services page." },
      { name: "starting_price", label: "Starting price", help: "e.g. From NPR 60,000" },
      { name: "icon", label: "Icon", type: "select", options: iconOptions, blank: "Default icon" },
      { name: "image", label: "Image", type: "image" },
      { name: "is_active", label: "Visible", type: "checkbox", checkboxLabel: "Show this service on the website" },
    ]}
  />
);

/* Project gallery lives inside the project form once the project exists */
function Gallery({ project, refresh }) {
  const toast = useToast();
  const [file, setFile] = useState(null);
  const [fileKey, setFileKey] = useState(0);
  const [caption, setCaption] = useState("");
  const upload = useMutation({
    mutationFn: () => {
      const fd = new FormData();
      fd.append("project", project.id);
      fd.append("image", file);
      if (caption) fd.append("caption", caption);
      return api.post("/admin/project-images/", fd);
    },
    onSuccess: () => { toast("Image added"); setFile(null); setFileKey((k) => k + 1); setCaption(""); refresh(); },
    onError: (e) => toast(parseErrors(e).image || parseErrors(e)._general || "Upload failed", "err"),
  });
  const remove = useMutation({
    mutationFn: (id) => api.delete(`/admin/project-images/${id}/`),
    onSuccess: () => { toast("Image removed"); refresh(); },
    onError: (e) => toast(parseErrors(e)._general || "Couldn't remove image", "err"),
  });
  return (
    <fieldset className="border-t border-mist pt-4">
      <legend className="label">Gallery</legend>
      <div className="grid grid-cols-3 gap-2">
        {project.images.map((im) => (
          <div key={im.id} className="relative">
            <img src={im.image} alt={im.caption} className="aspect-video w-full rounded object-cover" />
            <button type="button" onClick={() => remove.mutate(im.id)} aria-label="Remove image"
              className="absolute right-1 top-1 grid h-7 w-7 place-items-center rounded bg-white/90 text-red-700"><Trash2 className="h-4 w-4" /></button>
          </div>
        ))}
      </div>
      <div className="mt-3 flex flex-wrap items-center gap-2">
        <input key={fileKey} type="file" accept="image/*" className="text-sm" onChange={(e) => setFile(e.target.files?.[0] || null)} />
        <input className="input w-48" placeholder="Caption (optional)" value={caption} onChange={(e) => setCaption(e.target.value)} />
        <button type="button" className="btn btn-line" disabled={!file || upload.isPending} onClick={() => upload.mutate()}>Add image</button>
      </div>
    </fieldset>
  );
}

export const ProjectsAdmin = () => (
  <ResourceManager
    title="Projects" singular="Project" endpoint="projects" defaults={{ is_published: true }}
    renderExtra={(project, refresh) => <Gallery project={project} refresh={refresh} />}
    columns={[
      { label: "", render: (r) => <Thumb src={r.cover_image} /> },
      { label: "Project", render: (r) => <span className="font-medium">{r.title}</span> },
      { label: "Featured", render: (r) => <Badge on={r.is_featured} /> },
      { label: "Status", render: (r) => <Badge on={r.is_published} yes="Published" no="Hidden" /> },
    ]}
    fields={[
      { name: "title", label: "Title", required: true },
      { name: "summary", label: "Summary", required: true, help: "One sentence shown on project cards." },
      { name: "description", label: "Description", type: "textarea", rows: 7 },
      { name: "client", label: "Client" },
      { name: "category", label: "Category", type: "select", optionsEndpoint: "project-categories", blank: "No category" },
      { name: "technologies", label: "Technologies used", type: "multiselect", optionsEndpoint: "technologies" },
      { name: "cover_image", label: "Cover image", type: "image" },
      { name: "live_url", label: "Live site URL", type: "url" },
      { name: "repo_url", label: "Source code URL", type: "url" },
      { name: "completed_on", label: "Completed on", type: "date" },
      { name: "is_featured", label: "Featured", type: "checkbox", checkboxLabel: "Show on the homepage" },
      { name: "is_published", label: "Published", type: "checkbox", checkboxLabel: "Visible on the website" },
    ]}
  />
);

export const PostsAdmin = () => (
  <ResourceManager
    title="Blog posts" singular="Post" endpoint="blog/posts" defaults={{ status: "draft" }}
    columns={[
      { label: "", render: (r) => <Thumb src={r.cover_image} /> },
      { label: "Title", render: (r) => <span className="font-medium">{r.title}</span> },
      { label: "Status", render: (r) => <Badge on={r.status === "published"} yes="Published" no="Draft" /> },
      { label: "Published", render: (r) => date(r.published_at) },
      { label: "Views", key: "views" },
    ]}
    fields={[
      { name: "title", label: "Title", required: true },
      { name: "content", label: "Content", type: "richtext", required: true },
      { name: "excerpt", label: "Excerpt", type: "textarea", rows: 2, help: "Leave blank and we'll use the start of the post." },
      { name: "cover_image", label: "Cover image", type: "image" },
      { name: "category", label: "Category", type: "select", optionsEndpoint: "blog/categories", blank: "No category" },
      { name: "tags", label: "Tags", type: "multiselect", optionsEndpoint: "blog/tags" },
      { name: "status", label: "Status", type: "select", nullable: false, blank: "Choose status",
        options: [{ value: "draft", label: "Draft (only you can see it)" }, { value: "published", label: "Published" }] },
      { name: "meta_title", label: "SEO title", help: "Up to 70 characters. Leave blank to use the post title." },
      { name: "meta_description", label: "SEO description", help: "Up to 160 characters shown in search results." },
    ]}
  />
);

export const TeamAdmin = () => (
  <ResourceManager
    title="Team" singular="Team member" endpoint="team" reorder defaults={{ is_active: true }}
    intro="Use the arrows to change the order on the About page."
    columns={[
      { label: "", render: (r) => <Thumb src={r.photo} /> },
      { label: "Name", render: (r) => <span className="font-medium">{r.name}</span> },
      { label: "Role", key: "role" },
      { label: "Visible", render: (r) => <Badge on={r.is_active} yes="Live" no="Hidden" /> },
    ]}
    fields={[
      { name: "name", label: "Name", required: true },
      { name: "role", label: "Role", required: true },
      { name: "bio", label: "Short bio", type: "textarea" },
      { name: "photo", label: "Photo", type: "image" },
      { name: "email", label: "Email", type: "email" },
      { name: "linkedin_url", label: "LinkedIn URL", type: "url" },
      { name: "github_url", label: "GitHub URL", type: "url" },
      { name: "is_active", label: "Visible", type: "checkbox", checkboxLabel: "Show on the About page" },
    ]}
  />
);

export const TestimonialsAdmin = () => (
  <ResourceManager
    title="Testimonials" singular="Testimonial" endpoint="testimonials" reorder defaults={{ is_published: true, rating: 5 }}
    columns={[
      { label: "Client", render: (r) => <span className="font-medium">{r.client_name}</span> },
      { label: "Company", key: "company" },
      { label: "Rating", render: (r) => `${r.rating} / 5` },
      { label: "Status", render: (r) => <Badge on={r.is_published} yes="Published" no="Hidden" /> },
    ]}
    fields={[
      { name: "client_name", label: "Client name", required: true },
      { name: "company", label: "Company" },
      { name: "position", label: "Job title" },
      { name: "message", label: "Testimonial", type: "textarea", required: true },
      { name: "rating", label: "Rating (1 to 5)", type: "number", min: 1, max: 5 },
      { name: "photo", label: "Photo", type: "image" },
      { name: "is_published", label: "Published", type: "checkbox", checkboxLabel: "Show on the website" },
    ]}
  />
);

export const ValuesAdmin = () => (
  <ResourceManager
    compact title="Company values" singular="Value" endpoint="values" reorder
    columns={[{ label: "Value", render: (r) => <span className="font-medium">{r.title}</span> }, { label: "Description", key: "description" }]}
    fields={[
      { name: "title", label: "Title", required: true },
      { name: "description", label: "Description", type: "textarea", rows: 3 },
    ]}
  />
);

export const UsersAdmin = () => (
  <ResourceManager
    title="Users" singular="User" endpoint="users" defaults={{ is_active: true, role: "editor" }}
    intro="Customers can only use the portal. Staff manage content and client requests. Admins can also manage users."
    columns={[
      { label: "Username", render: (r) => <span className="font-medium">{r.username}</span> },
      { label: "Email", key: "email" },
      { label: "Role", render: (r) => ({ admin: "Admin", editor: "Staff", customer: "Customer" }[r.role]) },
      { label: "Active", render: (r) => <Badge on={r.is_active} /> },
    ]}
    fields={[
      { name: "username", label: "Username", required: true },
      { name: "email", label: "Email", type: "email", required: true },
      { name: "first_name", label: "First name" },
      { name: "last_name", label: "Last name" },
      { name: "role", label: "Role", type: "select", nullable: false, blank: "Choose role",
        options: [{ value: "customer", label: "Customer (portal only)" }, { value: "editor", label: "Staff (manages content and requests)" }, { value: "admin", label: "Admin (everything, including users)" }] },
      { name: "password", label: "Password", type: "password", createOnly: true, required: true, help: "At least 10 characters. Avoid common passwords." },
      { name: "is_active", label: "Active", type: "checkbox", checkboxLabel: "Can sign in" },
    ]}
  />
);

export function TaxonomiesAdmin() {
  return (
    <div>
      <h1 className="text-3xl font-bold">Categories and tags</h1>
      <p className="mt-1 text-sm text-stone">These feed the filters on the Portfolio and Blog pages and the pickers in the project and post forms.</p>
      <div className="mt-8 grid gap-10 xl:grid-cols-2">
        <ResourceManager compact title="Project categories" singular="Category" endpoint="project-categories"
          columns={[{ label: "Name", key: "name" }]} fields={[{ name: "name", label: "Name", required: true }]} />
        <ResourceManager compact title="Technologies" singular="Technology" endpoint="technologies"
          columns={[{ label: "Name", key: "name" }]} fields={[{ name: "name", label: "Name", required: true }]} />
        <ResourceManager compact title="Blog categories" singular="Category" endpoint="blog/categories"
          columns={[{ label: "Name", key: "name" }]} fields={[{ name: "name", label: "Name", required: true }]} />
        <ResourceManager compact title="Blog tags" singular="Tag" endpoint="blog/tags"
          columns={[{ label: "Name", key: "name" }]} fields={[{ name: "name", label: "Name", required: true }]} />
      </div>
    </div>
  );
}

export const StatsAdmin = () => (
  <ResourceManager
    compact title="Homepage numbers" singular="Number" endpoint="stats" reorder
    columns={[{ label: "Value", render: (r) => <span className="font-medium">{r.value}</span> }, { label: "Label", key: "label" }]}
    fields={[
      { name: "value", label: "Number", required: true, help: "e.g. 40+" },
      { name: "label", label: "Label", required: true, help: "e.g. Projects delivered" },
    ]}
  />
);

export const FaqsAdmin = () => (
  <ResourceManager
    compact title="FAQs" singular="FAQ" endpoint="faqs" reorder defaults={{ is_active: true }}
    columns={[{ label: "Question", render: (r) => <span className="font-medium">{r.question}</span> }, { label: "Visible", render: (r) => <Badge on={r.is_active} yes="Live" no="Hidden" /> }]}
    fields={[
      { name: "question", label: "Question", required: true },
      { name: "answer", label: "Answer", type: "textarea", rows: 4, required: true },
      { name: "is_active", label: "Visible", type: "checkbox", checkboxLabel: "Show on the homepage" },
    ]}
  />
);
