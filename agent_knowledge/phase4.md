# Phase 4 — Customers Module

## Goal
Build the real Customers tab: list, add, view/edit, fully wired to the Phase 2 data layer. This is the customer data that estimates/invoices will attach to starting in Phase 5.

## Scope

### 1. Customers list page
- Show all saved customers (name + phone if present, or a clear "no phone on file" indicator if not) in a scrollable list.
- Each row is tappable, opening that customer's detail/edit view.
- A clearly visible "Add customer" button/FAB.
- Empty state when no customers exist yet (simple, on-brand message + prompt to add one).

### 2. Add customer flow
- Form fields: name (required), phone (optional — must be clearly optional, not just technically nullable), email (optional), vehicle details (make/model/registration number, per the structure decided in Phase 2), address (optional).
- On save, calls `createCustomer` and the new customer appears in the list (local cache updates immediately, remote write confirms in background or blocks briefly — keep it simple and responsive).

### 3. View/edit customer
- Tapping a customer opens their full details in an editable form (same fields as add).
- Save calls `updateCustomer`. Changes reflect immediately in the list.
- Consider (optional, keep simple) a basic "documents for this customer" shortcut/count here if trivial given Phase 2's schema — not required, skip if it adds complexity; full document browsing belongs to Phase 6's History tab.

### 4. Search/filter (lightweight)
- A simple text search/filter by customer name (and phone if present) at the top of the list if the customer count could realistically grow — keep this lightweight, no advanced filtering UI.

## Out of scope for this phase
No document creation, no PDF, no WhatsApp integration. Linking a customer to a document happens in Phase 5 when creating an estimate/invoice (which will likely reuse this module's "pick or add a customer" UI — build the add/select flow with that reuse in mind).

## Verification checklist
- [ ] Customers list loads existing customers (from cache instantly, then reconciled with remote).
- [ ] Adding a customer with only a name (no phone/email/vehicle) succeeds without error.
- [ ] Adding a customer with full details succeeds and all fields persist correctly.
- [ ] Editing an existing customer's details saves and reflects immediately in the list and detail view.
- [ ] Search/filter (if built) correctly narrows the list by name/phone.
- [ ] Empty state displays correctly when there are zero customers.
- [ ] `progress.md` updated: Phase 4 complete, note on the vehicle-info structure actually used and whether search was included.
