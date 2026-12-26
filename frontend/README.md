# Digital Solutions - Frontend (React + Vite + Tailwind)

## Run it
```bash
npm install
npm run dev          # http://localhost:5173  (the Django API must be running on :8000)
```
In dev, Vite proxies `/api` and `/media` to Django, so cookies stay same-origin and you don't need any CORS setup.

## Build
```bash
npm run build        # output in dist/
```

## Structure
```
src/
  test/         integration tests (vitest + jsdom)
  api/          axios client (CSRF token, cookie auth, auto refresh), react-query hooks
  context/      AuthContext (dashboard login state)
  components/   Layout (navbar, footer), Seo, Ridge (hero art), cards, pagination, Turnstile
  pages/        Home, About, Services, Portfolio, ProjectDetail, Blog, BlogPost, Contact, auth/ (Login, Register), portal/ (requests, new request, detail, profile)
  admin/        lazy-loaded dashboard: Login, Dashboard, ResourceManager (generic CRUD),
                resources.jsx (services/projects/posts/team/testimonials/users/categories),
                Inquiries (inbox + CSV), SiteContent (edit homepage/about/contact text)
```
Visitors never download the dashboard code. It loads only on `/admin`.

## Environment (`.env`)
| Variable | Purpose |
|---|---|
| `VITE_API_URL` | Leave empty in dev. In production use the API address, e.g. `https://api.yoursite.com/api` |
| `VITE_TURNSTILE_SITE_KEY` | Optional Cloudflare Turnstile key for the contact form (match `TURNSTILE_SECRET_KEY` on the backend) |

## Deploy (Vercel / Netlify)
1. Import the `frontend/` folder. Build command `npm run build`, output `dist`.
2. Set `VITE_API_URL` to your backend's `/api` address.
3. `vercel.json` and `public/_redirects` already handle SPA routing (so `/blog/my-post` works on refresh).
4. On the backend, add the site's address to `FRONTEND_URL`, `CORS_ALLOWED_ORIGINS` and `CSRF_TRUSTED_ORIGINS`.
   If the site and API are on different domains, also set `COOKIE_SAMESITE=None`.

## Tests
```bash
# backend running with `python manage.py seed_demo` loaded, then:
npm test
```
14 tests render the real screens against the real API (home, services, contact validation, register, sign in, new request, quote flow between staff and customer, role redirects).

## Dashboard
Sign in at `/login`. Staff and admins land in `/admin`, customers in `/portal`. Demo logins are listed in the root README.
Images are uploaded after the main save, so tags and other lists can always be cleared.
