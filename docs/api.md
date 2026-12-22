# CampusVoice API

The React application calls the Express API through the Vite `/api` proxy during local development. Protected administrator routes require `Authorization: Bearer <Supabase access token>`. Public student submission and tracking routes require no account.

## `POST /api/feedback` — public

Request body:

```json
{
  "type": "complaint",
  "category": "Facilities and Equipment",
  "message": "The classroom projector is not working during lectures."
}
```

A successful submission returns HTTP 201. The server assigns a random reference code; clients must not send one.

```json
{
  "message": "Feedback submitted successfully.",
  "feedback": {
    "id": "...",
    "type": "complaint",
    "category": "Facilities and Equipment",
    "status": "Pending",
    "created_at": "2026-12-22T12:00:00.000Z",
    "reference_code": "CV-8K29-XP51"
  }
}
```

Save the code: it is required to check status. Submission requests have the existing public rate limit.

## `GET /api/feedback/track/:referenceCode` — public

Example: `GET /api/feedback/track/CV-8K29-XP51`

No administrator token is needed. The endpoint accepts the generated code format, is case-insensitive, and has its own per-IP rate limit (10 checks per 15 minutes by default).

Successful response contains only tracking-safe fields:

```json
{
  "reference_code": "CV-8K29-XP51",
  "status": "Under Review",
  "created_at": "2026-12-22T12:00:00.000Z"
}
```

Invalid format returns HTTP 400. Unknown codes and archived submissions return the same HTTP 404 response so the endpoint does not reveal archived feedback. The endpoint never returns the message, category, archive reason, status history, or administrator notes.

## `GET /api/categories` — public

Returns the available categories.

## `GET /api/feedback` — administrator

Requires the administrator bearer token. Existing keyword, status, category, and archive filters remain supported. The response includes the matching feedback rows and global active-only statistics.

## `PATCH /api/feedback/:id/status` — administrator

Requires the administrator bearer token. Existing status, optional note, and category update behavior remains. It also accepts archive and restore actions as documented in the feedback moderation requirements. Archived feedback must be restored before normal status changes.

## Database setup

For an existing project, run migrations in order from Supabase SQL Editor:

1. `supabase/migrations/20261222_feedback_moderation.sql` (if not already applied).
2. `supabase/migrations/20261222_feedback_tracking.sql`.

For a new project, use `supabase/schema.sql`. The schema has exactly three application tables: `categories`, `feedback`, and `feedback_updates`.

## Test classification

`npm test --workspace server` uses mocked repositories and mocked authentication for API behavior. The Gemini test is a real external API test only when `GEMINI_API_KEY` is configured. No automated test in this project performs Supabase writes; use a separate Supabase test project for write integration tests.
