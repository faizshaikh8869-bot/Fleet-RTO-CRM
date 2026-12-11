# RTO CRM backend: PRD, API and SOP

Prepared by Claude · 11 December 2026 · Draft for the MVP

## 1. Schema review

The schema is a good starting point: tenant IDs everywhere, composite foreign keys that block most cross-agency links, and sensible indexes. These gaps must be fixed before building APIs.

| Gap | Why it matters | Fix |
| --- | --- | --- |
| A truck has only one `client_id` | Partnership vehicles cannot be stored | New `vehicle_owners` table |
| No renewal tracking | The In Progress and Completed pages have no data | New `renewals` table |
| One reminder per document per day rule | Blocks manual resends and reminders to each partner | Change the unique rule |
| No email channel or client email | Your dialog has an Email button | Add both |
| No bulk batch record | Cannot track a send to 100 clients | New `reminder_batches` table |
| `document_type_id` is not tenant-checked | One agency could use another's custom type | Add a trigger |
| No row-level security | One missed filter can leak data | Add policies |

## 2. Product requirements

### Goal

An RTO agency can record clients, vehicles and documents, see what is expiring, remind owners and track each renewal. No agency can see another's data.

### Users

- **Owner:** everything, including staff accounts and reminder rules.
- **Staff:** clients, vehicles, documents, reminders and renewals. No user management or deactivating records.
- Truck owners never log in.

### Features by page

| Page | Backend must provide |
| --- | --- |
| Dashboard | Counts of clients, vehicles, expiry ranges, renewals in progress and failed reminders |
| Alert System | Expiring documents grouped by range, with owners and last alert |
| In Progress (later) | Open renewals |
| Completed (later) | Finished renewals and the old and new documents |
| Clients | Clients and their vehicles |
| Vehicles | Vehicle details, owners, documents and history |
| Renewal Reminders | Preview and send to up to 100 recipients at once |

### Business rules

- Expiry ranges use the agency's timezone: Expired and Today (0 days or less), 1–7, 8–15, 16–30.
- A vehicle has one or more owners, with exactly one primary contact.
- A registration number is unique within an agency, ignoring spaces and hyphens.
- Send only if the client has consented and has not opted out.
- Renewing creates a new document. The old one is marked `renewed`, never overwritten.
- SMS and WhatsApp use approved templates. Free text editing is for email only.
- Automatic reminders try WhatsApp, then SMS. A manual send uses only the chosen channel.

### Quality targets

- Lists are paginated; typical reads finish within 500 ms at MVP volume.
- Passwords are hashed with Argon2id; login is rate limited.
- Sessions use an HttpOnly, Secure cookie, with CSRF protection on changes.
- Daily database backups, with a restore test before launch.

### Not in the MVP

Billing, truck owner login, payments, government portal integration and file uploads (`file_url` stays optional).

## 3. Architecture

Node.js, TypeScript, Express, PostgreSQL, `pg` with plain SQL migrations (no Prisma), and Zod for validation. A separate worker process creates and sends reminders. Start with mock message providers.

Folders: `src/modules/<feature>` (routes, service, queries), `src/middleware`, `src/worker`, `src/providers`, `migrations`, `tests`.

## 4. Database migration

Save as `migrations/002_mvp.sql`. It is a draft I have not run, so test it on a copy first. Create the roles `app_api`, `app_auth` and `app_worker` beforehand, with no superuser or BYPASSRLS rights. Run migrations as a different, owner role.

