# Project: Multi-tenant RTO ALERT system (India)

## What this is
RTO agencies record clients, vehicles and documents (insurance, PUC,
fitness, permit, road tax), see what is expiring, and send WhatsApp / SMS /
email reminders to owners BEFORE expiry. It is an ALERT system, NOT a
renewal tracker. Never build or link renewal pages. "Replace document"
only exists so an old expired document stops alerting.

## Users
- Owner: everything incl. staff and reminder rules. Staff: clients,
  vehicles, documents, reminders; cannot deactivate records or manage users.
- Truck owners never log in. Agents are non-technical, often on a phone.

## Repo layout
- Frontend: Next.js (root), app/, components/, lib/. Currently uses mock
  data in lib/mock-data.ts and lib/services/crm-service.ts.
- Backend: backend/ (Express, TypeScript, PostgreSQL on Supabase, `pg`,
  Zod, plain SQL migrations). Runs on port 3001 via backend/src/server.ts.
- Design reference: design/FleetIndia-QuietLedger-full (SOURCE OF TRUTH for
  layout, colours, type, spacing, copy). Do not invent another style.

## Backend facts (do not change without asking)
- Base path /api/v1. Success: { data, meta }. Error:
  { error: { code, message, fields } }.
- Session cookie "rto_sid" (HttpOnly). CSRF required on POST/PATCH/PUT/DELETE
  (see backend/src/middleware/csrf.ts for the header name).
- Every request runs in a transaction with set_config('app.tenant_id', ...).
  RLS is forced. Never accept a tenant id from the browser.
- Endpoints: /auth/register|login|logout|me, /users, /dashboard/summary,
  /alerts?bucket=expired,7,15,30, /documents/:id/alert-preview,
  /documents/:id/alerts, /clients, /vehicles, /vehicles/:regNo/owners,
  /vehicles/:regNo/documents, /document-types, /reminders,
  /reminders/bulk/preview, /reminders/bulk (needs Idempotency-Key header,
  returns 202, max 100 recipients), /reminders/batches/:id,
  /reminders/:id/retry, /reminder-rules, /webhooks/messaging/:provider.
- Buckets: Expired/Today (<=0 days), 1-7, 8-15, 16-30, in the agency timezone.
- A vehicle has one or more owners, exactly one primary.
- SMS/WhatsApp use approved templates only; free text is email only.
- Send only if the client has consent and has not opted out.

## Frontend wiring rules
- next.config.ts rewrites /api/v1/:path* to ${BACKEND_URL}/api/v1/:path*
  (BACKEND_URL=http://localhost:3001 in .env). Browser uses one origin.
- Server components must forward the incoming cookie to the backend.
- Client code uses credentials: "include" plus the CSRF header.
- Unwrap { data, meta }. On 401 redirect to /login. Never show raw errors.
- Every page needs loading, empty and error states, works at 375 px width,
  has accessible labels, and uses no hard-coded data once connected.

## Alert-first product structure
- Home = Alert System: groups Expired/Today, 1-7, 8-15, 16-30; each item
  shows vehicle number, document type, owners (primary marked), expiry,
  days left, last alert; search by vehicle number; multi-select send;
  "send all expired".
- Send dialog: recipients preview, skipped list with reasons, channel,
  email-only editable message, max 100.
- Also: Dashboard (counts), Clients, Vehicles (owners, documents),
  Reminders history, Login/Signup.

## Known issues (backend)
- Webhook signature check is fake (only checks the header exists). Needs
  HMAC over the raw body with timingSafeEqual. Mock provider must be
  disabled in production. Do not touch until I ask.
- Confirm the DB pool connects as app_api / app_worker, never postgres.

## How you must work
1. Small tasks. Do ONE task, then stop and list changed files.
2. Before coding, read the relevant files and say what you found. If you
   did not read a file, say so. Do not guess field names; check the backend.
3. Ask before changing backend API, schema or migrations.
4. Run only relevant tests; run the full suite once at the end.
5. No new dependencies without asking. No secrets in Git.
6. Keep explanations to a few lines.