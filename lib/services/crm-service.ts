Now I have all the data needed. Let me write the comprehensive report in parts.

---

# Part 1 of 4: STACK, FILE TREE, ROUTES

## 1. STACK

**Framework & Versions**
- Next.js 16.5.1 (App Router, React 19.3.1)
- TypeScript 5 (strict mode, bundler module resolution)
- Tailwind CSS 4.3.3 via `@tailwindcss/turbopack`
- Bun 1.4.5 as package manager

**Styling**
- Tailwind CSS 4 with CSS variables design tokens (Quiet Ledger system)
- No component library; custom components using Material Symbols icons
- Fonts: Helvetica Neue stack (sans), JetBrains Mono (mono) — loaded via Google Fonts in `layout.tsx:18-25`

**State Management & Data Fetching**
- React `useState` / `useMemo` / `useEffect` only (no Redux, Zustand, TanStack Query)
- Server Components fetch via `lib/services/crm-service.ts` which calls Next.js route proxies (`/api/...`) that proxy to Express backend (`BACKEND_URL` = `http://localhost:3001`)
- Client Components use the same service functions (they run in browser and call the same `/api/...` routes)

**package.json dependencies**
```json
{
  "dependencies": {
    "next": "16.5.1",
    "react": "19.3.1",
    "react-dom": "19.3.1"
  },
  "devDependencies": {
    "@tailwindcss/turbopack": "4.3.3",
    "@types/node": "^20",
    "@types/react": "^19",
    "@types/react-dom": "^19",
    "eslint": "^10",
    "eslint-config-next": "16.5.1",
    "tailwindcss": "4.3.3",
    "typescript": "^5"
  }
}
```

**next.config.ts**
```ts
const nextConfig: NextConfig = {
  turbopack: {
    rules: {
      "*.css": { loaders: ["@tailwindcss/turbopack"], as: "*.css" }
    }
  }
};
```

**Tailwind / Global CSS** — `app/globals.css` defines the full Quiet Ledger design system:
- CSS variables for colors (`--background`, `--surface`, `--foreground`, `--accent`/`--primary` blues, `--danger`, `--warning`, `--success`, `--sky`, `--highlight`, `--ai`)
- Dark mode via `.dark` class (opt-in via ThemeToggle, not OS preference)
- Radius tokens: `--radius-md: 8px`, `--radius-xl: 14px`, `--radius-pill: 9999px`
- Type scale: `--text-display-md: 28px`, `--text-headline-lg: 24px`, `--text-body-md: 13.5px`, `--text-label-sm: 11px`, etc.
- Card classes: `.crm-card`, `.alert-card` (1px hairline border, 14px radius, no shadow)
- Motion tokens: `--motion-fast: 120ms`, `--motion-med: 180ms`, `--motion-slow: 280ms`
- Indian number plate colors: `--plate-commercial: #f5c518`, `--plate-private: #ffffff`

---

## 2. FILE TREE

