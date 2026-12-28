# CampusVoice — Medina College

## Project overview

CampusVoice is an anonymous student-feedback web application for Medina College. Students can submit a complaint or suggestion without creating an account, receive a private reference code, and use it to check the submission's current status. Administrators sign in to review feedback, search and filter records, update status, add notes, and archive or restore records.

This is a capstone demonstration project. Use fictional examples and do not collect real student personal information without institutional approval.

## Problem statement

Students may have difficulty sharing concerns through verbal reports, paper forms, or informal conversations. Those approaches can make feedback hard to organize and follow up. CampusVoice provides one online channel for anonymous submissions and a protected review workflow for administrators.

## Project objectives

- Provide an accessible, anonymous feedback submission page.
- Let students check status with a generated reference code rather than an account.
- Help administrators search, filter, review, and update feedback.
- Use Gemini only to suggest a category; the server validates the category and keeps status decisions under administrator control.
- Keep private database and AI keys on the backend.

## Target users

- **Students:** submit complaints or suggestions and track their feedback using a reference code.
- **Medina College administrators:** sign in, review feedback, record status updates and notes, and archive/restore records.

Students are never asked to sign in or enter a name, email, or student ID. The reference code is a bearer-style lookup code and should be kept private.

## Main features

- Anonymous complaint/suggestion submission with validation and confirmation.
- Server-generated reference codes such as `CV-8K29-XP51`, with a copy button on confirmation.
- Public tracking page showing only reference code, current status, and submission date. Archived records are not publicly trackable.
- Gemini category suggestion constrained to the five approved categories; failures and invalid output fall back to `Other`.
- Supabase Auth administrator sign-in, with server-side verification of the trusted `app_metadata.role = admin` claim.
- Administrator dashboard statistics, keyword search, category/status filters, detail view, status history, status updates, and notes.
- Archive and restore workflow with required archive reason; archived feedback is excluded from active lists and statistics.
- Responsive student and administrator interfaces.

## Technology stack

| Layer | Technology |
|---|---|
| Frontend | React 18, JavaScript, CSS, Vite |
| API | Node.js 20.12+, Express 4 |
| Database | Supabase PostgreSQL with Row Level Security |
| Administrator authentication | Supabase Auth |
| AI category suggestion | Official `@google/genai` SDK with Gemini 3.5 Flash Lite |
| Hosting | Vercel frontend and Vercel-compatible Express API functions |

## System architecture

```mermaid
flowchart LR
  Student[Student browser] -->|Anonymous submit / status tracking| React[React + Vite]
  Admin[Administrator browser] -->|Supabase Auth login| Auth[Supabase Auth]
  React -->|JSON /api requests| Express[Express API on Vercel]
  React -->|Auth session| Auth
  Express -->|Verify admin access token| Auth
  Express -->|Validated reads and writes| DB[(Supabase PostgreSQL)]
  Express -->|Message-only category suggestion| Gemini[Gemini API]
  DB --> C[categories]
  DB --> F[feedback]
  DB --> U[feedback_updates]
```

Students submit through Express, which validates the request, requests a category suggestion, validates the suggestion, generates a reference code, then saves the record. The browser receives the code only after a successful save. For administrator routes, Express validates the bearer token and trusted admin claim before returning or modifying feedback. The service-role key is server-only.

## Database structure

There are exactly **three application tables**. Administrator identities are maintained by Supabase Auth, not by an additional application table.

### `categories`

- `id`: UUID primary key.
- `name`: unique, trimmed category label.
- `description`: optional explanatory text, maximum 500 characters.
- Five seeded categories: Academic Concerns, Facilities and Equipment, Student Services, School Environment, Other.

### `feedback`

- `id`: UUID primary key.
- `category_id`: required foreign key to `categories.id`; category deletion is restricted while referenced.
- `type`: `complaint` or `suggestion`.
- `message`: trimmed, non-whitespace feedback, maximum 5,000 characters.
- `status`: `Pending`, `Under Review`, or `Resolved`; defaults to `Pending`.
- `is_archived`: boolean, defaults to `false`.
- `reference_code`: nullable text with a unique constraint. New submissions get a random `CV-XXXX-XXXX` code; existing rows created before tracking may have `NULL`.
- `created_at`, `updated_at`: PostgreSQL timestamps; updates refresh `updated_at`.

