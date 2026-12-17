import React, { createContext, useContext, useState, useEffect, useCallback, useMemo } from 'react';
import type { MenuItem, MenuCategory, DashboardStats } from '../types';
import { menuItems as defaultMenuItems, categories as defaultCategories } from '../data/menuData';
import { useAdminAuth } from './AdminAuthContext';
import { menuService } from '../services/menuService';

interface MenuDataContextType {
  menuItems: MenuItem[];
  categories: MenuCategory[];
  isLoading: boolean;
  isSaving: boolean;
  isCloudConnected: boolean;
  cloudWarning: string | null;
  lastSyncedAt: Date | null;
  error: string | null;
  stats: DashboardStats;
  refreshData: () => Promise<void>;
  addItem: (item: Partial<MenuItem>) => Promise<MenuItem>;
  updateItem: (id: string, updates: Partial<MenuItem>) => Promise<MenuItem>;
  updatePrice: (id: string, price: number) => Promise<MenuItem>;
  toggleAvailability: (id: string, available: boolean) => Promise<MenuItem>;
  deleteItem: (id: string) => Promise<boolean>;
  addCategory: (category: Partial<MenuCategory>) => Promise<MenuCategory>;
  updateCategory: (id: string, updates: Partial<MenuCategory>) => Promise<MenuCategory>;
  deleteCategory: (id: string) => Promise<{ success: boolean; error?: string }>;
  uploadImage: (dataUrl: string) => Promise<string>;
}

const MenuDataContext = createContext<MenuDataContextType | undefined>(undefined);

const LOCAL_MENU_CACHE_KEY = 'wina_cached_menu_v2';
const LOCAL_CAT_CACHE_KEY = 'wina_cached_categories_v2';

/** Strip deprecated Club Sandwich typo priceNote even if still present in cloud DB or browser cache. */
function normalizeMenuItems(items: MenuItem[]): MenuItem[] {
  return items.map((item) => {
    if (item.priceNote && /6850|typographical artifact/i.test(item.priceNote)) {
      const { priceNote: _removed, ...rest } = item;
      return rest;
    }
    return item;
  });
}

