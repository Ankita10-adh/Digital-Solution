# Digital Solutions - IT Company Website + Client Portal
React (Vite, Tailwind) + Django REST + SQLite now, PostgreSQL later. Customers have accounts and a portal; staff have a dashboard; both sign in at `/login`.

```
backend/    Django API         (see backend/README.md)
frontend/   React site         (see frontend/README.md)
Dockerfile  builds both into ONE image for cloud hosting
render.yaml one-click Render deployment (website + database)
```

## 1. Install these first (Windows)
| Install | Version | Check it |
|---|---|---|
| **Python** (python.org, tick "Add python.exe to PATH") | 3.12 or newer | `python --version` |
| **Node.js** LTS (nodejs.org) | 22 LTS (20.19+ works) | `node --version` and `npm --version` |
| **VS Code** | you already have it | |
| Git (optional, needed later to push to Render) | any | `git --version` |

You do NOT need PostgreSQL or Docker yet. SQLite works out of the box. Render builds the Docker image for you.

**Put the project folder outside OneDrive**, e.g. `C:\dev\digital-solution`. OneDrive syncing breaks virtual environments and `node_modules`.

## 2. Run it (two terminals in VS Code: Terminal > New Terminal)
Backend, folder `backend`:
```powershell
cd backend
python -m venv .venv
.venv\Scripts\activate            # if blocked: Set-ExecutionPolicy -Scope CurrentUser RemoteSigned
pip install -r requirements.txt
copy .env.example .env
python manage.py migrate
python manage.py seed_demo        # demo content + demo logins
python manage.py runserver
```
Frontend, a SECOND terminal, folder `frontend`:
```powershell
cd frontend
npm install
npm run dev
```
Open **http://localhost:5173**. Nothing is installed at the project root, only inside `backend` and `frontend`.

Demo logins (created by `seed_demo`, change or delete before going live):
| Who | Login | Password |
|---|---|---|
| Admin | `admin` | `ChangeMe12345!` |
| Staff | `staff` | `StaffPass12345!` |
| Customer | `customer@example.com` | `DemoCustomer123!` |

## 3. Who sees what
- **Visitors**: home, services, portfolio, blog, about, contact, FAQ.
- **Customers** (free sign-up at `/register`): the portal. They request a service, track status, see the quote, message the team, edit their profile.
- **Staff** (role Staff): dashboard to manage content, client requests, inquiries.
- **Admin**: everything staff can do, plus managing users and roles.
Same login page for everyone. The role decides where you land. Customers can never open the dashboard (checked in the browser AND enforced by the API).

## 4. Tests
```powershell
cd backend ; python manage.py test           # 27 API/security tests
# with the backend running + seed_demo loaded:
cd frontend ; npm test                       # 14 browser-style tests of the real screens
```

## 5. Deploy to Render (one service, one URL)
The Docker image builds React, then Django serves both the website and `/api`, so there are no CORS or cross-site cookie problems.
1. Push this folder to GitHub (the folder containing `render.yaml` is the repo root).
2. Render dashboard > **New > Blueprint** > pick the repo. It creates the web service and a PostgreSQL database from `render.yaml`.
3. When asked, fill: `ADMIN_USERNAME`, `ADMIN_EMAIL`, `ADMIN_PASSWORD` (first admin, created automatically), `CONTACT_NOTIFY_EMAIL`.
4. Optional first run: set `SEED_DEMO=true` to load sample content, then set it back to `false`.
5. Change `ADMIN_URL` to your own secret path.
6. Email (so customers get notifications): add `EMAIL_URL`, e.g. `smtp+tls://user:password@smtp.gmail.com:587`, and `DEFAULT_FROM_EMAIL`.
7. Image uploads: Render's disk is wiped on every deploy. For real use add S3-compatible storage (`AWS_STORAGE_BUCKET_NAME`, `AWS_ACCESS_KEY_ID`, `AWS_SECRET_ACCESS_KEY`, and for Cloudflare R2 also `AWS_S3_ENDPOINT_URL`).
8. Free plans have limits (sleeping service, database expiry). Check Render's current free-tier terms before launching for real customers.

### Moving from SQLite to PostgreSQL
Nothing in the code changes. Set `DATABASE_URL=postgres://user:pass@host:5432/dbname` in `backend/.env` and run `python manage.py migrate`. To keep existing data: `python manage.py dumpdata --natural-foreign --natural-primary -e contenttypes -e auth.Permission > data.json`, switch `DATABASE_URL`, `migrate`, then `python manage.py loaddata data.json`. Render's blueprint already uses PostgreSQL.
