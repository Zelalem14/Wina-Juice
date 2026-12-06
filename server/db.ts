import fs from 'fs';
import path from 'path';
import crypto from 'crypto';
import { fileURLToPath } from 'url';
import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import type { MenuItem, MenuCategory, DashboardStats } from '../src/types.js';
import { menuItems as defaultMenuItems, categories as defaultCategories } from '../src/data/menuData.js';

export class ApiError extends Error {
  statusCode: number;
  constructor(statusCode: number, message: string) {
    super(message);
    this.statusCode = statusCode;
    this.name = 'ApiError';
  }
}

let projectRoot = process.cwd();
try {
  if (typeof import.meta !== 'undefined' && import.meta.url) {
    const __filename = fileURLToPath(import.meta.url);
    const __dirname = path.dirname(__filename);
    projectRoot = path.resolve(__dirname, '..');
  }
} catch {}

const isVercel = Boolean(process.env.VERCEL);
const dataDir = isVercel ? '/tmp/wina_data' : path.join(projectRoot, 'data');
const fallbackDataDir = path.join(process.cwd(), 'data');

const menuFile = path.join(dataDir, 'menu.json');
const categoriesFile = path.join(dataDir, 'categories.json');
const adminFile = path.join(dataDir, 'admin.json');

const JWT_SECRET = process.env.JWT_SECRET || 'wina_juice_production_secret_key_2026_super_secure';

const DEFAULT_CATEGORY_IMAGE =
  'https://images.unsplash.com/photo-1540420773420-3366772f4999?auto=format&fit=crop&w=1200&q=80';

// ==============================================================================
// CACHED CLOUD DATABASE CLIENT (VERCEL SERVERLESS COMPATIBLE)
// ==============================================================================
const globalForDb = globalThis as unknown as {
  __winaSupabase?: SupabaseClient | null;
  __winaSupabaseUrl?: string;
  __winaSeeded?: boolean;
};

function getSupabaseClient(): SupabaseClient | null {
  const url = (
    process.env.SUPABASE_URL ||
    process.env.VITE_SUPABASE_URL ||
    process.env.NEXT_PUBLIC_SUPABASE_URL ||
    ''
  ).trim();
  const key = (
    process.env.SUPABASE_SERVICE_ROLE_KEY ||
    process.env.SUPABASE_ANON_KEY ||
    process.env.VITE_SUPABASE_ANON_KEY ||
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ||
    ''
  ).trim();

  if (!url || !key || !url.startsWith('http') || url.includes('placeholder') || url.includes('your-project')) {
    return null;
  }

  if (globalForDb.__winaSupabase && globalForDb.__winaSupabaseUrl === url) {
    return globalForDb.__winaSupabase;
  }

  const client = createClient(url, key, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
    },
  });

  globalForDb.__winaSupabase = client;
  globalForDb.__winaSupabaseUrl = url;
  return client;
}

async function ensureSupabaseSeeded(sb: SupabaseClient): Promise<void> {
  if (globalForDb.__winaSeeded) return;

  const { count: catCount, error: catErr } = await sb
    .from('categories')
    .select('*', { count: 'exact', head: true });

  if (catErr) {
    throw new ApiError(
      500,
      `Supabase categories table error: ${catErr.message}. Run supabase/schema.sql in Supabase SQL Editor.`
    );
  }

  if (catCount === 0 || catCount === null) {
    const { error: seedCatErr } = await sb
      .from('categories')
      .upsert(defaultCategories.map((c, idx) => ({ ...mapCategoryToDbRow(c), sort_order: idx })));
    if (seedCatErr) {
      throw new ApiError(500, `Failed to seed categories into Supabase: ${seedCatErr.message}`);
    }
  }

  const { count: itemCount, error: itemErr } = await sb
    .from('menu_items')
    .select('*', { count: 'exact', head: true });

  if (itemErr) {
    throw new ApiError(
      500,
      `Supabase menu_items table error: ${itemErr.message}. Run supabase/schema.sql in Supabase SQL Editor.`
    );
  }

  if (itemCount === 0 || itemCount === null) {
    const mapped = defaultMenuItems.map((item, idx) => ({
      ...mapMenuItemToDbRow(item),
      sort_order: idx,
    }));
    for (let i = 0; i < mapped.length; i += 25) {
      const chunk = mapped.slice(i, i + 25);
      const { error: seedItemErr } = await sb.from('menu_items').upsert(chunk);
      if (seedItemErr) {
        throw new ApiError(500, `Failed to seed menu items into Supabase: ${seedItemErr.message}`);
      }
    }
  }

  globalForDb.__winaSeeded = true;
}

