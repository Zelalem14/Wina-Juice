import React, { useState, useRef } from 'react';
import { useMenuData } from '../../context/MenuDataContext';
import type { MenuCategory } from '../../types';
import { DeleteConfirmModal } from '../../components/admin/DeleteConfirmModal';
import {
  PlusCircle,
  Edit2,
  Trash2,
  AlertCircle,
  CheckCircle2,
  X,
  Check,
  Loader2,
  RefreshCw,
  Database,
  Upload,
  Image as ImageIcon,
  AlertTriangle,
} from 'lucide-react';

export const AdminCategoriesPage: React.FC = () => {
  const { categories, menuItems, addCategory, updateCategory, deleteCategory, refreshData, isLoading, isCloudConnected, cloudWarning } = useMenuData();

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
  const [successMessage, setSuccessMessage] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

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

  // Image Upload handler with client-side canvas compression
  const handleImageFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (!file.type.startsWith('image/')) {
      setFormError('Please select a valid image file (PNG, JPG, WebP)');
      return;
    }

    const reader = new FileReader();
    reader.onload = (event) => {
      const img = new Image();
      img.onload = () => {
        const canvas = document.createElement('canvas');
        const MAX_DIM = 1200;
        let width = img.width;
        let height = img.height;

        if (width > height) {
          if (width > MAX_DIM) {
            height = Math.round((height * MAX_DIM) / width);
            width = MAX_DIM;
          }
        } else {
          if (height > MAX_DIM) {
            width = Math.round((width * MAX_DIM) / height);
            height = MAX_DIM;
          }
        }

        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (ctx) {
          ctx.drawImage(img, 0, 0, width, height);
          const compressedDataUrl = canvas.toDataURL('image/jpeg', 0.82);
          setImage(compressedDataUrl);
          setFormError(null);
        }
      };
      img.src = event.target?.result as string;
    };
    reader.readAsDataURL(file);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isSubmitting) return; // Prevent duplicate submission

    const cleanEn = nameEn.trim();
    const cleanAm = nameAm.trim();

    if (!cleanEn && !cleanAm) {
      setFormError('Category name is required. Please enter a category name in English or Amharic.');
      return;
    }

    setIsSubmitting(true);
    setFormError(null);

    try {
      if (editingCategory) {
        const updated = await updateCategory(editingCategory.id, {
          nameEn: cleanEn,
          nameAm: cleanAm,
          description: description.trim(),
          image: image.trim(),
          themeColor,
          side,
        });
        setSuccessMessage(`Category "${updated.nameEn || updated.nameAm}" updated successfully.`);
      } else {
        const id = cleanEn
          ? cleanEn.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '')
          : '';
        const created = await addCategory({
          id,
          nameEn: cleanEn,
          nameAm: cleanAm,
          description: description.trim(),
          image: image.trim(),
          themeColor,
          side,
          iconName: 'Utensils',
        });
        setSuccessMessage(`Category "${created.nameEn || created.nameAm}" created successfully and added to the menu.`);
      }
      setIsModalOpen(false);
      if (isCloudConnected) {
        await refreshData();
      }
    } catch (err: any) {
      setFormError(err.message || 'Failed to save category. Please check your connection and try again.');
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
    } else {
      setSuccessMessage(`Category "${deletingCategory.nameEn || deletingCategory.nameAm}" deleted successfully.`);
    }
  };

  return (
    <div className="max-w-7xl mx-auto space-y-6">
      {/* SUCCESS BANNER */}
      {successMessage && (
        <div className="flex items-center justify-between gap-3 p-4 rounded-2xl bg-emerald-50 border border-emerald-200 text-emerald-900 text-xs sm:text-sm font-semibold shadow-2xs">
          <div className="flex items-center gap-2.5">
            <CheckCircle2 className="w-4 h-4 text-emerald-700 shrink-0" />
            <span>{successMessage}</span>
          </div>
          <button
            onClick={() => setSuccessMessage(null)}
            className="p-1 text-emerald-600 hover:text-emerald-900 rounded-lg cursor-pointer"
            aria-label="Dismiss message"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}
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
                      {cat.nameAm && (
                        <span className="text-[11px] font-bold text-emerald-300 block">{cat.nameAm}</span>
                      )}
                      <h3 className="font-extrabold text-base sm:text-lg font-serif leading-tight">{cat.nameEn || cat.nameAm}</h3>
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
                {editingCategory ? `Edit Category: ${editingCategory.nameEn || editingCategory.nameAm}` : 'Create New Menu Category'}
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

              {/* Category Image Upload & Preview */}
              <div>
                <label className="block text-xs font-bold text-stone-700 uppercase tracking-wider mb-1.5">
                  Category Banner Image (Upload from phone/computer or use image URL)
                </label>

                <div className="flex flex-col sm:flex-row items-center gap-3">
                  {/* Image Preview Box */}
                  <div className="w-24 h-24 rounded-2xl border-2 border-dashed border-stone-300 overflow-hidden flex items-center justify-center bg-stone-50 shrink-0 relative group">
                    {image ? (
                      <>
                        <img src={image} alt="Preview" className="w-full h-full object-cover" />
                        <button
                          type="button"
                          onClick={() => setImage('')}
                          className="absolute inset-0 bg-black/60 opacity-0 group-hover:opacity-100 transition-opacity flex flex-col items-center justify-center text-white text-[11px] font-bold gap-1 cursor-pointer"
                          title="Remove image"
                        >
                          <Trash2 className="w-4 h-4 text-red-400" />
                          <span>Remove</span>
                        </button>
                      </>
                    ) : (
                      <div className="flex flex-col items-center justify-center text-stone-400 gap-1 p-2 text-center">
                        <ImageIcon className="w-6 h-6 text-stone-300" />
                        <span className="text-[10px] leading-tight">No image</span>
                      </div>
                    )}
                  </div>

                  {/* Upload Buttons & URL Input */}
                  <div className="flex-1 space-y-2 w-full">
                    <input
                      type="file"
                      ref={fileInputRef}
                      onChange={handleImageFileChange}
                      accept="image/*"
                      className="hidden"
                    />

                    <button
                      type="button"
                      onClick={() => fileInputRef.current?.click()}
                      className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-stone-100 hover:bg-stone-200 text-stone-700 text-xs font-bold border border-stone-200 transition-all cursor-pointer w-full justify-center sm:justify-start"
                    >
                      <Upload className="w-3.5 h-3.5 text-stone-600" />
                      <span>Upload Image from Device</span>
                    </button>

                    <input
                      type="url"
                      value={image.startsWith('data:') ? '' : image}
                      onChange={(e) => setImage(e.target.value)}
                      placeholder="Or paste an image web link (http://...)"
                      className="w-full px-3 py-2 rounded-xl border border-stone-200 text-xs sm:text-sm bg-stone-50 focus:outline-none focus:ring-2 focus:ring-emerald-500"
                    />
                  </div>
                </div>
                <p className="text-[11px] text-stone-400 mt-1.5">
                  Mobile uploads are automatically compressed for high performance without reducing quality.
                </p>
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
                  disabled={isSubmitting}
                  className="px-4 py-2 rounded-xl border border-stone-200 text-xs font-bold text-stone-700 hover:bg-stone-100"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-emerald-700 hover:bg-emerald-800 disabled:opacity-50 disabled:cursor-not-allowed text-white text-xs font-bold shadow-sm transition-all"
                >
                  {isSubmitting ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Check className="w-3.5 h-3.5" />}
                  <span>{isSubmitting ? 'Saving...' : editingCategory ? 'Save Changes' : 'Create Category'}</span>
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
