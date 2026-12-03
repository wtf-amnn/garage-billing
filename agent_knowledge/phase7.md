# Phase 7 — Visual Polish, Offline Behavior, PWA QA & Final Verification

## Goal
Finalize the garage-themed visual design across every screen, harden offline/draft behavior, confirm real-device installability, and run one complete end-to-end verification pass across all prior phases before calling the app done.

## Scope

### 1. Visual polish
- Apply a consistent garage/mechanic visual identity across Home, History, Customers, Account, and the document creation/preview screens: a restrained palette (e.g. charcoal/steel base, amber or warning-yellow accent, clean white space for readability), bold functional typography, and subtle automotive-motif touches (icons like wrench/car/gauge) used sparingly — this must stay minimal and clean, not busy or gimmicky.
- Audit spacing, type scale, and color contrast for consistency across all pages built in Phases 3–6; fix any visual drift between pages built in different phases.
- Confirm the generated PDF layout (estimate and invoice) looks professional and on-brand, not just functional — this is a customer-facing document.
- Replace any placeholder app icon/manifest branding from Phase 1 with final garage-themed icons.

### 2. Offline & draft behavior hardening
- Confirm the app shell loads with no network connection (service worker cache from Phase 1 still valid).
- Confirm in-progress document drafts (Phase 5) survive: app backgrounding, browser refresh, and a full offline session, and sync to Supabase correctly once connectivity returns.
- Confirm customer/garage-profile edits made while offline are queued and sync without data loss or duplication when back online (basic retry is sufficient; full conflict resolution UI is not required given single/two-user usage, but silent data loss is not acceptable).

### 3. Installability & mobile QA
- Verify the app can be installed to the home screen on at least one mobile browser (Android Chrome and/or iOS Safari, whichever is available to you) and launches in standalone mode with correct icon/name.
- Verify all four bottom-nav tabs, all forms, and all WhatsApp share actions are comfortably usable on a real mobile viewport (touch target sizes, no horizontal overflow, keyboard not obscuring inputs).

### 4. Full end-to-end regression pass
Re-run the verification checklists from Phases 1–6 in full, on the finished app, not just this phase's own items. Fix any regressions found.

### 5. Final data-boundary audit
Explicitly confirm, by inspecting actual network/server data:
- No PDF file has ever been written to Supabase (storage or tables).
- No QR code image has ever been written to Supabase.
- Only the garage logo exists as a stored binary asset.
- No auth/user/role tables exist beyond what Supabase itself requires to function.
- Exactly one `garage_profile` row exists.

## Verification checklist
- [ ] All screens share a consistent, minimal, garage-themed visual design; no leftover placeholder styling from earlier phases.
- [ ] Estimate and invoice PDFs are visually polished and professional.
- [ ] App icon and manifest branding are final, not placeholders.
- [ ] App shell loads offline; drafts created offline survive and sync correctly once online.
- [ ] App installs to home screen and runs standalone on at least one real mobile browser.
- [ ] All interactive elements are comfortably usable on a real mobile viewport.
- [ ] Every checklist item from Phases 1–6 re-verified and passing on the final build.
- [ ] Data-boundary audit confirms: no PDFs, no QR images, no extraneous auth/role tables, exactly one garage profile row, in Supabase.
- [ ] `progress.md` updated: Phase 7 complete, app marked done, any remaining known minor issues listed as explicit follow-ups (not silently dropped).