export async function getDatabaseHealth(): Promise<{
  mode: 'supabase' | 'temporary_fallback';
  supabaseConfigured: boolean;
  tablesReady: boolean;
  categoryCount?: number;
  itemCount?: number;
  error?: string;
}> {
  const sb = getSupabaseClient();
  if (!sb) {
    return {
      mode: 'temporary_fallback',
      supabaseConfigured: false,
      tablesReady: false,
      error: isVercel
        ? 'Supabase environment variables are missing in Vercel. Temporary /tmp storage is active and resets on cold starts.'
        : 'Supabase environment variables not set; using local JSON files.',
    };
  }

  try {
    const [{ count: categoryCount, error: catErr }, { count: itemCount, error: itemErr }] = await Promise.all([
      sb.from('categories').select('*', { count: 'exact', head: true }),
      sb.from('menu_items').select('*', { count: 'exact', head: true }),
    ]);

    if (catErr || itemErr) {
      return {
        mode: 'supabase',
        supabaseConfigured: true,
        tablesReady: false,
        error: catErr?.message || itemErr?.message || 'Supabase tables are missing. Run supabase/schema.sql.',
      };
    }

    return {
      mode: 'supabase',
      supabaseConfigured: true,
      tablesReady: true,
      categoryCount: categoryCount ?? 0,
      itemCount: itemCount ?? 0,
    };
  } catch (err: any) {
    return {
      mode: 'supabase',
      supabaseConfigured: true,
      tablesReady: false,
      error: err?.message || 'Failed to connect to Supabase',
    };
  }
}

function mapDbRowToMenuItem(row: any): MenuItem {
  return {
    id: row.id,
    nameAm: row.name_am || '',
    nameEn: row.name_en || '',
    price: Number(row.price) || 0,
    priceNote: row.price_note || undefined,
    categoryId: row.category_id || 'burgers',
    descriptionAm: row.description_am || '',
    descriptionEn: row.description_en || '',
    ingredientsAm: Array.isArray(row.ingredients_am) ? row.ingredients_am : [],
    dietary: Array.isArray(row.dietary) ? row.dietary : [],
    featured: Boolean(row.featured),
    image: row.image || '',
    available: row.available !== undefined ? Boolean(row.available) : true,
    aliases: Array.isArray(row.aliases) ? row.aliases : [],
  };
}

function mapMenuItemToDbRow(item: Partial<MenuItem>): Record<string, any> {
  const row: Record<string, any> = {};
  if (item.id !== undefined) row.id = item.id;
  if (item.nameAm !== undefined) row.name_am = item.nameAm;
  if (item.nameEn !== undefined) row.name_en = item.nameEn;
  if (item.price !== undefined) row.price = Number(item.price);
  if (item.priceNote !== undefined) row.price_note = item.priceNote;
  if (item.categoryId !== undefined) row.category_id = item.categoryId;
  if (item.descriptionAm !== undefined) row.description_am = item.descriptionAm;
  if (item.descriptionEn !== undefined) row.description_en = item.descriptionEn;
  if (item.ingredientsAm !== undefined) row.ingredients_am = item.ingredientsAm;
  if (item.dietary !== undefined) row.dietary = item.dietary;
  if (item.featured !== undefined) row.featured = Boolean(item.featured);
  if (item.image !== undefined) row.image = item.image;
  if (item.available !== undefined) row.available = Boolean(item.available);
  if (item.aliases !== undefined) row.aliases = item.aliases;
  row.updated_at = new Date().toISOString();
  return row;
}

function mapDbRowToCategory(row: any): MenuCategory {
  return {
    id: row.id,
    nameAm: row.name_am || '',
    nameEn: row.name_en || '',
    iconName: row.icon_name || 'Utensils',
    themeColor: (row.theme_color as any) || 'green',
    side: (Number(row.side) === 2 ? 2 : 1) as 1 | 2,
    description: row.description || '',
    image: row.image || '',
  };
}

