-- ==============================================================================
-- WINA JUICE CENTRALIZED CLOUD DATABASE SCHEMA (SUPABASE POSTGRESQL)
-- ==============================================================================

-- 1. Create categories table
CREATE TABLE IF NOT EXISTS categories (
  id TEXT PRIMARY KEY,
  name_am TEXT NOT NULL,
  name_en TEXT NOT NULL,
  icon_name TEXT NOT NULL,
  theme_color TEXT NOT NULL DEFAULT 'green',
  side INTEGER DEFAULT 1,
  description TEXT,
  image TEXT,
  sort_order INTEGER DEFAULT 0,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- 2. Create menu_items table
CREATE TABLE IF NOT EXISTS menu_items (
  id TEXT PRIMARY KEY,
  name_am TEXT NOT NULL,
  name_en TEXT NOT NULL,
  price NUMERIC NOT NULL,
  price_note TEXT,
  category_id TEXT NOT NULL REFERENCES categories(id) ON UPDATE CASCADE ON DELETE RESTRICT,
  description_am TEXT,
  description_en TEXT,
  ingredients_am JSONB DEFAULT '[]'::jsonb,
  dietary JSONB DEFAULT '[]'::jsonb,
  featured BOOLEAN DEFAULT false,
  image TEXT,
  available BOOLEAN DEFAULT true,
  aliases JSONB DEFAULT '[]'::jsonb,
  sort_order INTEGER DEFAULT 0,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- 3. Create admin_users table for centralized authentication
CREATE TABLE IF NOT EXISTS admin_users (
  id TEXT PRIMARY KEY,
  username TEXT UNIQUE NOT NULL,
  password_hash TEXT NOT NULL,
  role TEXT DEFAULT 'admin',
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- 4. Enable Row Level Security (RLS)
ALTER TABLE categories ENABLE ROW LEVEL SECURITY;
ALTER TABLE menu_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE admin_users ENABLE ROW LEVEL SECURITY;

-- 5. Public read access policies (anyone can read the live menu)
DROP POLICY IF EXISTS "Public can view categories" ON categories;
CREATE POLICY "Public can view categories" ON categories
  FOR SELECT USING (true);

DROP POLICY IF EXISTS "Public can view menu items" ON menu_items;
CREATE POLICY "Public can view menu items" ON menu_items
  FOR SELECT USING (true);

-- 6. Modification policies (allow full CRUD with anon / service key)
DROP POLICY IF EXISTS "Allow anon all on categories" ON categories;
CREATE POLICY "Allow anon all on categories" ON categories
  FOR ALL USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS "Allow anon all on menu_items" ON menu_items;
CREATE POLICY "Allow anon all on menu_items" ON menu_items
  FOR ALL USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS "Allow anon all on admin_users" ON admin_users;
CREATE POLICY "Allow anon all on admin_users" ON admin_users
  FOR ALL USING (true) WITH CHECK (true);

-- 7. Enable Realtime broadcasting for live cross-device synchronization
BEGIN;
  DROP PUBLICATION IF EXISTS supabase_realtime;
  CREATE PUBLICATION supabase_realtime FOR TABLE categories, menu_items;
COMMIT;