```
app/
├── layout.tsx                    # Root layout, fonts, metadata
├── page.tsx                      # Redirects to /dashboard
├── globals.css                   # Tailwind + Quiet Ledger tokens (414 lines)
├── dashboard/page.tsx            # Dashboard (Server Component)
├── alerts/page.tsx               # Document Alerts page (Server Component)
├── renewal-reminders/page.tsx    # Renewal Reminders page (Server Component)
├── upcoming-renewals/page.tsx    # Upcoming Renewals / Alert System page (Server Component)
├── clients/
│   ├── page.tsx                  # Clients directory (Server Component)
│   ├── new/page.tsx              # Add Client form (Client Component)
│   ├── [id]/page.tsx             # Client detail (Server Component)
│   └── [id]/documents/page.tsx   # Document detail via client (Server Component)
├── vehicles/
│   ├── page.tsx                  # Vehicles directory (Server Component)
│   └── [id]/page.tsx             # Vehicle profile (Server Component)
├── documents/[id]/page.tsx       # Document detail + renewal (Server Component)
├── login/page.tsx                # Login (Client Component → AuthView)
├── signup/page.tsx               # Signup (Client Component → AuthView)
└── api/                          # Next.js route proxies to Express backend
    ├── auth/(login|logout|me|register)/route.ts
    ├── clients/route.ts, [id]/route.ts
    ├── vehicles/route.ts, [regNo]/route.ts, [regNo]/documents/...
    ├── documents/[id]/route.ts, [id]/alerts/route.ts, [id]/renewals/route.ts
    ├── alerts/route.ts
    ├── reminders/route.ts, [id]/retry/route.ts, batches/[id]/route.ts, bulk/route.ts
    ├── renewals/route.ts
    ├── dashboard/summary/route.ts
    ├── document-types/route.ts
    ├── reminder-rules/route.ts
    └── webhooks/messaging/[provider]/route.ts

components/
├── layout/
│   ├── AppShell.tsx              # Shell with sidebar, topbar, settings modal (196 lines)
│   ├── Sidebar.tsx               # Navigation rail (218 lines)
│   └── TopBar.tsx                # Header with search, notifications, profile (363 lines)
├── dashboard/
│   └── DashboardView.tsx         # Dashboard UI (477 lines)
├── alerts/
│   ├── AlertsView.tsx            # Alert board (4-column Kanban) (291 lines)
│   ├── AlertCard.tsx             # Individual alert card (127 lines)
│   ├── SendAlertDialog.tsx       # Send alert modal with 3 channels (457 lines)
│   └── NumberPlate.tsx           # Indian number plate display
├── renewals/
│   ├── RenewalRemindersView.tsx  # Bulk reminder queue + send (764 lines)
│   ├── UpcomingRenewalsView.tsx  # Alert System board + workflow stages (353 lines)
│   ├── AlertCard.tsx             # Shared with alerts/ (different bucket logic)
│   └── SendAlertDialog.tsx       # Simpler send dialog (377 lines)
├── clients/
│   ├── ClientsDirectoryView.tsx  # Client cards + filters + add vehicle modal (389 lines)
│   ├── ClientDetailView.tsx      # Client profile + vehicles + docs table (506 lines)
│   └── AddClientFormView.tsx     # 3-step onboarding form (643 lines)
├── vehicles/
│   ├── VehiclesDirectoryView.tsx # Vehicle table + filters + add modal (415 lines)
│   └── VehicleProfileView.tsx    # Vehicle hero + specs + docs + activity (624 lines)
├── documents/
│   └── DocumentDetailView.tsx    # Document metadata + renewal + reminder log (561 lines)
├── auth/
│   └── AuthView.tsx              # Login/Signup/OPT tabs (611 lines)
├── ui/
│   ├── KpiCard.tsx               # KPI card component
│   ├── Modal.tsx                 # Portal modal
│   ├── ThemeToggle.tsx           # Dark/light toggle
│   ├── Icon.tsx                  # Material Symbols wrapper
│   └── quiet-ledger.tsx          # StatusDot, Tag components
└── alerts/
    └── NumberPlate.tsx           # Number plate display

lib/
├── types.ts                      # All domain types (203 lines)
├── mock-data.ts                  # Mock data + types (1100 lines)
├── services/
│   ├── crm-service.ts            # All data fetching functions (303 lines)
│   └── alert-dispatch.ts         # Server-side alert dispatch (58 lines)
├── api/
│   └── proxy.ts                  # NextRequest → Express proxy (67 lines)
└── utils/
    ├── alert-date.ts             # Kolkata TZ date diff, formatting (131 lines)
    ├── alert-channel.ts          # Channel enable/disable logic (31 lines)
    └── status.ts                 # Document status badge (41 lines)
```

---

## 3. ROUTES

| Route | File | Shows | Data Source | Domain |
|-------|------|-------|-------------|--------|
| `/` | `app/page.tsx` | Redirect to `/dashboard` | — | — |
| `/dashboard` | `app/dashboard/page.tsx` | KPIs, compliance bars, RTO calendar, vehicle document ledger | `getDashboardData()` | Dashboard |
| `/alerts` | `app/alerts/page.tsx` | 4-column Kanban (Expired, 7d, 15d, 30d) + Send Alert dialog | `getDocumentAlerts()` | **Alerts** |
| `/upcoming-renewals` | `app/upcoming-renewals/page.tsx` | 4-column Expiry board + Workflow stages (Not started → Completed) | `getDocumentAlerts()` | **Alerts** (misnamed — shows alerts, not renewals) |
| `/renewal-reminders` | `app/renewal-reminders/page.tsx` | Bulk reminder queue table + template editor + Send modal | `getReminderQueue()` | **Reminders** |
| `/clients` | `app/clients/page.tsx` | Client cards grid, search, type/fleet filters, add vehicle modal | `getClients()` | Clients |
| `/clients/new` | `app/clients/new/page.tsx` | 3-step onboarding: upload docs → client details → vehicle details | `createClient()` | Clients |
| `/clients/[id]` | `app/clients/[id]/page.tsx` | Client profile, contact, fleet KPIs, per-vehicle docs table | `getClientById()`, `getClients()` | Clients |
| `/clients/[id]/documents` | `app/clients/[id]/documents/page.tsx` | First vehicle's first document detail | `getClientById()`, `getAllDocumentsFlat()` | Documents |
| `/vehicles` | `app/vehicles/page.tsx` | Vehicle table, search, status/type filters, add vehicle modal | `getVehicles()`, `getClients()` | Vehicles |
| `/vehicles/[id]` | `app/vehicles/[id]/page.tsx` | Vehicle hero, specs, docs grid, activity log, add doc modal | `getVehicleByReg()`, `getVehicles()` | Vehicles |
| `/documents/[id]` | `app/documents/[id]/page.tsx` | Document metadata, preview, renewal form, reminder log | `getDocumentById()`, `getAllDocumentsFlat()` | Documents |
| `/login` | `app/login/page.tsx` | Email/password + OTP sign in | — (mock) | Auth |
| `/signup` | `app/signup/page.tsx` | Agency registration form | — (mock) | Auth |

### Renewal-Related UI Elements to Remove/Replace

