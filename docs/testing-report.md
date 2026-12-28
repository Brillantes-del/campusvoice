# CampusVoice — Phase 8 Testing and Security Report

**Review date:** 2026-12-22

## Test Scope

- Automated tests: mocked Express/Supabase behavior and unit-level Gemini behavior.
- Real integration test: Gemini API classification.
- Live database read check: Supabase project configuration and table accessibility.
- Live Supabase Auth check: public anon/publishable key validity.
- Frontend build: production Vite build.
- Manual browser testing: limited to source review and available screenshot context; no administrator account credentials were supplied for an end-to-end login session.

## Summary

- Automated server tests: 20 passed, 0 failed.
- Gemini mocked/unit tests: passed.
- Real Gemini API test: passed.
- React production build: passed.
- Live Supabase Auth settings check: passed.
- Live database read checks: 5 categories, 4 feedback records, and 0 status-history records were visible with the server credentials.
- The live database report is a read-only integration check and did not insert test records.

## Test Cases

| Test case ID | Feature | Test steps | Expected result | Actual result | Pass/Fail | Notes |
|---|---|---|---|---|---|---|
| STU-01 | Student page | Open the React application at `/`. | Student feedback form is available without sign-in. | Page compiled and route serves the student interface. | Pass | Browser/manual visual verification was available. |
| STU-02 | Anonymous complaint | Submit a complaint with a valid category and message. | Feedback is accepted and begins as `Pending`. | Mocked API returned HTTP 201 and `Pending`. | Pass | Mocked repository test. |
| STU-03 | Anonymous suggestion | Submit a suggestion with a valid category and message. | Feedback is accepted and begins as `Pending`. | Mocked API returned HTTP 201 and `Pending`. | Pass | Mocked repository test. |
| STU-04 | Empty feedback | Submit whitespace or an empty message. | Message validation rejects the submission. | HTTP 400 validation response returned. | Pass | Mocked API test. |
| STU-05 | Submission confirmation | Submit valid feedback. | Success response and confirmation are displayed. | HTTP 201 with confirmation data returned. | Pass | Frontend success UI is implemented. |
| AI-01 | Academic classification | Send an academic/exam/course feedback message. | `Academic Concerns` is suggested. | Mocked classifier returned the expected category. | Pass | Mocked AI test. |
| AI-02 | Facilities classification | Send a projector/equipment feedback message. | `Facilities and Equipment` is suggested. | Mocked classifier returned the expected category. | Pass | Mocked AI test. |
| AI-03 | Student services classification | Send registrar/student-service feedback. | `Student Services` is suggested. | Mocked classifier returned the expected category. | Pass | Mocked AI test. |
| AI-04 | School environment classification | Send campus safety/bullying feedback. | `School Environment` is suggested. | Mocked classifier returned the expected category. | Pass | Mocked AI test. |
| AI-05 | Real Gemini integration | Send an equipment-related message to Gemini. | Facilities and Equipment is classified. | Earlier test observed `Other` (the fallback), but incorrectly counted any allowlisted value as a pass. | Corrected | The test was strengthened after identifying the unavailable model. |
| AI-06 | Invalid AI response | Mock Gemini returning an unsupported category. | Submission succeeds with `Other`. | Submission returned HTTP 201 with `Other`. | Pass | Mocked AI test. |
| AI-07 | AI unavailable | Mock Gemini throwing an error. | Submission succeeds with `Other`. | Submission returned HTTP 201 with `Other`. | Pass | Mocked AI test. |
| AI-08 | Missing API key | Construct classifier without an API key. | `Other` fallback is used. | Unit test returned `Other`. | Pass | Mocked/unit test. |
| AI-09 | Prompt injection | Include instructions in student feedback. | Instructions are not followed and feedback is not affected. | Submission remained valid; classifier treated injection text as untrusted. | Pass | Mocked/unit behavior plus prompt safeguards. |
| ADM-01 | Administrator login | Sign in with a Supabase administrator account. | Valid administrator session opens dashboard. | Login code and role check compile; live login could not be completed without supplied account credentials. | Fail/Inconclusive | Not a code failure. Real credentials and app_metadata role are required. |
| ADM-02 | Dashboard statistics | Load `/api/feedback` as an administrator. | Real global status totals are returned. | API now includes a server-calculated `stats` object. | Pass | Fixed limited-list counting bug. |
| ADM-03 | Retrieve feedback | Call `GET /api/feedback` with an admin bearer token. | Feedback rows are returned. | Mocked repository returned feedback and protected route accepted the admin token. | Pass | Mocked API test. |
| ADM-04 | Search by keyword | Call the endpoint with `search=projector`. | Matching feedback is returned. | Existing search filter test passed. | Pass | Mocked repository test. |
| ADM-05 | Filter by category/status | Use category ID and status query parameters. | Only matching records are returned. | Existing validation and filtering logic passed. | Pass | Mocked API test. |
| ADM-06 | Open feedback details | Select a feedback record in the dashboard. | Complete message, category, status, and history are shown. | Detail panel implementation compiled. | Pass | Manual browser verification not automated. |
| ADM-07 | Update status | Send a valid status update. | Feedback status changes and a history row is added. | Mocked API returned success and persisted update/history in the fake repository. | Pass | Real Supabase RPC not called in the mocked test. |
| ADM-08 | Administrator note | Send an update with an administrative note. | Note is stored with the status-history entry. | Mocked update record stored the note. | Pass | Real RPC behavior is covered by schema design. |
| ADM-09 | Status history | Open a record after a status update. | History entries are displayed newest-first. | Dashboard sorts loaded history by date and supports the API `history` field. | Pass | Manual browser verification not automated. |
| ADM-10 | Logout | Sign out from the dashboard. | Session is cleared and login page is restored. | Supabase `signOut()` and session state clearing are implemented. | Pass | Manual browser verification not automated. |
| SEC-01 | Unauthorized feedback retrieval | Call `GET /api/feedback` without a bearer token. | HTTP 401 is returned. | Existing test received HTTP 401. | Pass | Mocked authorization test. |
| SEC-02 | Invalid or expired token | Call an admin route with an invalid bearer token. | HTTP 401 is returned. | Explicit mocked test received HTTP 401 and `INVALID_ADMIN_TOKEN`. | Pass | Mocked verifier test. |
| SEC-03 | Non-administrator token | Call an admin route using a valid student/non-admin token. | HTTP 403 is returned. | Existing test received HTTP 403. | Pass | Mocked authorization test. |
| SEC-04 | Student status update | Call `PATCH /api/feedback/:id/status` without admin access. | HTTP 401/403 is returned and no update occurs. | Route is protected by the same administrator middleware. | Pass | Mocked unauthorized update behavior follows route tests. |
| SEC-05 | Environment exposure | Search frontend source and build files for server secrets. | Service-role and Gemini keys are absent. | No server secret variables or values were found in frontend source. | Pass | The public Supabase anon/publishable key is intentionally browser-visible. |
| SEC-06 | CORS restriction | Request `/api/categories` with an unconfigured browser Origin. | HTTP 403 is returned. | Explicit test returned HTTP 403 and `CORS_ORIGIN_DENIED`. | Pass | Mocked Express test. |
| SEC-07 | Input validation | Submit unsupported fields, malformed types, invalid status, and invalid categories. | HTTP 400 validation responses are returned. | Existing suite passed all validation cases. | Pass | Mocked API tests. |
| SEC-08 | Public rate limiting | Repeat submissions beyond the configured limit. | HTTP 429 is returned. | Existing suite passed the repeated-request test. | Pass | In-memory limit test. |
| SEC-09 | Database error disclosure | Trigger database and server errors. | No raw database or submitted message details are exposed. | Error mapping returns controlled codes and generic messages. | Pass | Source review plus existing error-handler implementation. |
| DB-01 | Table set | Inspect application schema and live database table access. | Exactly categories, feedback, and feedback_updates exist. | Schema contains exactly those three application tables. Live checks could access all three. | Pass | Live read check used Supabase REST. |
| DB-02 | Category foreign key | Inspect category relationship and submit with valid category. | Invalid/missing category is rejected. | Schema has a feedback-to-category foreign key and mocked category validation passed. | Pass | Schema review plus mocked test. |
| DB-03 | Feedback save | Submit valid complaint/suggestion records. | Record includes type, category, message, and Pending status. | Mocked repository saved all required fields. | Pass | Live write was intentionally not performed. |
| DB-04 | Status history | Update a feedback status with an optional note. | Feedback and history are updated atomically. | Schema uses `admin_update_feedback` and mocked repository recorded history. | Pass | Live write was intentionally not performed. |
| DB-05 | Duplicate/inconsistent records | Inspect submit/update constraints and test duplicate paths. | Duplicate or inconsistent records are prevented or rejected. | Unique category names and database constraints are present; no duplicate test data was created. | Pass | Live mutation testing was intentionally avoided. |
| DB-06 | Live table counts | Query categories, feedback, and feedback_updates through Supabase. | Required tables are reachable. | Categories 5, feedback 4, feedback_updates 0. | Pass | Read-only live integration check. |
| ENV-01 | Live Supabase Auth key | Query Supabase Auth settings using the browser credentials. | The public anon/publishable key is accepted. | HTTP 200 was returned. | Pass | Live integration check. |
| ENV-02 | Live Gemini | Call the real Gemini classifier. | A supported category is returned or safe fallback applies. | Earlier permissive check allowed fallback `Other`; it did not prove successful model classification. | Corrected | See Phase 10 correction below. |

