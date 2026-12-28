# CampusVoice API Reference

Base path is `/api`. In local development Vite proxies `/api` to Express at `http://localhost:3001`. The deployed API base is `https://campusvoice-api.vercel.app`.

## Authentication and access

| Endpoint | Access |
|---|---|
| `POST /api/feedback` | Public, anonymous |
| `GET /api/feedback` | Administrator bearer token required |
| `GET /api/categories` | Public |
| `PATCH /api/feedback/:id/status` | Administrator bearer token required |
| `GET /api/feedback/track/:referenceCode` | Public, anonymous |

Protected calls use `Authorization: Bearer <Supabase access token>`. Express validates the token with Supabase Auth and requires trusted `user.app_metadata.role === 'admin'`. A missing token returns 401; a valid non-admin user returns 403.

---

## 1. `POST /api/feedback` — submit anonymously

No student identity or authentication is required. The request category is required by the current API contract; Gemini classifies the message on the backend and the validated AI category is used for the saved record. The browser cannot supply a reference code.

### Request

```json
{
  "type": "complaint",
  "category": "Facilities and Equipment",
  "message": "The classroom projector is not working during lectures."
}
```

Allowed `type`: `complaint` or `suggestion`. `category` must match a seeded category. `message` must be 10–5,000 trimmed characters.

### Success — HTTP 201

```json
{
  "message": "Feedback submitted successfully.",
  "feedback": {
    "id": "20000000-0000-4000-8000-000000000001",
    "type": "complaint",
    "category": "Facilities and Equipment",
    "status": "Pending",
    "created_at": "2026-12-22T12:00:00.000Z",
    "reference_code": "CV-8K29-XP51"
  }
}
```

The example values illustrate the response shape; generated IDs, code, and timestamp vary. The code is generated using Node's cryptographic random API, stored in `feedback.reference_code`, and returned only after a confirmed save. The student should keep it private for tracking.

Public submission rate limit: 5 attempts per IP per 15 minutes by default. Exceeding it returns HTTP 429.

---

## 2. `GET /api/feedback` — administrator list and search

Requires administrator bearer token.

### Query filters

- `search`: keyword string up to 100 characters. Terms are matched against the feedback message (the Supabase query applies each term).
- `status`: one of `Pending`, `Under Review`, `Resolved`.
- `category_id`: category UUID.
- `archived`: `true` or `false`. Defaults to `false` (active view).

Example:

```text
GET /api/feedback?search=projector&status=Pending&category_id=10000000-0000-4000-8000-000000000002&archived=false
```

### Success — HTTP 200

```json
{
  "feedback": [
    {
      "id": "20000000-0000-4000-8000-000000000001",
      "type": "complaint",
      "message": "The classroom projector is not working during lectures.",
      "status": "Pending",
      "is_archived": false,
      "created_at": "2026-12-22T12:00:00.000Z",
      "updated_at": "2026-12-22T12:00:00.000Z",
      "category": {
        "id": "10000000-0000-4000-8000-000000000002",
        "name": "Facilities and Equipment"
      },
      "history": []
    }
  ],
  "count": 1,
  "stats": {
    "total": 12,
    "Pending": 5,
    "Under Review": 4,
    "Resolved": 3
  },
  "limit": 100
}
```

Shape shown is based on the repository select and route response; values are examples. A maximum of 100 feedback rows is returned per call. `stats` are global active-only counts, independent of list filters.

---

## 3. `GET /api/categories` — category lookup

Public; no token required.

### Success — HTTP 200

```json
{
  "categories": [
    {
      "id": "10000000-0000-4000-8000-000000000001",
      "name": "Academic Concerns",
      "description": "Concerns related to classes, instruction, or academic support."
    }
  ]
}
```

The endpoint returns all rows from `categories`, ordered by name.

---

## 4. `PATCH /api/feedback/:id/status` — administrator update/moderation

Requires administrator bearer token. The route supports the existing status update and archive/restore actions.

### Normal status update request

```json
{
  "status": "Under Review",
  "admin_note": "Include the room in the next facilities inspection.",
  "category_id": "10000000-0000-4000-8000-000000000002"
}
```

`admin_note` and `category_id` are optional. Status/category updates to archived feedback are rejected until it is restored. Successful responses are HTTP 200 and return the raw updated feedback row from the database function, including its schema columns:

```json
{
  "message": "Feedback updated successfully.",
  "feedback": {
    "id": "20000000-0000-4000-8000-000000000001",
    "category_id": "10000000-0000-4000-8000-000000000002",
    "type": "complaint",
    "message": "The classroom projector is not working during lectures.",
    "status": "Under Review",
    "is_archived": false,
    "reference_code": "CV-8K29-XP51",
    "created_at": "2026-12-22T12:00:00.000Z",
    "updated_at": "2026-12-22T12:10:00.000Z"
  }
}
```

### Archive request

```json
{
  "action": "archive",
  "reason": "Duplicate submission."
}
```

Archive reason is required. The route returns HTTP 200 with the message `Feedback archived successfully.` and the raw updated feedback row; the `status` field is left unchanged and `is_archived` becomes `true`. The moderation reason is recorded in `feedback_updates.admin_note`, prefixed with `Archived:`. The existing status is preserved.

### Restore request

```json
{
  "action": "restore"
}
```

Restore preserves current status and adds a `Restored` history note. The route returns HTTP 200 with the message `Feedback restored successfully.` and the raw updated feedback row; `is_archived` becomes `false`, and the existing status is preserved. A `Restored` history note is added.

All actions are validated server-side. Invalid input returns HTTP 400; unauthorized requests return 401/403; missing record returns 404.

---

## Additional public endpoint: tracking

### `GET /api/feedback/track/:referenceCode`

Example: `GET /api/feedback/track/CV-8K29-XP51`. Code matching is case-insensitive. The code must match `CV-XXXX-XXXX` using the project's unambiguous alphabet.

Success — HTTP 200 returns only the tracking-safe fields:

```json
{
  "reference_code": "CV-8K29-XP51",
  "status": "Under Review",
  "created_at": "2026-12-22T12:00:00.000Z"
}
```

No feedback message, category, archive state, administrator notes, or history is returned. Invalid format returns 400. Unknown and archived records share a generic 404 response. Tracking rate limit is 10 requests per IP per 15 minutes by default.

## Common errors

Errors use JSON with `error` and `message` fields. Common codes include `INVALID_BODY`, `INVALID_STATUS`, `UNSUPPORTED_FILTER`, `ADMIN_AUTH_REQUIRED`, `ADMIN_ACCESS_REQUIRED`, `INVALID_ADMIN_TOKEN`, `ARCHIVE_REASON_REQUIRED`, `INVALID_REFERENCE_CODE`, `FEEDBACK_NOT_FOUND`, and `RATE_LIMITED`.

## Deployment and database

The application uses exactly three tables: `categories`, `feedback`, and `feedback_updates`. Existing projects apply the moderation and tracking migrations in `supabase/migrations/`; new clean projects use `supabase/schema.sql`. See [docs/erd.md](erd.md) and [docs/deployment.md](deployment.md).