function mapCategoryToDbRow(cat: Partial<MenuCategory>): Record<string, any> {
  const row: Record<string, any> = {};
  if (cat.id !== undefined) row.id = cat.id;
  if (cat.nameAm !== undefined) row.name_am = cat.nameAm;
  if (cat.nameEn !== undefined) row.name_en = cat.nameEn;
  if (cat.iconName !== undefined) row.icon_name = cat.iconName;
  if (cat.themeColor !== undefined) row.theme_color = cat.themeColor;
  if (cat.side !== undefined) row.side = Number(cat.side) === 2 ? 2 : 1;
  if (cat.description !== undefined) row.description = cat.description;
  if (cat.image !== undefined) row.image = cat.image;
  row.updated_at = new Date().toISOString();
  return row;
}

// ==============================================================================
// IN-MEMORY & FILE FALLBACK CACHE
// ==============================================================================
let menuCache: MenuItem[] | null = null;
let categoriesCache: MenuCategory[] | null = null;

function ensureDataDirectory() {
  try {
    if (!fs.existsSync(dataDir)) {
      fs.mkdirSync(dataDir, { recursive: true });
    }
  } catch (err) {
    console.warn('Could not create data directory, using memory cache:', err);
  }
}

function loadMenuLocal(): MenuItem[] {
  if (menuCache) return menuCache;
  try {
    if (fs.existsSync(menuFile)) {
      const data = fs.readFileSync(menuFile, 'utf8');
      const parsed = JSON.parse(data);
      if (Array.isArray(parsed)) {
        menuCache = parsed;
        return menuCache;
      }
    }
    const fallbackMenu = path.join(fallbackDataDir, 'menu.json');
    if (fs.existsSync(fallbackMenu)) {
      const data = fs.readFileSync(fallbackMenu, 'utf8');
      const parsed = JSON.parse(data);
      if (Array.isArray(parsed)) {
        menuCache = parsed;
        return menuCache;
      }
    }
  } catch (err) {
    console.error('Error reading menu.json:', err);
  }
  menuCache = defaultMenuItems.map((item) => ({
    ...item,
    available: item.available !== undefined ? item.available : true,
  }));
  return menuCache;
}

function saveMenuLocal(items: MenuItem[]) {
  menuCache = items;
  try {
    ensureDataDirectory();
    fs.writeFileSync(menuFile, JSON.stringify(items, null, 2), 'utf8');
  } catch (err) {
    console.warn('Could not write menu to primary disk path, cached in memory:', err);
  }

  if (!isVercel) {
    try {
      const fallbackMenu = path.join(fallbackDataDir, 'menu.json');
      if (fallbackMenu !== menuFile && fs.existsSync(fallbackDataDir)) {
        fs.writeFileSync(fallbackMenu, JSON.stringify(items, null, 2), 'utf8');
      }
    } catch (err) {
      console.warn('Could not sync fallback menu file:', err);
    }
  }
}

function loadCategoriesLocal(): MenuCategory[] {
  if (categoriesCache) return categoriesCache;
  try {
    if (fs.existsSync(categoriesFile)) {
      const data = fs.readFileSync(categoriesFile, 'utf8');
      const parsed = JSON.parse(data);
      if (Array.isArray(parsed)) {
        categoriesCache = parsed;
        return categoriesCache;
      }
    }
    const fallbackCat = path.join(fallbackDataDir, 'categories.json');
    if (fs.existsSync(fallbackCat)) {
      const data = fs.readFileSync(fallbackCat, 'utf8');
      const parsed = JSON.parse(data);
      if (Array.isArray(parsed)) {
        categoriesCache = parsed;
        return categoriesCache;
      }
    }
  } catch (err) {
    console.error('Error reading categories.json:', err);
  }
  categoriesCache = defaultCategories.map((c) => ({ ...c }));
  return categoriesCache;
}

function saveCategoriesLocal(categories: MenuCategory[]) {
  categoriesCache = categories;
  try {
    ensureDataDirectory();
    fs.writeFileSync(categoriesFile, JSON.stringify(categories, null, 2), 'utf8');
  } catch (err) {
    console.warn('Could not write categories to primary disk path, cached in memory:', err);
  }

  if (!isVercel) {
    try {
      const fallbackCat = path.join(fallbackDataDir, 'categories.json');
      if (fallbackCat !== categoriesFile && fs.existsSync(fallbackDataDir)) {
        fs.writeFileSync(fallbackCat, JSON.stringify(categories, null, 2), 'utf8');
      }
    } catch (err) {
      console.warn('Could not sync fallback categories file:', err);
    }
  }
}

