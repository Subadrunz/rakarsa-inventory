-- 202612070001_schema_and_constraints.sql
-- Skema inti Rakarsa Inventory, constraint domain, index, dan trigger penjaga integritas.

CREATE SCHEMA IF NOT EXISTS app_private;
REVOKE ALL ON SCHEMA app_private FROM PUBLIC, anon, authenticated;

-- Tabel master role
CREATE TABLE public.roles (
  code text PRIMARY KEY,
  name text NOT NULL,
  CONSTRAINT roles_code_not_blank CHECK (btrim(code) <> '' AND char_length(code) <= 40),
  CONSTRAINT roles_name_not_blank CHECK (btrim(name) <> '' AND char_length(name) <= 80)
);

-- Tabel master permission
CREATE TABLE public.permissions (
  key text PRIMARY KEY,
  label text NOT NULL,
  CONSTRAINT permissions_key_not_blank CHECK (btrim(key) <> '' AND char_length(key) <= 60),
  CONSTRAINT permissions_label_not_blank CHECK (btrim(label) <> '' AND char_length(label) <= 120)
);

-- Relasi role -> permission
CREATE TABLE public.role_permissions (
  role_code text NOT NULL REFERENCES public.roles(code) ON DELETE RESTRICT,
  permission_key text NOT NULL REFERENCES public.permissions(key) ON DELETE RESTRICT,
  PRIMARY KEY (role_code, permission_key)
);

-- Profil pengguna terhubung ke auth.users
CREATE TABLE public.profiles (
  id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE RESTRICT,
  display_name text NOT NULL,
  role_code text NOT NULL REFERENCES public.roles(code) ON DELETE RESTRICT,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT profiles_display_name_valid CHECK (btrim(display_name) <> '' AND char_length(btrim(display_name)) <= 120)
);

CREATE INDEX profiles_role_code_idx ON public.profiles (role_code);

-- Master kategori
CREATE TABLE public.categories (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  description text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT categories_name_valid CHECK (btrim(name) <> '' AND char_length(btrim(name)) <= 120),
  CONSTRAINT categories_description_valid CHECK (
    description IS NULL OR (btrim(description) <> '' AND char_length(description) <= 500)
  )
);

CREATE UNIQUE INDEX categories_name_unique_idx ON public.categories (lower(btrim(name)));

-- Master pemasok
CREATE TABLE public.suppliers (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  code text NOT NULL,
  name text NOT NULL,
  email text,
  phone text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT suppliers_code_valid CHECK (
    code = upper(btrim(code)) AND btrim(code) <> '' AND char_length(code) <= 40
  ),
  CONSTRAINT suppliers_name_valid CHECK (btrim(name) <> '' AND char_length(btrim(name)) <= 120),
  CONSTRAINT suppliers_email_valid CHECK (
    email IS NULL OR (char_length(email) <= 120 AND email ~* '^[^@\s]+@[^@\s]+\.[^@\s]+$')
  ),
  CONSTRAINT suppliers_phone_valid CHECK (
    phone IS NULL OR (btrim(phone) <> '' AND char_length(phone) <= 40)
  )
);

CREATE UNIQUE INDEX suppliers_code_unique_idx ON public.suppliers (code);

-- Master barang
CREATE TABLE public.items (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  sku text NOT NULL,
  name text NOT NULL,
  category_id uuid NOT NULL REFERENCES public.categories(id) ON DELETE RESTRICT,
  unit text NOT NULL,
  min_stock integer NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT items_sku_valid CHECK (
    sku = upper(btrim(sku)) AND btrim(sku) <> '' AND char_length(sku) <= 40
  ),
  CONSTRAINT items_name_valid CHECK (btrim(name) <> '' AND char_length(btrim(name)) <= 120),
  CONSTRAINT items_unit_valid CHECK (btrim(unit) <> '' AND char_length(btrim(unit)) <= 40),
  CONSTRAINT items_min_stock_range CHECK (min_stock >= 0 AND min_stock <= 1000000000)
);

CREATE UNIQUE INDEX items_sku_unique_idx ON public.items (sku);
CREATE INDEX items_category_id_idx ON public.items (category_id);
CREATE INDEX items_name_lower_idx ON public.items (lower(name));

-- Ledger mutasi stok (append-only via RPC)
CREATE TABLE public.movements (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  item_id uuid NOT NULL REFERENCES public.items(id) ON DELETE RESTRICT,
  direction text NOT NULL,
  qty integer NOT NULL,
  supplier_id uuid REFERENCES public.suppliers(id) ON DELETE RESTRICT,
  reference text NOT NULL,
  note text,
  actor_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE RESTRICT,
  created_at timestamptz NOT NULL DEFAULT now(),
  request_id uuid NOT NULL,
  CONSTRAINT movements_direction_valid CHECK (direction IN ('IN', 'OUT')),
  CONSTRAINT movements_qty_range CHECK (qty >= 1 AND qty <= 1000000000),
  CONSTRAINT movements_supplier_only_in CHECK (direction = 'IN' OR supplier_id IS NULL),
  CONSTRAINT movements_reference_valid CHECK (btrim(reference) <> '' AND char_length(btrim(reference)) <= 80),
  CONSTRAINT movements_note_valid CHECK (
    note IS NULL OR (btrim(note) <> '' AND char_length(note) <= 500)
  ),
  CONSTRAINT movements_actor_request_unique UNIQUE (actor_id, request_id)
);