| Location | Element | Description |
|----------|---------|-------------|
| `Sidebar.tsx:20-24` | Nav item "Alert System" → `/upcoming-renewals` | Label says "Alert System" but icon is `notifications_active` |
| `Sidebar.tsx:40-45` | Nav item "Renewal Reminder" → `/renewal-reminders` | Badge shows `reminderCount=18`, icon `notification_important` |
| `TopBar.tsx:230-243` | Notification bell linking to `/renewal-reminders` | Hardcoded "3 urgent renewals" |
| `UpcomingRenewalsView.tsx:22-42` | `EXPIRY_COLUMNS`: "Expired & Today", "Expiring in 1–7 Days", "Expiring in 8–30 Days", "Over 30 Days" | Kanban columns for expiry |
| `UpcomingRenewalsView.tsx:44-69` | `WORKFLOW_COLUMNS`: "Not started", "On Progress", "On Review", "Completed" | **Renewal workflow stages** — not alert-related |
| `UpcomingRenewalsView.tsx:292-342` | "Renewal Workflow Stages" section | Groups alerts by `workflowStage` field |
| `RenewalRemindersView.tsx:16-25` | `TEMPLATE_PRESETS`: "Urgent Expiry Alert", "Polite 7-Day Renewal Reminder", "Overdue Compliance Notice" | Template labels say "Renewal" |
| `RenewalRemindersView.tsx:246-275` | KPI cards: "Overdue / Expired", "Expiring Tomorrow", "Due Within 7 Days", "Alerts Sent Today" | Mix of expiry + sent counts |
| `RenewalRemindersView.tsx:414-420` | Bucket filter tabs: "All Due", "Expired", "1 Day", "7 Days", "30 Days" | Expiry buckets |
| `RenewalRemindersView.tsx:600-616` | Row actions: "Send Alert" + "Renew" button | **"Renew" links to `/documents/[id]`** — renewal flow |
| `DashboardView.tsx:186-192` | Link "Open Alert System →" to `/upcoming-renewals` | |
| `DashboardView.tsx:377-382` | Link "Send Alerts in Alert System →" to `/upcoming-renewals` | |
| `DashboardView.tsx:117-168` | KPI cards: "Expiring Within 30d", "Expired Documents", "Alerts Sent Today" | |
| `ClientDetailView.tsx:232-247` | KPI cards: "Expiring Soon", "Expired" | |
| `ClientDetailView.tsx:352-417` | Documents table: "View / Renew" links to `/documents/[id]` | |
| `VehicleProfileView.tsx:110-119` | "Renew Next Due" button → `/documents/[id]` | |
| `VehicleProfileView.tsx:350-410` | Documents modal: "Renew Document" button | |
| `DocumentDetailView.tsx:311-452` | Entire "Renewal System" section with stage select, new dates, fee, payment | **Full renewal workflow** |
| `DocumentDetailView.tsx:455-502` | "Client Reminder" section with WhatsApp/SMS buttons | |
| `mock-data.ts:715-900` | `MOCK_RENEWAL_CARDS`: 9 cards with `workflowStage`, `workflowSubtitle`, `bucket` ("1day", "7day", "10day", "30day") | |
| `mock-data.ts:120-147` | `Vehicle.activityLog` includes "Fitness Certificate Renewed" | |
| `types.ts:125-145` | `RenewalKanbanCard` type with `workflowStage`, `workflowSubtitle`, `bucket` | |
| `crm-service.ts:182-204` | `getRenewalBoardCards()` fetches `/api/renewals?status=in_progress` | Backend endpoint for renewals |

---

# Part 2 of 4: NAVIGATION, ALERT SCREEN, REMINDER FLOW

## 4. NAVIGATION AND LAYOUT

**Root Layout** (`app/layout.tsx:10-31`):
```tsx
export default function RootLayout({ children }) {
  return (
    <html lang="en" className="h-full antialiased">
      <head>
        <link href="https://fonts.googleapis.com/css2?family=JetBrains+Mono:wght@400;500;600&display=swap" rel="stylesheet" />
        <link href="https://fonts.googleapis.com/css2?family=Material+Symbols+Outlined:wght,FILL@100..700,0..1&display=block" rel="stylesheet" />
      </head>
      <body className="min-h-full bg-[var(--background)] text-[var(--foreground)] font-sans antialiased">
        {children}
      </body>
    </html>
  );
}
```
No auth guard at layout level — pages are public.

**AppShell** (`components/layout/AppShell.tsx:17-62`):
- Client component wrapping all pages
- State: `sidebarOpen`, `settingsOpen`, agency settings form (name, RTO code, reminder rules checkboxes 30/7/1 day, SMS fallback)
- Renders `Sidebar`, `TopBar`, main content area (max-w-[1440px], centered)
- Settings modal with form validation

**Sidebar** (`components/layout/Sidebar.tsx:14-46`):
```tsx
const NAV_ITEMS = [
  { href: "/dashboard", label: "Dashboard", icon: "dashboard" },
  { href: "/upcoming-renewals", label: "Alert System", icon: "notifications_active" },
  { href: "/alerts", label: "Document Alerts", icon: "campaign" },
  { href: "/clients", label: "Clients", icon: "groups" },
  { href: "/vehicles", label: "Vehicles", icon: "directions_bus" },
  { href: "/renewal-reminders", label: "Renewal Reminder", icon: "notification_important", hasBadge: true },
];
```
- Fixed 260px rail, collapsible on mobile (< 1024px) with backdrop scrim
- Bottom: tenant info, user avatar, Settings/Logout buttons
- Active item: `bg-[var(--accent-subtle)] text-[var(--accent)] font-semibold`

