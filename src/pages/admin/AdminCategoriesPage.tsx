import React, { useState } from 'react';
import { useMenuData } from '../../context/MenuDataContext';
import type { MenuCategory } from '../../types';
import { DeleteConfirmModal } from '../../components/admin/DeleteConfirmModal';
import {
  PlusCircle,
  Edit2,
  Trash2,
  AlertCircle,
  X,
  Check,
  Loader2,
  RefreshCw,
  Database,
} from 'lucide-react';

export const AdminCategoriesPage: React.FC = () => {
  const { categories, menuItems, addCategory, updateCategory, deleteCategory, refreshData, isLoading, isCloudConnected } = useMenuData();

  // Modal / Form state
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingCategory, setEditingCategory] = useState<MenuCategory | null>(null);

  const [nameEn, setNameEn] = useState('');
  const [nameAm, setNameAm] = useState('');
  const [description, setDescription] = useState('');
  const [image, setImage] = useState('');
  const [themeColor, setThemeColor] = useState<'red' | 'green' | 'teal'>('red');
  const [side, setSide] = useState<1 | 2>(1);

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  // Delete modal state
  const [isDeleteModalOpen, setIsDeleteModalOpen] = useState(false);
  const [deletingCategory, setDeletingCategory] = useState<MenuCategory | null>(null);
  const [deleteWarning, setDeleteWarning] = useState<string | null>(null);

  const handleOpenAdd = () => {
    setEditingCategory(null);
    setNameEn('');
    setNameAm('');
    setDescription('');
    setImage('https://images.unsplash.com/photo-1540420773420-3366772f4999?auto=format&fit=crop&w=1200&q=80');
    setThemeColor('green');
    setSide(1);
    setFormError(null);
    setIsModalOpen(true);
  };

  const handleOpenEdit = (cat: MenuCategory) => {
    setEditingCategory(cat);
    setNameEn(cat.nameEn || '');
    setNameAm(cat.nameAm || '');
    setDescription(cat.description || '');
    setImage(cat.image || '');
    setThemeColor(cat.themeColor || 'red');
    setSide(cat.side || 1);
    setFormError(null);
    setIsModalOpen(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!nameEn.trim() || !nameAm.trim()) {
      setFormError('Both English and Amharic names are required.');
      return;
    }

    setIsSubmitting(true);
    setFormError(null);

    try {
      if (editingCategory) {
        await updateCategory(editingCategory.id, {
          nameEn: nameEn.trim(),
          nameAm: nameAm.trim(),
          description: description.trim(),
          image: image.trim(),
          themeColor,
          side,
        });
      } else {
        const id = nameEn.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '');
        await addCategory({
          id,
          nameEn: nameEn.trim(),
          nameAm: nameAm.trim(),
          description: description.trim(),
          image: image.trim(),
          themeColor,
          side,
          iconName: 'Utensils',
        });
      }
      setIsModalOpen(false);
    } catch (err: any) {
      setFormError(err.message || 'Failed to save category');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleOpenDelete = (cat: MenuCategory) => {
    const itemsInCat = menuItems.filter((i) => i.categoryId === cat.id);
    if (itemsInCat.length > 0) {
      setDeleteWarning(
        `Warning: This category currently contains ${itemsInCat.length} menu items. Please reassign or delete these items before deleting the category.`
      );
    } else {
      setDeleteWarning(null);
    }
    setDeletingCategory(cat);
    setIsDeleteModalOpen(true);
  };

  const handleConfirmDelete = async () => {
    if (!deletingCategory) return;
    const result = await deleteCategory(deletingCategory.id);
    if (!result.success) {
      alert(result.error || 'Failed to delete category');
    }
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
                : 'bg-emerald-50 text-emerald-700 border border-emerald-200'
            }`}>
              <Database className="w-3 h-3" />
              <span>{isCloudConnected ? 'Cloud DB: Supabase (Synchronized)' : 'Centralized Database (Synchronized)'}</span>
            </span>
          </div>
          <h1 className="text-xl sm:text-2xl font-extrabold text-stone-900 font-serif tracking-tight">
            Menu Category Management
          </h1>
          <p className="text-xs sm:text-sm text-stone-500 mt-1">
            Create, edit, organize, and manage food and drink categories on the menu.
          </p>
        </div>

        <div className="flex items-center gap-2.5">
          <button
            onClick={() => refreshData()}
            disabled={isLoading}
            className="p-2.5 rounded-xl border border-stone-200 text-stone-600 hover:bg-stone-50 transition-colors cursor-pointer"
            title="Refresh categories from database"
          >
            <RefreshCw className={`w-4 h-4 ${isLoading ? 'animate-spin text-emerald-700' : ''}`} />
          </button>
          <button
            onClick={handleOpenAdd}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white font-bold text-xs sm:text-sm shadow-sm transition-all hover:shadow cursor-pointer active:scale-98 self-start sm:self-auto"
          >
            <PlusCircle className="w-4 h-4" />
            <span>Add New Category</span>
          </button>
        </div>
      </div>

      {/* 2. CATEGORIES GRID */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
        {categories.map((cat) => {
          const itemsCount = menuItems.filter((i) => i.categoryId === cat.id).length;

          return (
            <div
              key={cat.id}
              className="bg-white rounded-3xl border border-stone-200 overflow-hidden shadow-2xs hover:shadow-xs transition-shadow flex flex-col justify-between"
            >
              <div>
                {/* Hero image preview */}
                <div className="h-32 w-full relative overflow-hidden bg-stone-100">
                  <img
                    src={cat.image || 'https://images.unsplash.com/photo-1540420773420-3366772f4999?auto=format&fit=crop&w=600&q=80'}
                    alt={cat.nameEn}
                    className="w-full h-full object-cover"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/30 to-transparent" />
                  <div className="absolute bottom-3 left-4 right-4 flex items-end justify-between text-white">
                    <div>
                      <span className="text-[11px] font-bold text-emerald-300 block">{cat.nameAm}</span>
                      <h3 className="font-extrabold text-base sm:text-lg font-serif leading-tight">{cat.nameEn}</h3>
                    </div>
                    <span className="px-2.5 py-0.5 rounded-full bg-white/90 backdrop-blur-xs font-mono text-xs font-extrabold text-stone-900 shrink-0">
                      {itemsCount} items
                    </span>
                  </div>
                </div>

                {/* Details */}
                <div className="p-4 sm:p-5 space-y-2">
                  <div className="flex items-center gap-2 text-xs text-stone-500">
                    <span className="font-semibold text-stone-700">Side {cat.side}</span>
                    <span>•</span>
                    <span className="capitalize">Theme: {cat.themeColor}</span>
                    <span>•</span>
                    <span className="font-mono text-[11px] text-stone-400">id: {cat.id}</span>
                  </div>
                  {cat.description && (
                    <p className="text-xs text-stone-600 line-clamp-2 leading-relaxed">{cat.description}</p>
                  )}
                </div>
              </div>

              {/* Actions Footer */}
              <div className="p-4 bg-stone-50/80 border-t border-stone-100 flex items-center justify-between">
                <span className="text-[11px] text-stone-500 font-medium">
                  {itemsCount > 0 ? `${itemsCount} active food items` : 'No items assigned'}
                </span>

                <div className="flex items-center gap-1.5">
                  <button
                    onClick={() => handleOpenEdit(cat)}
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-white hover:bg-stone-100 text-stone-700 text-xs font-bold border border-stone-200 transition-colors cursor-pointer"
                  >
                    <Edit2 className="w-3.5 h-3.5" />
                    <span>Edit</span>
                  </button>
                  <button
                    onClick={() => handleOpenDelete(cat)}
                    className="p-1.5 rounded-xl text-stone-400 hover:text-red-700 hover:bg-red-50 transition-colors cursor-pointer"
                    title="Delete category"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {/* 3. ADD / EDIT CATEGORY MODAL */}
      {isModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-xs">
          <div className="w-full max-w-lg bg-white rounded-3xl p-6 shadow-2xl border border-stone-200">
            <div className="flex items-center justify-between mb-4 pb-3 border-b border-stone-100">
              <h2 className="text-lg font-extrabold text-stone-900 font-serif">
                {editingCategory ? `Edit Category: ${editingCategory.nameEn}` : 'Create New Menu Category'}
              </h2>
              <button
                onClick={() => setIsModalOpen(false)}
                className="p-1.5 text-stone-400 hover:text-stone-700 rounded-lg"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {formError && (
              <div className="mb-4 p-3 rounded-xl bg-red-50 border border-red-200 text-red-800 text-xs flex items-center gap-2">
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span>{formError}</span>
              </div>
            )}

            <form onSubmit={handleSubmit} className="space-y-4 text-xs sm:text-sm">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-stone-700 uppercase tracking-wider mb-1">
                    Name (English) <span className="text-red-500">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    value={nameEn}
                    onChange={(e) => setNameEn(e.target.value)}
                    placeholder="e.g. Hot Drinks"
                    className="w-full px-3 py-2 rounded-xl border border-stone-200 text-xs sm:text-sm bg-stone-50 focus:outline-none focus:ring-2 focus:ring-emerald-500"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-stone-700 uppercase tracking-wider mb-1">
                    Name (Amharic) <span className="text-red-500">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    value={nameAm}
                    onChange={(e) => setNameAm(e.target.value)}
                    placeholder="ምሳሌ፡ ትኩስ መጠጦች"
                    className="w-full px-3 py-2 rounded-xl border border-stone-200 text-xs sm:text-sm bg-stone-50 focus:outline-none focus:ring-2 focus:ring-emerald-500"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-stone-700 uppercase tracking-wider mb-1">
                  Description
                </label>
                <textarea
                  rows={2}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Short description of this food category..."
                  className="w-full px-3 py-2 rounded-xl border border-stone-200 text-xs sm:text-sm bg-stone-50 focus:outline-none focus:ring-2 focus:ring-emerald-500 resize-none"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-stone-700 uppercase tracking-wider mb-1">
                  Category Banner Image URL
                </label>
                <input
                  type="url"
                  value={image}
                  onChange={(e) => setImage(e.target.value)}
                  placeholder="https://images.unsplash.com/..."
                  className="w-full px-3 py-2 rounded-xl border border-stone-200 text-xs sm:text-sm bg-stone-50 focus:outline-none focus:ring-2 focus:ring-emerald-500"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-stone-700 uppercase tracking-wider mb-1">
                    Theme Color
                  </label>
                  <select
                    value={themeColor}
                    onChange={(e) => setThemeColor(e.target.value as any)}
                    className="w-full px-3 py-2 rounded-xl border border-stone-200 text-xs sm:text-sm bg-stone-50 focus:outline-none focus:ring-2 focus:ring-emerald-500"
                  >
                    <option value="red">Red (Classic Wina)</option>
                    <option value="green">Green (Healthy & Fresh)</option>
                    <option value="teal">Teal (Specialties)</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-bold text-stone-700 uppercase tracking-wider mb-1">
                    Menu Side
                  </label>
                  <select
                    value={side}
                    onChange={(e) => setSide(Number(e.target.value) as 1 | 2)}
                    className="w-full px-3 py-2 rounded-xl border border-stone-200 text-xs sm:text-sm bg-stone-50 focus:outline-none focus:ring-2 focus:ring-emerald-500"
                  >
                    <option value={1}>Side 1 (Burgers, Pizza, Dishes)</option>
                    <option value={2}>Side 2 (Juices, Smoothies, Pasta)</option>
                  </select>
                </div>
              </div>

              <div className="pt-3 border-t border-stone-100 flex items-center justify-end gap-2.5">
                <button
                  type="button"
                  onClick={() => setIsModalOpen(false)}
                  className="px-4 py-2 rounded-xl border border-stone-200 text-xs font-bold text-stone-700 hover:bg-stone-100"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-bold shadow-sm transition-all"
                >
                  {isSubmitting ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Check className="w-3.5 h-3.5" />}
                  <span>{editingCategory ? 'Save Changes' : 'Create Category'}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* 4. DELETE CONFIRM MODAL */}
      <DeleteConfirmModal
        isOpen={isDeleteModalOpen}
        title="Delete Category"
        message={
          deleteWarning ||
          'Are you sure you want to permanently delete this food category? This action cannot be undone.'
        }
        itemName={deletingCategory ? `${deletingCategory.nameEn} (${deletingCategory.nameAm})` : undefined}
        onConfirm={handleConfirmDelete}
        onClose={() => setIsDeleteModalOpen(false)}
      />
    </div>
  );
};
