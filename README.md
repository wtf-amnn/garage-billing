# Garage Billing PWA

A mobile-first, offline-capable **Progressive Web App (PWA)** built for car garages and automotive workshops to create **Estimates** and **Invoices**, generate **on-device A4 PDFs** with dynamic **NPCI-compliant UPI payment QR codes**, and share them directly with customers via **WhatsApp**.

---

## Table of Contents

- [Overview](#overview)
- [Key Features](#key-features)
- [Tech Stack](#tech-stack)
- [System Architecture](#system-architecture)
- [Database Schema](#database-schema)
- [Installation & Setup](#installation--setup)
- [Usage Guide](#usage-guide)
- [Known Limitations](#known-limitations)
- [Future Improvements](#future-improvements)

---

## Overview

**Garage Billing PWA** is a personal-use, single-workshop billing application designed for speed and reliability on mobile devices—even with spotty workshop internet.

- **Offline-First Architecture:** Reads load instantly from IndexedDB (`garage-billing-db`), document drafts auto-save locally, and offline writes are queued and automatically replayed FIFO to Supabase when connectivity returns.
- **Zero Server-Side PDFs or QR Storage:** All PDFs and UPI payment QR codes are rendered **100% on-device** using `jspdf` and `qrcode`. Supabase stores only structured text/line-item records and the garage logo.
- **Workshop Visual Identity:** Dark charcoal and steel-grey surfaces with high-contrast amber/warning-yellow accents (`garage.*` Tailwind tokens), safe-area padding, and a 4-tab mobile bottom navigation shell (**Home**, **History**, **Customers**, **Account**).

---

## Key Features

### Document Creation & On-Device PDF Engine
- **Estimates (`EST-XXXX`) & Invoices (`INV-XXXX`):** Sequential per-type numbering, customer selection, dynamic line items (add, remove, reorder), optional flat `Tax (₹)` field, live subtotal/total calculation, and custom notes.
- **Auto-Saved Drafts:** In-progress estimates and invoices are automatically persisted to IndexedDB so work is never lost if the app closes.
- **On-Device A4 PDF Export:** Generates styled A4 PDFs via `jspdf` + `jspdf-autotable` featuring the garage logo, workshop details, customer & vehicle info, itemized table, and payment instructions.
- **Independent Preview & Download:** Every document offers both **Preview PDF** and a standalone **Save to device** download action.

### Dynamic UPI Payment QR Codes
- **Client-Side QR Generation:** Invoices automatically render an NPCI-compliant UPI QR code (`upi://pay?pa=...&pn=...&tn=...&cu=INR`) compatible with Google Pay, PhonePe, and Paytm.
- **Optional Amount Pre-Fill:** Toggle **Include Amount in QR** in the Account settings to optionally append `&am=<total>` to the UPI URI.

### WhatsApp Sharing with Smart Fallback
- **Send to Customer:** Normalizes stored phone numbers (auto-prefixing `91` for 10-digit numbers) and opens `https://wa.me/<digits>?text=...` with a formatted document summary. If no phone number is stored, it seamlessly falls back to the manual/share-sheet flow.
- **Send Manually:** Uses the native **Web Share API** (`navigator.share` with the generated PDF file attached) on supported mobile browsers, falling back to `https://wa.me/?text=...` on desktop or unsupported browsers.

### History, Customers & Account Management
- **History Tab:** Filter by **All**, **Estimates**, or **Invoices**, pin/unpin important documents (surfaced on both Home and History), preview/download PDFs, and re-share on WhatsApp.
- **Customers Tab:** Manage customers with an explicitly optional phone number (`"No phone on file"` badge when absent), primary vehicle details (`Make`, `Model`, `Registration`), and instant client-side search by name, phone, or registration number.
- **Account Tab:** Configure garage details, upload a JPG/PNG/SVG logo (with client-side raster downscaling before upload to Supabase Storage), manage bank details (`Account Name`, `Account Number`, `IFSC`, `Bank Name`, optional `Branch`), and manage multiple UPI IDs (the first acts as the primary QR ID).

### Owner Authentication & Offline Access
- Protected by Supabase Auth password login (`LoginPage`) with a password recovery flow, plus a local SHA-256 password-hash fallback for signing in while offline.

---

## Tech Stack

| Layer | Technology | Purpose |
|---|---|---|
| **Frontend** | React 19, TypeScript 5.7, Vite 6 | UI, routing (`react-router-dom` v7), and strict type safety |
| **Styling & Icons** | Tailwind CSS v3, `lucide-react` | Custom `garage.*` workshop theme and iconography |
| **PWA & Caching** | `vite-plugin-pwa` (Workbox) | App-shell precaching (`generateSW`), manifest, and installability |
| **Local Storage** | `idb` (IndexedDB) | Read-through cache, auto-saved drafts, and offline sync queue |
| **PDF & QR Engine** | `jspdf`, `jspdf-autotable`, `qrcode` | Client-side A4 PDF rendering and UPI QR code generation |
| **Backend & Storage** | Supabase (`@supabase/supabase-js`) | PostgreSQL database, Supabase Auth, and `garage-assets` storage bucket |
| **Tooling** | ESLint 9, Prettier, PostCSS | Linting and code formatting |

---

## System Architecture

```mermaid
flowchart TD
    UI["React PWA (Home, History, Customers, Account, Login)"]
    DocEngine["Document Engine (jspdf + jspdf-autotable + qrcode)"]
    WhatsApp["WhatsApp Module (wa.me deep links + Web Share API)"]
    LocalDB["IndexedDB via idb (customers, garageProfile, documents, drafts/syncQueue)"]
    Remote["Supabase JS Client (data/remote + offline sync replay)"]
    Supabase[("Supabase: PostgreSQL, Auth & garage-assets Storage")]

    UI --> DocEngine
    UI --> WhatsApp
    UI --> LocalDB
    UI --> Remote
    LocalDB <--> Remote
    Remote <--> Supabase
```

### Project Structure

```text
├── public/                     # Static assets & PWA icons (192x192, 512x512, SVG)
├── supabase/
│   └── schema.sql              # PostgreSQL tables, indexes, RLS policies, storage bucket & owner seed
├── src/
│   ├── app/                    # App root, router, auth gate, and 4-tab AppShell with sync banner
│   ├── components/             # Shared UI (DocumentCreator, CustomerPicker, CustomerForm, FormField, SectionCard)
│   ├── data/
│   │   ├── local/              # IndexedDB setup (db.ts), cache (cache.ts), drafts (drafts.ts), syncQueue.ts
│   │   └── remote/             # Supabase client, auth, CRUD modules, and FIFO sync queue replay (sync.ts)
│   ├── documents/              # On-device DocumentPreview, pdfGenerator.ts, and upiQr.ts
│   ├── lib/                    # Currency/date/greeting formatters and client-side imageResize.ts
│   ├── pages/                  # HomePage, HistoryPage, CustomersPage, AccountPage, LoginPage
│   ├── types/                  # Shared TypeScript interfaces (models.ts)
│   └── whatsapp/               # WhatsApp sharing logic (shareWhatsApp.ts) & WhatsAppShareActions.tsx
├── .env.example                # Required Supabase environment variables template
├── install_in_device.md        # Notes on installing the PWA on mobile devices
├── tailwind.config.ts          # Workshop color tokens (garage.*)
└── vite.config.ts              # Vite + VitePWA Workbox configuration
```

---

## Database Schema

### Supabase PostgreSQL (`supabase/schema.sql`)

| Table | Key Columns | Notes |
|---|---|---|
| `garage_profile` | `id` (`'default'`), `name`, `address`, `phone`, `email`, `logo_url`, `bank_details` (`jsonb`), `upi_ids` (`text[]`), `payment_notes`, `updated_at` | Single-row enforced via `CHECK (id = 'default')`. `bank_details` also persists `includeAmountInQr`. |
| `customers` | `id` (`uuid`), `name`, `phone` (nullable), `email`, `vehicle_make`, `vehicle_model`, `vehicle_registration`, `address`, `created_at`, `updated_at` | Stores one primary vehicle per customer. |
| `documents` | `id` (`uuid`), `type` (`'estimate' \| 'invoice'`), `customer_id` (FK → `customers`), `document_number`, `status` (`'draft' \| 'final'`), `issue_date`, `subtotal`, `tax`, `total`, `notes`, `is_pinned`, timestamps | `UNIQUE (type, document_number)`; `ON DELETE RESTRICT` on `customer_id`. |
| `document_items` | `id` (`uuid`), `document_id` (FK → `documents`), `description`, `quantity`, `unit_price`, `line_total`, `sort_order` | `ON DELETE CASCADE` when parent document is deleted. |

- **Storage Bucket:** `garage-assets` (public read) stores only the uploaded garage logo.
- **IndexedDB (`garage-billing-db`, v1):** Contains 4 object stores — `customers`, `garageProfile`, `documents`, and `drafts` (which also stores `sync:*` offline mutation queue entries).

---

## Installation & Setup

### Prerequisites
- **Node.js** (v18+ recommended) and **npm**
- A **Supabase** project

### 1. Clone & Install Dependencies

```bash
git clone https://github.com/wtf-amnn/garage-billing/
cd Garage-billing
npm install
```

### 2. Configure Environment Variables

Copy `.env.example` to `.env` and fill in your Supabase project credentials (found in **Supabase Dashboard → Project Settings → API**):

```bash
cp .env.example .env
```

```env
VITE_SUPABASE_URL=https://your-project-ref.supabase.co
VITE_SUPABASE_ANON_KEY=your-anon-key-here
```

### 3. Initialize Supabase Database & Storage

1. Open your **Supabase Dashboard → SQL Editor**.
2. Copy the contents of [`supabase/schema.sql`](supabase/schema.sql) and run it.
   - This creates all 4 tables, indexes, permissive RLS policies, the `garage-assets` storage bucket, and seeds the owner account in `auth.users` and `garage_profile`.
   - **Note:** Update the seeded owner email (`OWNER_EMAIL` in `src/data/remote/auth.ts` and `supabase/schema.sql`) and default password before deploying for a different owner.

### 4. Run Locally or Build for Production

```bash
# Start development server (with PWA dev options enabled)
npm run dev

# Type-check and build for production
npm run build

# Preview the production build locally (binds to 0.0.0.0:4174)
npm run preview

npm run preview -- --host 0.0.0.0 --port 4174
```

### 5. Install as a Mobile PWA

- Deploy the `dist/` output over **HTTPS** (e.g., Vercel, Netlify, or Cloudflare Pages).
- **Android (Chrome):** Open the deployed URL and tap **Install app** / **Add to Home screen**.
- **iOS (Safari):** Open the URL, tap the **Share** icon, and choose **Add to Home Screen**.

Note: Refer to [install_in_device.md](install_in_device.md)  file to learn more.

---

## Usage Guide

1. **Sign In:** Log in using the owner password on the lock screen.
2. **Set Up Garage Profile:** Open the **Account** tab to enter your workshop name, address, phone, email, upload a logo, and configure bank details and UPI IDs.
3. **Add Customers:** Open the **Customers** tab to save customer names, optional phone numbers, and vehicle details (make, model, registration).
4. **Create Estimate or Invoice:** On the **Home** tab, tap **Create Estimate** or **Create Invoice**, pick (or add) a customer, add line items and optional tax, and save.
5. **Export & Share:** From the post-creation screen or the **History** tab:
   - Tap **Preview PDF** or **Save to device** to download the A4 PDF.
   - Tap **Send to customer** or **Send manually** to share via WhatsApp.
   - Pin important documents for quick access on **Home** and **History**.

---

## Known Limitations

- **WhatsApp `wa.me` File Attachment:** Browser `https://wa.me/<number>` deep links only pre-fill text and cannot attach a local PDF file automatically. To send the PDF file directly on mobile, use **Send manually** (OS Web Share sheet) or **Save to device** and attach it in WhatsApp.
- **Single-Garage / Single-Owner Scope:** Designed for one workshop (`garage_profile.id = 'default'`) and one owner account, with permissive table RLS policies (`USING (true)`).
- **One Primary Vehicle per Customer:** Each customer record stores a single vehicle (`Make`, `Model`, `Registration`) rather than a multi-vehicle list.
- **India-Focused Defaults & Flat Tax:** Currency formatting (`₹` / `INR`), 10-digit phone normalization (`91` prefix), and UPI QR generation target Indian workflows; tax is a single flat `Tax (₹)` amount rather than itemized GST rates.
- **Offline Login Prerequisite:** You must sign in online at least once on a device so the local SHA-256 password hash is cached for subsequent offline logins.

---

## Future Improvements

- Multi-vehicle support per customer with service history per vehicle.
- One-tap **Convert Estimate to Invoice** workflow.
- Configurable percentage-based GST / tax slabs (CGST, SGST, IGST) and line-item discounts.
- Invoice payment status tracking (`Unpaid`, `Partial`, `Paid`) and basic revenue summaries.
- Automated unit and end-to-end test suite (e.g., Vitest + Playwright).