**TopBar** (`components/layout/TopBar.tsx`):
- Sticky header, breadcrumbs (auto from tenant + page title)
- Global search (desktop: 288px input with quick-results dropdown; mobile: collapsible bar)
- Search indexes `MOCK_CLIENTS` by name, code, phone, vehicle reg, model, document type/number
- Notification bell → `/renewal-reminders` (hardcoded 3 unread)
- Profile dropdown: user info, Agency Settings, Sign Out → `/login`

**Mobile Behavior (< 640px / lg:hidden)**:
- Sidebar hidden by default, opens via hamburger menu (TopBar) with backdrop
- Search collapses into toggle button, expands full-width bar
- Breadcrumbs hidden (`hidden sm:flex`)
- User name hidden in profile button (`hidden sm:inline`)
- Settings/Logout in sidebar bottom row only

---

## 5. ALERT SCREEN (Most Important)

**Page**: `app/alerts/page.tsx` → `AlertsView` (`components/alerts/AlertsView.tsx`)

**Data**: `getDocumentAlerts()` returns `DocumentAlert[]` from mock data (7 alerts)

**Columns** (`BOARD_COLUMNS`, lines 15-20):
| Key | Title | Tone | Color | Tint |
|-----|-------|------|-------|------|
| `expired` | Expired & Today | danger | #C01F2F | #FDECEE |
| `7day` | Within 7 days | warning | #B54708 | #FFF1E6 |
| `15day` | Within 15 days | neutral | #855D00 | #FFF7D6 |
| `30day` | Within 30 days | neutral | #2456E6 | #EAF0FF |

**Bucket logic** (`getBucketKey`, lines 24-29):
```ts
if (diffDays <= 0) return "expired";
if (diffDays <= 7) return "7day";
if (diffDays <= 15) return "15day";
return "30day";
```

**Desktop Board** (lines 153-170): `xl:grid-cols-4` columns, each with header (dot + title + count), scrollable list of `AlertCard`

**Mobile Board** (lines 217-290): Tab bar (4 tabs) + single active column view

**Summary Bar** (lines 90-98): Shows total count + 4 inline summary items with colored dots

**AlertCard** (`components/alerts/AlertCard.tsx`):
- Top: document name (h3) + days badge (large number + label) colored by bucket
- Middle: NumberPlate (yellow/white), client name, expiry date line
- Footer: "Last alert: WhatsApp · 09 Dec 2026" (if within 30 days) + **"Send alert"** primary button
- Clicking "Send alert" opens `SendAlertDialog`

**SendAlertDialog** (`components/alerts/SendAlertDialog.tsx:71-434`):
- Portal modal, focus trap, ESC close, restores focus
- Header: document name, client, expiry date + status badge
- Body: 6 detail boxes (Vehicle number, Vehicle type, Policy number, Mobile, Email, **editable message textarea**)
- Footer: 3 channel buttons (SMS, WhatsApp, Email) with states:
  - Unavailable (no contact): gray, disabled, shows reason
  - Idle: white border, blue text
  - Sending: blue bg, spinner
  - Sent: green bg, checkmark
  - Failed: red bg, error banner with retry
- `handleChannelSend` calls `sendAlert(alert.id, channel, message)` → POST `/api/documents/[id]/alerts`
- On success: `onSent(alertId, channel, sentAt)` updates parent's `lastAlert`

**Empty State**: "No alerts" centered in column
**Loading State**: None (Server Component fetches before render)

---

## 6. REMINDER FLOW

### Page: `/renewal-reminders` → `RenewalRemindersView` (`components/renewals/RenewalRemindersView.tsx:47-764`)

**Data**: `getReminderQueue()` → `ReminderQueueItem[]` (5 mock items)

**State**:
- `queue`, `selectedIds` (multi-select), `bucketFilter`, `docTypeFilter`, `search`
- `channel` (sms/whatsapp/email), `promptKey` (urgent/polite/overdue/custom), `promptText`
- `sentTodayCount` (mock 14), `bannerText` (toast)
- Confirmation modal: `confirmTargetIds`, `modalChannel`, `isSending`

**Header** (lines 186-215): Title + "Send Alert (N Selected)" primary button

**KPI Cards** (lines 242-276): Hardcoded values — "Overdue / Expired: 18", "Expiring Tomorrow: 4", "Due Within 7 Days: 9", "Alerts Sent Today: 14"

**Message Controls** (lines 279-400):
- Channel selector (radio group: SMS/WhatsApp/Email)
- Preset template dropdown (4 options)
- Placeholder chips: `{{user_name}}`, `{{vehicle_number}}`, `{{vehicle_name}}`, `{{document_name}}`, `{{expiry_date}}`
- Editable textarea with live preview for sampled recipient

**Recipient Table** (lines 498-634):
- Columns: Checkbox, Vehicle Number & Name (link), Vehicle Document (link), Recipient (link), Expiry Date, Status (StatusDot), Actions
- Actions per row: "Send Alert" / "Sent ✓" button + "Renew" link → `/documents/[docId]`
- Bulk select all/unselect all filtered
- Pagination UI present but disabled (Previous/Next buttons)

