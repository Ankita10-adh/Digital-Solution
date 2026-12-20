# Digital Solutions - Backend (Django REST Framework)

Run it from README in the project root. Quick version:
```powershell
python -m venv .venv ; .venv\Scripts\activate
pip install -r requirements.txt ; copy .env.example .env
python manage.py migrate ; python manage.py seed_demo ; python manage.py runserver
```
API docs (dev only): http://localhost:8000/api/docs/ . Database: SQLite by default; set `DATABASE_URL` for PostgreSQL.

## Roles
`customer` (default, portal only), `editor` (staff: content + client requests), `admin` (everything + users).
Self-registration ALWAYS creates a customer; a role sent in the request is ignored.

## API overview
| Public | |
|---|---|
| `GET /api/settings/` | company info, stats, mission/vision, values, contact |
| `GET /api/services/`, `/api/projects/`, `/api/blog/posts/`, `/api/team/`, `/api/testimonials/`, `/api/faqs/` | content |
| `POST /api/contact/` | contact form (rate limited, honeypot, optional Turnstile) |

| Accounts (HttpOnly cookies + CSRF) | |
|---|---|
| `GET /api/auth/csrf/` | call once; send the token back as `X-CSRFToken` on writes |
| `POST /api/auth/register/` | customer sign-up (signs in) |
| `POST /api/auth/login/` | email OR username + password |
| `POST /api/auth/refresh/`, `/logout/` | cookie refresh (rotating) / logout (blacklists token) |
| `GET /api/auth/me/`, `GET,PATCH /api/auth/profile/`, `POST /api/auth/change-password/` | any signed-in user |

| Customer portal (own data only) | |
|---|---|
| `GET,POST /api/portal/requests/` | list / create service requests |
| `GET /api/portal/requests/<id>/` | one of MY requests (others return 404) |
| `POST /api/portal/requests/<id>/cancel/` | only before work starts |
| `GET,POST /api/portal/requests/<id>/messages/` | conversation (internal staff notes are hidden) |

| Staff dashboard (`/api/admin/...`, staff/admin only) | |
|---|---|
| `services`, `projects`, `project-images`, `project-categories`, `technologies`, `blog/*`, `team`, `testimonials`, `faqs`, `stats`, `values` | CRUD (`reorder/` on ordered lists) |
| `requests/` (+ `<id>/messages/`) | status, assignment, quote, replies, internal notes. Emails the customer on changes |
| `inquiries/` (+ `export/`), `settings/`, `dashboard-stats/`, `staff/` | inbox, site content, stats, assignable staff |
| `users/` | admin role only |

## Security in place
HttpOnly JWT cookies with rotation + blacklist, CSRF enforced for cookie auth, per-scope rate limits (login, register, contact, portal writes), password validators (10+ chars), object-level isolation for customers, server-side HTML sanitising for blog content, real-image validation and random file names for uploads, CSV-injection-safe export, HTTPS/HSTS/secure cookies in production, refuses to start in production with a default SECRET_KEY, hidden Django admin URL.

## Useful commands
`python manage.py seed_demo [--content-only]` demo content. `python manage.py ensure_admin` creates the first admin from `ADMIN_USERNAME/ADMIN_EMAIL/ADMIN_PASSWORD`. `python manage.py check --deploy` pre-release check.
