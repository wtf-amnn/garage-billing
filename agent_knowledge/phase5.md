# Phase 5 — Document Engine: Estimate & Invoice Creation, PDF, QR

## Goal
Build the creation flows for Estimates and Invoices, the shared document-rendering engine, on-device PDF export, and invoice payment-QR generation. Wire the Home tab's two buttons to these flows. This is the core of the app.

## Scope

### 1. Home page
- Simple greeting (e.g. time-aware "Good morning/afternoon/evening" + garage name from `garage_profile`).
- Two prominent buttons: "Create Estimate" and "Create Invoice", each launching the creation flow below with the appropriate `type`.

### 2. Document creation flow (shared between estimate & invoice)
- Step: pick an existing customer or add a new one inline (reuse Phase 4's customer form/picker — do not duplicate it).
- Step: add line items — description, quantity, unit price — with running subtotal/total calculated live. Support adding/removing/reordering line items.
- Step: optional notes/terms text field.
- Tax handling: keep minimal — either a single optional tax/discount line or omit entirely if the user hasn't specified a tax model; note the decision in `progress.md`. Do not build a multi-tax-rate system.
- Save as `draft` locally (IndexedDB) as the user types, so nothing is lost if they navigate away — reconcile to Supabase (`createDocument`/`updateDocument` + item rows from Phase 2) on explicit "Save"/"Generate" action.
- Each document gets a sequential, human-readable number per type (e.g. `EST-0001`, `INV-0001`).

### 3. Document engine (rendering)
- Build a single shared layout engine (in `documents/`) that renders a document — estimate or invoice — as a clean, print-ready layout, pulling in: garage logo + name/address/contact (from `garage_profile`), customer details, document number/date/type label, line items table, totals, notes.
- **Invoice-only addition:** a payment section showing bank details and UPI ID(s) from `garage_profile`, plus a QR code encoding the payment details (e.g. a UPI payment QR string, or a generic "pay to this UPI ID" encoding) for custom-amount payment. Generate this QR entirely client-side at render time from the already-stored text data — never persist the QR image anywhere.
- Keep styling consistent with the app's garage theme (final visual polish happens in Phase 7, but structure and legibility must be correct now).

### 4. PDF export
- Add a client-side PDF generation approach that renders the document engine's output to a PDF file entirely on-device (e.g. rendering the layout and converting it to PDF client-side).
- The generated PDF is a transient file on the device (for preview/export/share/save) — it is never uploaded to Supabase or any server. Only the underlying structured data (already saved via `createDocument`) persists remotely.
- Provide a "Preview PDF" action after creation so the user can confirm the output before sharing or saving.
- **Provide a "Save to device" / "Download PDF" action, independent of WhatsApp sharing.** Saving a copy locally must always be available as its own action, not only reachable as a side effect of opening the share sheet. Use the standard browser download (e.g. generate the PDF blob and trigger a file download/save-as) so the file lands in the device's normal downloads/files location, named using the document number (e.g. `INV-0001.pdf`, `EST-0001.pdf`). This action must work identically whether or not WhatsApp sharing is used afterward — a user who only wants to keep a local copy should never be forced through a WhatsApp step to get one.

### 5. Post-creation action
- After saving a document, present clear next actions: "Preview", "Save to device" (download the PDF), "Send on WhatsApp" (stub is acceptable here if Phase 6 isn't done yet — but if Phase 6 is being done in the same pass, wire it fully), "Done" (return to Home).

## Out of scope for this phase
Full History list/filter UI belongs to Phase 6. The actual WhatsApp send button logic (direct + fallback) is specified in Phase 6 — this phase only needs to produce a shareable PDF and expose an entry point for it.

## Verification checklist
- [ ] Both "Create Estimate" and "Create Invoice" buttons on Home launch the correct flow with the correct type.
- [ ] A document can be created end-to-end: pick/add customer → add at least one line item → save → appears as a real row in Supabase `documents`/`document_items` (not just local).
- [ ] Totals calculate correctly for multiple line items, including edits/removals before save.
- [ ] In-progress documents are not lost on accidental navigation away (recoverable via local draft).
- [ ] Generated PDF for an estimate includes: garage logo/details, customer details, document number/date, line items, total, notes.
- [ ] Generated PDF for an invoice additionally includes bank details, UPI ID(s), and a scannable QR code for payment.
- [ ] "Save to device" downloads a correctly named PDF to the device's normal downloads/files location, independent of and without requiring any WhatsApp action.
- [ ] No PDF file or QR image is ever written to Supabase — confirm by inspecting what's actually sent to the backend (should be text/number fields only).
- [ ] Document numbers increment correctly and don't collide between estimate and invoice sequences (or are shared correctly if you chose a single sequence — document the choice).
- [ ] `progress.md` updated: Phase 5 complete, chosen PDF library, chosen QR payment-string format, tax/discount handling decision.
