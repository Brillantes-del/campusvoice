# CampusVoice AI Coding Prompt Log

This log records substantive user-provided coding prompts available in the conversation history. Summaries preserve the actual requested scope; they are not presented as verbatim full transcripts. Generic follow-ups such as “continue” and “try again” are not expanded into fabricated feature prompts. The table order is a documentation order, not proof of when each prompt was originally issued.

| Order | Prompt title as provided | Actual requested work (summary) |
|---:|---|---|
| 0 | **PROJECT: CampusVoice — Student Feedback and School Concern Management System** (supplied in the current conversation on 2026-12-27 as the original project brief) | The brief defines the complete Medina College capstone, JavaScript/React/Express/Supabase/Gemini/Vercel stack, privacy/security constraints, exactly three database tables, four main API endpoints, required documentation, and a staged Phase 1–10 workflow. It asks to start with Phase 1 only and wait for approval before Phase 2. This entry records the master brief now supplied; it does not claim this exact text was available during earlier implementation. |
| 1 | **PHASE 2 — exact prompt supplied by the user** | Create the project plan, ERD, Supabase SQL schema with three required tables, sample JSON, and setup instructions; check foreign keys, constraints, and RLS; stop before Phase 3 and explain the design for beginners. Exact prompt and current corresponding artifacts are recorded below. |
| 2 | **PHASE 3 — exact prompt supplied by the user** | Build the complete responsive React student feedback interface from the approved plan, with fictional content, validation, and submission states; stop before the next phase. Current corresponding UI is in `client/src/pages/StudentFeedbackPage.jsx` and `client/src/styles/global.css`. |
| 3 | **PHASE 4 — exact prompt supplied by the user** | Build the Express backend and four required REST endpoints with validation, error handling, administrator authorization, endpoint tests, and `api.http` updates. Current routes are in `server/routes/apiRoutes.js`, with tests in `server/tests/api.test.js`. |
| 4 | **PHASE 5 — Supabase Integration (exact prompt supplied by the user)** | Integrate the existing Express backend with the user's Supabase project; configure backend credentials, connect all four main endpoints to PostgreSQL, verify admin tokens with Supabase Auth, record status history, preserve RLS/privacy, test live endpoints, and explain secure creation of the first admin. Current repository counterparts include `server/config/supabase.js`, the Supabase schema/RLS and update functions, and Supabase setup docs. |
| 5 | **PHASE 6 — GEMINI AI INTEGRATION** | Add backend-only Gemini category suggestion using the official SDK, existing categories and submission endpoint; validate results, use `Other` on failure, preserve anonymity, test classifications/fallback/prompt injection, and report. |
| 6 | **PHASE 7 — REACT ADMINISTRATOR DASHBOARD** | Build Supabase Auth administrator login/dashboard and preserve student submission; use existing Express endpoints and bearer tokens; add search/filter/status/history/logout; no fake data or service-role exposure. |
| 7 | **PHASE 8 — COMPLETE TESTING AND SECURITY REVIEW** | Test student, AI, administrator, security and database workflows; fix confirmed requirement-related bugs; write `docs/testing-report.md`; distinguish mocked from real integration tests. |
| 8 | **CAMPUSVOICE — FEEDBACK MODERATION IMPROVEMENT** | Add `is_archived` to the existing feedback table via safe migration; add authenticated archive/restore actions, required reason, separate archive list/filter, active-only statistics and history; retain three tables and the existing four main routes. |
| 9 | **Feedback Tracking feature** | Generate and store secure reference codes; add public status-only tracking endpoint/page with rate limiting and archive privacy; preserve three tables; test and document tracking. |
| 10 | **PHASE 9 — CAMPUSVOICE DEPLOYMENT** | Prepare the existing Vite/React and Express app for Vercel, preserve APIs, configure production URLs/CORS/Supabase redirects/secrets, verify `.env` ignore rules, and document deployment without claiming it had deployed. |
| 11 | **Production API URL and tracking troubleshooting** | Change the API origin to `https://campusvoice-api.vercel.app` and investigate why browser tracking/dashboard requests failed across Vercel origins. |
| 12 | **Vercel dashboard/tracking failure troubleshooting** | Investigate repeated CORS and HTTP 400 responses on the Vercel administrator dashboard and tracking page; identify manual deployment configuration steps if required. |
| 13 | **Copy reference code** | Add a direct copy action beside the reference code on successful student submission. |
| 14 | **PHASE 10 — FINAL CAMPUSVOICE DOCUMENTATION AND DEFENSE PREPARATION** | Complete README, database/API documentation, truthful prompt log, defense script/overview/architecture explanations/panel Q&A, and verify requirements, tests and deployment limitations without adding features. |