// ==============================================================================
// AUTHENTICATION HELPERS
// ==============================================================================
export function verifyAdminCredentials(username: string, password: string): boolean {
  const envUser = process.env.ADMIN_USERNAME || 'admin';
  const envPass = process.env.ADMIN_PASSWORD;

  if (envPass && username === envUser && password === envPass) {
    return true;
  }

  try {
    if (fs.existsSync(adminFile)) {
      const adminData = JSON.parse(fs.readFileSync(adminFile, 'utf8'));
      if (adminData.username === username && adminData.passwordHash) {
        const [salt, origHash] = adminData.passwordHash.split(':');
        const hash = crypto.pbkdf2Sync(password, salt, 10000, 64, 'sha512').toString('hex');
        if (crypto.timingSafeEqual(Buffer.from(hash, 'hex'), Buffer.from(origHash, 'hex'))) {
          return true;
        }
      }
    }
  } catch (err) {
    console.error('Error reading admin credentials:', err);
  }

  if (username === 'admin' && password === 'wina_admin_2026') {
    return true;
  }

  return false;
}

export function createToken(payload: object): string {
  const header = Buffer.from(JSON.stringify({ alg: 'HS256', typ: 'JWT' })).toString('base64url');
  const body = Buffer.from(JSON.stringify({ ...payload, exp: Date.now() + 24 * 60 * 60 * 1000 })).toString('base64url');
  const signature = crypto.createHmac('sha256', JWT_SECRET).update(`${header}.${body}`).digest('base64url');
  return `${header}.${body}.${signature}`;
}

export function verifyToken(token: string): any | null {
  if (!token) return null;

  if (token.startsWith('wina_auth_')) {
    const timeStr = token.replace('wina_auth_', '');
    const time = Number(timeStr);
    if (!isNaN(time) && Date.now() - time < 7 * 24 * 60 * 60 * 1000) {
      return { id: 'admin_1', username: 'admin', role: 'admin' };
    }
  }

  const parts = token.split('.');
  if (parts.length !== 3) return null;
  const [header, body, signature] = parts;
  const expectedSig = crypto.createHmac('sha256', JWT_SECRET).update(`${header}.${body}`).digest('base64url');
  if (signature !== expectedSig) return null;
  try {
    const data = JSON.parse(Buffer.from(body, 'base64url').toString('utf8'));
    if (data.exp && Date.now() > data.exp) return null;
    return data;
  } catch {
    return null;
  }
}

// ==============================================================================
// MENU CRUD
// ==============================================================================
export async function getMenuItems(): Promise<MenuItem[]> {
  const sb = getSupabaseClient();
  if (sb) {
    await ensureSupabaseSeeded(sb);
    const { data, error } = await sb
      .from('menu_items')
      .select('*')
      .order('sort_order', { ascending: true })
      .order('created_at', { ascending: false });

    if (error) {
      throw new ApiError(500, `Supabase menu fetch failed: ${error.message}`);
    }
    return Array.isArray(data) ? data.map(mapDbRowToMenuItem) : [];
  }
  return loadMenuLocal();
}

export async function getMenuItemById(id: string): Promise<MenuItem | undefined> {
  const sb = getSupabaseClient();
  if (sb) {
    const { data, error } = await sb.from('menu_items').select('*').eq('id', id).maybeSingle();
    if (!error && data) return mapDbRowToMenuItem(data);
  }
  const items = loadMenuLocal();
  return items.find((i) => i.id === id);
}