CREATE INDEX movements_item_created_idx ON public.movements (item_id, created_at DESC);
CREATE INDEX movements_created_idx ON public.movements (created_at DESC, id DESC);
CREATE INDEX movements_supplier_id_idx ON public.movements (supplier_id) WHERE supplier_id IS NOT NULL;
CREATE INDEX movements_actor_id_idx ON public.movements (actor_id);

-- Log audit pengelolaan akses (hanya-baca untuk Admin, ditulis atomik lewat RPC)
CREATE TABLE public.access_audit (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  actor_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE RESTRICT,
  action text NOT NULL,
  target text NOT NULL,
  before_value jsonb NOT NULL,
  after_value jsonb NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT access_audit_action_valid CHECK (action IN ('SET_USER_ROLE', 'SET_ROLE_PERMISSIONS')),
  CONSTRAINT access_audit_target_valid CHECK (btrim(target) <> '')
);

CREATE INDEX access_audit_created_idx ON public.access_audit (created_at DESC, id DESC);
CREATE INDEX access_audit_actor_idx ON public.access_audit (actor_id);

-- Trigger normalisasi & timestamp server untuk categories
CREATE OR REPLACE FUNCTION app_private.normalize_category()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = ''
AS $$
BEGIN
  NEW.name := btrim(NEW.name);
  NEW.description := NULLIF(btrim(COALESCE(NEW.description, '')), '');
  IF TG_OP = 'INSERT' THEN
    NEW.created_at := clock_timestamp();
    NEW.updated_at := NEW.created_at;
  ELSE
    NEW.created_at := OLD.created_at;
    NEW.updated_at := clock_timestamp();
  END IF;
  RETURN NEW;
END;
$$;

CREATE TRIGGER categories_normalize_trg
BEFORE INSERT OR UPDATE ON public.categories
FOR EACH ROW EXECUTE FUNCTION app_private.normalize_category();

-- Trigger normalisasi & timestamp server untuk suppliers
CREATE OR REPLACE FUNCTION app_private.normalize_supplier()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = ''
AS $$
BEGIN
  NEW.code := upper(btrim(NEW.code));
  NEW.name := btrim(NEW.name);
  NEW.email := NULLIF(btrim(COALESCE(NEW.email, '')), '');
  NEW.phone := NULLIF(btrim(COALESCE(NEW.phone, '')), '');
  IF TG_OP = 'INSERT' THEN
    NEW.created_at := clock_timestamp();
    NEW.updated_at := NEW.created_at;
  ELSE
    NEW.created_at := OLD.created_at;
    NEW.updated_at := clock_timestamp();
  END IF;
  RETURN NEW;
END;
$$;

CREATE TRIGGER suppliers_normalize_trg
BEFORE INSERT OR UPDATE ON public.suppliers
FOR EACH ROW EXECUTE FUNCTION app_private.normalize_supplier();

-- Trigger normalisasi, timestamp server, dan kunci satuan setelah ada mutasi untuk items
CREATE OR REPLACE FUNCTION app_private.normalize_and_guard_item()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
  NEW.sku := upper(btrim(NEW.sku));
  NEW.name := btrim(NEW.name);
  NEW.unit := btrim(NEW.unit);

  IF TG_OP = 'INSERT' THEN
    NEW.created_at := clock_timestamp();
    NEW.updated_at := NEW.created_at;
  ELSE
    NEW.created_at := OLD.created_at;
    NEW.updated_at := clock_timestamp();

    -- Row UPDATE sudah memegang eksklusif lock pada baris items(id),
    -- sehingga terserialisasi penuh dengan SELECT ... FOR UPDATE pada post_movement.
    IF NEW.unit IS DISTINCT FROM OLD.unit THEN
      IF EXISTS (SELECT 1 FROM public.movements m WHERE m.item_id = OLD.id) THEN
        RAISE EXCEPTION 'Satuan tidak dapat diubah karena barang sudah memiliki riwayat mutasi'
          USING ERRCODE = 'P0001', DETAIL = 'UNIT_LOCKED';
      END IF;
    END IF;
  END IF;

  RETURN NEW;
END;
$$;

CREATE TRIGGER items_normalize_guard_trg
BEFORE INSERT OR UPDATE ON public.items
FOR EACH ROW EXECUTE FUNCTION app_private.normalize_and_guard_item();

-- Trigger normalisasi timestamp profiles
CREATE OR REPLACE FUNCTION app_private.normalize_profile()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = ''
AS $$
BEGIN
  NEW.display_name := btrim(NEW.display_name);
  IF TG_OP = 'INSERT' THEN
    NEW.created_at := COALESCE(NEW.created_at, clock_timestamp());
    NEW.updated_at := NEW.created_at;
  ELSE
    NEW.created_at := OLD.created_at;
    NEW.updated_at := clock_timestamp();
  END IF;
  RETURN NEW;
END;
$$;

CREATE TRIGGER profiles_normalize_trg
BEFORE INSERT OR UPDATE ON public.profiles
FOR EACH ROW EXECUTE FUNCTION app_private.normalize_profile();
