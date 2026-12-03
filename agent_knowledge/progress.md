# Progress

## Status
Current phase: 7 (Visual Polish, Offline Behavior, PWA QA & Final Verification)
Phase status: complete — verified (APP DONE)

## Completed phases
- Phase 1: complete — Vite + React + TS + Tailwind (`garage.*` tokens), `idb` local stores, `vite-plugin-pwa` manifest/SW, `@supabase/supabase-js` client verified against Supabase, 4-tab bottom nav shell.
- Phase 2: complete — `supabase/schema.sql` (`garage_profile`, `customers`, `documents`, `document_items`, `garage-assets` bucket, `anon` grants + permissive RLS), typed data-access layer in `src/data/remote/` with IndexedDB read-through caching & offline fallback (`src/data/local/cache.ts`), live-verified against Supabase.
- Phase 3: complete — Account tab (`src/pages/AccountPage.tsx`) with Garage Details form, JPG/PNG/SVG logo upload (with client-side raster downscaling in `src/lib/imageResize.ts` + Supabase Storage persistence), sectioned Bank Details & multi-UPI Details + Payment Notes + `includeAmountInQr` toggle, and instant IndexedDB cache load + remote reconciliation.
- Phase 4: complete — Customers tab (`src/pages/CustomersPage.tsx`) + reusable `src/components/CustomerForm.tsx`: instant IndexedDB cache load + remote reconciliation, add/edit flows with explicitly optional phone (`"No phone on file"` badge when absent), single-vehicle fields (`vehicleMake`, `vehicleModel`, `vehicleRegistration`), empty state, and lightweight search by name/phone/reg no.
- Phase 5: complete — Home tab (`src/pages/HomePage.tsx`) with time-aware greeting + Create Estimate / Create Invoice buttons; shared `src/components/DocumentCreator.tsx` + `src/components/CustomerPicker.tsx` with IndexedDB auto-drafts (`src/data/local/drafts.ts`), line-item add/remove/reorder, live totals, and post-creation actions; document engine in `src/documents/` (`DocumentPreview.tsx`, `pdfGenerator.ts`, `upiQr.ts`) with independent "Save to device" PDF download and "Preview PDF".
- Phase 6: complete — Shared WhatsApp module (`src/whatsapp/shareWhatsApp.ts`, `src/whatsapp/WhatsAppShareActions.tsx`) wired into both `DocumentCreator.tsx` and `HistoryPage.tsx`; History tab (`src/pages/HistoryPage.tsx`) with All/Estimates/Invoices filters, instant IndexedDB cache + remote reconciliation, document preview, and independent "Save to device".
- Phase 7: complete — Offline mutation sync queue (`src/data/local/syncQueue.ts`, `src/data/remote/sync.ts`) with automatic replay on `online` + status banner in `AppShell.tsx`; mobile safe-area & touch-target polish; final garage-themed PWA icons (`public/icons/icon-192.png`, `icon-512.png`); live Supabase data-boundary audit passed; final `npm run lint` and `npm run build` passed.

## In-progress phase notes
- None

## Key decisions
- Using `idb` for IndexedDB wrapper (`src/data/local/db.ts`)
- Using `vite-plugin-pwa` (Workbox `generateSW`) for app-shell caching and manifest generation
- Using Tailwind CSS v3 with `garage.*` design tokens in `tailwind.config.ts`
- Using `lucide-react` and `react-router-dom` for the 4-tab bottom navigation shell
- Supporting `sb_publishable_...` Supabase keys via `supabase-js` client queries rather than raw `Authorization: Bearer` fetch headers
- Single-row `garage_profile` enforced at DB level with `id text PRIMARY KEY DEFAULT 'default' CHECK (id = 'default')`.
- Customer vehicle info modeled as one primary vehicle per customer (`vehicleMake`, `vehicleModel`, `vehicleRegistration` on `customers`) to keep schema and forms minimal.
- Customers list includes lightweight client-side search filtering by name, phone, or vehicle registration.
- RLS & grants: `GRANT ALL ON TABLE ... TO anon, authenticated` + permissive `USING (true) WITH CHECK (true)` RLS policies on all 4 tables and `garage-assets` storage bucket because this is a 2-user no-auth personal app; data is protected by keeping the Supabase anon/publishable key private to the app.
- Bank details fields (`bank_details` JSONB): `accountName`, `accountNumber`, `ifsc`, `bankName`, and optional `branch`.
- UPI IDs: supports **multiple UPI IDs** (add/remove list, stored as `text[]`), with the first UPI ID used as the primary ID for invoice payment QR codes.
- PDF generation: `jspdf` + `jspdf-autotable` generating A4 PDFs entirely on-device (never uploaded to Supabase).
- Payment QR format: `qrcode` generating NPCI-compliant `upi://pay?pa=<primaryUpiId>&pn=<garageName>&tn=<documentNumber>&cu=INR` (using `%20` encoding and unencoded `@` for GPay/PhonePe/Paytm compatibility), optionally appending `&am=<total.toFixed(2)>` when the Account toggle `includeAmountInQr` (persisted in `bank_details` JSONB) is enabled; generated client-side at render/view time, never persisted.
- Tax handling: single optional numeric `Tax (₹)` field per document (no multi-tax-rate system).
- Document numbering: separate sequential counters per type (`EST-0001`, `INV-0001`).
- WhatsApp sharing (`src/whatsapp/shareWhatsApp.ts`):
  - **Send to customer:** Normalizes phone (prefixes `91` for 10-digit numbers) and opens `https://wa.me/<digits>?text=<summary>` directly when a phone is stored; if no phone is stored, falls back seamlessly to the manual path. *Limitation:* browser `wa.me/<number>` deep links cannot pre-attach a local PDF file directly — on mobile devices, users can use "Save to device" or "Send manually" (Web Share API) to attach the PDF file via the OS share sheet.
  - **Send manually:** Uses `navigator.share({ files: [pdfFile], title, text })` when `navigator.canShare({ files })` is supported (attaching the PDF directly via OS share sheet so user picks WhatsApp & contact); falls back to `https://wa.me/?text=<summary>` on desktop/unsupported browsers.
- Offline sync queue (`src/data/local/syncQueue.ts`, `src/data/remote/sync.ts`): stores queued `upsertGarageProfile`, `createCustomer`, `updateCustomer`, and `createDocument` mutations in IndexedDB `drafts` (`sync:*` keys) and replays them FIFO when connectivity returns, remapping temporary offline customer IDs to real Supabase UUIDs.

## Known issues / follow-ups
- Real-device mobile installability (Android Chrome / iOS Safari) and physical UPI scanner test (GPay/PhonePe/Paytm) should be confirmed on your phone once deployed over HTTPS (or via `localhost:4173` on Android).
