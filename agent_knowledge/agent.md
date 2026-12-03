# Garage Billing PWA — Agent Instructions

You are building a personal-use mobile web app (installable PWA) for a car garage. It generates estimates and invoices, exports them as PDFs on-device, and shares them on WhatsApp. This file is your master reference. **Do not start coding from this file alone** — each phase has its own `phaseN.md` with full, actionable instructions. Read and follow this file's rules first, then open the phase file for whatever phase you are on.

## How to work

1. Work through phases **in order**: `phase1.md` → `phase2.md` → ... → `phase7.md`. Never skip ahead or combine phases.
2. Before starting any phase, read `progress.md` (in this same folder) to see what's already done, what decisions were made, and where the last session stopped. If `progress.md` doesn't exist yet, you are starting fresh at Phase 1.
3. Open the matching `phaseN.md` and follow it completely. It contains the scope, the exact tasks, and a "Verification checklist" at the end.
4. Do not move to the next phase until every item in the current phase's verification checklist passes. If something fails, fix it before proceeding — do not patch it in a later phase.
5. At the end of every phase (and any time you stop work, even mid-phase), update `progress.md` yourself (see format below). This is the only hand-off mechanism between sessions — write it in a way that lets you (or another agent) resume with zero re-reading of old chat history.
6. If a phase's instructions conflict with something you discover in the codebase, follow the phase file but note the conflict and your resolution in `progress.md`.

## Project summary

Personal-use billing app for a single car garage, used by exactly two people, both with full access. One garage record only. No multi-tenant data, no auth/signup flows, no roles.

Core purpose: create **Estimates** and **Invoices** for car repair work, render them as PDF on-device, and send that PDF to the customer on WhatsApp — either directly to a saved number or via WhatsApp's own chat picker when no number is on file.

## Architecture (fixed — do not deviate)

| Layer | Technology | Responsibility |
|---|---|---|
| Client app | React + TypeScript + Tailwind CSS, installable PWA | All screens, navigation, app logic |
| Document engine | In-app (client-side) | Builds estimate/invoice layouts, renders PDF, generates payment QR code |
| Local data | IndexedDB | Offline drafts, cached customer/garage data, generated-document index for instant history view |
| Backend client | Supabase JS client | Reads/writes structured data over a secure API |
| Backend | Supabase (PostgreSQL) | Stores customers, garage profile, estimate/invoice **text/line-item data** only |
| External sharing | WhatsApp (`wa.me` / `api.whatsapp.com` links, Web Share API) | Delivers the generated PDF to the customer |
| PDF file | Generated on-device (e.g. via a client-side PDF library) | Never uploaded to or stored on the server |

### Hard rules, all phases

- **No PDF files on the server.** PDFs are generated and shared entirely on the device. Supabase stores only the structured text data needed to regenerate a document (customer, line items, amounts, dates, status) — never a PDF blob.
- **No QR code image on the server.** The payment QR is generated client-side at render/view time from bank/UPI details already stored as text; never persisted as an image.
- **No auth, no signup, no multi-user roles, no multi-garage support.** Exactly one garage profile row ever exists. Both users share the same full access. Do not add login screens, invite flows, or a `users`/`tenants` table beyond what's strictly needed for Supabase to function.
- **Two export flows only exist for: Estimate, Invoice.** Nothing else gets a PDF/WhatsApp flow.
- **WhatsApp send always has a fallback.** If a customer has a stored phone number, "Send on WhatsApp" opens WhatsApp already addressed to that number with the PDF attached/shared. If no number is stored (or the direct send fails), the same button still works — it opens WhatsApp without a recipient so the user can pick the contact manually. Never disable the button for missing data.
- **Saving a PDF to the device is always available as its own action, separate from WhatsApp.** Every estimate/invoice preview (right after creation and from History) must offer a direct "Save to device"/download action that is not routed through WhatsApp or any share sheet step.
- **Minimal, clean UI with a garage/automotive visual identity** (think workshop tones — charcoal, steel grey, warning-tape yellow/amber accents, bold functional typography) — not generic corporate SaaS styling. Keep it tasteful and legible, not themed to the point of hurting usability.
- **Four bottom tabs, always present once Phase 5 lands:** Home, History, Customers, Account. Don't introduce a fifth tab or a different navigation pattern.
- Keep code modular: document engine, data layer, and UI stay in separate, clearly bounded folders so later phases don't require rewrites of earlier ones.
- Don't add features not described in these phase files (no multi-currency, no inventory/parts stock tracking, no notifications/reminders, no analytics dashboards) unless the user explicitly asks for them later.

## Phase index

Refer to the matching file for full detail. Do not expand these summaries into instructions yourself — open the file.

- **`/phase1.md` — Project Foundation & Architecture Setup.** Scaffold the React+TS+Tailwind PWA, set up IndexedDB wrapper, Supabase project/client, environment config, base folder structure, and installability (manifest + service worker). No real features yet.
- **`/phase2.md` — Database Schema & Backend Data Layer.** Design and create the Supabase Postgres schema (garage profile, customers, documents/line items), RLS/access rules appropriate for a 2-person no-auth app, and the typed data-access functions the app will call.
- **`/phase3.md` — Account / Garage Profile Module.** Build the Account tab: garage details form, logo upload (jpg/png/svg) with preview, and sectioned payment info (bank details, UPI details) — all persisted to Supabase and cached locally.
- **`/phase4.md` — Customers Module.** Build the Customers tab: list of saved customers, add-customer flow, tap-to-view/edit customer details, backed by Supabase with local caching.
- **`/phase5.md` — Document Engine: Estimate & Invoice Creation + PDF + QR.** Build the estimate/invoice creation forms, the shared document engine that renders both as a styled layout, on-device PDF export, and the payment-QR generation for invoices. Wire up Home tab's two creation buttons.
- **`/phase6.md` — History Page & WhatsApp Sharing.** Build the History tab (all/estimates/invoices filters, list, preview), and the shared WhatsApp-send component (direct-send-with-fallback) used by both History and the post-creation flow from Phase 5.
- **`/phase7.md` — Polish, Offline Behavior, PWA QA & Final Verification.** Tighten the garage-themed visual design across all screens, confirm offline draft handling via IndexedDB, confirm installability on a mobile device, and run a full end-to-end verification pass across every phase's checklist before declaring the app done.

## progress.md format

Create/update this file after every phase (and before stopping mid-phase). Keep it concise — facts and state, not narration.

```markdown
# Progress

## Status
Current phase: <N> (<phase name>)
Phase status: <not started | in progress | complete — verified>

## Completed phases
- Phase 1: complete — <one-line note on anything notable, e.g. chosen PDF library>
- Phase 2: complete — <...>

## In-progress phase notes
<Only if mid-phase: what's done so far in this phase, what's left, any blockers.>

## Key decisions
- <e.g. "Using [library] for client-side PDF generation">
- <e.g. "Supabase RLS: open policy scoped by a fixed shared app key since no auth exists">

## Known issues / follow-ups
- <anything deferred intentionally, with which phase should pick it up>
```

Always read this file first when resuming work, and always leave it updated and accurate before ending a session.
