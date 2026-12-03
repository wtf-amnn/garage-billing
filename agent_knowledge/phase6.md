# Phase 6 — History Page & WhatsApp Sharing

## Goal
Build the History tab (browse all past estimates/invoices with filters and preview) and the shared WhatsApp-sharing component, including the direct-send-with-fallback behavior. Wire this sharing component into both History and the Phase 5 post-creation flow.

## Scope

### 1. WhatsApp share component (build first, shared by both entry points)
Build one reusable function/component, e.g. `shareDocumentOnWhatsApp(document, customer, pdfFile)`, implementing exactly this logic:
- **If the customer has a stored phone number:** attempt to open WhatsApp addressed directly to that number (e.g. via a `wa.me/<number>` or `api.whatsapp.com` deep link) with the generated PDF ready to share (share the file via the Web Share API where supported, falling back to opening the chat with a pre-filled message if direct file-attach isn't possible in-browser — be explicit in `progress.md` about which mechanism you used and its real-world limitation, since browsers restrict pre-attaching files to WhatsApp without a native share sheet).
- **If the customer has no stored phone number, or the direct-send step fails/is unavailable:** fall back to opening WhatsApp with no pre-filled recipient (e.g. plain `https://wa.me/` or the WhatsApp app's generic share target), so the user manually picks/dials the contact and shares the PDF themselves (via the OS share sheet, if the PDF was handed to the Web Share API).
- The button must never be disabled or show an error state for "no phone number" — it must always complete one of the two paths above.
- Two visible options wherever this is offered, matching the spec: "Send to customer" (path 1, direct) and "Send manually" (path 2, open WhatsApp to search) — selecting "Send to customer" when no number exists silently/clearly falls back to path 2 rather than failing.

### 2. History page
- Three filter tabs/segments at the top: **All**, **Estimates**, **Invoices**.
- Below, a list of documents matching the active filter, newest first, each row showing: document number, type, customer name, date, total amount.
- Tapping a row opens a preview of that document (reusing the Phase 5 document engine's render output) with actions: "Save to device" (reuse Phase 5's download action), "Send on WhatsApp" (both options from step 1 above), and close/back.
- List and preview both read through the local cache first (instant), reconciled with Supabase.

### 3. Wire into Phase 5 flow
- Replace any stub from Phase 5's post-creation screen with this same WhatsApp share component, so behavior is identical whether sharing right after creation or later from History.

## Out of scope for this phase
No editing of historical documents in this phase (view + share only). If the user needs to correct a mistake, that's a future enhancement, not part of this scope — do not build document editing/versioning here.

## Verification checklist
- [ ] History page shows all created documents with correct data; All/Estimates/Invoices filters each show the correct subset.
- [ ] Tapping a document opens an accurate preview matching what Phase 5's engine would generate as a PDF.
- [ ] For a customer with a saved phone number, "Send to customer" opens WhatsApp pre-addressed to that number.
- [ ] For a customer with no saved phone number, "Send to customer" (or the single send action, if you unified the two options into one smart button) falls back cleanly to opening WhatsApp with no pre-filled recipient — no error, no dead button.
- [ ] "Send manually" always opens WhatsApp for manual contact search, regardless of whether a number is on file.
- [ ] "Save to device" is available from the History preview, reusing Phase 5's download logic, and works independently of any WhatsApp action.
- [ ] The exact same share component/behavior is used from both History and the post-creation screen (no duplicated or diverging logic).
- [ ] `progress.md` updated: Phase 6 complete, the precise WhatsApp share mechanism used (deep link format, Web Share API usage) and its known limitations.