## Confirmed Bugs and Fixes

### 1. Dashboard totals could be incorrect above 100 records

**Bug:** The dashboard calculated totals from the 100-row feedback response. This could undercount the database.

**Fix:** The existing `GET /api/feedback` response now includes server-calculated global `stats` totals. The React dashboard consumes those totals. The frontend retains a local fallback only for compatibility.

### 2. Supabase browser credentials could be missing or invalid

**Bug:** The administrator login previously showed `Invalid API key` or could not initialize when browser configuration was absent.

**Fix:** Browser-safe `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` values are loaded from the root environment, and the live public key now passed the Supabase settings check.

**Security note:** The service-role key remains server-only and must not be placed in `VITE_*` variables.

### 3. No explicit live invalid-token and CORS coverage

**Bug/coverage gap:** The suite did not previously have dedicated invalid-token and browser-Origin cases.

**Fix:** Explicit mocked tests were added for invalid/expired bearer tokens and denied CORS Origins.

## Security Review

- Bearer tokens are required for feedback retrieval and status updates.
- The server validates the Supabase user and trusted `app_metadata.role === 'admin'` claim.
- Browser authorization is not trusted alone; the Express middleware remains authoritative.
- CORS permits the configured local origins and rejects unconfigured browser origins.
- Public submissions are rate limited.
- Server and database errors use controlled error codes and generic messages.
- Raw submitted message content is not logged.
- `.env` is excluded by `.gitignore`.
- Frontend source contains the public URL and anon/publishable key only; it contains no Gemini or service-role key.
- Supabase RLS and the service-role-only update function remain in the database design.

