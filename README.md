# CampusVoice

CampusVoice is Medina College's anonymous student feedback application. Students can submit feedback without an account and use a private reference code to check its status. Administrators sign in through Supabase Auth to review and manage submissions.

## Requirements

- Node.js 20.12 or newer
- A Supabase project configured with the CampusVoice schema
- Optional Gemini API key for AI-assisted category suggestions (server-side only)

## Local setup

1. Copy `.env.example` to `.env` in the repository root.
2. Fill in Supabase `SUPABASE_URL`, `SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`, and browser-safe `VITE_SUPABASE_URL` / `VITE_SUPABASE_ANON_KEY` values from the same project.
3. Set `GEMINI_API_KEY` if Gemini classification is desired. Never put the service-role or Gemini key in a `VITE_` variable.
4. Configure Supabase schema:
   - New database: run `supabase/schema.sql` once.
   - Existing database: run migrations in order from **Supabase → SQL Editor**. Run `supabase/migrations/20261222_feedback_moderation.sql` if not applied, then run `supabase/migrations/20261222_feedback_tracking.sql`.
5. Install dependencies with `npm install`.
6. Start the frontend and API with `npm run dev`.

Local URLs:

- Student feedback: `http://localhost:5173/`
- Anonymous tracking: `http://localhost:5173/track`
- Administrator portal: `http://localhost:5173/admin`
- Express API: `http://localhost:3001/api`

A student receives a reference code after successful submission. They must save it to check status later. Archived submissions are not available through public tracking.

## Testing

Run `npm test --workspace server` for API and service tests. The API tests use mocked repositories/authentication and do not write to Supabase. The Gemini test calls the real Gemini API only when `GEMINI_API_KEY` is configured. Run `npm run build` to build the React client.

## API documentation

See [docs/api.md](docs/api.md) for endpoint details, response shapes, authentication, rate limiting, and database migration instructions.

## Production deployment

See [docs/deployment.md](docs/deployment.md) for Vercel frontend/API project setup, serverless Express configuration, environment variables, CORS, and Supabase redirects.

The recommended setup uses two Vercel projects: Root Directory `client` for the React frontend and Root Directory `server` for the Express API. Set `VITE_API_BASE_URL` to the backend HTTPS origin and `CLIENT_ORIGIN` to the exact frontend origin.

No live deployment is claimed or performed by the repository configuration alone.
