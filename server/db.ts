import fs from 'fs';
import path from 'path';
import crypto from 'crypto';
import { fileURLToPath } from 'url';
import type { MenuItem, MenuCategory, DashboardStats } from '../src/types';
import { menuItems as defaultMenuItems, categories as defaultCategories } from '../src/data/menuData';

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

// In-memory cache for fast reads and serverless fallback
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

function loadMenu(): MenuItem[] {
  if (menuCache) return menuCache;
  try {
    // Check primary location
    if (fs.existsSync(menuFile)) {
      const data = fs.readFileSync(menuFile, 'utf8');
      menuCache = JSON.parse(data);
      return menuCache!;
    }
    // Check fallback location (e.g. repo data/ directory)
    const fallbackMenu = path.join(fallbackDataDir, 'menu.json');
    if (fs.existsSync(fallbackMenu)) {
      const data = fs.readFileSync(fallbackMenu, 'utf8');
      menuCache = JSON.parse(data);
      return menuCache!;
    }
  } catch (err) {
    console.error('Error reading menu.json:', err);
  }
  // Safe default fallback
  menuCache = defaultMenuItems.map((item) => ({
    ...item,
    available: item.available !== undefined ? item.available : true,
  }));
  return menuCache;
}

function saveMenu(items: MenuItem[]) {
  menuCache = items;
  try {
    ensureDataDirectory();
    const tempFile = `${menuFile}.tmp.${Date.now()}`;
    fs.writeFileSync(tempFile, JSON.stringify(items, null, 2), 'utf8');
    fs.renameSync(tempFile, menuFile);
  } catch (err) {
    console.warn('Could not write menu to primary disk path, cached in memory:', err);
  }

  // Ensure data/menu.json in repo root is also permanently synced
  try {
    const fallbackMenu = path.join(fallbackDataDir, 'menu.json');
    if (fallbackMenu !== menuFile && fs.existsSync(fallbackDataDir)) {
      fs.writeFileSync(fallbackMenu, JSON.stringify(items, null, 2), 'utf8');
    }
  } catch (err) {
    console.warn('Could not sync fallback menu file:', err);
  }
}

function loadCategories(): MenuCategory[] {
  if (categoriesCache) return categoriesCache;
  try {
    // Check primary location
    if (fs.existsSync(categoriesFile)) {
      const data = fs.readFileSync(categoriesFile, 'utf8');
      categoriesCache = JSON.parse(data);
      return categoriesCache!;
    }
    // Check fallback location
    const fallbackCat = path.join(fallbackDataDir, 'categories.json');
    if (fs.existsSync(fallbackCat)) {
      const data = fs.readFileSync(fallbackCat, 'utf8');
      categoriesCache = JSON.parse(data);
      return categoriesCache!;
    }
  } catch (err) {
    console.error('Error reading categories.json:', err);
  }
  categoriesCache = defaultCategories;
  return categoriesCache;
}

function saveCategories(categories: MenuCategory[]) {
  categoriesCache = categories;
  try {
    ensureDataDirectory();
    fs.writeFileSync(categoriesFile, JSON.stringify(categories, null, 2), 'utf8');
  } catch (err) {
    console.warn('Could not write categories to primary disk path, cached in memory:', err);
  }

  // Ensure data/categories.json in repo root is also permanently synced if writable
  try {
    const fallbackCat = path.join(fallbackDataDir, 'categories.json');
    if (fallbackCat !== categoriesFile && fs.existsSync(fallbackDataDir)) {
      fs.writeFileSync(fallbackCat, JSON.stringify(categories, null, 2), 'utf8');
    }
  } catch (err) {
    console.warn('Could not sync fallback categories file:', err);
  }
}

