# Phase 3 — Account / Garage Profile Module

## Goal
Build the real Account tab: garage details, logo upload, and sectioned payment information, fully wired to the Phase 2 data layer. This data will be pulled into every estimate/invoice starting in Phase 5.

## Scope

### 1. Garage details form
- Fields: garage name, address, phone, email (optional). Load existing `garage_profile` row on mount (there's always exactly one, possibly still empty on first run); save via `upsertGarageProfile`.
- Simple inline validation (required: name; phone/email format-checked if filled).

### 2. Logo upload
- Upload control accepting `.jpg`/`.jpeg`, `.png`, `.svg`. Reject other types with a clear inline message.
- Show a preview of the current logo (or an empty/placeholder state if none set).
- On upload, replace the existing logo in the Supabase Storage bucket (from Phase 2) and update `garage_profile.logo_url` (or equivalent reference).
- Keep the image reasonably sized (client-side resize/compress for raster formats is a nice-to-have, not required, if it's simple to add without extra dependencies).

### 3. Payment information — sectioned
Build this as clearly separated sections on the Account page (not one long flat form):
- **Bank details** section: account holder name, account number, IFSC/routing/SWIFT (whichever field set makes sense generically), bank name, branch (optional).
- **UPI details** section: one or more UPI IDs (support at least one; allow adding more than one if trivial, otherwise one is acceptable — note the choice in `progress.md`).
- Any additional free-text payment note field (e.g. "Cheques payable to...") is optional but should have a home if included.
- All of this persists to `garage_profile` via `upsertGarageProfile` and will be read by the invoice QR/payment-details block in Phase 5 — do not hard-code any of these values elsewhere.

### 4. Persistence & caching
- All saves go through the Phase 2 data-access functions, which already mirror to IndexedDB. Confirm the Account page reads from local cache first for instant load, then reconciles with a remote fetch.

## Out of scope for this phase
No customers, no documents, no PDF/QR generation here — this phase only makes sure the garage's own data is complete, editable, and persisted correctly so later phases can rely on it.

## Verification checklist
- [ ] Garage name/address/phone/email can be entered, saved, and reloaded correctly after a page refresh.
- [ ] Logo upload accepts jpg/png/svg, rejects other formats with a visible error, shows a live preview, and persists across refresh (fetched from Storage).
- [ ] Bank details and UPI details are visually separated into distinct sections and both save/reload correctly.
- [ ] Editing any field and saving does not create a second `garage_profile` row (single-row rule from Phase 2 still holds).
- [ ] Data loads from IndexedDB cache instantly on repeat visits, with remote data reconciling shortly after (no visible flash of stale UI logic errors).
- [ ] `progress.md` updated: Phase 3 complete, note on how many UPI IDs are supported and any field-set decisions for bank details.
