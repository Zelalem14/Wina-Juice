import { createClient, SupabaseClient } from '@supabase/supabase-js';
import type { MenuItem, MenuCategory } from '../types';

// Load Supabase cloud credentials from Vite / Vercel environment variables
const supabaseUrl = (
  import.meta.env.VITE_SUPABASE_URL ||
  import.meta.env.NEXT_PUBLIC_SUPABASE_URL ||
  ''
).trim();
const supabaseAnonKey = (
  import.meta.env.VITE_SUPABASE_ANON_KEY ||
  import.meta.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ||
  ''
).trim();

export const isSupabaseConfigured = Boolean(
  supabaseUrl &&
  supabaseAnonKey &&
  supabaseUrl.startsWith('http') &&
  !supabaseUrl.includes('placeholder') &&
  !supabaseUrl.includes('your-project')
);

export const supabase: SupabaseClient | null = isSupabaseConfigured
  ? createClient(supabaseUrl, supabaseAnonKey, {
      auth: {
        persistSession: false,
        autoRefreshToken: false,
      },
      realtime: {
        params: {
          eventsPerSecond: 10,
        },
      },
    })
  : null;

/**
 * Maps Supabase PostgreSQL snake_case row to frontend MenuItem
 */
export function mapDbRowToMenuItem(row: any): MenuItem {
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

/**
 * Maps frontend MenuItem to Supabase PostgreSQL snake_case row
 */
export function mapMenuItemToDbRow(item: Partial<MenuItem>): Record<string, any> {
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

/**
 * Maps Supabase PostgreSQL snake_case row to frontend MenuCategory
 */
export function mapDbRowToCategory(row: any): MenuCategory {
  return {
    id: row.id,
    nameAm: row.name_am || '',
    nameEn: row.name_en || '',
    iconName: row.icon_name || 'Utensils',
    themeColor: (row.theme_color as any) || 'green',
    side: (row.side as any) || 1,
    description: row.description || '',
    image: row.image || '',
  };
}

/**
 * Maps frontend MenuCategory to Supabase PostgreSQL snake_case row
 */
export function mapCategoryToDbRow(cat: Partial<MenuCategory>): Record<string, any> {
  const row: Record<string, any> = {};
  if (cat.id !== undefined) row.id = cat.id;
  if (cat.nameAm !== undefined) row.name_am = cat.nameAm;
  if (cat.nameEn !== undefined) row.name_en = cat.nameEn;
  if (cat.iconName !== undefined) row.icon_name = cat.iconName;
  if (cat.themeColor !== undefined) row.theme_color = cat.themeColor;
  if (cat.side !== undefined) row.side = cat.side;
  if (cat.description !== undefined) row.description = cat.description;
  if (cat.image !== undefined) row.image = cat.image;
  row.updated_at = new Date().toISOString();
  return row;
}
