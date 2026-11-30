import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import type { MenuItem, MenuCategory, DashboardStats } from '../types';
import { menuItems as defaultMenuItems, categories as defaultCategories } from '../data/menuData';
import { useAdminAuth } from './AdminAuthContext';

interface MenuDataContextType {
  menuItems: MenuItem[];
  categories: MenuCategory[];
  isLoading: boolean;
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

const LOCAL_MENU_KEY = 'wina_local_menu';
const LOCAL_CAT_KEY = 'wina_local_categories';

export const MenuDataProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { token } = useAdminAuth();
  const [menuItems, setMenuItems] = useState<MenuItem[]>(() => {
    try {
      const saved = localStorage.getItem(LOCAL_MENU_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed) && parsed.length > 0) return parsed;
      }
    } catch {}
    return defaultMenuItems.map((item) => ({
      ...item,
      available: item.available !== undefined ? item.available : true,
    }));
  });

  const [categories, setCategories] = useState<MenuCategory[]>(() => {
    try {
      const saved = localStorage.getItem(LOCAL_CAT_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed) && parsed.length > 0) return parsed;
      }
    } catch {}
    return defaultCategories;
  });

  const [isLoading, setIsLoading] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);

  const saveMenuLocally = (items: MenuItem[]) => {
    try {
      localStorage.setItem(LOCAL_MENU_KEY, JSON.stringify(items));
    } catch {}
  };

  const saveCategoriesLocally = (cats: MenuCategory[]) => {
    try {
      localStorage.setItem(LOCAL_CAT_KEY, JSON.stringify(cats));
    } catch {}
  };

  const refreshData = useCallback(async () => {
    setIsLoading(true);
    setError(null);
    try {
      const [menuRes, catRes] = await Promise.all([
        fetch('/api/menu').catch(() => null),
        fetch('/api/categories').catch(() => null),
      ]);

      if (menuRes && menuRes.ok) {
        const ct = menuRes.headers.get('content-type') || '';
        if (ct.includes('application/json')) {
          const items = await menuRes.json();
          if (Array.isArray(items) && items.length > 0) {
            setMenuItems(items);
            saveMenuLocally(items);
          }
        }
      }
      if (catRes && catRes.ok) {
        const ct = catRes.headers.get('content-type') || '';
        if (ct.includes('application/json')) {
          const cats = await catRes.json();
          if (Array.isArray(cats) && cats.length > 0) {
            setCategories(cats);
            saveCategoriesLocally(cats);
          }
        }
      }
    } catch (err: any) {
      console.warn('Could not fetch latest menu from /api, using cached data:', err);
    } finally {
      setIsLoading(false);
    }
  }, []);

  // Fetch from API on mount
  useEffect(() => {
    refreshData();
  }, [refreshData]);

  const authHeaders = useCallback(() => {
    const headers: Record<string, string> = { 'Content-Type': 'application/json' };
    if (token) {
      headers['Authorization'] = `Bearer ${token}`;
    }
    return headers;
  }, [token]);

  // MENU ACTIONS
  const addItem = async (itemData: Partial<MenuItem>): Promise<MenuItem> => {
    const tempId = itemData.id || `item_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`;
    const localNewItem: MenuItem = {
      id: tempId,
      nameAm: itemData.nameAm || '',
      nameEn: itemData.nameEn || '',
      price: Number(itemData.price) || 0,
      priceNote: itemData.priceNote,
      categoryId: itemData.categoryId || 'burgers',
      descriptionAm: itemData.descriptionAm || '',
      descriptionEn: itemData.descriptionEn || '',
      dietary: itemData.dietary || [],
      featured: Boolean(itemData.featured),
      image: itemData.image || '',
      available: itemData.available !== undefined ? Boolean(itemData.available) : true,
      aliases: itemData.aliases || [],
    };

    setMenuItems((prev) => {
      const updated = [localNewItem, ...prev];
      saveMenuLocally(updated);
      return updated;
    });

    try {
      const res = await fetch('/api/menu', {
        method: 'POST',
        headers: authHeaders(),
        body: JSON.stringify(itemData),
      });
      const ct = res.headers.get('content-type') || '';
      if (res.ok && ct.includes('application/json')) {
        const serverItem = await res.json();
        setMenuItems((prev) => {
          const updated = prev.map((item) => (item.id === tempId ? serverItem : item));
          saveMenuLocally(updated);
          return updated;
        });
        return serverItem;
      }
    } catch (err) {
      console.warn('API sync warning for addItem:', err);
    }

    return localNewItem;
  };

  const updateItem = async (id: string, updates: Partial<MenuItem>): Promise<MenuItem> => {
    let locallyUpdated: MenuItem | null = null;
    setMenuItems((prev) => {
      const updated = prev.map((item) => {
        if (item.id === id) {
          locallyUpdated = { ...item, ...updates };
          return locallyUpdated;
        }
        return item;
      });
      saveMenuLocally(updated);
      return updated;
    });

    try {
      const res = await fetch(`/api/menu/${id}`, {
        method: 'PUT',
        headers: authHeaders(),
        body: JSON.stringify(updates),
      });
      const ct = res.headers.get('content-type') || '';
      if (res.ok && ct.includes('application/json')) {
        const serverItem = await res.json();
        return serverItem;
      }
    } catch (err) {
      console.warn('API sync warning for updateItem:', err);
    }

    if (!locallyUpdated) throw new Error('Menu item not found');
    return locallyUpdated;
  };

  const updatePrice = async (id: string, price: number): Promise<MenuItem> => {
    let locallyUpdated: MenuItem | null = null;
    setMenuItems((prev) => {
      const updated = prev.map((item) => {
        if (item.id === id) {
          locallyUpdated = { ...item, price };
          return locallyUpdated;
        }
        return item;
      });
      saveMenuLocally(updated);
      return updated;
    });

    try {
      const res = await fetch(`/api/menu/${id}/price`, {
        method: 'PATCH',
        headers: authHeaders(),
        body: JSON.stringify({ price }),
      });
      const ct = res.headers.get('content-type') || '';
      if (res.ok && ct.includes('application/json')) {
        const serverItem = await res.json();
        return serverItem;
      }
    } catch (err) {
      console.warn('API sync warning for updatePrice:', err);
    }

    if (!locallyUpdated) throw new Error('Menu item not found');
    return locallyUpdated;
  };

  const toggleAvailability = async (id: string, available: boolean): Promise<MenuItem> => {
    let locallyUpdated: MenuItem | null = null;
    setMenuItems((prev) => {
      const updated = prev.map((item) => {
        if (item.id === id) {
          locallyUpdated = { ...item, available };
          return locallyUpdated;
        }
        return item;
      });
      saveMenuLocally(updated);
      return updated;
    });

    try {
      const res = await fetch(`/api/menu/${id}/availability`, {
        method: 'PATCH',
        headers: authHeaders(),
        body: JSON.stringify({ available }),
      });
      const ct = res.headers.get('content-type') || '';
      if (res.ok && ct.includes('application/json')) {
        const serverItem = await res.json();
        return serverItem;
      }
    } catch (err) {
      console.warn('API sync warning for toggleAvailability:', err);
    }

    if (!locallyUpdated) throw new Error('Menu item not found');
    return locallyUpdated;
  };

  const deleteItem = async (id: string): Promise<boolean> => {
    setMenuItems((prev) => {
      const updated = prev.filter((item) => item.id !== id);
      saveMenuLocally(updated);
      return updated;
    });

    try {
      await fetch(`/api/menu/${id}`, {
        method: 'DELETE',
        headers: authHeaders(),
      });
    } catch (err) {
      console.warn('API sync warning for deleteItem:', err);
    }

    return true;
  };

  // CATEGORY ACTIONS
  const addCategory = async (catData: Partial<MenuCategory>): Promise<MenuCategory> => {
    const tempId = catData.id || `cat_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`;
    const newCat: MenuCategory = {
      id: tempId,
      nameAm: catData.nameAm || '',
      nameEn: catData.nameEn || '',
      iconName: catData.iconName || 'Utensils',
      themeColor: catData.themeColor || 'green',
      side: catData.side || 1,
      description: catData.description || '',
      image: catData.image || '',
    };

    setCategories((prev) => {
      const updated = [...prev, newCat];
      saveCategoriesLocally(updated);
      return updated;
    });

    try {
      const res = await fetch('/api/categories', {
        method: 'POST',
        headers: authHeaders(),
        body: JSON.stringify(catData),
      });
      const ct = res.headers.get('content-type') || '';
      if (res.ok && ct.includes('application/json')) {
        const serverCat = await res.json();
        return serverCat;
      }
    } catch (err) {
      console.warn('API sync warning for addCategory:', err);
    }

    return newCat;
  };

  const updateCategory = async (id: string, updates: Partial<MenuCategory>): Promise<MenuCategory> => {
    let locallyUpdated: MenuCategory | null = null;
    setCategories((prev) => {
      const updated = prev.map((cat) => {
        if (cat.id === id) {
          locallyUpdated = { ...cat, ...updates };
          return locallyUpdated;
        }
        return cat;
      });
      saveCategoriesLocally(updated);
      return updated;
    });

    try {
      const res = await fetch(`/api/categories/${id}`, {
        method: 'PUT',
        headers: authHeaders(),
        body: JSON.stringify(updates),
      });
      const ct = res.headers.get('content-type') || '';
      if (res.ok && ct.includes('application/json')) {
        const serverCat = await res.json();
        return serverCat;
      }
    } catch (err) {
      console.warn('API sync warning for updateCategory:', err);
    }

    if (!locallyUpdated) throw new Error('Category not found');
    return locallyUpdated;
  };

  const deleteCategory = async (id: string): Promise<{ success: boolean; error?: string }> => {
    setCategories((prev) => {
      const updated = prev.filter((cat) => cat.id !== id);
      saveCategoriesLocally(updated);
      return updated;
    });

    try {
      await fetch(`/api/categories/${id}`, {
        method: 'DELETE',
        headers: authHeaders(),
      });
    } catch (err) {
      console.warn('API sync warning for deleteCategory:', err);
    }

    return { success: true };
  };

  // IMAGE UPLOAD
  const uploadImage = async (dataUrl: string): Promise<string> => {
    try {
      const res = await fetch('/api/upload', {
        method: 'POST',
        headers: authHeaders(),
        body: JSON.stringify({ dataUrl }),
      });
      const ct = res.headers.get('content-type') || '';
      if (res.ok && ct.includes('application/json')) {
        const data = await res.json();
        return data.url;
      }
    } catch (err) {
      console.warn('API upload fallback to data URL:', err);
    }
    // Fallback: use dataUrl directly
    return dataUrl;
  };

  // Compute stats
  const stats: DashboardStats = {
    totalItems: menuItems.length,
    totalCategories: categories.length,
    availableItems: menuItems.filter((i) => i.available !== false).length,
    unavailableItems: menuItems.filter((i) => i.available === false).length,
  };

  return (
    <MenuDataContext.Provider
      value={{
        menuItems,
        categories,
        isLoading,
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
