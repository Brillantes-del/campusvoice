# Supabase Setup (Phase 2)

These steps create the database structure and prepare administrator authorization. They do not connect the application to Supabase yet; backend and frontend integration are later phases.

## 1. Create a Supabase project

1. Create a project in the Supabase dashboard for CampusVoice.
2. Use a strong, unique database password and store it securely.
3. Choose a region appropriate for the school project. Do not enter real student data during development.
4. Open **SQL Editor** in the project dashboard.

## 2. Create the schema

For a new project, run the full [schema](../supabase/schema.sql) once. For an existing project, run only unapplied SQL files from `supabase/migrations/` in date order in Supabase SQL Editor; do not rerun the full schema over existing production data.

The feedback tracking migration `20261222_feedback_tracking.sql` adds a nullable `reference_code` column, a unique constraint, and an index without changing or deleting existing feedback. Existing records stay without a reference code and cannot be tracked; all new submissions receive a generated code. The reference code is not an identity field.

1. Open [`../supabase/schema.sql`](../supabase/schema.sql) in the repository.
2. Copy the full SQL file into a new SQL Editor query and run it once.
3. In **Table Editor**, confirm that exactly these three application tables exist: `categories`, `feedback`, and `feedback_updates`.
4. Confirm the five seeded category rows are present.
5. In each table's RLS settings, confirm Row Level Security is enabled. The SQL enables it and creates the policies.

The script uses `IF NOT EXISTS` for tables/indexes and replaces its helper functions/policies, so category seeding is safe to repeat. Use a clean project for the first setup; do not edit an existing production schema by blindly rerunning it.

## 3. Create and authorize an administrator

1. In **Authentication → Users**, create an administrator account for the project using a school-approved test address. Do not create student accounts for anonymous submissions.
2. Set the account's trusted `app_metadata` claim to `{ "role": "admin" }` using the Supabase dashboard's administrative user controls or a trusted server-side admin process.
3. Do not put this claim in `user_metadata`: users can edit their own user metadata, so it is not suitable for authorization.
4. Sign in again or refresh the administrator's session after changing app metadata so the new claim is present in the access token.

### Production redirect URLs

In **Authentication → URL Configuration**, set the Site URL to the production frontend URL and add exact allowed URLs for the custom domain and Vercel previews. Password sign-in in the current dashboard does not require an OAuth callback, but allowlisting the deployed `/admin` origin prevents future Auth redirects and email flows from falling back incorrectly.

## 4. Keys and environment variables

Use the dashboard's **Project Settings → API** page to find the project URL and keys. For local backend development, copy the root `.env.example` to `.env` and replace the Supabase placeholders with project values:

- `SUPABASE_URL`: project URL, used by the server.
- `SUPABASE_ANON_KEY`: public/anon key, used for Supabase Auth sign-in in the browser if needed. A public anon key is not an administrator credential; RLS still applies.
- `SUPABASE_SERVICE_ROLE_KEY`: server-only legacy service-role or newer secret key for the backend. It bypasses RLS, so never put it in React code, a `VITE_` variable, source control, or browser requests. The server must perform authorization checks before using it. If a service-role or secret key is exposed in chat, screenshots, source control, logs, or local files shared outside your device, revoke/rotate it in Supabase immediately.
- `GEMINI_API_KEY`: server-only key for the later AI integration; do not add it to the frontend.
- `PORT`: optional API port; defaults to `3001`.
- `CLIENT_ORIGIN`: optional comma-separated list of allowed browser origins; defaults to `http://localhost:5173`.
- `TRUST_PROXY`: leave `false` locally. Set `true` only when deployed behind a trusted single reverse proxy so the public submission rate limiter can use the originating client IP.

Run the API server with `npm run dev --workspace server`. For deployment, enter secrets in the hosting provider's environment-variable settings. For local development, store secrets in the local ignored `.env` file or the operating system environment. Never commit real values or copy keys into docs, screenshots, issue trackers, or prompts. The starter contains no Supabase or Gemini credentials.

## 5. RLS behavior

- Anonymous and authenticated clients can read the five category labels.
- Anonymous clients cannot read, insert, update, or delete feedback or feedback history directly through Supabase.
- Authenticated users with the trusted admin claim can read feedback and feedback history through RLS.
- Mutations are intentionally performed by the backend after validation and authorization. The service-role key bypasses RLS, so this backend check is mandatory.
- The schema includes a `service_role`-only `admin_update_feedback` function so changing a status and recording its history entry happen atomically. The management API should verify the caller first, then call this function. Do not grant the function to browser roles.
- No policy grants a student a way to identify, read, or alter a submission. Public submissions go through the rate-limited server endpoint.

## 6. Before using real data

This capstone is designed for fictional demonstration content. Do not collect real student personal information. If the school later wants operational use, obtain institutional approval, review retention and access controls, and have the school's privacy officer assess RA 10173 obligations before collecting any personal data.