**Confirmation Modal** (lines 637-761):
- Shows final interpolated message (or template if multi)
- Channel selector (3 buttons)
- Cancel / "Confirm & Send (N)" button
- `handleConfirmSend` calls `sendBulkReminders({ ids, channel, messageTemplate })` → POST `/api/reminders/bulk`
- On success: updates queue item `status: "sent"`, increments `sentTodayCount`, shows success banner

### SendAlertDialog (Renewals version) — `components/renewals/SendAlertDialog.tsx`

Simpler than Alerts version:
- No editable message (uses `buildAlertMessagePreview`)
- No focus trap portal (renders inline in `UpcomingRenewalsView`)
- Channel buttons show "Sending...", "SMS Sent", "Retry SMS", error banner
- `getDisabledReason` checks `alert.mobile` / `alert.email`

### `lib/services/alert-dispatch.ts` (Server-only)

```ts
export async function dispatchAlert(alertId, channel, customMessage?) {
  const res = await fetch(`/api/documents/${alertId}/alerts`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ channel, message: customMessage }),
  });
  // error handling → AlertDispatchError
  return { message, sentAt };
}
```
- Templates per channel (identical strings for sms/whatsapp/email)
- Calls Next.js route proxy which forwards to Express backend

**What's Real vs Mocked**:
- **Real**: API call structure, channel enable logic, message interpolation, multi-select, confirmation modal, toast banner
- **Mocked**: `sentTodayCount` (hardcoded 14), KPI values, `sendBulkReminders` returns `{ ok: true, count }` without actual delivery, no delivery status tracking, no skipped-recipients list, no retry logic beyond UI

---

# Part 3 of 4: DASHBOARD, CLIENTS, VEHICLES, DOCUMENTS, DATA LAYER

## 7. KEY PAGES

### Dashboard (`DashboardView.tsx:64-476`)

**Data**: `getDashboardData()` returns:
```ts
{
  services: [],
  workingDays: RtoWorkingDay[],
  visits: [],
  ledger: [],
  summary: {
    totalClients, totalVehicles, totalActiveDocuments,
    renewalsInProgress, failedReminders, expiry
  }
}
```
Only `workingDays` used in UI.

**Sections**:
1. Header + quick actions (Alert System, Renewal Reminders, Add Client)
2. 4 KPI cards: Registered Vehicles (8), Expiring Within 30d (18), Expired Documents (3), Alerts Sent Today (14)
3. Left (7/12): Document Compliance by Type — 5 hardcoded categories with progress bars (Fitness 94%, Insurance 96%, Permits 95%, Road Tax 98%, PUC 92%) + Overall 95.1%
4. Right (5/12): RTO Working Days calendar (Mon-Sun, today highlighted, 2nd Sat closed) + Priority Vehicle Documents (top 3 from `MOCK_DOCUMENT_ALERTS`)
5. Full-width table: Vehicle Documents & Expiry Ledger (Vehicle Number, Vehicle Name, Document, Owner, Expiry, Status, Action→View)

### Clients Directory (`ClientsDirectoryView.tsx:15-388`)

**Data**: `getClients()` → `Client[]` (4 mock clients)

**Features**:
- Search (name, code, phone)
- Filters: Type (Individual/Business), Fleet (1 Vehicle / 2+ Vehicles)
- Client cards grid (1/2/3 cols): code, name, type+city, Active badge, phone, email, vehicle count + doc count, "Open Details" link
- "Add Vehicle" modal (registration, owner select, model, class)
- "Add Client" link → `/clients/new`

### Client Detail (`ClientDetailView.tsx:16-505`)

**Data**: `getClientById(id)` + `getClients()` for switcher

**Sections**:
1. Header: code badge, name, type badge, vehicle count badge, client switcher dropdown, Add Vehicle button
2. Left (2/3): Contact card (phone, email, address, notes, onboarded date)
3. Right (1/3): 4 KPI cards (Total Vehicles, Total Documents, Expiring Soon, Expired)
4. Vehicle selector tabs (reg number + doc count + model)
5. Selected vehicle: banner with reg, model, urgency badge, "Open Vehicle & Docs" link
6. Documents table for selected vehicle: Type, Vehicle, Doc No, Expiry, Status badge, Action→View/Renew
7. Add Vehicle modal

### Add Client (`AddClientFormView.tsx:26-642`)

**3-Step Form**:
1. **Upload Particular Documents**: Drag-drop zone + dynamic rows (type select, doc number, issue date, file attach). Pre-filled with RC + Insurance.
2. **Client Details** (7/12): Name, Type, Phone, Email, Address, Notes
3. **Vehicle Details** (5/12): Reg number, RTO, Model, Class, Year, Chassis, Engine, GVW, Fuel
- Submit → `createClient({ name, type, phone, email, address, notes, documents })`

### Vehicles Directory (`VehiclesDirectoryView.tsx:15-414`)

**Data**: `getVehicles()` + `getClients()`

**Features**:
- Search (reg, owner, model)
- Filters: Status (Expired/Expiring Soon/Compliant), Owner Type
- Table: Vehicle (reg + model+class), Owner (link), Docs count, Next Expiry (type + date), Status badge, Action→Open Docs
- Add Vehicle modal (reg, owner select, model, class) — creates local state only

