# Phase 1 — Project Foundation & Architecture Setup

## Goal
Stand up the project skeleton so every later phase has a stable base: PWA shell, build tooling, local data layer wrapper, backend client wiring, and folder structure. No business features (customers, documents, billing) are built in this phase.

## Scope

### 1. Project scaffold
- Initialize a React + TypeScript project using Vite.
- Add Tailwind CSS and configure it (base config, content paths, a small design-token layer in `tailwind.config` for the garage color palette — e.g. charcoal/steel background, amber/yellow accent — to be refined visually in Phase 7, but defined now so later phases use consistent tokens instead of ad-hoc colors).
- Set up ESLint + Prettier with sane defaults for React/TS.

### 2. Folder structure
Create and document this structure (adjust naming only if conflicting with a tool default, not arbitrarily):
```
src/
  app/            # routing, bottom nav shell, top-level layout
  pages/          # Home, History, Customers, Account (empty placeholders this phase)
  components/     # shared UI components
  data/
    local/        # IndexedDB wrapper (drafts, cache)
    remote/       # Supabase client + typed queries (built out in Phase 2)
  documents/      # document engine — estimate/invoice rendering + PDF + QR (built out in Phase 5)
  whatsapp/       # WhatsApp share helper (built out in Phase 6)
  types/          # shared TS types/interfaces
  lib/            # small utilities
```

### 3. PWA installability
- Add a web app manifest (`manifest.webmanifest`): app name, short name, icons (placeholder garage-themed icon is fine for now, can be swapped in Phase 7), theme/background colors matching the token palette, `display: standalone`.
- Add a service worker (via a Vite PWA plugin or hand-rolled) that caches the app shell for offline load. Keep the caching strategy simple (cache-first for static assets) — offline *data* behavior belongs to Phase 7, this step is just "the app opens without network."
- Verify the app is installable (installable criteria met: manifest + service worker + HTTPS/localhost).

### 4. Local data layer (IndexedDB)
- Add an IndexedDB wrapper (e.g. via a small library or a thin hand-written module) under `data/local/`.
- Define (but don't yet populate) object stores for: `customers`, `garageProfile`, `documents` (estimates/invoices), `drafts`. Actual read/write logic tied to real data arrives in later phases — this phase just establishes the DB, version, and store creation/migration pattern so it doesn't need rework later.

### 5. Supabase project wiring
- Create a Supabase project (or confirm access to one provided by the user).
- Add the Supabase JS client in `data/remote/supabaseClient.ts`, reading URL/anon key from environment variables (`.env`, with `.env.example` committed and `.env` gitignored).
- Confirm the client can connect (a trivial query or health check against a placeholder table is enough — the real schema comes in Phase 2).

### 6. App shell & navigation stub
- Build the top-level app layout with a bottom navigation bar containing four tabs: Home, History, Customers, Account — each routing to a placeholder page that just renders its name. Use simple, legible icons (car/wrench/people/gear-type icons are fine as placeholders).
- No page content or logic yet — this just proves routing and layout work end-to-end.

## Out of scope for this phase
Do not build: customer forms, garage profile form, estimate/invoice creation, PDF generation, QR generation, WhatsApp integration, real database schema/tables. These belong to later phases.

## Verification checklist
Confirm every item before marking this phase complete in `progress.md`:
- [ ] `npm run build` (or equivalent) completes with no errors.
- [ ] App loads in a mobile browser viewport and can be installed as a PWA (manifest + service worker both register correctly).
- [ ] Bottom nav shows exactly four tabs (Home, History, Customers, Account) and each navigates to its placeholder page.
- [ ] IndexedDB opens successfully in-browser with the four stores created (inspect via browser dev tools).
- [ ] Supabase client initializes without throwing, using env-based config, and `.env` is not committed to version control.
- [ ] Folder structure matches the layout above (or a documented, reasoned variant).
- [ ] `progress.md` created/updated noting Phase 1 complete, any library choices (e.g. which PDF/IndexedDB helper libraries you plan to use later, if already decided), and any deviations from this file with justification.