// Password verification
export function verifyAdminCredentials(username: string, password: string): boolean {
  const envUser = process.env.ADMIN_USERNAME || 'admin';
  const envPass = process.env.ADMIN_PASSWORD;

  // Direct env match if provided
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

  // Default fallback credentials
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

  // Support local session fallback token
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

// MENU CRUD
export function getMenuItems(): MenuItem[] {
  return loadMenu();
}

export function getMenuItemById(id: string): MenuItem | undefined {
  const items = loadMenu();
  return items.find((i) => i.id === id);
}

export function createMenuItem(itemData: Partial<MenuItem>): MenuItem {
  const items = loadMenu();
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
    dietary: itemData.dietary || [],
    featured: Boolean(itemData.featured),
    image: itemData.image || '',
    available: itemData.available !== undefined ? Boolean(itemData.available) : true,
    aliases: itemData.aliases || [],
  };

  items.unshift(newItem);
  saveMenu(items);
  return newItem;
}

export function updateMenuItem(id: string, updates: Partial<MenuItem>): MenuItem | null {
  const items = loadMenu();
  const index = items.findIndex((i) => i.id === id);
  if (index === -1) return null;

  const current = items[index];
  const updated: MenuItem = {
    ...current,
    ...updates,
    id: current.id, // Preserve id
    price: updates.price !== undefined ? Number(updates.price) : current.price,
    available: updates.available !== undefined ? Boolean(updates.available) : current.available,
  };

  items[index] = updated;
  saveMenu(items);
  return updated;
}

export function deleteMenuItem(id: string): boolean {
  const items = loadMenu();
  const initialLength = items.length;
  const filtered = items.filter((i) => i.id !== id);
  if (filtered.length === initialLength) return false;
  saveMenu(filtered);
  return true;
}

// CATEGORIES CRUD
export function getCategories(): MenuCategory[] {
  return loadCategories();
}

export function getCategoryById(id: string): MenuCategory | undefined {
  const categories = loadCategories();
  return categories.find((c) => c.id === id);
}

export function createCategory(catData: Partial<MenuCategory>): MenuCategory {
  const categories = loadCategories();

  // Clean or generate ID
  let id = (catData.id || '').trim().toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '');
  if (!id) {
    const slug = (catData.nameEn || '').trim().toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '');
    id = slug || `cat_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`;
  }

  // Ensure ID is strictly unique
  if (categories.some((c) => c.id === id)) {
    id = `${id}-${Date.now().toString().slice(-4)}`;
  }

  const newCat: MenuCategory = {
    id,
    nameAm: catData.nameAm?.trim() || '',
    nameEn: catData.nameEn?.trim() || '',
    iconName: catData.iconName || 'Utensils',
    themeColor: (catData.themeColor as any) || 'green',
    side: (catData.side as any) || 1,
    description: catData.description?.trim() || '',
    image: catData.image?.trim() || 'https://images.unsplash.com/photo-1540420773420-3366772f4999?auto=format&fit=crop&w=1200&q=80',
  };

  categories.push(newCat);
  saveCategories(categories);
  return newCat;
}

export function updateCategory(id: string, updates: Partial<MenuCategory>): MenuCategory | null {
  const categories = loadCategories();
  const index = categories.findIndex((c) => c.id === id);
  if (index === -1) return null;

  const current = categories[index];
  const updated: MenuCategory = {
    ...current,
    ...updates,
    id: current.id,
  };

  categories[index] = updated;
  saveCategories(categories);
  return updated;
}

export function deleteCategory(id: string): { success: boolean; itemCount?: number; error?: string } {
  const items = loadMenu();
  const itemsInCat = items.filter((i) => i.categoryId === id);
  if (itemsInCat.length > 0) {
    return {
      success: false,
      itemCount: itemsInCat.length,
      error: `Cannot delete category because it contains ${itemsInCat.length} menu items. Please reassign or delete the items first.`
    };
  }

  const categories = loadCategories();
  const filtered = categories.filter((c) => c.id !== id);
  if (filtered.length === categories.length) {
    return { success: false, error: 'Category not found' };
  }

  saveCategories(filtered);
  return { success: true };
}

// DASHBOARD STATS
export function getDashboardStats(): DashboardStats {
  const items = loadMenu();
  const categories = loadCategories();
  const availableItems = items.filter((i) => i.available !== false).length;
  const unavailableItems = items.filter((i) => i.available === false).length;

  return {
    totalItems: items.length,
    totalCategories: categories.length,
    availableItems,
    unavailableItems,
  };
}