### Vehicle Profile (`VehicleProfileView.tsx:16-623`)

**Data**: `getVehicleByReg(reg)` + `getVehicles()` for switcher

**Sections**:
1. Header: reg badge, model, urgency badge, vehicle switcher, "Renew Next Due" link
2. Left (5/12): Photo placeholder + verified badge
3. Right (7/12): Owner link card + 6 spec cards (Chassis, Engine, Class, GVW, RTO, Fuel)
4. Left (8/12): Documents grid (cards with type, docNo, expiry badge, click→modal)
5. Right (4/12): Activity Log (hardcoded + `vehicle.activityLog`)
6. Document Detail Modal (preview, metadata, Remove/Renew buttons)
7. Add Document Modal (type, docNo, issue/expiry dates)

### Document Detail (`DocumentDetailView.tsx:19-560`)

**Data**: `getDocumentById(id)` + `getAllDocumentsFlat()` for switcher

**Left (7/12)**:
- Vehicle + Client link cards
- Document Details grid: Doc No, Authority, Issue Date, Expiry Date (red)
- Certificate Preview: file name, size, verified by, Replace File upload, Preview PDF modal

**Right (5/12)**:
- **Renewal System** (full form): Stage select (Pending/Submitted/Renewed), New Issue Date, New Expiry Date, New Cert No, Fee, Payment Status → `renewDocument()` POST `/api/documents/[id]/renewals`
- **Client Reminder**: Template preview + WhatsApp/SMS buttons (mock `handleSendReminder` updates log only)

---

## 8. DATA LAYER

### Types (`lib/types.ts`)

Key interfaces:
```ts
interface ClientDocument { id, type, docNo, issueDate, expiryDate, daysLeft, status, authority, validityPeriod, notes?, fileUrl?, fileName?, fileSize?, verifiedBy? }
interface Vehicle { id, clientId, clientName, clientType, clientPhone, clientAddress, registrationNo, registrationNorm, makeModel, shortModel, year, vehicleClass, chassisNo, engineNo, gvw, registeringRto, fuelEmission, isActive, docs: ClientDocument[], activityLog? }
interface Client { id, code, name, type, city, phone, email?, address, notes?, consentGiven, onboardedAt, isActive, vehicles: Vehicle[] }
interface DocumentAlert { id, documentName, documentNumber?, clientName, vehicleNumber, vehicleType, isCommercial, expiryDate, mobile?, email?, lastAlert?: {channel, sentAt}, workflowStage?, workflowSubtitle? }
interface ReminderQueueItem { id, docId, docType, docNo, vehicleReg, vehicleModel, clientId, clientName, clientPhone, expiryDate, daysLeft, bucket, urgencyLabel, status }
type AlertChannel = "sms" | "whatsapp" | "email"
type WorkflowStage = "Not started" | "On Progress" | "On Review" | "Completed"
```

### Mock Data (`lib/mock-data.ts`)

**3 Sample Clients** (of 4):

```ts
// CL-1001: Amit More (Individual, 2 vehicles)
{
  id: "CL-1001", code: "CL-1001", name: "Amit More", type: "Individual",
  phone: "+91 98230 11452", email: "amit.more@gmail.com",
  vehicles: [
    { registrationNo: "MH-12-AB-1234", docs: [
      { id: "PUC-MH12-99210", type: "PUC Certificate", expiryDate: "2026-12-08", daysLeft: 1 },
      { id: "ICICI-CV-448120", type: "Insurance", expiryDate: "2026-12-11", daysLeft: 4 },
      { id: "FC-MH12-2025-881", type: "Fitness Certificate", expiryDate: "2027-02-18", daysLeft: 73 },
      { id: "MH12AB1234-RC", type: "Registration Certificate (RC)", expiryDate: "2031-08-14", daysLeft: 1711 }
    ]},
    { registrationNo: "MH-12-CD-5678", docs: [...] }
  ]
}

// CL-1002: Rajeshwar Transport (Business, 4 vehicles)
{
  id: "CL-1002", name: "Rajeshwar Transport", type: "Business",
  vehicles: [
    { registrationNo: "MH-14-GH-9012", docs: [
      { id: "FC-MH14-10982", type: "Fitness Certificate", expiryDate: "2026-12-04", daysLeft: -3 },
      { id: "GCP-MH14-5521", type: "Goods Carriage Permit", expiryDate: "2026-12-08", daysLeft: 1 },
      ...
    ]},
    ...
  ]
}

// CL-1003: Sandeep Kulkarni (Individual, 1 vehicle)
{
  id: "CL-1003", name: "Sandeep Kulkarni", type: "Individual",
  vehicles: [
    { registrationNo: "MH-04-JK-4421", docs: [
      { id: "GCP-MH04-7712", type: "Goods Carriage Permit", expiryDate: "2026-12-14", daysLeft: 7 },
      ...
    ]}
  ]
}
```

**DocumentAlerts** (7 items): expired (-3d), today (0d), 5d (no email), 8d, 14d, 46d (private), 18d (email only)

### CRM Service Functions (`lib/services/crm-service.ts`)

