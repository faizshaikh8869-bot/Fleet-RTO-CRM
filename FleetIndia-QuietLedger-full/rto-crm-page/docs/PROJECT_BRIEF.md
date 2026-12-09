# Antigravity Brief: Multi-Tenant RTO Agent CRM (Truck Document Tracker)

> **How to use this file**
> 1. Put this file in the repo root (e.g. `docs/PROJECT_BRIEF.md`) and also put `rto-crm-page.html` next to it as the **visual reference**.
> 2. Start every Antigravity session with: *"Read docs/PROJECT_BRIEF.md fully. Do ONLY the phase I name. Stop when its acceptance checks pass."*
> 3. Paste one phase at a time (Section 10). Free models lose track on big tasks, so keep each task small.

---

## 1. Rules for the AI agent (read first)

1. **Inspect before changing.** Read `prisma/schema.prisma`, `package.json`, the `app/` folder and existing components first. Summarise what you found in 10 lines before writing code.
2. **The Prisma schema is the source of truth.** Never invent a model or field. If this brief names a field that does not exist in the schema, show it as "Not provided" in the UI and tell me. Do not edit the schema without asking.
3. **Do not rebuild existing infrastructure** (Next.js setup, Prisma config, Supabase connection, health-check API, CI, `.gitignore`).
4. **One phase at a time.** Do not build the whole app in one change. Small commits.
5. **Never expose secrets** (`.env`, database URLs, service keys). Never log them.
6. **No fake integrations.** Do not pretend WhatsApp/SMS messages are sent. Do not fake file uploads. Mock data lives in its own folder and is clearly labelled.
7. **Keep TypeScript strict** and use Prisma-generated types. No `any`.
8. **Ask me** if something important is missing instead of guessing.

---

## 2. Product in one paragraph

A SaaS CRM for **RTO agents in India**. An agency manages its **clients**, each client's **trucks** (one client can own many trucks), and each truck's **documents** (RC, Insurance, Fitness, PUC, Permit, Road Tax). The app tracks **expiry dates**, shows what needs attention, and supports **reminders**. Clients do not log in; only the agency's staff use the app. Every agency is an isolated tenant.

## 3. Stack (already in the repo, do not replace)

Next.js 16 App Router · TypeScript · Bun · PostgreSQL on Supabase · Prisma 7 (URL configured in `prisma.config.ts`, separate runtime and migration URLs) · Tailwind CSS · shadcn/ui · Lucide icons · Zod · Vitest · GitHub Actions · Vercel. Planned: Supabase Auth and Supabase Storage.

## 4. Data hierarchy

```
Tenant (RTO agency)
  └─ Users (owner / admin / staff)
  └─ Clients
       └─ Trucks (vehicles)
            └─ Truck Documents   ← always belong to ONE truck, never to the client
  └─ Reminder rules → Reminders (linked to a document)
```

**Critical:** Truck 1's documents must never appear under Truck 2.

## 5. Data fields (metadata) to display

These come from the sample JSON. Map them to real Prisma field names after inspecting the schema.

### Agent / agency
`agentId`, `agencyName`, `ownerName`, `phone`, `email`, `primaryRTO`, `serviceArea`, `status`, `profileCompleteness`

### Agent documents (agency verification)
`documentType`, `documentName`, `documentNumber` (optional), `fileUrl` (nullable), `status`, `required` (optional flag)
Types: IDENTITY_PROOF, PAN_CARD, ADDRESS_PROOF, BUSINESS_PROOF, RTO_AUTHORIZATION, GST_REGISTRATION (optional)

### Client
`clientId`, `name`, `phone`, `email`, `city`, `address`, `pan`, `customerType` (individual / business), `notes`, `totalVehicles` (derive from relation, do not store)

### Vehicle (truck)
`vehicleId`, `registrationNumber`, `manufacturer`, `model`, `vehicleType` (e.g. heavy_goods_vehicle), `manufacturingYear`, `fuelType`, `grossVehicleWeight`, `status`, `imageUrl`
Wanted by the product but **not in the sample data** (show "Not provided" unless the schema has them): chassis number, engine number, registration date, RTO office, unladen weight.

### Vehicle document
`vehicleRegistrationNumber` (the owning truck), `documentType`, `documentNumber`, `expiryDate`, `status`
Wanted but not in sample data: issue date, issuing authority, file path, upload history.

### Enums
- Document types: RC, INSURANCE, FITNESS_CERTIFICATE, PUC, PERMIT, ROAD_TAX
- Statuses: valid, expiring_soon, expired, pending, under_review, missing, not_provided

### Dashboard statistics
Total clients, total trucks, multi-truck clients, documents expiring soon (sample values: 6 / 9 / 2 / 4)

## 6. Status rule

**Calculate status from `expiryDate`; do not trust a stored status.**
- `expiryDate < today` → **Expired** (red)
- `expiryDate` within 30 days → **Expiring soon** (amber)
- otherwise → **Valid** (green)

Put this in one pure function (e.g. `lib/documents/status.ts`) with Vitest tests for the boundaries (today, +30 days, +31 days, yesterday).

