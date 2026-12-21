# CampusVoice Project Plan

## Problem statement

Students at Medina College may find it difficult to communicate concerns and suggestions through verbal reports, paper forms, or informal chats. Those channels make submissions hard to organize and follow up. CampusVoice will provide a centralized, anonymous way to submit feedback and a protected workflow for administrators to review and track it.

This is a school capstone project. All demonstration content must be fictional; do not collect real student personal information. The project supports SDG 4: Quality Education by making it easier for students to raise issues that may affect learning and campus life.

## Target users

- **Students:** submit a complaint or suggestion without creating an account; select a category; receive a submission confirmation.
- **Administrators:** sign in with Supabase Auth; review, search, and filter submissions; open details; change status and category; record an administrative note; view summary statistics.

There is no student account and no application users table. Administrator authorization is kept in a trusted Supabase Auth `app_metadata` claim and checked by the backend.

## User stories

1. As a student, I can submit a complaint or suggestion anonymously so the school can review it without collecting my identity.
2. As a student, I can choose a feedback category and see confirmation after submission.
3. As an administrator, I can securely sign in and see dashboard totals and recent feedback.
4. As an administrator, I can search by message keywords and filter by category or status.
5. As an administrator, I can review a submission and update its status with an optional note.
6. As an administrator, I can correct an AI-suggested category.

## Functional requirements

- Validate and limit public submission input; accept only `complaint` or `suggestion` and the five seeded categories.
- Send feedback text to Gemini from the backend for a category suggestion. Validate the returned category against the seeded category list. AI must never set a status; every new record starts as `Pending`.
- Save each submission with a category, message, type, status, and timestamps.
- Keep an administrator-only feedback list/detail workflow with keyword search, category/status filters, status changes, notes, and dashboard counts.
- Record each administrative status change in `feedback_updates`.
- Keep exactly three application tables: `categories`, `feedback`, and `feedback_updates`.
- Keep the four main API routes: public `POST /api/feedback`, admin-only `GET /api/feedback`, public `GET /api/categories`, and admin-only `PATCH /api/feedback/:id/status`. The PATCH body can include an optional category change so the required category correction does not need a fifth route.

## Technical plan

- **Client:** React and CSS, built with Vite; call the backend REST API using JSON.
- **Server:** Node.js and Express; validate requests, apply rate limits to public submission, call Gemini, and communicate with Supabase. Keep service-role and Gemini credentials on the server only.
- **Database:** Supabase PostgreSQL with the three-table schema in `../supabase/schema.sql`. Use text `CHECK` constraints for type/status and foreign keys for category and update history.
- **Authentication:** Supabase Auth for administrator sign-in. Verify access tokens on the server and require the trusted `app_metadata.role = 'admin'` claim for management routes. Do not use editable `user_metadata` as an authorization source.
- **Authorization:** RLS exposes only category lookup to anonymous users; feedback and update-history reads are administrator-only. Public feedback writes happen through the validated backend, not direct anonymous database access. The backend must enforce administrator checks before using its service-role key, because that key bypasses RLS.
- **Atomic status changes:** the backend will call the SQL function `public.admin_update_feedback` only after verifying an administrator. It updates status/category and inserts the history row in one database transaction; the function is executable only by `service_role`.
- **Privacy:** Do not ask for names, student numbers, contact details, or other identifying information. Use fictional examples only, limit message/note lengths, and avoid logging message contents.
- **Deployment:** Vercel deployment setup is deferred until the deployment phase. Store all credentials in local environment variables or deployment settings, never in source control or frontend bundles.

## Out of scope

Payroll, attendance, grading, enrollment, student accounts, messaging, and other unrelated school modules are not part of this MVP.