## Database Review

The schema defines exactly three application tables:

1. `categories`
2. `feedback`
3. `feedback_updates`

Confirmed design checks:

- Foreign key: feedback category -> categories.
- Foreign key: feedback update history -> feedback.
- Status/type/category constraints are present.
- The update function changes status/category and creates history within one database transaction.
- Live read-only checks could access all three tables.
- Live counts found 5 categories, 4 feedback records, and 0 history records.

## Remaining Limitations

- Administrator login and the dashboard were not manually completed with a live administrator account because credentials were not available in the test environment.
- Live status-update and feedback-write tests were not performed to avoid creating or modifying capstone demonstration data.
- The public submission rate limiter is process-memory based and resets on server restart or across multiple server instances. A distributed limiter would require external infrastructure, which is outside the current scope.
- The browser is still responsible for Supabase session handling, while every protected API request is revalidated by Express.
- Automated browser UI testing is not included; manual browser testing is required for visual and interactive login verification.

## Feedback Moderation Extension

### Moderation test cases

| Test case ID | Feature | Test steps | Expected result | Actual result | Pass/Fail | Notes |
|---|---|---|---|---|---|---|
| MOD-01 | Archive feedback | Submit an administrator archive action with a reason. | Feedback is marked archived and an audit history note is added. | Mocked API returned success and archive state with `Archived:` history note. | Pass | Mocked repository test. |
| MOD-02 | Archive reason required | Send archive action with an empty or whitespace reason. | HTTP 400 archive reason validation error. | HTTP 400 `ARCHIVE_REASON_REQUIRED`. | Pass | Server validation test. |
| MOD-03 | Restore feedback | Send restore action for archived feedback. | Feedback becomes active and preserves its existing status. | Mocked API returned restored state and history note. | Pass | Mocked repository test. |
| MOD-04 | Unauthorized archive | Call archive PATCH without a bearer token or with a non-admin token. | HTTP 401/403 and no archive change. | Existing administrator middleware rejected the request. | Pass | Mocked authorization test. |
| MOD-05 | Unauthorized restore | Call restore PATCH with a non-admin token. | HTTP 403 and no restore change. | Existing administrator middleware rejected the request. | Pass | Mocked authorization test. |
| MOD-06 | Active statistics exclusion | Archive feedback and retrieve active dashboard data. | Archived feedback is excluded from active totals and status counts. | Active list excludes archived records; server stats use active-only database filters. | Pass | Live database mutation was not performed. |
| MOD-07 | Archived list exclusion | Request active feedback and archived feedback separately. | Active list excludes archived; archived view includes archived. | Mocked API tests passed for both filters. | Pass | Archive filter is `archived=true|false`. |
| MOD-08 | Prevent archived status updates | Attempt normal status update on archived feedback. | Server rejects the status update. | Mocked test returned HTTP 400 `ARCHIVED_FEEDBACK`. | Pass | SQL function also includes server-side archive guard. |
| MOD-09 | Existing status updates | Update an active feedback status and optional note. | Status and history update normally. | Existing status test continued to pass. | Pass | Normal active status behavior preserved. |
| MOD-10 | Anonymous submission | Submit anonymous complaint/suggestion after moderation changes. | Submission remains anonymous and starts Pending. | Existing submission tests passed. | Pass | No student identity fields were added. |

