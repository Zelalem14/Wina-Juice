import {
  supabase,
  isSupabaseConfigured,
  mapDbRowToMenuItem,
  mapMenuItemToDbRow,
  mapDbRowToCategory,
  mapCategoryToDbRow,
} from '../lib/supabase';
import type { MenuItem, MenuCategory } from '../types';
import { menuItems as defaultMenuItems, categories as defaultCategories } from '../data/menuData';

function getAuthHeaders(token?: string | null): Record<string, string> {
  const headers: Record<string, string> = { 'Content-Type': 'application/json' };
  if (token) {
    headers['Authorization'] = `Bearer ${token}`;
  }
  return headers;
}

/**
 * Auto-seeds Supabase cloud database if empty on initial startup
 */
async function autoSeedSupabaseIfEmpty(): Promise<boolean> {
  if (!supabase || !isSupabaseConfigured) return false;

  try {
    const { count: catCount, error: catErr } = await supabase
      .from('categories')
      .select('*', { count: 'exact', head: true });

    if (!catErr && (catCount === 0 || catCount === null)) {
      console.log('Seeding initial categories to Supabase cloud database...');
      for (const cat of defaultCategories) {
        await supabase.from('categories').upsert(mapCategoryToDbRow(cat));
      }
    }

    const { count: itemCount, error: itemErr } = await supabase
      .from('menu_items')
      .select('*', { count: 'exact', head: true });

    if (!itemErr && (itemCount === 0 || itemCount === null)) {
      console.log('Seeding initial menu items to Supabase cloud database...');
      // Batch insert in chunks of 25
      const mapped = defaultMenuItems.map((item, idx) => ({
        ...mapMenuItemToDbRow(item),
        sort_order: idx,
      }));
      for (let i = 0; i < mapped.length; i += 25) {
        const chunk = mapped.slice(i, i + 25);
        await supabase.from('menu_items').upsert(chunk);
      }
      return true;
    }
  } catch (err) {
    console.warn('Auto-seed check notice:', err);
  }
  return false;
}

