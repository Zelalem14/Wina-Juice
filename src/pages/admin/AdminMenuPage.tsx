import React, { useState, useMemo, useEffect } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useMenuData } from '../../context/MenuDataContext';
import type { MenuItem } from '../../types';
import { MenuItemFormModal } from '../../components/admin/MenuItemFormModal';
import { DeleteConfirmModal } from '../../components/admin/DeleteConfirmModal';
import {
  Search,
  PlusCircle,
  Edit2,
  Trash2,
  CheckCircle2,
  XCircle,
  Check,
  X,
  Filter,
  RefreshCw,
  Database,
  AlertTriangle,
} from 'lucide-react';

export const AdminMenuPage: React.FC = () => {
  const [searchParams, setSearchParams] = useSearchParams();
  const {
    menuItems,
    categories,
    isLoading,
    isCloudConnected,
    cloudWarning,
    refreshData,
    addItem,
    updateItem,
    updatePrice,
    toggleAvailability,
    deleteItem,
  } = useMenuData();

  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<string>(searchParams.get('category') || 'all');
  const [availabilityFilter, setAvailabilityFilter] = useState<'all' | 'available' | 'unavailable'>('all');

  // Modal states
  const [isFormModalOpen, setIsFormModalOpen] = useState(false);
  const [editingItem, setEditingItem] = useState<MenuItem | null>(null);

  const [isDeleteModalOpen, setIsDeleteModalOpen] = useState(false);
  const [deletingItem, setDeletingItem] = useState<MenuItem | null>(null);

  // In-line price edit state
  const [inlinePriceId, setInlinePriceId] = useState<string | null>(null);
  const [inlinePriceVal, setInlinePriceVal] = useState<string>('');

  // Check if query param ?new=true was passed
  useEffect(() => {
    if (searchParams.get('new') === 'true') {
      setEditingItem(null);
      setIsFormModalOpen(true);
      setSearchParams((params) => {
        params.delete('new');
        return params;
      });
    }
  }, [searchParams, setSearchParams]);

  // Filtered menu items
  const filteredItems = useMemo(() => {
    return menuItems.filter((item) => {
      // Category filter
      if (selectedCategory !== 'all' && item.categoryId !== selectedCategory) {
        return false;
      }

      // Availability filter
      const isAvail = item.available !== false;
      if (availabilityFilter === 'available' && !isAvail) return false;
      if (availabilityFilter === 'unavailable' && isAvail) return false;

      // Search filter
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase().trim();
        const matchesEn = item.nameEn.toLowerCase().includes(q);
        const matchesAm = item.nameAm.includes(q);
        const matchesAlias = item.aliases?.some((a) => a.toLowerCase().includes(q)) || false;
        return matchesEn || matchesAm || matchesAlias;
      }

      return true;
    });
  }, [menuItems, selectedCategory, availabilityFilter, searchQuery]);

  const handleOpenAdd = () => {
    setEditingItem(null);
    setIsFormModalOpen(true);
  };

  const handleOpenEdit = (item: MenuItem) => {
    setEditingItem(item);
    setIsFormModalOpen(true);
  };

  const handleFormSubmit = async (itemData: Partial<MenuItem>) => {
    if (editingItem) {
      await updateItem(editingItem.id, itemData);
    } else {
      await addItem(itemData);
    }
  };

  const handleOpenDelete = (item: MenuItem) => {
    setDeletingItem(item);
    setIsDeleteModalOpen(true);
  };

  const handleConfirmDelete = async () => {
    if (deletingItem) {
      await deleteItem(deletingItem.id);
      setDeletingItem(null);
    }
  };

  const handleStartInlinePrice = (item: MenuItem) => {
    setInlinePriceId(item.id);
    setInlinePriceVal(String(item.price));
  };

  const handleSaveInlinePrice = async (id: string) => {
    const parsed = Number(inlinePriceVal);
    if (!isNaN(parsed) && parsed > 0) {
      await updatePrice(id, parsed);
    }
    setInlinePriceId(null);
  };

  return (
    <div className="max-w-7xl mx-auto space-y-6">
      {/* 1. TOP HEADER */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-white p-5 sm:p-6 rounded-3xl border border-stone-200 shadow-2xs">
        <div>
          <div className="flex items-center gap-2 mb-1.5">
            <span className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-bold ${
              isCloudConnected
                ? 'bg-blue-100 text-blue-800 border border-blue-200'
                : 'bg-amber-100 text-amber-900 border border-amber-300'
            }`}>
              <Database className="w-3 h-3" />
              <span>{isCloudConnected ? 'Cloud DB: Supabase (Synchronized)' : 'Temporary Storage (Cloud DB Not Active)'}</span>
            </span>
          </div>
          {!isCloudConnected && cloudWarning && (
            <div className="mt-2 mb-2 p-2.5 rounded-xl bg-amber-50 border border-amber-200 text-amber-900 text-xs flex items-start gap-2">
              <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
              <span>{cloudWarning}</span>
            </div>
          )}
          <h1 className="text-xl sm:text-2xl font-extrabold text-stone-900 font-serif tracking-tight">
            Menu Item Management
          </h1>
          <p className="text-xs sm:text-sm text-stone-500 mt-1">
            Browse, search, edit prices, update descriptions, and toggle availability across all categories.
          </p>
        </div>

        <div className="flex items-center gap-2.5">
          <button
            onClick={() => refreshData()}
            disabled={isLoading}
            className="p-2.5 rounded-xl border border-stone-200 text-stone-600 hover:bg-stone-50 transition-colors cursor-pointer"
            title="Refresh menu items from database"
          >
            <RefreshCw className={`w-4 h-4 ${isLoading ? 'animate-spin text-emerald-700' : ''}`} />
          </button>
          <button
            onClick={handleOpenAdd}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white font-bold text-xs sm:text-sm shadow-sm transition-all hover:shadow cursor-pointer active:scale-98"
          >
            <PlusCircle className="w-4 h-4" />
            <span>Add New Item</span>
          </button>
        </div>
      </div>

      {/* 2. SEARCH & FILTER CONTROLS */}
      <div className="bg-white p-4 sm:p-5 rounded-2xl sm:rounded-3xl border border-stone-200 shadow-2xs space-y-3">
        <div className="grid grid-cols-1 sm:grid-cols-12 gap-3">
          {/* Search Input (6 cols) */}
          <div className="sm:col-span-6 relative">
            <Search className="w-4 h-4 text-stone-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search by food name in English or Amharic (e.g. Burger, ማንጎ)..."
              className="w-full pl-10 pr-9 py-2.5 rounded-xl border border-stone-200 text-xs sm:text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500 bg-stone-50/50 hover:bg-white transition-colors"
            />
            {searchQuery && (
              <button
                onClick={() => setSearchQuery('')}
                className="absolute right-3 top-1/2 -translate-y-1/2 p-0.5 text-stone-400 hover:text-stone-700 rounded-full"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          {/* Category Dropdown Filter (3 cols) */}
          <div className="sm:col-span-3">
            <select
              value={selectedCategory}
              onChange={(e) => setSelectedCategory(e.target.value)}
              className="w-full px-3 py-2.5 rounded-xl border border-stone-200 text-xs sm:text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500 bg-stone-50/50 hover:bg-white cursor-pointer font-medium"
            >
              <option value="all">All Categories ({menuItems.length})</option>
              {categories.map((cat) => {
                const count = menuItems.filter((i) => i.categoryId === cat.id).length;
                return (
                  <option key={cat.id} value={cat.id}>
                    {cat.nameEn || cat.nameAm} ({count})
                  </option>
                );
              })}
            </select>
          </div>

          {/* Availability Filter (3 cols) */}
          <div className="sm:col-span-3">
            <select
              value={availabilityFilter}
              onChange={(e) => setAvailabilityFilter(e.target.value as any)}
              className="w-full px-3 py-2.5 rounded-xl border border-stone-200 text-xs sm:text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500 bg-stone-50/50 hover:bg-white cursor-pointer font-medium"
            >
              <option value="all">All Availability Statuses</option>
              <option value="available">Available on Menu</option>
              <option value="unavailable">Unavailable / Sold Out</option>
            </select>
          </div>
        </div>

        {/* Filter info bar */}
        <div className="flex items-center justify-between text-xs text-stone-500 pt-1">
          <span>
            Showing <strong>{filteredItems.length}</strong> of <strong>{menuItems.length}</strong> items
          </span>
          {(searchQuery || selectedCategory !== 'all' || availabilityFilter !== 'all') && (
            <button
              onClick={() => {
                setSearchQuery('');
                setSelectedCategory('all');
                setAvailabilityFilter('all');
              }}
              className="text-emerald-700 hover:underline font-bold text-xs"
            >
              Reset Filters
            </button>
          )}
        </div>
      </div>

      {/* 3. MENU ITEMS TABLE (Desktop) & CARDS (Mobile) */}
      <div className="bg-white rounded-2xl sm:rounded-3xl border border-stone-200 shadow-2xs overflow-hidden">
        {/* DESKTOP TABLE VIEW */}
        <div className="hidden lg:block overflow-x-auto">
          <table className="w-full text-left text-xs sm:text-sm">
            <thead className="bg-stone-50/80 border-b border-stone-200 text-stone-600 font-bold uppercase text-[11px] tracking-wider">
              <tr>
                <th className="py-3.5 px-4 w-16">Image</th>
                <th className="py-3.5 px-4">Item Name & Description</th>
                <th className="py-3.5 px-4">Category</th>
                <th className="py-3.5 px-4">Price (ETB)</th>
                <th className="py-3.5 px-4">Availability</th>
                <th className="py-3.5 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-stone-100">
              {filteredItems.map((item) => {
                const isAvail = item.available !== false;
                const cat = categories.find((c) => c.id === item.categoryId);
                const isEditingPrice = inlinePriceId === item.id;

                return (
                  <tr key={item.id} className="hover:bg-stone-50/60 transition-colors">
                    {/* Thumbnail */}
                    <td className="py-3 px-4">
                      <div className="w-11 h-11 rounded-xl overflow-hidden bg-stone-100 border border-stone-200 shrink-0">
                        <img
                          src={item.image || cat?.image || 'https://images.unsplash.com/photo-1546069901-ba9599a7e63c?auto=format&fit=crop&w=150&q=80'}
                          alt={item.nameEn}
                          className="w-full h-full object-cover"
                        />
                      </div>
                    </td>

                    {/* Name & Description */}
                    <td className="py-3 px-4 max-w-xs xl:max-w-md">
                      <div className="font-extrabold text-stone-900 text-sm flex items-center gap-1.5">
                        <span>{item.nameEn}</span>
                        {item.featured && (
                          <span className="px-1.5 py-0.2 rounded text-[10px] font-bold bg-amber-100 text-amber-800 border border-amber-200">
                            Special
                          </span>
                        )}
                      </div>
                      <div className="text-xs font-bold text-emerald-800">{item.nameAm}</div>
                      {item.descriptionAm && (
                        <div className="text-[11px] text-stone-500 truncate mt-0.5" title={item.descriptionAm}>
                          {item.descriptionAm}
                        </div>
                      )}
                    </td>

                    {/* Category */}
                    <td className="py-3 px-4">
                      <span className="inline-block px-2.5 py-1 rounded-xl text-xs font-semibold bg-stone-100 text-stone-700 border border-stone-200">
                        {cat?.nameEn || item.categoryId}
                      </span>
                    </td>

                    {/* Price with In-line Edit */}
                    <td className="py-3 px-4">
                      {isEditingPrice ? (
                        <div className="flex items-center gap-1">
                          <input
                            type="number"
                            value={inlinePriceVal}
                            onChange={(e) => setInlinePriceVal(e.target.value)}
                            className="w-20 px-2 py-1 rounded-lg border border-emerald-500 text-xs font-mono font-bold bg-white"
                            autoFocus
                            onKeyDown={(e) => {
                              if (e.key === 'Enter') handleSaveInlinePrice(item.id);
                              if (e.key === 'Escape') setInlinePriceId(null);
                            }}
                          />
                          <button
                            onClick={() => handleSaveInlinePrice(item.id)}
                            className="p-1 rounded-lg bg-emerald-600 text-white hover:bg-emerald-700"
                            title="Save price"
                          >
                            <Check className="w-3.5 h-3.5" />
                          </button>
                          <button
                            onClick={() => setInlinePriceId(null)}
                            className="p-1 rounded-lg bg-stone-200 text-stone-700 hover:bg-stone-300"
                            title="Cancel"
                          >
                            <X className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      ) : (
                        <button
                          onClick={() => handleStartInlinePrice(item)}
                          className="group inline-flex items-center gap-1.5 px-2.5 py-1 rounded-xl hover:bg-stone-100 text-emerald-900 font-mono font-extrabold text-sm transition-colors cursor-pointer"
                          title="Click to quick-edit price"
                        >
                          <span>{item.price}</span>
                          <span className="text-[10px] text-stone-400 font-sans font-bold">ETB</span>
                          <Edit2 className="w-3 h-3 opacity-0 group-hover:opacity-60 text-stone-500 transition-opacity" />
                        </button>
                      )}
                    </td>

                    {/* Availability Toggle */}
                    <td className="py-3 px-4">
                      <button
                        onClick={() => toggleAvailability(item.id, !isAvail)}
                        className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                          isAvail
                            ? 'bg-emerald-100 text-emerald-800 hover:bg-emerald-200'
                            : 'bg-red-100 text-red-800 hover:bg-red-200'
                        }`}
                        title="Click to toggle availability"
                      >
                        {isAvail ? <CheckCircle2 className="w-3.5 h-3.5" /> : <XCircle className="w-3.5 h-3.5" />}
                        <span>{isAvail ? 'Available' : 'Unavailable'}</span>
                      </button>
                    </td>

                    {/* Action Buttons */}
                    <td className="py-3 px-4 text-right">
                      <div className="flex items-center justify-end gap-1">
                        <button
                          onClick={() => handleOpenEdit(item)}
                          className="p-2 rounded-xl text-stone-600 hover:text-emerald-700 hover:bg-emerald-50 transition-colors cursor-pointer"
                          title="Edit food item details"
                        >
                          <Edit2 className="w-4 h-4" />
                        </button>
                        <button
                          onClick={() => handleOpenDelete(item)}
                          className="p-2 rounded-xl text-stone-400 hover:text-red-700 hover:bg-red-50 transition-colors cursor-pointer"
                          title="Delete menu item"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        {/* MOBILE CARDS VIEW */}
        <div className="lg:hidden divide-y divide-stone-100">
          {filteredItems.map((item) => {
            const isAvail = item.available !== false;
            const cat = categories.find((c) => c.id === item.categoryId);

            return (
              <div key={item.id} className="p-4 space-y-3">
                <div className="flex items-start gap-3">
                  <div className="w-14 h-14 rounded-2xl overflow-hidden bg-stone-100 border border-stone-200 shrink-0">
                    <img
                      src={item.image || cat?.image || 'https://images.unsplash.com/photo-1546069901-ba9599a7e63c?auto=format&fit=crop&w=150&q=80'}
                      alt={item.nameEn}
                      className="w-full h-full object-cover"
                    />
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <h3 className="font-extrabold text-stone-900 text-sm truncate">{item.nameEn}</h3>
                        <div className="text-xs font-bold text-emerald-800">{item.nameAm}</div>
                      </div>
                      <div className="text-right">
                        <div className="font-mono font-extrabold text-sm text-emerald-900">{item.price} ETB</div>
                      </div>
                    </div>
                    <div className="text-[11px] text-stone-500 mt-1 line-clamp-1">{cat?.nameEn}</div>
                  </div>
                </div>

                {/* Mobile Action Controls Row */}
                <div className="flex items-center justify-between pt-2 border-t border-stone-100">
                  <button
                    onClick={() => toggleAvailability(item.id, !isAvail)}
                    className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-xl text-xs font-bold transition-all ${
                      isAvail ? 'bg-emerald-100 text-emerald-800' : 'bg-red-100 text-red-800'
                    }`}
                  >
                    {isAvail ? <CheckCircle2 className="w-3.5 h-3.5" /> : <XCircle className="w-3.5 h-3.5" />}
                    <span>{isAvail ? 'Available' : 'Unavailable'}</span>
                  </button>

                  <div className="flex items-center gap-1.5">
                    <button
                      onClick={() => handleOpenEdit(item)}
                      className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-stone-100 hover:bg-stone-200 text-stone-700 text-xs font-bold transition-colors"
                    >
                      <Edit2 className="w-3.5 h-3.5" />
                      <span>Edit</span>
                    </button>
                    <button
                      onClick={() => handleOpenDelete(item)}
                      className="p-1.5 rounded-xl text-red-600 hover:bg-red-50 transition-colors"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>

        {/* Empty State */}
        {filteredItems.length === 0 && (
          <div className="p-10 text-center text-stone-500 space-y-3">
            <Filter className="w-8 h-8 text-stone-300 mx-auto" />
            <div className="text-sm font-bold text-stone-800">No items match your filter</div>
            <p className="text-xs text-stone-400 max-w-sm mx-auto">
              Try adjusting your search query, selecting a different category, or resetting the filters.
            </p>
            <button
              onClick={() => {
                setSearchQuery('');
                setSelectedCategory('all');
                setAvailabilityFilter('all');
              }}
              className="px-4 py-2 rounded-xl text-xs font-bold bg-emerald-700 text-white hover:bg-emerald-800 transition-colors"
            >
              Clear Filters
            </button>
          </div>
        )}
      </div>

      {/* 4. MODALS */}
      <MenuItemFormModal
        isOpen={isFormModalOpen}
        onClose={() => setIsFormModalOpen(false)}
        onSubmit={handleFormSubmit}
        item={editingItem}
        categories={categories}
      />

      <DeleteConfirmModal
        isOpen={isDeleteModalOpen}
        title="Delete Menu Item"
        message="Are you sure you want to permanently delete this menu item from the website and database? This action cannot be undone."
        itemName={deletingItem ? `${deletingItem.nameEn} (${deletingItem.nameAm})` : undefined}
        onConfirm={handleConfirmDelete}
        onClose={() => setIsDeleteModalOpen(false)}
      />
    </div>
  );
};
