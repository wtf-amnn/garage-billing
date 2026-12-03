-- Garage Billing PWA — Phase 2 Database Schema & Access Rules
-- Run this script in Supabase Dashboard -> SQL Editor.

-- 1. garage_profile (single-row enforced via id = 'default')
CREATE TABLE IF NOT EXISTS public.garage_profile (
  id text PRIMARY KEY DEFAULT 'default' CHECK (id = 'default'),
  name text NOT NULL DEFAULT '',
  address text NOT NULL DEFAULT '',
  phone text NOT NULL DEFAULT '',
  email text,
  logo_url text,
  bank_details jsonb NOT NULL DEFAULT '{}'::jsonb,
  upi_ids text[] NOT NULL DEFAULT '{}',
  payment_notes text,
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- 2. customers (phone is nullable; single primary vehicle per customer)
CREATE TABLE IF NOT EXISTS public.customers (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  phone text,
  email text,
  vehicle_make text,
  vehicle_model text,
  vehicle_registration text,
  address text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- 3. documents (estimates and invoices)
CREATE TABLE IF NOT EXISTS public.documents (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  type text NOT NULL CHECK (type IN ('estimate', 'invoice')),
  customer_id uuid NOT NULL REFERENCES public.customers(id) ON DELETE RESTRICT,
  document_number text NOT NULL,
  status text NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'final')),
  issue_date date NOT NULL DEFAULT CURRENT_DATE,
  subtotal numeric(12, 2) NOT NULL DEFAULT 0,
  tax numeric(12, 2) NOT NULL DEFAULT 0,
  total numeric(12, 2) NOT NULL DEFAULT 0,
  notes text,
  is_pinned boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (type, document_number)
);

ALTER TABLE public.documents
  ADD COLUMN IF NOT EXISTS is_pinned boolean NOT NULL DEFAULT false;

CREATE INDEX IF NOT EXISTS idx_documents_type_created
  ON public.documents (type, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_documents_pinned
  ON public.documents (is_pinned, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_documents_customer
  ON public.documents (customer_id);

-- 4. document_items (line items belonging to a document)
CREATE TABLE IF NOT EXISTS public.document_items (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  document_id uuid NOT NULL REFERENCES public.documents(id) ON DELETE CASCADE,
  description text NOT NULL,
  quantity numeric(10, 2) NOT NULL DEFAULT 1,
  unit_price numeric(12, 2) NOT NULL DEFAULT 0,
  line_total numeric(12, 2) NOT NULL DEFAULT 0,
  sort_order integer NOT NULL DEFAULT 0
);

CREATE INDEX IF NOT EXISTS idx_document_items_doc
  ON public.document_items (document_id, sort_order);

-- 5. Access rules (no-auth 2-user personal app: grants + permissive RLS for anon key)
GRANT USAGE ON SCHEMA public TO anon, authenticated;
GRANT ALL ON TABLE public.garage_profile, public.customers, public.documents, public.document_items TO anon, authenticated;

ALTER TABLE public.garage_profile ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.customers ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.documents ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.document_items ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "garage_profile_anon_all" ON public.garage_profile;
CREATE POLICY "garage_profile_anon_all"
  ON public.garage_profile FOR ALL TO anon, authenticated
  USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS "customers_anon_all" ON public.customers;
CREATE POLICY "customers_anon_all"
  ON public.customers FOR ALL TO anon, authenticated
  USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS "documents_anon_all" ON public.documents;
CREATE POLICY "documents_anon_all"
  ON public.documents FOR ALL TO anon, authenticated
  USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS "document_items_anon_all" ON public.document_items;
CREATE POLICY "document_items_anon_all"
  ON public.document_items FOR ALL TO anon, authenticated
  USING (true) WITH CHECK (true);

-- 6. Storage bucket for garage logo only (no PDFs or QRs stored on server)
INSERT INTO storage.buckets (id, name, public)
VALUES ('garage-assets', 'garage-assets', true)
ON CONFLICT (id) DO NOTHING;

DROP POLICY IF EXISTS "garage_assets_public_read" ON storage.objects;
CREATE POLICY "garage_assets_public_read"
  ON storage.objects FOR SELECT TO anon, authenticated
  USING (bucket_id = 'garage-assets');

DROP POLICY IF EXISTS "garage_assets_anon_insert" ON storage.objects;
CREATE POLICY "garage_assets_anon_insert"
  ON storage.objects FOR INSERT TO anon, authenticated
  WITH CHECK (bucket_id = 'garage-assets');

DROP POLICY IF EXISTS "garage_assets_anon_update" ON storage.objects;
CREATE POLICY "garage_assets_anon_update"
  ON storage.objects FOR UPDATE TO anon, authenticated
  USING (bucket_id = 'garage-assets')
  WITH CHECK (bucket_id = 'garage-assets');

DROP POLICY IF EXISTS "garage_assets_anon_delete" ON storage.objects;
CREATE POLICY "garage_assets_anon_delete"
  ON storage.objects FOR DELETE TO anon, authenticated
  USING (bucket_id = 'garage-assets');

-- 7. Seed owner email (amansahcbr@gmail.com) into garage_profile & Supabase Auth
INSERT INTO public.garage_profile (id, name, address, phone, email)
VALUES ('default', '', '', '', 'amansahcbr@gmail.com')
ON CONFLICT (id) DO UPDATE
  SET email = COALESCE(NULLIF(public.garage_profile.email, ''), 'amansahcbr@gmail.com');

DO $$
DECLARE
  v_user_id uuid;
BEGIN
  SELECT id INTO v_user_id
  FROM auth.users
  WHERE email = 'amansahcbr@gmail.com'
  LIMIT 1;

  IF v_user_id IS NULL THEN
    v_user_id := gen_random_uuid();

    INSERT INTO auth.users (
      instance_id,
      id,
      aud,
      role,
      email,
      encrypted_password,
      email_confirmed_at,
      raw_app_meta_data,
      raw_user_meta_data,
      created_at,
      updated_at,
      confirmation_token,
      email_change,
      email_change_token_new,
      recovery_token
    ) VALUES (
      '00000000-0000-0000-0000-000000000000',
      v_user_id,
      'authenticated',
      'authenticated',
      'amansahcbr@gmail.com',
      extensions.crypt('garage1234', extensions.gen_salt('bf')),
      now(),
      '{"provider":"email","providers":["email"]}'::jsonb,
      '{}'::jsonb,
      now(),
      now(),
      '',
      '',
      '',
      ''
    );

    INSERT INTO auth.identities (
      id,
      user_id,
      identity_data,
      provider,
      provider_id,
      last_sign_in_at,
      created_at,
      updated_at
    ) VALUES (
      gen_random_uuid(),
      v_user_id,
      jsonb_build_object('sub', v_user_id::text, 'email', 'amansahcbr@gmail.com'),
      'email',
      v_user_id::text,
      now(),
      now(),
      now()
    );
  END IF;
END $$;
