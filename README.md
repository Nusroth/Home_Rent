# HRMS: Home Rent Management System

A web app for running a rental building. The property manager handles flats, tenants, monthly bills, payments, repairs and notices. Tenants log in with a 6-digit code to pay bills, download receipts, report repairs and keep their documents.

## Features

**Property manager**
- **Overview:** money collected this month, money still to collect, overdue bills and occupancy. A building view shows every flat, coloured by its bill status.
- **Flats:** add, edit and delete flats with rent, maintenance, service, elevator, security and society charges.
- **Tenants:** add a tenant to a flat, which creates their login code. Send the code by WhatsApp or SMS, or create a new one. Move tenants out. Search tenants and see each one's bills and documents.
- **Billing:**
  - Generate a month's bills for every occupied flat in one click.
  - Record cash, bKash, bank or card payments.
  - Send reminders to unpaid tenants.
  - Export payments to CSV.
- **Receipts:** a receipt for every payment, which you can print or save as PDF.
- **Maintenance:** requests sorted into New, In progress and Done, with urgent ones first. View the tenant's photo, call the tenant, and add a note. The tenant is notified when the status changes.
- **Notices:** send a notice to all tenants or to one flat, and see how many people have read it.
- **Expenses and reports:** record building costs. See collected money against spending for each month, and spending by category.

**Tenant**
- Home page with the current bill, notices and quick links.
- Bills with a full breakdown. Pay online (demo checkout) or tell the manager you'll pay cash. Download receipts.
- Repair requests with a photo and an urgency level, plus a progress tracker.
- Document storage for PDF, JPG, PNG and WebP files up to 2 MB each.
- Notices from the manager, with unread markers.

## Tech stack

| Part | What it uses |
| --- | --- |
| Frontend | React 19, Vite, Tailwind CSS 4, React Router, lucide-react icons |
| Backend | Node.js, Express 5, running as one Vercel serverless function (`api/index.js`) |
| Database | PostgreSQL in production (Neon, Supabase or any Postgres). PGlite, an embedded Postgres, is used locally with no setup. |
| Auth | Managers sign in with email and a bcrypt-hashed password. Tenants sign in with a 6-digit code. Sessions use JWT, and logins are rate-limited. |

## Run it on your computer

You need Node.js 22 or newer.

```bash
npm install
npm run dev
```

Open http://localhost:5173. The first start creates a local database in `.data/` and fills it with a demo building.

- Manager login: `admin@hrms.com` / `admin123`
- Tenant login code: `123456`

To start again with fresh demo data, delete the `.data` folder.

## Check that it works

**1. Automatic tests.** Run `npm test`. The tests use a temporary database and run 31 checks that cover:
- login and permissions, including that a tenant can't open manager pages or another tenant's files and receipts
- flats, tenants and login codes
- bill generation, payments and receipts, including that two clicks at the same moment create only one payment
- uploads, repair requests, notices, expenses and reports

Every line should show ✔ and the summary should say `fail 0`.

**2. Health page.** Open `/api/health` on the live site, for example `https://your-site.vercel.app/api/health`.
- `"ok": true`, with counts of flats, tenants and bills, means the server and database are working.
- `"ok": false` lists exactly what is missing, such as `JWT_SECRET` or the database.

**3. Quick manual check (5 minutes).**
1. Log in as the manager.
2. Add a flat, then add a tenant to it and note the login code.
3. On **Billing**, generate the month's bills.
4. In a private window, log in as that tenant with the code.
5. As the tenant: pay the bill, open the receipt, report a repair with a photo, and upload a PDF.
6. Back as the manager: on **Maintenance**, the request and photo appear. Change its status and check that the tenant sees a notice about it.

To register an extra manager locally, use the signup key `hrms-dev`. On Vercel, set your own `ADMIN_SIGNUP_KEY`.

## Put it online with Vercel

1. **Push this folder to a GitHub repository.**
2. **Import the repository in Vercel.**
   1. On vercel.com choose **Add New → Project** and pick the repository.
   2. Vercel finds the Vite settings by itself. Don't deploy yet.
3. **Add a database.**
   1. In the project, open **Storage → Create Database → Neon (Postgres)** (the free plan is enough) and connect it to the project.
   2. Vercel adds `DATABASE_URL` for you. If the variable has a different name, copy its connection string into a new variable called `DATABASE_URL`.
4. **Add environment variables** in **Settings → Environment Variables**:
   - `JWT_SECRET`: a long random text, for example the output of `openssl rand -hex 32`.
   - `ADMIN_EMAIL` and `ADMIN_PASSWORD`: your real manager login.
   - `SEED_DEMO`: set to `false` if you want an empty building instead of demo data.
   - `ADMIN_SIGNUP_KEY`: optional. Only set it if other managers should be able to register.
   - `VITE_SHOW_DEMO`: set to `false` to hide the demo logins on the login page.
5. **Deploy.** The database tables and the first admin account are created on the first request. Then open `/api/health` to confirm everything is set up.

After that, every `git push` to the main branch deploys a new version automatically.

## Project structure

```
api/index.js            Vercel entry: sends every /api request to Express
server/
  app.js                Express app and error handling
  db.js                 Postgres (DATABASE_URL) or local PGlite
  schema.js             Tables
  seed.js               First admin and demo data
  lib.js                Auth helpers, JWT, validation
  routes/               auth, flats and tenants, billing, maintenance, notifications, files, reports
  dev.js                Local API server (port 3001)
tests/api.test.js       Automatic tests (npm test)
src/
  pages/admin/          Manager pages
  pages/tenant/         Tenant pages
  components/           Layout, building board, sheets, payment modal and UI kit
  lib/                  API client, auth context, formatting
```

## API overview

All routes start with `/api`. Every route except login needs `Authorization: Bearer <token>`.

| Area | Routes |
| --- | --- |
| Auth | `POST /auth/login`, `POST /auth/tenant-login`, `POST /auth/register`, `GET/PUT /me`, `PUT /me/password` |
| Flats | `GET/POST /flats`, `PUT/DELETE /flats/:id`, `POST/DELETE /flats/:id/tenant` |
| Tenants | `GET /tenants`, `GET /tenants/:id`, `POST /tenants/:id/code` |
| Billing | `POST /bills/generate`, `GET /bills?month=YYYY-MM`, `POST /bills/:id/receive`, `GET /payments[?format=csv]`, `GET /my/bills`, `POST /my/bills/:id/pay`, `GET /receipts/:id` |
| Maintenance | `GET/POST /maintenance`, `PATCH /maintenance/:id` |
| Notices | `GET/POST /notifications`, `POST /notifications/read`, `DELETE /notifications/:id` |
| Files | `GET/POST /my/documents`, `DELETE /my/documents/:id`, `GET /files/:id` |
| Reports | `GET /summary`, `GET /reports`, `GET/POST /expenses`, `DELETE /expenses/:id` |

## Good next steps

- Connect a real payment gateway (SSLCommerz or bKash) in `server/routes/billing.js`. It is marked in the code.
- Send login codes and reminders automatically by SMS (for example through an SMS gateway API) or by email.
- Add a late fee that is added automatically after the due date.
- Support more than one building per manager.
- Add a Bangla version of the interface.
- Store files in object storage (Vercel Blob or S3) when documents get large.