| Function | Return Type | Backend Endpoint (PRD) | Notes |
|----------|-------------|------------------------|-------|
| `getSessionContext()` | `{tenant, user}` | `GET /api/auth/me` | Returns tenant_id from session |
| `getDashboardData()` | DashboardSummary | `GET /api/dashboard/summary` | Maps `total_clients` → `totalClients` (snake→camel) |
| `getClients()` | `Client[]` | `GET /api/clients` | Maps `company_name` → `type: "Business"` |
| `getClientById(id)` | `Client \| undefined` | `GET /api/clients/:id` | |
| `createClient(payload)` | `{ok, id, payload}` | `POST /api/clients` | |
| `getVehicles()` | `Vehicle[]` | `GET /api/vehicles` (via clients) | Flattens client vehicles |
| `getVehicleByReg(reg)` | `Vehicle \| undefined` | `GET /api/vehicles/:reg` | |
| `getDocumentById(docId)` | `{doc, vehicle, client} \| null` | `GET /api/documents/:id` (via clients) | Client-side search |
| `getAllDocumentsFlat()` | `{doc, vehicle, client}[]` | (client-side) | |
| `getRenewalBoardCards()` | `RenewalKanbanCard[]` | `GET /api/renewals?status=in_progress` | **Renewal endpoint** |
| `getDocumentAlerts()` | `DocumentAlert[]` | `GET /api/alerts` | Groups by bucket (expired/7/15/30) |
| `sendAlert(alertId, channel, message?)` | `void` | `POST /api/documents/:id/alerts` | |
| `getReminderQueue()` | `ReminderQueueItem[]` | `GET /api/reminders` | Maps `truck_document_id` → `docId` |
| `sendBulkReminders({ids, channel, messageTemplate})` | `{ok, count}` | `POST /api/reminders/bulk` | |
| `renewDocument(payload)` | `{ok, ...data}` | `POST /api/documents/:id/renewals` | **Renewal endpoint** |

### Field Mapping Mismatches (Frontend ↔ Backend)

| Frontend | Backend (snake_case) | Note |
|----------|---------------------|------|
| `totalClients` | `total_clients` | Dashboard |
| `totalVehicles` | `total_vehicles` | Dashboard |
| `totalActiveDocuments` | `total_active_documents` | Dashboard |
| `renewalsInProgress` | `renewals_in_progress` | Dashboard |
| `failedReminders` | `failed_reminders` | Dashboard |
| `clientName` | `name` | Client |
| `companyName` | `company_name` | Client → type derivation |
| `registrationNo` | `registration_no` | Vehicle |
| `registrationNorm` | `registration_norm` | Vehicle |
| `makeModel` | `make` + `model` | Vehicle |
| `daysLeft` | `days_left` | Document |
| `issueDate` | `issue_date` | Document |
| `expiryDate` | `expiry_date` | Document |
| `documentNumber` | `document_no` | Document/Alert |
| `vehicleNumber` | `registration_no` | Alert |
| `clientName` | `client_name` | Alert |
| `lastAlert.channel` | `lastAlert.channel` | Alert (camelCase OK) |
| `lastAlert.sentAt` | `lastAlert.sentAt` | Alert (camelCase OK) |
| `workflowStage` | `workflowStage` | Alert (camelCase OK) |
| `bucket` values | `expired`/`1day`/`7day`/`10day`/`30day` | Frontend uses `expired`/`7day`/`15day`/`30day` — **mismatch: 15day vs 10day** |
| `daysLeft` buckets | `<0` expired, `0` 1day, `<=7` 7day, `<=15` 15day, `<=30` 30day | Backend uses 10day bucket |

---

# Part 4 of 4: AUTH, UX PROBLEMS, MISSING FEATURES

## 9. AUTH VIEW

**AuthView** (`components/auth/AuthView.tsx:12-610`)

**Modes**: `signin` (email/password + OTP) | `signup` (agency registration)

**Sign In** (lines 312-436):
- Email/Agent ID + Password (show/hide toggle)
- "Keep me signed in" checkbox
- Submit → mock redirect to `/dashboard` after 600ms
- "Forgot password?" → switches to OTP mode
- "Sign in with Mobile OTP" button → OTP mode

**OTP Mode** (lines 228-311):
- Phone input → "Send 6-Digit OTP" → mock `otpSent=true`
- 6-digit input (monospace, tracking-widest) → "Verify & Open Dashboard"
- Back to Email/Password link

**Sign Up** (lines 438-597):
- Full Name, Mobile, Agency Name, RTO Code (uppercase, monospace), Work Email, Password (show/hide, min 8), Terms checkbox
- Submit → mock redirect to `/dashboard`

**Backend Connection** (TODO comments):
- `handleSubmit` (line 47-58): "TODO: Wire up Supabase Auth / /api/auth/login or /api/auth/signup"
- `handleSendOtp` (line 33-36): Mock only
- `handleVerifyOtp` (line 39-45): Mock only
- CSRF: Not implemented in frontend; backend has `csrf.ts` middleware expecting `x-csrf-token` header

**Route Proxies** (`app/api/auth/...`):
- `login/route.ts` → `proxyToBackend(req, "/api/v1/auth/login")`
- `register/route.ts` → `proxyToBackend(req, "/api/v1/auth/register")`
- `me/route.ts` → `proxyToBackend(req, "/api/v1/auth/me")`
- `logout/route.ts` → `proxyToBackend(req, "/api/v1/auth/logout")`