### `feedback_updates`

- `id`: UUID primary key.
- `feedback_id`: required foreign key to `feedback.id`; history is removed if a feedback row is deleted.
- `status`: status recorded at the change.
- `admin_note`: optional note or moderation reason, maximum 2,000 characters.
- `created_at`: timestamp for the update.

The clean-install schema is [supabase/schema.sql](supabase/schema.sql). Safe updates for an existing database are in [supabase/migrations](supabase/migrations). See [docs/erd.md](docs/erd.md) for constraints and the ER diagram.

## API endpoints

The four main REST endpoints are shown below. Anonymous tracking is an additional endpoint added to support reference-code status checks.

| Method and route | Access | Purpose |
|---|---|---|
| `POST /api/feedback` | Public | Validate and save anonymous feedback; return a reference code. |
| `GET /api/feedback` | Administrator | List, search, filter feedback; return active-only statistics. |
| `GET /api/categories` | Public | Return category labels. |
| `PATCH /api/feedback/:id/status` | Administrator | Update status/category/note, or archive/restore with a reason. |
| `GET /api/feedback/track/:referenceCode` | Public | Return only reference code, status, and submission date. |

See [docs/api.md](docs/api.md) for JSON examples, filters, status codes, auth, and rate limits.

## Installation and environment configuration

### Requirements

- Node.js 20.12 or newer and npm.
- A Supabase project.
- Gemini API key for live AI classification (optional; unavailable AI falls back to `Other`).

### 1. Install and configure

1. Clone the repository and open its root directory.
2. Copy `.env.example` to `.env` in the repository root.
3. Set these server values from Supabase Project Settings → API:
   - `SUPABASE_URL`
   - `SUPABASE_ANON_KEY`
   - `SUPABASE_SERVICE_ROLE_KEY`
4. Set browser-safe values for the same Supabase project:
   - `VITE_SUPABASE_URL`
   - `VITE_SUPABASE_ANON_KEY`
5. Optionally set `GEMINI_API_KEY`.
6. Do not set service-role or Gemini keys in any `VITE_` variable. Do not commit `.env`.
7. Install workspace dependencies from repository root:

```powershell
npm install
```

### 2. Configure Supabase

- New database: run `supabase/schema.sql` once in a clean project.
- Existing database: run unapplied migrations in order using Supabase SQL Editor. The project has moderation and tracking migrations under `supabase/migrations/`.
- Create an administrator in Supabase Auth and set trusted `app_metadata` to `{"role":"admin"}` using an administrative control. Do not set this role in editable `user_metadata`.
- Enable/configure Supabase Auth URL settings for the local and production frontend origins.

Use fictional data for testing. See [docs/supabase-setup.md](docs/supabase-setup.md).

## Local development

From repository root, run:

```powershell
npm run dev
```

This runs Vite and Express concurrently. Local frontend API requests use the Vite `/api` proxy to `http://localhost:3001` when `VITE_API_BASE_URL` is unset.

- Student form: `http://localhost:5173/`
- Tracking page: `http://localhost:5173/track`
- Administrator portal: `http://localhost:5173/admin`
- API: `http://localhost:3001/api`

## Testing

```powershell
npm test --workspace server
npm run build
```

API tests use mocked repositories and token verification; they do not write to the live Supabase database. The Gemini service test calls the real Gemini API only when `GEMINI_API_KEY` is configured. See [docs/testing-report.md](docs/testing-report.md) for test classifications and known gaps.

## Deployment

The project is configured for two Vercel projects: the React app rooted at `client/` and the Express API rooted at `server/`. The current intended domains are `https://campusvoice-steel.vercel.app` and `https://campusvoice-api.vercel.app`. Configure `VITE_API_BASE_URL` on the frontend and exact `CLIENT_ORIGIN` on the backend. Keep server secrets in Vercel backend environment settings.

The production health and public category/tracking routes were checked during Phase 10; protected admin data requires a valid real administrator session for an end-to-end check. Deployment setup and manual steps are detailed in [docs/deployment.md](docs/deployment.md). Deployment status is not a guarantee that every workflow has been tested with a real admin account.