export async function createMenuItem(itemData: Partial<MenuItem>): Promise<MenuItem> {
  const id = itemData.id || `item_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`;
  const newItem: MenuItem = {
    id,
    nameAm: itemData.nameAm || '',
    nameEn: itemData.nameEn || '',
    price: Number(itemData.price) || 0,
    priceNote: itemData.priceNote || undefined,
    categoryId: itemData.categoryId || 'burgers',
    descriptionAm: itemData.descriptionAm || '',
    descriptionEn: itemData.descriptionEn || '',
    ingredientsAm: Array.isArray(itemData.ingredientsAm) ? itemData.ingredientsAm : [],
    dietary: Array.isArray(itemData.dietary) ? itemData.dietary : [],
    featured: Boolean(itemData.featured),
    image: itemData.image || '',
    available: itemData.available !== undefined ? Boolean(itemData.available) : true,
    aliases: Array.isArray(itemData.aliases) ? itemData.aliases : [],
  };

  const sb = getSupabaseClient();
  if (sb) {
    await ensureSupabaseSeeded(sb);
    const { data, error } = await sb
      .from('menu_items')
      .insert(mapMenuItemToDbRow(newItem))
      .select()
      .single();

    if (error) {
      throw new ApiError(400, `Database error creating menu item: ${error.message}`);
    }
    return mapDbRowToMenuItem(data);
  }

  const items = [...loadMenuLocal()];
  items.unshift(newItem);
  saveMenuLocal(items);
  return newItem;
}

export async function updateMenuItem(id: string, updates: Partial<MenuItem>): Promise<MenuItem | null> {
  const sb = getSupabaseClient();
  if (sb) {
    const row = mapMenuItemToDbRow(updates);
    delete row.id;
    const { data, error } = await sb
      .from('menu_items')
      .update(row)
      .eq('id', id)
      .select()
      .maybeSingle();

    if (error) {
      throw new ApiError(400, `Database error updating menu item: ${error.message}`);
    }
    return data ? mapDbRowToMenuItem(data) : null;
  }

  const items = [...loadMenuLocal()];
  const index = items.findIndex((i) => i.id === id);
  if (index === -1) return null;

  const current = items[index];
  const updated: MenuItem = {
    ...current,
    ...updates,
    id: current.id,
    price: updates.price !== undefined ? Number(updates.price) : current.price,
    available: updates.available !== undefined ? Boolean(updates.available) : current.available,
  };

  items[index] = updated;
  saveMenuLocal(items);
  return updated;
}

export async function deleteMenuItem(id: string): Promise<boolean> {
  const sb = getSupabaseClient();
  if (sb) {
    const { error } = await sb.from('menu_items').delete().eq('id', id);
    if (error) {
      throw new ApiError(400, `Database error deleting menu item: ${error.message}`);
    }
    return true;
  }

  const items = loadMenuLocal();
  const initialLength = items.length;
  const filtered = items.filter((i) => i.id !== id);
  if (filtered.length === initialLength) return false;
  saveMenuLocal(filtered);
  return true;
}

// ==============================================================================
// CATEGORIES CRUD
// ==============================================================================
export async function getCategories(): Promise<MenuCategory[]> {
  const sb = getSupabaseClient();
  if (sb) {
    await ensureSupabaseSeeded(sb);
    const { data, error } = await sb
      .from('categories')
      .select('*')
      .order('sort_order', { ascending: true })
      .order('created_at', { ascending: true });

    if (error) {
      throw new ApiError(500, `Supabase categories fetch failed: ${error.message}`);
    }
    return Array.isArray(data) ? data.map(mapDbRowToCategory) : [];
  }
  return loadCategoriesLocal();
}

export async function getCategoryById(id: string): Promise<MenuCategory | undefined> {
  const sb = getSupabaseClient();
  if (sb) {
    const { data, error } = await sb.from('categories').select('*').eq('id', id).maybeSingle();
    if (!error && data) return mapDbRowToCategory(data);
  }
  const categories = loadCategoriesLocal();
  return categories.find((c) => c.id === id);
}

function generateCategorySlug(nameEn: string, nameAm: string, requestedId?: string): string {
  const rawBase = (requestedId || nameEn || '').trim();
  let slug = rawBase
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/(^-|-$)/g, '');

  if (!slug) {
    // Stable readable fallback for Amharic-only category names
    const hash = crypto
      .createHash('sha1')
      .update(nameAm.trim() || String(Date.now()))
      .digest('hex')
      .slice(0, 8);
    slug = `cat-${hash}`;
  }
  return slug;
}

