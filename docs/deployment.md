# CampusVoice — Vercel Deployment

This guide prepares the existing project for production. It does not deploy or claim that a live deployment is successful. Two Vercel projects are recommended: one for the React frontend and one for the Express API.

## Repository layout

- `client/`: Vite React frontend
- `server/`: Express API
- `supabase/`: database schema and migrations
- `client/vercel.json`: frontend build and SPA routes
- `server/vercel.json`: backend Vercel project configuration
- `server/server.js`: exports the Express app and starts a listener only for local Node.js use

Do not move the Supabase service-role key or Gemini key into the frontend.

## 1. Apply database migrations

Before deploying the application, open Supabase **SQL Editor** and verify the project already has:

1. The three application tables: `categories`, `feedback`, and `feedback_updates`.
2. The moderation migration, if it is not already applied.
3. The feedback tracking migration:
   `supabase/migrations/20261222_feedback_tracking.sql`.

For a new database, run `supabase/schema.sql` once in a clean project. Do not rerun the clean-install schema over production data unless you understand the SQL changes.

## 2. Deploy the Express API project

In Vercel:

1. Import the same Git repository.
2. Create a project for the backend.
3. Set **Root Directory** to `server`.
4. Use Node.js 20 or newer.
5. Keep the default framework detection or select Express if it is offered.
6. Add backend environment variables.
7. Deploy.

Example backend URL:

```text
https://campusvoice-api.vercel.app
```

All API routes remain under `/api`, for example:

```text
POST   https://campusvoice-api.vercel.app/api/feedback
GET    https://campusvoice-api.vercel.app/api/feedback/track/CV-8K29-XP51
GET    https://campusvoice-api.vercel.app/api/categories
GET    https://campusvoice-api.vercel.app/api/feedback
PATCH  https://campusvoice-api.vercel.app/api/feedback/<feedback-id>/status
```

The backend also includes an explicit Vercel catch-all entrypoint at `server/api/[...path].js`. It forwards every `/api/...` request to the existing Express app, so `/api/categories`, `/api/feedback`, and `/api/feedback/track/:referenceCode` remain unchanged. `server/server.js` exports the app and calls `app.listen()` only outside Vercel.

After deployment, first open:

```text
https://campusvoice-api.vercel.app/api/health
```

A working response contains `status: "ok"` plus boolean database and Gemini configuration indicators. This route does not expose any key or secret value.

## 3. Deploy the React frontend project

In Vercel:

1. Import the same Git repository again for a separate frontend project.
2. Set **Root Directory** to `client`.
3. Framework preset: Vite.
4. Build command: `npm run build`.
5. Output directory: `dist`.
6. Add frontend environment variables.
7. Deploy.

Example frontend URL:

```text
https://campusvoice-steel.vercel.app
```

The SPA route configuration serves `/admin` and `/track` through `index.html`. Set `VITE_API_BASE_URL` to the deployed API origin, including `https://` and no trailing slash.

## 4. Production environment variables

### Backend API project — server-only

| Variable | Required | Purpose |
|---|---:|---|
| `SUPABASE_URL` | Yes | Supabase project URL. |
| `SUPABASE_ANON_KEY` | Yes | Public Supabase auth key used only on the server for token verification. |
| `SUPABASE_SERVICE_ROLE_KEY` | Yes | Server-only key for validated Supabase writes and reads. Never expose in Vite or Git. |
| `GEMINI_API_KEY` | Recommended | Server-only Gemini API key. Missing it causes the existing `Other` fallback. |
| `CLIENT_ORIGIN` | Yes | Exact comma-separated frontend origins allowed by CORS. Do not use `*` with production credentials. |
| `TRUST_PROXY` | Yes | Set `true` only behind a trusted Vercel reverse proxy. |
| `PORT` | No | Local development only; defaults to 3001. |

Example:

```text
SUPABASE_URL=https://your-project-ref.supabase.co
SUPABASE_ANON_KEY=your-public-anon-or-publishable-key
SUPABASE_SERVICE_ROLE_KEY=your-server-only-service-role-or-secret-key
GEMINI_API_KEY=your-server-only-gemini-key
CLIENT_ORIGIN=https://campusvoice-steel.vercel.app
TRUST_PROXY=true
```

For custom production domains, list every exact frontend origin, separated by commas:

```text
CLIENT_ORIGIN=https://campusvoice.example.com,https://campusvoice-preview.vercel.app
```

### Frontend project — browser-safe variables only

| Variable | Required | Purpose |
|---|---:|---|
| `VITE_SUPABASE_URL` | Yes | Browser-visible Supabase project URL. |
| `VITE_SUPABASE_ANON_KEY` | Yes | Browser-visible public/anon/publishable key. |
| `VITE_API_BASE_URL` | Yes for separate projects | API origin, for example `https://campusvoice-api.vercel.app`. Leave empty only if the frontend and API share one origin. |

Do not add `SUPABASE_SERVICE_ROLE_KEY`, `GEMINI_API_KEY`, or a server `.env` file to Vite variables.

## 5. Supabase configuration

In the Supabase dashboard:

1. Open **Authentication → URL Configuration**.
2. Set **Site URL** to `https://campusvoice-steel.vercel.app`.
3. Add exact allowed redirect URLs as needed:
   - `http://localhost:5173/**`
   - `https://campusvoice-steel.vercel.app/**`
   - Production custom-domain URLs.
4. If password sign-in is used, no OAuth redirect callback is required by the current implementation, but the Site URL and admin route should still be allowlisted for future Auth flows.
5. Create at least one administrator account.
6. Set the trusted administrator claim:

```json
{
  "role": "admin"
}
```

Set this claim using Supabase dashboard administrative controls or a trusted server-side process. Never place `role: admin` in `user_metadata`.

Apply the migrations before testing status updates and moderation actions.

## 6. Secret hygiene

- `.env` and `.env.*` are ignored by Git, except `.env.example`.
- `.vercel/` is ignored by Git.
- The root `.gitignore` is the source of this protection.
- A committed Supabase service-role key or Gemini key must be revoked and rotated immediately.
- Use Vercel environment settings, not repository files, for production secrets.

## 7. Deployment sequence

1. Confirm database migrations are applied.
2. Deploy the backend project and record its HTTPS URL.
3. Set `CLIENT_ORIGIN` to the frontend URL, then redeploy the backend if needed.
4. Deploy the frontend with `VITE_API_BASE_URL` set to the backend URL.
5. Set Supabase Site URL and redirect URLs.
6. Test a preview deployment before merging to production.

## 8. Test the deployed application

Run these checks after deployment:

1. Open `/` and submit an anonymous complaint.
2. Confirm the response includes a `CV-XXXX-XXXX` reference code and the UI asks the student to save it.
3. Open `/track`, enter the code, and confirm the status is `Pending`.
4. Open `/api/categories` and `/api/feedback/track/<code>` with the API URL.
5. Open `/admin`, sign in with an account that has `app_metadata.role = admin`, and confirm the dashboard loads real Supabase data.
6. Change a status and confirm tracking immediately reflects the new status.
7. Add an archive reason and confirm active statistics and active feedback exclude the archived record.
8. Confirm archived feedback is not returned by the public tracking endpoint.
9. Confirm direct `/admin` and `/track` browser URLs load the React app rather than a server 404.
10. Test from an unconfigured browser origin and confirm CORS denial.

## 9. Remaining manual steps

- Replace any placeholder project URL or key values in `.env.example`-based deployment settings.
- Create and authorize a real Supabase administrator account.
- Apply tracking and moderation migrations to the live database.
- Configure custom domains if needed.
- Verify Vercel environment variables are assigned to the correct production environment.
- Confirm Gemini API billing and model availability if AI classification is required.
- Use a test Supabase project or separate test data before write-testing status updates and moderation.

---

The backend automatically includes `https://campusvoice-steel.vercel.app` in allowed CORS origins. `CLIENT_ORIGIN` may add custom origins but will not remove this confirmed frontend origin.

The public tracking endpoint intentionally returns HTTP 404 for unknown or archived reference codes. It does not reveal whether a code exists or belongs to archived feedback.

The backend provides explicit Vercel function entrypoints for `/api/health`, `/api/categories`, `/api/feedback`, status updates, and `/api/feedback/track/:referenceCode`, in addition to the Express app. This is important for nested paths such as tracking; after changing these files, redeploy the backend project.

The feedback-list validator tolerates the `path` and numeric query keys Vercel may add for catch-all routing, but continues to reject other unsupported filters.