## Phase 1–5 prompt records

The user has now supplied exact prompt text for Phases 2–5. These are recorded below as supplied. The current repository contains corresponding project-plan/schema/setup docs, the student React page, Express routes/tests, and Supabase backend/auth integration. These are current artifacts; the log does not assert a commit-by-commit attribution that is not in the available history.

### Phase 2 prompt (verbatim)

```text
Proceed to Phase 2 only.

Create the project plan, ERD, Supabase SQL schema,
three required tables, sample JSON, and setup instructions.

Check foreign keys, constraints, and Row Level Security.

Do not proceed to Phase 3 yet.
Explain the database design in beginner-friendly terms.
```

Current corresponding files: `docs/plan.md`, `docs/erd.md`, `supabase/schema.sql`, `docs/sample.json`, and `docs/supabase-setup.md`.

### Phase 3 prompt (verbatim)

```text
Proceed to Phase 3 only.

Build the complete responsive React student feedback
submission interface based on the approved project plan.

Use fictional sample content.
Implement form validation and submission states.

Do not proceed to the next phase.
```

Current corresponding files include `client/src/pages/StudentFeedbackPage.jsx` and `client/src/styles/global.css`.

### Phase 4 prompt (verbatim)

```text
Proceed to Phase 4 only.

Build the Express backend and the four required
REST API endpoints.

Implement request validation, error handling,
and administrator authorization where required.

Test the endpoints and update api.http.
```

Current corresponding files include `server/routes/apiRoutes.js`, `server/app.js`, `server/middleware/`, `server/tests/api.test.js`, and `api.http`.

### Phase 5 prompt (verbatim)

```text
Proceed to PHASE 5 ONLY: Supabase Integration.

I have created my CampusVoice project in Supabase and executed the approved database schema.

Integrate Supabase with the Express backend.

Before coding:

1. Inspect the existing backend.
2. Check the database schema.
3. Identify required environment variables.
4. Explain where each credential comes from in Supabase.

Implementation requirements:

1. Install and configure the appropriate Supabase JavaScript client.
2. Create a reusable Supabase client in the backend.
3. Store credentials in server/.env.
4. Update .env.example with placeholder values only.
5. Connect POST /api/feedback to the real feedback table.
6. Connect GET /api/feedback to the real database.
7. Connect GET /api/categories to the categories table.
8. Connect PATCH /api/feedback/:id/status to the database.
9. Implement Supabase Auth for administrator login.
10. Verify administrator access tokens on protected API endpoints.
11. Record status changes in feedback_updates.
12. Implement proper authorization and error handling.

SECURITY:

- Use the backend-only Supabase secret key where privileged database access is necessary.
- Never expose the secret key to React.
- Do not disable Row Level Security.
- Never trust a user ID or administrator role supplied by the browser.
- Verify authenticated administrator identity and permissions on the server.
- Public submissions must go through the validated backend endpoint.
- Ensure anonymous visitors cannot retrieve other students' feedback.
- Do not store student names or identifying information.

Test all four endpoints against the actual Supabase database.

Do not proceed to Phase 6.

Explain how I can create the first administrator account securely.
```

Current corresponding backend/database files include `server/config/supabase.js`, `server/middleware/requireAdmin.js`, `supabase/schema.sql`, `docs/supabase-setup.md`, and `.env.example`. Note: later work added reference tracking and moderation migrations; those are not part of this Phase 5 prompt.

### Phase 1 prompt-history limitation

The master brief describes Phase 1 as inspecting the workspace and initializing the project structure, but the separate original Phase 1 prompt is not available in the prompt text supplied so far. Therefore its exact wording is not reproduced or invented.

## Record boundaries

- Phase 2–5 text above was supplied by the user in this conversation and is recorded verbatim.
- The master brief summarizes the larger Phase 1–10 plan; it does not replace the missing exact Phase 1 prompt.
- The table order is a documentation order, not proof of when each prompt was originally issued.
- Troubleshooting rows summarize actual follow-up requests, not claims that each request specified a particular code fix.