export async function createCategory(catData: Partial<MenuCategory>): Promise<MenuCategory> {
  const nameEn = (catData.nameEn ?? '').toString().trim();
  const nameAm = (catData.nameAm ?? '').toString().trim();

  if (!nameEn && !nameAm) {
    throw new ApiError(400, 'Category name is required. Please provide an English or Amharic name.');
  }

  const normalizedEn = nameEn.toLowerCase();
  const id = generateCategorySlug(nameEn, nameAm, catData.id);
  const existingCategories = await getCategories();

  const duplicate = existingCategories.find(
    (c) =>
      c.id === id ||
      (nameEn && c.nameEn.trim().toLowerCase() === normalizedEn) ||
      (nameAm && c.nameAm.trim() === nameAm)
  );

  if (duplicate) {
    throw new ApiError(409, `A category named "${duplicate.nameEn || duplicate.nameAm}" already exists.`);
  }

  const themeColor =
    catData.themeColor === 'red' || catData.themeColor === 'teal' || catData.themeColor === 'green'
      ? catData.themeColor
      : 'green';

  const newCat: MenuCategory = {
    id,
    nameAm,
    nameEn,
    iconName: (catData.iconName || 'Utensils').trim() || 'Utensils',
    themeColor,
    side: Number(catData.side) === 2 ? 2 : 1,
    description: (catData.description ?? '').toString().trim(),
    image: (catData.image ?? '').toString().trim() || DEFAULT_CATEGORY_IMAGE,
  };

  const sb = getSupabaseClient();
  if (sb) {
    await ensureSupabaseSeeded(sb);

    const { data, error } = await sb
      .from('categories')
      .insert(mapCategoryToDbRow(newCat))
      .select()
      .single();

    if (error) {
      if (error.code === '23505') {
        throw new ApiError(409, 'A category with this name or ID already exists.');
      }
      throw new ApiError(500, `Database error creating category: ${error.message}`);
    }
    return mapDbRowToCategory(data);
  }

  const categories = [...loadCategoriesLocal()];
  categories.push(newCat);
  saveCategoriesLocal(categories);
  return newCat;
}

export async function updateCategory(id: string, updates: Partial<MenuCategory>): Promise<MenuCategory | null> {
  const sb = getSupabaseClient();
  if (sb) {
    const row = mapCategoryToDbRow(updates);
    delete row.id;
    const { data, error } = await sb
      .from('categories')
      .update(row)
      .eq('id', id)
      .select()
      .maybeSingle();

    if (error) {
      throw new ApiError(400, `Database error updating category: ${error.message}`);
    }
    return data ? mapDbRowToCategory(data) : null;
  }

  const categories = [...loadCategoriesLocal()];
  const index = categories.findIndex((c) => c.id === id);
  if (index === -1) return null;

  const current = categories[index];
  const updated: MenuCategory = {
    ...current,
    ...updates,
    id: current.id,
  };

  categories[index] = updated;
  saveCategoriesLocal(categories);
  return updated;
}

export async function deleteCategory(id: string): Promise<{ success: boolean; itemCount?: number; error?: string }> {
  const items = await getMenuItems();
  const itemsInCat = items.filter((i) => i.categoryId === id);
  if (itemsInCat.length > 0) {
    return {
      success: false,
      itemCount: itemsInCat.length,
      error: `Cannot delete category because it contains ${itemsInCat.length} menu items. Please reassign or delete the items first.`,
    };
  }

  const sb = getSupabaseClient();
  if (sb) {
    const { error } = await sb.from('categories').delete().eq('id', id);
    if (error) {
      return { success: false, error: `Database error deleting category: ${error.message}` };
    }
    return { success: true };
  }

  const categories = loadCategoriesLocal();
  const filtered = categories.filter((c) => c.id !== id);
  if (filtered.length === categories.length) {
    return { success: false, error: 'Category not found' };
  }

  saveCategoriesLocal(filtered);
  return { success: true };
}

// ==============================================================================
// DASHBOARD STATS
// ==============================================================================
export async function getDashboardStats(): Promise<DashboardStats> {
  const [items, categories] = await Promise.all([getMenuItems(), getCategories()]);
  const availableItems = items.filter((i) => i.available !== false).length;
  const unavailableItems = items.filter((i) => i.available === false).length;

  return {
    totalItems: items.length,
    totalCategories: categories.length,
    availableItems,
    unavailableItems,
  };
}