---

## 10. UX PROBLEMS (Ranked by Impact on RTO Agent Daily Use)

### Critical (Blocks Core Workflow)

1. **No loading/error/empty states on any data page** — Server Components fetch then render; no suspense boundaries, no skeletons, no retry. If backend is slow/down, white screen.

2. **Renewal workflow UI pollutes alert-only product** — "Renew" buttons, workflow stages (Not started→Completed), renewal form with fees/payment status exist on Document Detail, Vehicle Profile, Client Detail, Renewal Reminders. Agent expecting pure alert sending sees renewal actions everywhere.

3. **Duplicate SendAlertDialog implementations** — `components/alerts/SendAlertDialog.tsx` (457 lines, editable message, portal, focus trap) vs `components/renewals/SendAlertDialog.tsx` (377 lines, inline, preview only). Different UX for same action.

4. **Bucket mismatch** — AlertsView uses `expired`/`7day`/`15day`/`30day`; UpcomingRenewalsView uses `urgent`/`7day`/`30day`/`valid`; ReminderQueue uses `expired`/`1day`/`7day`/`30day`; Backend uses `10day`. Agent sees inconsistent groupings.

5. **Hardcoded KPI values** — Dashboard: "Expiring Within 30d: 18", "Expired Documents: 3", "Alerts Sent Today: 14". RenewalReminders: "Overdue: 18", "Expiring Tomorrow: 4", "Due Within 7 Days: 9". Not computed from data.

### High (Daily Friction)

6. **No search by vehicle number on Alerts page** — TopBar global search works but Alerts page has no local filter. Agent must use global search then navigate.

7. **No "Send All Expired" bulk action** — Must manually select each row in Renewal Reminders (checkbox per row, Select All Filtered exists but no "Select All Expired").

8. **No delivery status tracking** — After sending, only `lastAlert` timestamp updates. No delivered/read/failed status, no provider message ID, no webhook handling UI.

9. **Pagination UI present but broken** — Vehicles/Clients/Reminders tables show Previous/Next buttons but `disabled`/`onClick` not wired. Large datasets unusable.

10. **Mobile: Sidebar + Search + Table horizontal scroll** — Tables `min-w-[960px]` force horizontal scroll on phone; no column hiding, no card layout fallback.

11. **Inconsistent status badge systems** — `getDocumentStatusBadge` (7 tiers) vs `getAlertExpiryStatus` (5 tiers) vs `StatusDot` tones. Different labels/colors for same expiry.

12. **Add Vehicle modals create local state only** — `handleSaveVehicle` in ClientsDirectory, ClientDetail, VehiclesDirectory all push to local `useState`, not API. Data lost on refresh.

### Medium (Polish)

13. **Duplicate AlertCard** — `components/alerts/AlertCard.tsx` and `components/renewals/AlertCard.tsx` (different bucket logic, different day label format)

14. **ThemeToggle only in AlertsView** — Not in Dashboard, Clients, Vehicles, etc.

15. **NumberPlate component duplicated logic** — Used in AlertCard, DashboardView, VehicleProfile, etc. but styling props passed inline.

16. **No keyboard shortcuts** — Power users can't jump to search (⌘K), send (⌘Enter), next alert.

17. **Accessibility**: Many buttons lack `aria-label`, `role="dialog"` modals miss `aria-describedby`, focus order broken in multi-step Add Client form.

---

## 11. WHAT DOES NOT EXIST YET (Alert-Only Product Needs)

| Missing Feature | Where It Belongs |
|-----------------|------------------|
| **"Send All Expired/Expiring" bulk action** | Alerts page + Renewal Reminders — one click to queue all in a bucket |
| **Search by vehicle number on Alerts page** | AlertsView local filter (reg number, partial match) |
| **Skipped-recipients list with reasons** | After bulk send: show "No mobile: 3", "No email: 1", "Opted out: 2" |
| **Delivery status column** | Reminder Queue table: Sent → Delivered → Read / Failed (with provider error) |
| **Retry failed sends** | Per-row "Retry" button on failed status; bulk "Retry All Failed" |
| **Message template management** | CRUD for templates (not just 4 presets), per-channel, with DLT template IDs |
| **Contact validation before send** | Inline warning "No mobile — SMS/WhatsApp disabled" on each row |
| **Scheduled/recurring reminders** | "Send 7 days before, then 1 day before" rule engine (backend has `reminder-rules`) |
| **Audit log per alert** | Timeline: "09 Dec 09:30 WhatsApp sent → 09 Dec 09:31 Delivered → 09 Dec 09:35 Read" |
| **Export queue to CSV/Excel** | "Download" button on Reminder Queue |
| **Keyboard-first workflow** | ⌘K search, ↑↓ navigate cards, Enter send, Esc close |
| **Real-time updates** | SSE/WebSocket for new alerts, send status changes without refresh |
| **Offline queue** | IndexedDB queue for sends when offline, sync on reconnect |
| **Multi-tenant switcher** | Header dropdown if user belongs to multiple agencies |
| **Dark mode persistence** | ThemeToggle saves to localStorage, not just session |

---

**End of Report (4 parts)**