```sql
BEGIN;
ALTER TYPE channel_type ADD VALUE IF NOT EXISTS 'email';
CREATE TYPE renewal_status AS ENUM ('in_progress','completed','cancelled');

ALTER TABLE users ADD CONSTRAINT uq_users_tenant_id UNIQUE (tenant_id, id);
ALTER TABLE clients ADD COLUMN company_name TEXT, ADD COLUMN email TEXT,
  ADD COLUMN is_active BOOLEAN NOT NULL DEFAULT true;
ALTER TABLE trucks ADD COLUMN vehicle_type TEXT,
  ADD COLUMN is_commercial BOOLEAN NOT NULL DEFAULT true;

CREATE TABLE vehicle_owners (
  tenant_id UUID NOT NULL,
  truck_id UUID NOT NULL,
  client_id UUID NOT NULL,
  is_primary BOOLEAN NOT NULL DEFAULT false,
  PRIMARY KEY (truck_id, client_id),
  FOREIGN KEY (tenant_id, truck_id) REFERENCES trucks(tenant_id, id),
  FOREIGN KEY (tenant_id, client_id) REFERENCES clients(tenant_id, id)
);
CREATE UNIQUE INDEX uq_primary_owner ON vehicle_owners (truck_id) WHERE is_primary;
CREATE INDEX idx_owner_client ON vehicle_owners (tenant_id, client_id);
INSERT INTO vehicle_owners SELECT tenant_id, id, client_id, true FROM trucks;
ALTER TABLE trucks DROP COLUMN client_id;

CREATE TABLE renewals (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL,
  truck_document_id UUID NOT NULL,
  new_document_id UUID,
  assigned_to UUID,
  status renewal_status NOT NULL DEFAULT 'in_progress',
  notes TEXT,
  started_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  completed_at TIMESTAMPTZ,
  FOREIGN KEY (tenant_id, truck_document_id) REFERENCES truck_documents(tenant_id, id),
  FOREIGN KEY (tenant_id, new_document_id) REFERENCES truck_documents(tenant_id, id),
  FOREIGN KEY (tenant_id, assigned_to) REFERENCES users(tenant_id, id)
);
CREATE UNIQUE INDEX uq_open_renewal ON renewals (truck_document_id)
  WHERE status = 'in_progress';

CREATE TABLE reminder_batches (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL REFERENCES tenants(id),
  created_by UUID NOT NULL,
  idempotency_key TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (tenant_id, id),
  UNIQUE (tenant_id, idempotency_key),
  FOREIGN KEY (tenant_id, created_by) REFERENCES users(tenant_id, id)
);

ALTER TABLE reminders
  DROP CONSTRAINT uq_reminders_truck_document_id_days_before,
  ALTER COLUMN days_before DROP NOT NULL,
  ADD COLUMN batch_id UUID,
  ADD COLUMN requested_channel channel_type,
  ADD COLUMN message TEXT,
  ADD COLUMN locked_at TIMESTAMPTZ,
  ADD FOREIGN KEY (tenant_id, batch_id) REFERENCES reminder_batches(tenant_id, id);
CREATE UNIQUE INDEX uq_auto_reminder
  ON reminders (truck_document_id, client_id, days_before)
  WHERE days_before IS NOT NULL;

CREATE FUNCTION check_doc_type_tenant() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM document_types WHERE id = NEW.document_type_id
      AND (tenant_id IS NULL OR tenant_id = NEW.tenant_id)) THEN
    RAISE EXCEPTION 'invalid document type';
  END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER trg_doc_type BEFORE INSERT OR UPDATE ON truck_documents
  FOR EACH ROW EXECUTE FUNCTION check_doc_type_tenant();

DO $$
DECLARE t TEXT;
BEGIN
  FOREACH t IN ARRAY ARRAY['users','clients','trucks','vehicle_owners',
    'truck_documents','renewals','reminder_rules','reminders','reminder_batches']
  LOOP
    EXECUTE format('ALTER TABLE %I ENABLE ROW LEVEL SECURITY', t);
    EXECUTE format('ALTER TABLE %I FORCE ROW LEVEL SECURITY', t);
    EXECUTE format('CREATE POLICY tenant_only ON %I USING
      (tenant_id = NULLIF(current_setting(''app.tenant_id'', true), '''')::uuid)', t);
    EXECUTE format('GRANT SELECT, INSERT, UPDATE, DELETE ON %I TO app_api', t);
  END LOOP;
END $$;

ALTER TABLE tenants ENABLE ROW LEVEL SECURITY;
ALTER TABLE tenants FORCE ROW LEVEL SECURITY;
CREATE POLICY own_tenant ON tenants
  USING (id = NULLIF(current_setting('app.tenant_id', true), '')::uuid);
ALTER TABLE document_types ENABLE ROW LEVEL SECURITY;
ALTER TABLE document_types FORCE ROW LEVEL SECURITY;
CREATE POLICY read_types ON document_types FOR SELECT USING (tenant_id IS NULL
  OR tenant_id = NULLIF(current_setting('app.tenant_id', true), '')::uuid);
CREATE POLICY own_types ON document_types
  USING (tenant_id = NULLIF(current_setting('app.tenant_id', true), '')::uuid);
GRANT SELECT, INSERT, UPDATE ON tenants, document_types TO app_api;

CREATE POLICY auth_users ON users FOR SELECT TO app_auth USING (true);
CREATE POLICY auth_tenants ON tenants FOR SELECT TO app_auth USING (true);
GRANT SELECT ON users, tenants TO app_auth;

CREATE POLICY worker_tenants ON tenants FOR SELECT TO app_worker USING (true);
CREATE POLICY worker_reminders ON reminders FOR SELECT TO app_worker USING (true);
GRANT SELECT ON tenants, clients, trucks, vehicle_owners, truck_documents,
  document_types, reminder_rules TO app_worker;
GRANT SELECT, INSERT, UPDATE ON reminders TO app_worker;
COMMIT;
```

Global document types (insurance, PUC, fitness, permit, road tax) must be seeded by the owner role. Because row-level security is forced, the seed script needs a role allowed to insert them.

In every request, open a transaction and run `SELECT set_config('app.tenant_id', $1, true)` using the tenant from the verified session. Never accept a tenant ID from the browser.

## 5. API specification

Base path `/api/v1`. All routes need login except register, login and webhooks.