export const MenuDataProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { token } = useAdminAuth();

  // Instant UI cache: used strictly for immediate render while fetching fresh database data
  const [menuItems, setMenuItems] = useState<MenuItem[]>(() => {
    try {
      const cached = localStorage.getItem(LOCAL_MENU_CACHE_KEY);
      if (cached) {
        const parsed = JSON.parse(cached);
        if (Array.isArray(parsed) && parsed.length > 0) return normalizeMenuItems(parsed);
      }
    } catch {}
    return defaultMenuItems.map((item) => ({
      ...item,
      available: item.available !== undefined ? item.available : true,
    }));
  });

  const [categories, setCategories] = useState<MenuCategory[]>(() => {
    try {
      const cached = localStorage.getItem(LOCAL_CAT_CACHE_KEY);
      if (cached) {
        const parsed = JSON.parse(cached);
        if (Array.isArray(parsed) && parsed.length > 0) return parsed;
      }
    } catch {}
    return defaultCategories;
  });

  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [isSaving, setIsSaving] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);
  const [lastSyncedAt, setLastSyncedAt] = useState<Date | null>(null);
  const [isCloudConnected, setIsCloudConnected] = useState<boolean>(menuService.isCloudConfigured());
  const [cloudWarning, setCloudWarning] = useState<string | null>(null);

  // Update read-only fast cache
  const updateLocalCache = (items: MenuItem[], cats: MenuCategory[]) => {
    try {
      localStorage.setItem(LOCAL_MENU_CACHE_KEY, JSON.stringify(items));
      localStorage.setItem(LOCAL_CAT_CACHE_KEY, JSON.stringify(cats));
    } catch (err) {
      console.warn('Failed to write local read-only cache:', err);
    }
  };

  /**
   * Centralized refresh: queries cloud database or API server and synchronizes state
   */
  const refreshData = useCallback(async () => {
    setIsLoading(true);
    setError(null);
    try {
      const [items, cats, health] = await Promise.all([
        menuService.fetchMenuItems(),
        menuService.fetchCategories(),
        menuService.checkDatabaseHealth(),
      ]);

      const normalizedItems = Array.isArray(items) ? normalizeMenuItems(items) : [];

      if (normalizedItems.length > 0) {
        setMenuItems(normalizedItems);
      }
      if (Array.isArray(cats) && cats.length > 0) {
        setCategories(cats);
      }

      setIsCloudConnected(health.connected);
      setCloudWarning(health.warning);

      updateLocalCache(normalizedItems, cats);
      setLastSyncedAt(new Date());
    } catch (err: any) {
      console.warn('Menu data fetch notice:', err);
      // Keep existing cache if network was temporarily unavailable
      setError(err.message || 'Could not connect to database. Displaying offline menu.');
    } finally {
      setIsLoading(false);
    }
  }, []);

  // 1. Initial fetch on mount
  useEffect(() => {
    refreshData();
  }, [refreshData]);

  // 2. Real-time subscription to cloud database changes
  useEffect(() => {
    const unsubscribe = menuService.subscribeToChanges(
      () => {
        console.log('Real-time menu update received from cloud database.');
        refreshData();
      },
      () => {
        console.log('Real-time category update received from cloud database.');
        refreshData();
      }
    );
    return () => {
      unsubscribe();
    };
  }, [refreshData]);

  // 3. Auto-sync on window focus and visibility change (e.g. user unlocks phone or switches back to tab)
  useEffect(() => {
    const handleVisibilityChange = () => {
      if (document.visibilityState === 'visible') {
        refreshData();
      }
    };
    const handleFocus = () => {
      refreshData();
    };

    document.addEventListener('visibilitychange', handleVisibilityChange);
    window.addEventListener('focus', handleFocus);
    return () => {
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      window.removeEventListener('focus', handleFocus);
    };
  }, [refreshData]);

  // ==========================================
  // MENU ITEM ACTIONS (ALL PERSISTED TO SHARED DB)
  // ==========================================

  const addItem = async (itemData: Partial<MenuItem>): Promise<MenuItem> => {
    setIsSaving(true);
    setError(null);
    try {
      const savedItem = await menuService.addItem(itemData, token);
      setMenuItems((prev) => {
        // Prevent duplicate if already exists
        const filtered = prev.filter((i) => i.id !== savedItem.id);
        const updated = [savedItem, ...filtered];
        updateLocalCache(updated, categories);
        return updated;
      });
      setLastSyncedAt(new Date());
      return savedItem;
    } catch (err: any) {
      console.error('Failed to add item to database:', err);
      setError(err.message || 'Failed to save item to database');
      throw err;
    } finally {
      setIsSaving(false);
    }
  };

  const updateItem = async (id: string, updates: Partial<MenuItem>): Promise<MenuItem> => {
    setIsSaving(true);
    setError(null);
    try {
      const updatedItem = await menuService.updateItem(id, updates, token);
      setMenuItems((prev) => {
        const updated = prev.map((item) => (item.id === id ? updatedItem : item));
        updateLocalCache(updated, categories);
        return updated;
      });
      setLastSyncedAt(new Date());
      return updatedItem;
    } catch (err: any) {
      console.error('Failed to update item in database:', err);
      setError(err.message || 'Failed to update item in database');
      throw err;
    } finally {
      setIsSaving(false);
    }
  };

  const updatePrice = async (id: string, price: number): Promise<MenuItem> => {
    setIsSaving(true);
    setError(null);
    try {
      const updatedItem = await menuService.updatePrice(id, price, token);
      setMenuItems((prev) => {
        const updated = prev.map((item) => (item.id === id ? updatedItem : item));
        updateLocalCache(updated, categories);
        return updated;
      });
      setLastSyncedAt(new Date());
      return updatedItem;
    } catch (err: any) {
      console.error('Failed to update price in database:', err);
      setError(err.message || 'Failed to update price in database');
      throw err;
    } finally {
      setIsSaving(false);
    }
  };

  const toggleAvailability = async (id: string, available: boolean): Promise<MenuItem> => {
    setIsSaving(true);
    setError(null);
    try {
      const updatedItem = await menuService.toggleAvailability(id, available, token);
      setMenuItems((prev) => {
        const updated = prev.map((item) => (item.id === id ? updatedItem : item));
        updateLocalCache(updated, categories);
        return updated;
      });
      setLastSyncedAt(new Date());
      return updatedItem;
    } catch (err: any) {
      console.error('Failed to update availability in database:', err);
      setError(err.message || 'Failed to update availability in database');
      throw err;
    } finally {
      setIsSaving(false);
    }
  };

  const deleteItem = async (id: string): Promise<boolean> => {
    setIsSaving(true);
    setError(null);
    try {
      await menuService.deleteItem(id, token);
      setMenuItems((prev) => {
        const updated = prev.filter((item) => item.id !== id);
        updateLocalCache(updated, categories);
        return updated;
      });
      setLastSyncedAt(new Date());
      return true;
    } catch (err: any) {
      console.error('Failed to delete item from database:', err);
      setError(err.message || 'Failed to delete item from database');
      throw err;
    } finally {
      setIsSaving(false);
    }
  };

  // ==========================================
  // CATEGORY ACTIONS (ALL PERSISTED TO SHARED DB)
  // ==========================================

  const addCategory = async (categoryData: Partial<MenuCategory>): Promise<MenuCategory> => {
    setIsSaving(true);
    setError(null);
    try {
      const savedCat = await menuService.addCategory(categoryData, token);
      setCategories((prev) => {
        const filtered = prev.filter((c) => c.id !== savedCat.id);
        const updated = [...filtered, savedCat];
        updateLocalCache(menuItems, updated);
        return updated;
      });
      setLastSyncedAt(new Date());
      return savedCat;
    } catch (err: any) {
      console.error('Failed to add category to database:', err);
      setError(err.message || 'Failed to add category to database');
      throw err;
    } finally {
      setIsSaving(false);
    }
  };

  const updateCategory = async (id: string, updates: Partial<MenuCategory>): Promise<MenuCategory> => {
    setIsSaving(true);
    setError(null);
    try {
      const updatedCat = await menuService.updateCategory(id, updates, token);
      setCategories((prev) => {
        const updated = prev.map((cat) => (cat.id === id ? updatedCat : cat));
        updateLocalCache(menuItems, updated);
        return updated;
      });
      setLastSyncedAt(new Date());
      return updatedCat;
    } catch (err: any) {
      console.error('Failed to update category in database:', err);
      setError(err.message || 'Failed to update category in database');
      throw err;
    } finally {
      setIsSaving(false);
    }
  };

  const deleteCategory = async (id: string): Promise<{ success: boolean; error?: string }> => {
    setIsSaving(true);
    setError(null);
    try {
      const result = await menuService.deleteCategory(id, token);
      if (result.success) {
        setCategories((prev) => {
          const updated = prev.filter((c) => c.id !== id);
          updateLocalCache(menuItems, updated);
          return updated;
        });
        setLastSyncedAt(new Date());
      }
      return result;
    } catch (err: any) {
      console.error('Failed to delete category from database:', err);
      setError(err.message || 'Failed to delete category from database');
      return { success: false, error: err.message };
    } finally {
      setIsSaving(false);
    }
  };

  // Image Upload helper
  const uploadImage = async (dataUrl: string): Promise<string> => {
    try {
      const res = await fetch('/api/upload', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: JSON.stringify({ dataUrl }),
      });
      const ct = res.headers.get('content-type') || '';
      if (res.ok && ct.includes('application/json')) {
        const data = await res.json();
        return data.url || dataUrl;
      }
    } catch (err) {
      console.warn('API upload fallback to data URL:', err);
    }
    return dataUrl;
  };

  // Compute live dashboard statistics
  const stats: DashboardStats = useMemo(() => {
    return {
      totalItems: menuItems.length,
      totalCategories: categories.length,
      availableItems: menuItems.filter((i) => i.available !== false).length,
      unavailableItems: menuItems.filter((i) => i.available === false).length,
    };
  }, [menuItems, categories]);

  return (
    <MenuDataContext.Provider
      value={{
        menuItems,
        categories,
        isLoading,
        isSaving,
        isCloudConnected,
        cloudWarning,
        lastSyncedAt,
        error,
        stats,
        refreshData,
        addItem,
        updateItem,
        updatePrice,
        toggleAvailability,
        deleteItem,
        addCategory,
        updateCategory,
        deleteCategory,
        uploadImage,
      }}
    >
      {children}
    </MenuDataContext.Provider>
  );
};

export const useMenuData = () => {
  const context = useContext(MenuDataContext);
  if (!context) {
    throw new Error('useMenuData must be used within a MenuDataProvider');
  }
  return context;
};