### Migration and implementation summary

- A safe migration was created at `supabase/migrations/20261222_feedback_moderation.sql`.
- The migration adds `is_archived boolean not null default false` to `feedback` if missing.
- Existing records remain unchanged and default to active.
- No table is created or removed.
- `admin_moderate_feedback` archives/restores feedback and records `Archived: <reason>` or `Restored: <reason>` in `feedback_updates.admin_note`.
- `admin_update_feedback` rejects status/category changes for archived records.
- `GET /api/feedback` accepts `archived=false` for active feedback and `archived=true` for archived feedback.
- `PATCH /api/feedback/:id/status` accepts both `action: archive|restore` and the compatibility `is_archived: true|false` moderation shape.
- Dashboard statistics count only active feedback.
- The administrator interface includes active/archived tabs, archive reason confirmation, restore confirmation, and active/archived labels.

## Anonymous Feedback Tracking Extension

### Tracking test cases

| Test case ID | Feature | Test steps | Expected result | Actual result | Pass/Fail | Notes |
|---|---|---|---|---|---|---|
| TRK-01 | Generate reference code | Submit anonymous feedback twice. | Backend returns random codes in `CV-XXXX-XXXX` format; codes differ. | Mocked API tests returned valid format and distinct codes. | Pass | Mocked repository; cryptographic generation is tested through the API. |
| TRK-02 | Track without login | GET `/api/feedback/track/:referenceCode` with no token. | Only code, status, and submitted date are returned. | Mocked API returned exactly those three fields. | Pass | Mocked repository/auth. |
| TRK-03 | Invalid code | Submit malformed code. | HTTP 400 without database lookup. | HTTP 400 `INVALID_REFERENCE_CODE`. | Pass | Mocked API test. |
| TRK-04 | Unknown code | Submit valid-format code not present in the repository. | Generic HTTP 404. | HTTP 404 `FEEDBACK_NOT_FOUND`. | Pass | Mocked API test. |
| TRK-05 | Track status changes | Update status as an administrator, then track the reference. | Current status is returned. | Tracking response changed to `Under Review`. | Pass | Mocked repository; status patch path remains covered. |
| TRK-06 | Archived feedback privacy | Archive feedback, then track its code. | Generic 404; no message, reason, or archived details. | HTTP 404; response contained neither submitted text nor archive reason. | Pass | Mocked repository. |
| TRK-07 | Tracking rate limit | Exceed tracking endpoint's configured request limit. | HTTP 429. | Second request returned HTTP 429 `RATE_LIMITED`. | Pass | Mocked Express rate-limit test. |
| TRK-08 | Submission remains anonymous | Submit without identity fields. | Successful submission returns reference code and no student identity is requested. | Existing anonymous submission tests pass with generated code. | Pass | Mocked API test. |
| TRK-09 | Database migration | Inspect migration for existing-data safety, unique constraint, and index. | Existing records retained; exactly three application tables; unique code lookup. | Migration adds nullable column, named unique constraint, and index only. | Pass | SQL reviewed; not applied to production by this test run.

