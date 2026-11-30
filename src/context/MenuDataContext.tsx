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

export const MenuDataProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { token } = useAdminAuth();
  const [menuItems, setMenuItems] = useState<MenuItem[]>(() => {
    // Initial load: ensure available defaults to true
    return defaultMenuItems.map((item) => ({
      ...item,
      available: item.available !== undefined ? item.available : true,
    }));
  });
  const [categories, setCategories] = useState<MenuCategory[]>(defaultCategories);
  const [isLoading, setIsLoading] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);

  const refreshData = useCallback(async () => {
    setIsLoading(true);
    setError(null);
    try {
      const [menuRes, catRes] = await Promise.all([
        fetch('/api/menu'),
        fetch('/api/categories'),
      ]);

      if (menuRes.ok) {
        const items = await menuRes.json();
        setMenuItems(items);
      }
      if (catRes.ok) {
        const cats = await catRes.json();
        setCategories(cats);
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
    const res = await fetch('/api/menu', {
      method: 'POST',
      headers: authHeaders(),
      body: JSON.stringify(itemData),
    });

    if (!res.ok) {
      const errData = await res.json().catch(() => ({}));
      throw new Error(errData.error || 'Failed to create menu item');
    }

    const newItem: MenuItem = await res.json();
    setMenuItems((prev) => [newItem, ...prev]);
    return newItem;
  };

  const updateItem = async (id: string, updates: Partial<MenuItem>): Promise<MenuItem> => {
    const res = await fetch(`/api/menu/${id}`, {
      method: 'PUT',
      headers: authHeaders(),
      body: JSON.stringify(updates),
    });

    if (!res.ok) {
      const errData = await res.json().catch(() => ({}));
      throw new Error(errData.error || 'Failed to update menu item');
    }

    const updatedItem: MenuItem = await res.json();
    setMenuItems((prev) => prev.map((item) => (item.id === id ? updatedItem : item)));
    return updatedItem;
  };

  const updatePrice = async (id: string, price: number): Promise<MenuItem> => {
    const res = await fetch(`/api/menu/${id}/price`, {
      method: 'PATCH',
      headers: authHeaders(),
      body: JSON.stringify({ price }),
    });

    if (!res.ok) {
      const errData = await res.json().catch(() => ({}));
      throw new Error(errData.error || 'Failed to update price');
    }

    const updatedItem: MenuItem = await res.json();
    setMenuItems((prev) => prev.map((item) => (item.id === id ? updatedItem : item)));
    return updatedItem;
  };

  const toggleAvailability = async (id: string, available: boolean): Promise<MenuItem> => {
    const res = await fetch(`/api/menu/${id}/availability`, {
      method: 'PATCH',
      headers: authHeaders(),
      body: JSON.stringify({ available }),
    });

    if (!res.ok) {
      const errData = await res.json().catch(() => ({}));
      throw new Error(errData.error || 'Failed to update availability');
    }

    const updatedItem: MenuItem = await res.json();
    setMenuItems((prev) => prev.map((item) => (item.id === id ? updatedItem : item)));
    return updatedItem;
  };

  const deleteItem = async (id: string): Promise<boolean> => {
    const res = await fetch(`/api/menu/${id}`, {
      method: 'DELETE',
      headers: authHeaders(),
    });

    if (!res.ok) {
      const errData = await res.json().catch(() => ({}));
      throw new Error(errData.error || 'Failed to delete menu item');
    }

    setMenuItems((prev) => prev.filter((item) => item.id !== id));
    return true;
  };

  // CATEGORY ACTIONS
  const addCategory = async (catData: Partial<MenuCategory>): Promise<MenuCategory> => {
    const res = await fetch('/api/categories', {
      method: 'POST',
      headers: authHeaders(),
      body: JSON.stringify(catData),
    });

    if (!res.ok) {
      const errData = await res.json().catch(() => ({}));
      throw new Error(errData.error || 'Failed to create category');
    }

    const newCat: MenuCategory = await res.json();
    setCategories((prev) => [...prev, newCat]);
    return newCat;
  };

  const updateCategory = async (id: string, updates: Partial<MenuCategory>): Promise<MenuCategory> => {
    const res = await fetch(`/api/categories/${id}`, {
      method: 'PUT',
      headers: authHeaders(),
      body: JSON.stringify(updates),
    });

    if (!res.ok) {
      const errData = await res.json().catch(() => ({}));
      throw new Error(errData.error || 'Failed to update category');
    }

    const updatedCat: MenuCategory = await res.json();
    setCategories((prev) => prev.map((cat) => (cat.id === id ? updatedCat : cat)));
    return updatedCat;
  };

  const deleteCategory = async (id: string): Promise<{ success: boolean; error?: string }> => {
    const res = await fetch(`/api/categories/${id}`, {
      method: 'DELETE',
      headers: authHeaders(),
    });

    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      return { success: false, error: data.error || 'Failed to delete category' };
    }

    setCategories((prev) => prev.filter((cat) => cat.id !== id));
    return { success: true };
  };

  // IMAGE UPLOAD
  const uploadImage = async (dataUrl: string): Promise<string> => {
    const res = await fetch('/api/upload', {
      method: 'POST',
      headers: authHeaders(),
      body: JSON.stringify({ dataUrl }),
    });

    if (!res.ok) {
      const errData = await res.json().catch(() => ({}));
      throw new Error(errData.error || 'Image upload failed');
    }

    const data = await res.json();
    return data.url;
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
