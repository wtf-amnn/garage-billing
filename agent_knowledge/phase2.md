# Phase 2 — Database Schema & Backend Data Layer

## Goal
Design and create the Supabase (PostgreSQL) schema for this single-garage, no-auth, two-user app, and build the typed data-access layer the rest of the app will call. No UI work in this phase.

## Scope

### 1. Schema design
Create these tables in Supabase (names illustrative — keep them, don't fragment further):

- **`garage_profile`** — exactly one row, ever. Fields: name, address, phone, email (optional), logo_url (or logo storage reference), bank_details (account name, account number, IFSC/routing, bank name — store as structured JSON or discrete columns, your call, but keep it queryable), upi_id(s), and any free-text payment notes. Enforce single-row intent with a check constraint or app-level convention (e.g. fixed primary key value) — do not build multi-garage support.
- **`customers`** — id, name, phone (nullable — must be optional, since "number not available" is an explicit supported case), email (optional), vehicle info (e.g. make/model/registration — store as a simple repeatable structure or just fields on the customer if one vehicle per customer is the common case; note the assumption in `progress.md`), address (optional), created_at.
- **`documents`** — represents both estimates and invoices (use a `type` column: `estimate` | `invoice`), id, customer_id (FK to customers), document_number (human-readable, sequential per type), status (e.g. draft/final — keep minimal), created_at, issue_date, totals (subtotal, tax if applicable, total), notes/terms text.
- **`document_items`** — line items belonging to a document: id, document_id (FK), description, quantity, unit_price, line_total.

### 2. Access rules
- No auth system exists. Configure Supabase so the two known users can read/write everything via the anon key with Row Level Security either disabled on these tables or set to a permissive policy (`USING (true)`) explicitly scoped to this app's known, non-public anon key usage. Document the choice and the security trade-off (data is only as protected as the anon key) in `progress.md` — this is acceptable for this personal-use app but must be a conscious, stated decision, not an oversight.
- Do not add a `users` table, invites, or any role column anywhere.

### 3. Storage for the logo
- Create a Supabase Storage bucket for the garage logo only (e.g. `garage-assets`), since the logo (jpg/png/svg) needs to live somewhere accessible for rendering in the app — this is the one binary asset the backend does store. Confirm this does not conflict with the "no PDFs/QRs on server" rule: logo is a small static branding image, explicitly allowed; generated PDFs and QR images are not stored, ever.

### 4. Typed data-access layer
In `data/remote/`, build typed functions (not raw ad-hoc queries scattered through UI code) for:
- `getGarageProfile()`, `upsertGarageProfile(...)`
- `listCustomers()`, `getCustomer(id)`, `createCustomer(...)`, `updateCustomer(...)`
- `listDocuments(filter: 'all' | 'estimate' | 'invoice')`, `getDocument(id)`, `createDocument(...)`, `updateDocument(...)`, plus item CRUD helpers or a combined "create document with items" function
- Upload/replace helper for the garage logo via Supabase Storage

### 5. Local cache sync
- Wire these functions so results get mirrored into the IndexedDB stores created in Phase 1 (read-through cache: fetch remote, store locally, serve from local when offline). Keep this simple — full offline-write queuing/conflict resolution is refined in Phase 7; for now, local storage mainly serves fast reads and lets later phases (3–6) build UI against a stable API without worrying about network timing.

## Out of scope for this phase
No forms, no document creation UI, no PDF/QR, no WhatsApp. This phase is schema + data-access functions only, verified via direct calls (e.g. a temporary test script or console calls), not through built UI.

## Verification checklist
- [ ] All four tables exist in Supabase with correct columns/types/FKs as above (or a documented variant).
- [ ] Attempting to insert a second `garage_profile` row is prevented or clearly governed by an app-level single-row convention that later phases will respect.
- [ ] `customers.phone` is nullable and the app layer handles a missing phone without error.
- [ ] Storage bucket for the logo exists and a test upload/fetch round-trips successfully.
- [ ] Every data-access function listed above exists, is typed, and has been exercised at least once (manual call or quick test) with a real read/write against Supabase.
- [ ] Local IndexedDB cache is populated after a remote read and successfully serves data when network is simulated offline.
- [ ] RLS/access decision is explicitly documented in `progress.md` with the reasoning.
- [ ] `progress.md` updated: Phase 2 complete, schema summary, any column-naming or structural deviations and why.