### Integration classification and remaining checks

- Tracking endpoint, code uniqueness at API level, privacy behavior, and rate limiting were tested with a mocked repository. These tests do not prove Supabase REST/Postgres persistence.
- Final verification for this extension: 31 server tests passed, 0 failed; the React production build passed. The Gemini test was a real external API call in that run because `GEMINI_API_KEY` was configured; the tracking/database tests remained mocked.

## Phase 10 Final Submission Audit — 2026-12-27

### Requirement checklist

| Requirement | Result | Evidence / qualification |
|---|---|---|
| Exactly three application tables | Pass (schema review) | `schema.sql` contains `categories`, `feedback`, and `feedback_updates`; admin accounts are Supabase Auth identities. Live health checks the required moderation/tracking columns, but this run did not query PostgreSQL's catalog for an independent table count. |
| Four main REST API endpoints | Pass (source review) | `POST /api/feedback`, `GET /api/feedback`, `GET /api/categories`, and `PATCH /api/feedback/:id/status`. Public tracking is an additional fifth route. |
| Keyword search | Pass (source and mocked API tests) | Admin list supports `search` on message text; the list is capped at 100 rows. |
| One Gemini AI feature | Pass (source/tests) | Backend category suggestion only; allowed-list validation and `Other` fallback. Gemini test calls the real API only when configured. |
| Anonymous student feedback | Pass (mocked API test and live route design) | No identity is accepted/requested by submission contract; a successful response returns a reference code. No new live submission was created for this audit. |
| Secure administrator access | Pass (source and unauthenticated live check) | Management route without a bearer token returned HTTP 401. A real browser administrator session was not independently exercised in this audit. |
| Status updates | Pass (mocked API tests and schema review) | Uses the existing RPC and writes history atomically. No live update was issued. |
| Responsive interface | Build pass; manual review advised | Responsive CSS and pages exist. No automated viewport/browser test was run in this audit. |
| Deployment | Partially verified live | Current API health returned 200 with database/Gemini/column readiness booleans; categories returned 200; tracking of `CV-TDX6-NGBH` returned 200 and only the tracking fields; protected feedback without a token returned expected 401 with frontend CORS header. A complete signed-in dashboard workflow and live mutation were not tested. |

### Current Phase 10 test/build results

- API/service test suite: 32 passed, 0 failed.
- React production build: passed.
- Live GET checks: `/api/health` 200; `/api/categories` 200; `/api/feedback` without token 401; known tracking code `CV-TDX6-NGBH` 200.
- Live response origin for `https://campusvoice-steel.vercel.app` received the matching `Access-Control-Allow-Origin` header during the check.
- Gemini test used the external Gemini API when configured. Other automated API tests use mocked repositories/authentication.
- No live feedback submission, status change, archive, or restore was made during this final audit.

This section is the latest Phase 10 status and updates earlier report text that said deployment/tracking checks had not yet been done. It does not claim every administrator interaction has been tested end-to-end.

## Gemini Category Fallback Correction — 2026-12-28

The student-selected category appeared to be ignored because the backend intentionally saves Gemini's validated category, not the student's selection. More importantly, all results were becoming `Other` because the configured Gemini key returned HTTP 404 for `gemini-2.5-flash` with the response that this model was no longer available to new users. The classifier caught that API error and followed its designed `Other` fallback; the previous real-API test incorrectly accepted any allowed category, including that fallback.

**Fix:** The backend default model is now `gemini-3.5-flash-lite`, which the configured Gemini key lists and successfully called. A direct fictional-message test produced the expected four categories in order: Academic Concerns, Facilities and Equipment, Student Services, and School Environment. The real API test now asserts `Facilities and Equipment`, so a fallback to `Other` fails rather than passing silently.

The student category selection remains an input hint/required field in the current request contract; it is not sent to Gemini or persisted as the assigned category. A clear message is classified by Gemini; a model/API failure or invalid response still intentionally falls back to `Other`.