- Success: `{ "data": ..., "meta": { "page": 1, "total": 40 } }`
- Error: `{ "error": { "code": "VALIDATION_ERROR", "message": "...", "fields": {} } }`
- Lists accept `page`, `limit` (max 100) and `q`.
- Status codes: 400 invalid, 401 not logged in, 403 not allowed, 404 not found (including another agency's record), 409 duplicate or conflict, 429 too many requests.

### Login and users

| Method and path | Purpose |
| --- | --- |
| `POST /auth/register` | Create agency and owner |
| `POST /auth/login`, `POST /auth/logout` | Start or end a session |
| `GET /auth/me` | Current user and agency |
| `GET, POST /users` | List or add staff (owner) |
| `PATCH /users/:id` | Change role or deactivate (owner) |

### Dashboard and alerts

| Method and path | Purpose |
| --- | --- |
| `GET /dashboard/summary` | All dashboard counts |
| `GET /alerts?bucket=expired,7,15,30` | Expiring documents for the board |
| `GET /documents/:id/alert-preview` | Owners, contacts and prefilled message |
| `POST /documents/:id/alerts` | Send one: `clientId`, `channel`, `message` (email only) |

### Clients and vehicles

| Method and path | Purpose |
| --- | --- |
| `GET, POST /clients` | List or create |
| `GET, PATCH, DELETE /clients/:id` | View with vehicles, edit, deactivate |
| `GET, POST /vehicles` | List or create with `owners` array |
| `GET, PATCH, DELETE /vehicles/:regNo` | View, edit, deactivate |
| `PUT /vehicles/:regNo/owners` | Replace owners; exactly one primary |

### Documents and renewals

| Method and path | Purpose |
| --- | --- |
| `GET, POST /document-types` | List or add custom type |
| `GET, POST /vehicles/:regNo/documents` | List or add |
| `GET /vehicles/:regNo/documents/:typeCode` | Current document and history |
| `PATCH /documents/:id` | Correct details |
| `POST /documents/:id/renewals` | Start renewal |
| `GET /renewals?status=in_progress` | In Progress page |
| `GET /renewals?status=completed` | Completed page |
| `POST /renewals/:id/complete` | New number, issue and expiry dates |
| `POST /renewals/:id/cancel` | Cancel |

Completing a renewal must happen in one transaction: create the new document, mark the old one renewed, close the renewal and cancel its scheduled reminders.

### Reminders

| Method and path | Purpose |
| --- | --- |
| `POST /reminders/bulk/preview` | Show who will receive and who is skipped, with reasons |
| `POST /reminders/bulk` | Queue up to 100; needs `Idempotency-Key` header; returns 202 |
| `GET /reminders/batches/:id` | Counts and each result |
| `GET /reminders` | History |
| `POST /reminders/:id/retry` | Retry a failed one as a new record |
| `GET, PUT /reminder-rules` | Days-before settings (owner changes) |
| `POST /webhooks/messaging/:provider` | Delivery status; verify the signature |

Bulk request body:

```json
{
  "channel": "whatsapp",
  "recipients": [
    { "documentId": "uuid", "clientId": "uuid" }
  ]
}
```

Example alert item:

```json
{
  "documentId": "uuid",
  "documentName": "Fitness",
  "vehicleNumber": "MH-14-GH-9012",
  "owners": [{ "clientId": "uuid", "name": "Rajeshwar Transport", "isPrimary": true }],
  "expiryDate": "2026-12-07",
  "daysLeft": -4,
  "lastAlert": { "channel": "sms", "sentAt": "2026-12-08T05:30:00Z" }
}
```

### Worker rules

- Create due automatic reminders for each active owner, skipping duplicates.
- Claim rows with `FOR UPDATE SKIP LOCKED` and set `locked_at` before sending.
- Check consent and document status again just before sending.
- If a claimed row is stuck, flag it for review instead of resending blindly.

## 6. SOP: building the backend

1. Commit the current code and create a development database.
2. Give your coding agent this document, exported as Markdown, plus the original schema.
3. Ask for one phase at a time. Run tests and commit after each.

| Phase | Build | Done when |
| --- | --- | --- |
| 1 | Setup, migrations, roles, seeds | Fresh database builds without errors |
| 2 | Login, users, tenant context | Wrong passwords and roles are rejected |
| 3 | Clients, vehicles, owners | A partnership vehicle works |
| 4 | Documents, alerts, dashboard | Range boundaries 0, 1, 7, 8, 15, 16, 30 pass |
| 5 | Renewals | Old and new history is correct |
| 6 | Single and bulk reminders with mocks | Repeat requests do not send twice |
| 7 | Connect frontend, then real providers | Pages work with real API data |

Prompt for each phase:

```
Read the PRD and schema. Build only Phase N. Add tests, including one
where agency A tries to access agency B's data. Run the tests, list the
changed files and stop. Ask me before changing the API or schema.
```

Before launch: have an experienced developer review login and tenant isolation, restore a backup, keep secrets out of Git, enable HTTPS and confirm SMS and WhatsApp template approvals.

## 7. SOP: daily use by an RTO agency

1. **Add records:** client and consent, then vehicle and owners, then documents. Check the expiry date against the original.
2. **Each morning:** open Alert System and handle Expired and Today first, then 1–7 days.
3. **Remind:** check the recipient and message, then send. For bulk sends, review the skipped list.
4. **Failed messages:** correct the contact detail and retry, or call the client.
5. **Renewal:** start it when the client agrees. Complete it only after receiving the new document.
6. **Opt-outs:** record them immediately.
7. **Staff leaving:** the owner deactivates their account the same day.