export const menuService = {
  isCloudConfigured(): boolean {
    return isSupabaseConfigured;
  },

  /**
   * Verify real cloud database connectivity (checks client Supabase OR backend /api/health)
   */
  async checkDatabaseHealth(): Promise<{
    connected: boolean;
    mode: 'supabase' | 'temporary_fallback';
    warning: string | null;
  }> {
    if (isSupabaseConfigured && supabase) {
      try {
        const [{ error: catErr }, { error: itemErr }] = await Promise.all([
          supabase.from('categories').select('*', { count: 'exact', head: true }),
          supabase.from('menu_items').select('*', { count: 'exact', head: true }),
        ]);

        if (catErr || itemErr) {
          const msg = catErr?.message || itemErr?.message || 'Supabase tables missing';
          return {
            connected: false,
            mode: 'temporary_fallback',
            warning: `Supabase connected, but database tables are not ready (${msg}). Open Supabase SQL Editor and run supabase/schema.sql.`,
          };
        }

        return { connected: true, mode: 'supabase', warning: null };
      } catch (err: any) {
        return {
          connected: false,
          mode: 'temporary_fallback',
          warning: `Could not reach Supabase: ${err?.message || 'Unknown error'}`,
        };
      }
    }

    try {
      const res = await fetch('/api/health', {
        headers: { 'Cache-Control': 'no-cache', Pragma: 'no-cache' },
      });
      if (res.ok) {
        const ct = res.headers.get('content-type') || '';
        if (ct.includes('application/json')) {
          const data = await res.json();
          if (data.mode === 'supabase' && data.tablesReady) {
            return { connected: true, mode: 'supabase', warning: null };
          }
          if (data.mode === 'supabase' && !data.tablesReady) {
            return {
              connected: false,
              mode: 'temporary_fallback',
              warning: `Supabase env vars found on server, but tables are missing (${data.error || ''}). Run supabase/schema.sql in Supabase SQL Editor.`,
            };
          }
          return {
            connected: false,
            mode: 'temporary_fallback',
            warning:
              data.error ||
              'Supabase is not connected yet. Changes will be erased when the server restarts. Add VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY in Vercel and Redeploy.',
          };
        }
      }
    } catch {}

    return {
      connected: false,
      mode: 'temporary_fallback',
      warning:
        'Supabase environment variables are not loaded. Add VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY in Vercel and click Redeploy.',
    };
  },

  /**
   * Fetch all menu items from centralized cloud database or API server
   */
  async fetchMenuItems(): Promise<MenuItem[]> {
    // 1. If Supabase cloud database is configured
    if (isSupabaseConfigured && supabase) {
      try {
        const { data, error } = await supabase
          .from('menu_items')
          .select('*')
          .order('sort_order', { ascending: true })
          .order('created_at', { ascending: false });

        if (error) throw error;

        if (Array.isArray(data) && data.length > 0) {
          return data.map(mapDbRowToMenuItem);
        }

        // Auto-seed if newly created database
        const seeded = await autoSeedSupabaseIfEmpty();
        if (seeded) {
          const { data: recheck } = await supabase
            .from('menu_items')
            .select('*')
            .order('sort_order', { ascending: true });
          if (recheck && recheck.length > 0) {
            return recheck.map(mapDbRowToMenuItem);
          }
        }
      } catch (err) {
        console.warn('Supabase fetch error, attempting API fallback:', err);
      }
    }

    // 2. Centralized Server API fallback (/api/menu)
    const res = await fetch('/api/menu', {
      headers: { 'Cache-Control': 'no-cache', Pragma: 'no-cache' },
    });
    if (!res.ok) {
      throw new Error(`Failed to fetch menu: ${res.status} ${res.statusText}`);
    }
    const ct = res.headers.get('content-type') || '';
    if (!ct.includes('application/json')) {
      throw new Error('Server returned non-JSON response');
    }
    const items = await res.json();
    if (!Array.isArray(items)) {
      throw new Error('Invalid menu data format from server');
    }
    return items;
  },

  /**
   * Fetch all categories from centralized cloud database or API server
   */
  async fetchCategories(): Promise<MenuCategory[]> {
    if (isSupabaseConfigured && supabase) {
      try {
        const { data, error } = await supabase
          .from('categories')
          .select('*')
          .order('sort_order', { ascending: true });

        if (error) throw error;

        if (Array.isArray(data) && data.length > 0) {
          return data.map(mapDbRowToCategory);
        }

        // Auto-seed if newly created database
        await autoSeedSupabaseIfEmpty();
        const { data: recheck } = await supabase
          .from('categories')
          .select('*')
          .order('sort_order', { ascending: true });
        if (recheck && recheck.length > 0) {
          return recheck.map(mapDbRowToCategory);
        }
      } catch (err) {
        console.warn('Supabase categories fetch error, attempting API fallback:', err);
      }
    }

    const res = await fetch('/api/categories', {
      headers: { 'Cache-Control': 'no-cache', Pragma: 'no-cache' },
    });
    if (!res.ok) {
      throw new Error(`Failed to fetch categories: ${res.status} ${res.statusText}`);
    }
    const ct = res.headers.get('content-type') || '';
    if (!ct.includes('application/json')) {
      throw new Error('Server returned non-JSON response');
    }
    const cats = await res.json();
    if (!Array.isArray(cats)) {
      throw new Error('Invalid categories data format from server');
    }
    return cats;
  },

  /**
   * Add a new menu item to the shared database
   */
  async addItem(itemData: Partial<MenuItem>, token?: string | null): Promise<MenuItem> {
    const cleanId = itemData.id || `item_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`;
    const newItem: MenuItem = {
      id: cleanId,
      nameAm: (itemData.nameAm || '').trim(),
      nameEn: (itemData.nameEn || '').trim(),
      price: Number(itemData.price) || 0,
      priceNote: itemData.priceNote?.trim() || undefined,
      categoryId: itemData.categoryId || 'burgers',
      descriptionAm: itemData.descriptionAm?.trim() || '',
      descriptionEn: itemData.descriptionEn?.trim() || '',
      dietary: itemData.dietary || [],
      featured: Boolean(itemData.featured),
      image: itemData.image || '',
      available: itemData.available !== undefined ? Boolean(itemData.available) : true,
      aliases: itemData.aliases || [],
    };

    // 1. Supabase Cloud Database
    if (isSupabaseConfigured && supabase) {
      await autoSeedSupabaseIfEmpty();
      const dbRow = mapMenuItemToDbRow(newItem);
      const { data, error } = await supabase
        .from('menu_items')
        .insert(dbRow)
        .select()
        .single();

      if (error) {
        console.error('Supabase addItem error:', error);
        throw new Error(`Failed to save to cloud database: ${error.message}`);
      }
      return mapDbRowToMenuItem(data);
    }

    // 2. Centralized Server API
    const res = await fetch('/api/menu', {
      method: 'POST',
      headers: getAuthHeaders(token),
      body: JSON.stringify(newItem),
    });

    if (!res.ok) {
      const errorData = await res.json().catch(() => ({ error: 'Server error' }));
      throw new Error(errorData.error || `Server error: ${res.status}`);
    }

    const saved = await res.json();
    return saved;
  },

  /**
   * Update an existing menu item in the shared database
   */
  async updateItem(id: string, updates: Partial<MenuItem>, token?: string | null): Promise<MenuItem> {
    if (isSupabaseConfigured && supabase) {
      const dbRow = mapMenuItemToDbRow(updates);
      const { data, error } = await supabase
        .from('menu_items')
        .update(dbRow)
        .eq('id', id)
        .select()
        .single();

      if (error) {
        console.error('Supabase updateItem error:', error);
        throw new Error(`Failed to update in cloud database: ${error.message}`);
      }
      return mapDbRowToMenuItem(data);
    }

    const res = await fetch(`/api/menu/${id}`, {
      method: 'PUT',
      headers: getAuthHeaders(token),
      body: JSON.stringify(updates),
    });

    if (!res.ok) {
      const errorData = await res.json().catch(() => ({ error: 'Server error' }));
      throw new Error(errorData.error || `Server error: ${res.status}`);
    }

    return await res.json();
  },

  /**
   * Update item price in the shared database
   */
  async updatePrice(id: string, price: number, token?: string | null): Promise<MenuItem> {
    if (isSupabaseConfigured && supabase) {
      const { data, error } = await supabase
        .from('menu_items')
        .update({ price: Number(price), updated_at: new Date().toISOString() })
        .eq('id', id)
        .select()
        .single();

      if (error) {
        console.error('Supabase updatePrice error:', error);
        throw new Error(`Failed to update price in cloud database: ${error.message}`);
      }
      return mapDbRowToMenuItem(data);
    }

    const res = await fetch(`/api/menu/${id}/price`, {
      method: 'PATCH',
      headers: getAuthHeaders(token),
      body: JSON.stringify({ price }),
    });

    if (!res.ok) {
      const errorData = await res.json().catch(() => ({ error: 'Server error' }));
      throw new Error(errorData.error || `Server error: ${res.status}`);
    }

    return await res.json();
  },

  /**
   * Toggle item availability in the shared database
   */
  async toggleAvailability(id: string, available: boolean, token?: string | null): Promise<MenuItem> {
    if (isSupabaseConfigured && supabase) {
      const { data, error } = await supabase
        .from('menu_items')
        .update({ available: Boolean(available), updated_at: new Date().toISOString() })
        .eq('id', id)
        .select()
        .single();

      if (error) {
        console.error('Supabase toggleAvailability error:', error);
        throw new Error(`Failed to update availability in cloud database: ${error.message}`);
      }
      return mapDbRowToMenuItem(data);
    }

    const res = await fetch(`/api/menu/${id}/availability`, {
      method: 'PATCH',
      headers: getAuthHeaders(token),
      body: JSON.stringify({ available }),
    });

    if (!res.ok) {
      const errorData = await res.json().catch(() => ({ error: 'Server error' }));
      throw new Error(errorData.error || `Server error: ${res.status}`);
    }

    return await res.json();
  },

  /**
   * Delete an item from the shared database
   */
  async deleteItem(id: string, token?: string | null): Promise<boolean> {
    if (isSupabaseConfigured && supabase) {
      const { error } = await supabase
        .from('menu_items')
        .delete()
        .eq('id', id);

      if (error) {
        console.error('Supabase deleteItem error:', error);
        throw new Error(`Failed to delete from cloud database: ${error.message}`);
      }
      return true;
    }

    const res = await fetch(`/api/menu/${id}`, {
      method: 'DELETE',
      headers: getAuthHeaders(token),
    });

    if (!res.ok) {
      const errorData = await res.json().catch(() => ({ error: 'Server error' }));
      throw new Error(errorData.error || `Server error: ${res.status}`);
    }

    return true;
  },

  /**
   * Add a new category to the shared database
   */
  async addCategory(categoryData: Partial<MenuCategory>, token?: string | null): Promise<MenuCategory> {
    const nameEn = (categoryData.nameEn || '').trim();
    const nameAm = (categoryData.nameAm || '').trim();
    if (!nameEn && !nameAm) {
      throw new Error('Category name is required. Please enter an English or Amharic name.');
    }

    let cleanId = (categoryData.id || '').trim().toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '');
    if (!cleanId && nameEn) {
      cleanId = nameEn.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '');
    }
    if (!cleanId) {
      cleanId = `cat_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`;
    }

    const newCat: MenuCategory = {
      id: cleanId,
      nameAm,
      nameEn,
      iconName: categoryData.iconName || 'Utensils',
      themeColor: categoryData.themeColor || 'green',
      side: categoryData.side || 1,
      description: categoryData.description?.trim() || '',
      image: categoryData.image?.trim() || 'https://images.unsplash.com/photo-1540420773420-3366772f4999?auto=format&fit=crop&w=1200&q=80',
    };

    if (isSupabaseConfigured && supabase) {
      try {
        // Check for duplicate category names or IDs in cloud database
        const { data: existing } = await supabase.from('categories').select('id,name_en,name_am');
        if (Array.isArray(existing)) {
          const dup = existing.find(
            (c: any) =>
              c.id === cleanId ||
              (nameEn && (c.name_en || '').trim().toLowerCase() === nameEn.toLowerCase()) ||
              (nameAm && (c.name_am || '').trim() === nameAm)
          );
          if (dup) {
            throw new Error(`A category named "${dup.name_en || dup.name_am}" already exists.`);
          }
        }

        const dbRow = mapCategoryToDbRow(newCat);
        const { data, error } = await supabase
          .from('categories')
          .insert(dbRow)
          .select()
          .single();

        if (error) {
          if (error.code === '23505') {
            throw new Error('A category with this name already exists.');
          }
          console.warn('Supabase addCategory error, trying API fallback:', error.message);
        } else if (data) {
          return mapDbRowToCategory(data);
        }
      } catch (cloudErr: any) {
        if (cloudErr?.message?.includes('already exists')) {
          throw cloudErr;
        }
        console.warn('Supabase addCategory exception, trying API fallback:', cloudErr.message);
      }
    }

    const res = await fetch('/api/categories', {
      method: 'POST',
      headers: getAuthHeaders(token),
      body: JSON.stringify(newCat),
    });

    if (!res.ok) {
      let errorMsg = `Server error (${res.status})`;
      try {
        const contentType = res.headers.get('content-type') || '';
        if (contentType.includes('application/json')) {
          const errorData = await res.json();
          errorMsg = errorData.error || errorData.message || errorMsg;
        } else {
          const text = await res.text();
          if (text && text.length < 200 && !text.includes('<!DOCTYPE')) {
            errorMsg = text;
          } else if (res.status === 401) {
            errorMsg = 'Admin session unauthorized. Please log in again.';
          } else if (res.status === 404) {
            errorMsg = 'Category API endpoint not found on server.';
          } else if (res.status === 500) {
            errorMsg = 'Server encountered an error creating the category. Please try again.';
          }
        }
      } catch {
        // Fallback default
      }
      throw new Error(errorMsg);
    }

    return await res.json();
  },

  /**
   * Update category in shared database
   */
  async updateCategory(id: string, updates: Partial<MenuCategory>, token?: string | null): Promise<MenuCategory> {
    if (isSupabaseConfigured && supabase) {
      try {
        const dbRow = mapCategoryToDbRow(updates);
        const { data, error } = await supabase
          .from('categories')
          .update(dbRow)
          .eq('id', id)
          .select()
          .single();

        if (error) {
          console.warn('Supabase updateCategory error, trying API fallback:', error.message);
        } else if (data) {
          return mapDbRowToCategory(data);
        }
      } catch (cloudErr: any) {
        console.warn('Supabase updateCategory exception, trying API fallback:', cloudErr.message);
      }
    }

    const res = await fetch(`/api/categories/${id}`, {
      method: 'PUT',
      headers: getAuthHeaders(token),
      body: JSON.stringify(updates),
    });

    if (!res.ok) {
      let errorMsg = `Server error (${res.status})`;
      try {
        const contentType = res.headers.get('content-type') || '';
        if (contentType.includes('application/json')) {
          const errorData = await res.json();
          errorMsg = errorData.error || errorData.message || errorMsg;
        } else if (res.status === 401) {
          errorMsg = 'Admin session unauthorized. Please log in again.';
        } else if (res.status === 404) {
          errorMsg = 'Category not found on server.';
        }
      } catch {}
      throw new Error(errorMsg);
    }

    return await res.json();
  },

  /**
   * Delete category from shared database
   */
  async deleteCategory(id: string, token?: string | null): Promise<{ success: boolean; error?: string }> {
    if (isSupabaseConfigured && supabase) {
      try {
        const { error } = await supabase
          .from('categories')
          .delete()
          .eq('id', id);

        if (error) {
          console.warn('Supabase deleteCategory error, trying API fallback:', error.message);
        } else {
          return { success: true };
        }
      } catch (cloudErr: any) {
        console.warn('Supabase deleteCategory exception, trying API fallback:', cloudErr.message);
      }
    }

    const res = await fetch(`/api/categories/${id}`, {
      method: 'DELETE',
      headers: getAuthHeaders(token),
    });

    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      return { success: false, error: data.error || `Failed to delete category (${res.status})` };
    }
    return { success: true };
  },

  /**
   * Real-time subscription for instant cross-device updates
   */
  subscribeToChanges(onMenuChange: () => void, onCategoryChange: () => void): () => void {
    if (!isSupabaseConfigured || !supabase) {
      return () => {};
    }

    const client = supabase;
    const channel = client
      .channel('wina-live-menu-sync')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'menu_items' }, () => {
        onMenuChange();
      })
      .on('postgres_changes', { event: '*', schema: 'public', table: 'categories' }, () => {
        onCategoryChange();
      })
      .subscribe();

    return () => {
      client.removeChannel(channel);
    };
  },
};