## 7. Page layout (from my wireframe)

Single CRM page, top to bottom:

1. **Top bar:** logo on the left; live **time/date** and **user name** (avatar, opens agent profile) on the right.
2. **Four summary cards in a row:** **Client** (featured client) · **Documents** (total + valid/expiring/expired) · **Total clients** (+ trucks, multi-truck count) · **Message prompt** (reminder text template with a Copy button).
3. **Main data panel** with tabs **Documents | Clients | Trucks**:
   - a filter row above the table (search, document type, status, vehicle)
   - Documents table columns: Document · Client name · Vehicle · Document no. · Issue date · Expiry date · Status
4. **Click a row → right-side drawer** with the full record:
   - Agent drawer: all agent fields, agency documents, statistics, relationships, allowed values
   - Client drawer: all client fields + that client's trucks as cards
   - Truck drawer: all vehicle fields, owner, and only that truck's documents
   - Document drawer: all document fields

Open `rto-crm-page.html` to see this working. **Match its layout and behaviour.**

## 8. Design system

- Light theme. Navy `#0f2447` (top bar), blue `#2257d6` (primary actions), page background `#f4f6f9`, cards white, borders `#e3e7ee`.
- Status colours used consistently everywhere: green valid, amber expiring, red expired, grey pending/other.
- Font: Inter (fallback system sans). Clear hierarchy: page title, section title semibold, muted supporting text.
- No heavy gradients, shadows or animation. Subtle hover and visible focus states.
- Responsive: cards 4 → 2 → 1 columns; tables scroll horizontally on small screens; drawer is full width on mobile.
- Every list needs **loading (skeleton), empty and error states**. Destructive actions need a confirmation dialog.
- Accessibility: real `<button>`s, labelled inputs, `aria-label` on icon buttons, Esc closes the drawer, rows reachable by keyboard.

### Suggested components (reusable, one file each)
`TopBar`, `StatCard`, `StatusBadge`, `DataTable`, `FilterBar`, `Drawer`, `ClientDetail`, `TruckCard`, `TruckDetail`, `DocumentTable`, `MessagePromptCard`, `EmptyState`, `ConfirmDialog`

## 9. Multi-tenant security (non-negotiable)

1. The database is shared. **Every tenant-owned query must filter by `tenantId`.**
2. **Never accept `tenantId` from the browser.** Read it from the authenticated user on the server.
3. Put tenant scoping in **one data-access layer** (e.g. `lib/data/*.ts` functions that take a `tenantId` from the session). Pages and actions call these functions, never raw Prisma.
4. Prisma uses a privileged connection, so **Supabase RLS does not protect those queries.** Enforce isolation in code.
5. When fetching by ID (client, truck, document), query with **both** `id` and `tenantId`; return 404 if not found.
6. Validate every input with **Zod** on the server.
7. Documents go in **Supabase Storage** (private bucket). Store only the file path and metadata in the DB. Serve files with short-lived signed URLs. Never expose raw storage URLs.
8. Write at least one test proving tenant A cannot read tenant B's client, truck or document.

## 10. Phased plan (give Antigravity ONE phase at a time)

**Phase 0: Inspect (no code changes)**
> Read the repo and `prisma/schema.prisma`. Report: which models are tenant, user, client, truck, document, reminder; which fields from Section 5 exist and which don't; any missing relations or indexes. Do not change files.

**Phase 1: Static UI with mock data**
> Build the single CRM page from Section 7 using `rto-crm-page.html` as the reference. Use Next.js App Router, Tailwind and shadcn/ui. Put mock data in `lib/mock/` and the types in `types/`. Add the status function from Section 6 with Vitest tests. No database yet.
> *Done when:* page renders; tabs, search and filters work; clicking rows opens the correct drawer; documents show only under their own truck; `bun run build` and tests pass.

**Phase 2: Real data, read only**
> Replace mock data with Prisma queries through a tenant-scoped data layer (Section 9). Use Server Components for reading data. Add loading, empty and error states.
> *Done when:* data comes from the DB; every query includes `tenantId`; the cross-tenant test passes.

**Phase 3: Auth and tenant context**
> Integrate Supabase Auth. Resolve the user and tenant on the server. Protect all routes.

**Phase 4: Client and truck CRUD**
> Add and edit client, add and edit truck, with Zod validation and Server Actions. Confirm before delete.

**Phase 5: Document upload and renewal**
> Supabase Storage upload (private bucket, signed URLs), document form (type, number, issue date, expiry date, issuing authority), renew/replace while keeping history if the schema supports it.

**Phase 6: Reminders**
> Reminder rules (30 days, 7 days, on expiry), scheduled reminder records, status and failed tracking. Show real status only. Do not claim messages were sent until a real WhatsApp/SMS provider is connected.

**Phase 7: Team and settings**
> Team users with owner/admin/staff roles, workspace profile, document type master records.

## 11. Definition of done for every phase

- `bun run build`, type-check, lint and Vitest all pass
- No secrets committed; no schema changes unless approved
- No cross-tenant access possible
- Short summary of what changed and what is next
