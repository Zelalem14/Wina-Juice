import React, { useState, useEffect, useRef } from 'react';
import type { MenuItem, MenuCategory } from '../../types';
import {
  X,
  Upload,
  Image as ImageIcon,
  Loader2,
  Check,
  AlertCircle,
  Trash2,
  Sparkles,
} from 'lucide-react';

interface MenuItemFormModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSubmit: (item: Partial<MenuItem>) => Promise<void>;
  item?: MenuItem | null;
  categories: MenuCategory[];
}

export const MenuItemFormModal: React.FC<MenuItemFormModalProps> = ({
  isOpen,
  onClose,
  onSubmit,
  item,
  categories,
}) => {
  const isEditing = Boolean(item);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [nameEn, setNameEn] = useState('');
  const [nameAm, setNameAm] = useState('');
  const [descriptionEn, setDescriptionEn] = useState('');
  const [descriptionAm, setDescriptionAm] = useState('');
  const [price, setPrice] = useState<number | string>('');
  const [categoryId, setCategoryId] = useState('');
  const [image, setImage] = useState('');
  const [available, setAvailable] = useState(true);
  const [featured, setFeatured] = useState(false);

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Sync state with selected item or defaults when opened
  useEffect(() => {
    if (item) {
      setNameEn(item.nameEn || '');
      setNameAm(item.nameAm || '');
      setDescriptionEn(item.descriptionEn || '');
      setDescriptionAm(item.descriptionAm || '');
      setPrice(item.price || '');
      setCategoryId(item.categoryId || categories[0]?.id || 'burgers');
      setImage(item.image || '');
      setAvailable(item.available !== false);
      setFeatured(Boolean(item.featured));
    } else {
      setNameEn('');
      setNameAm('');
      setDescriptionEn('');
      setDescriptionAm('');
      setPrice('');
      setCategoryId(categories[0]?.id || 'burgers');
      setImage('');
      setAvailable(true);
      setFeatured(false);
    }
    setError(null);
  }, [item, isOpen, categories]);

  if (!isOpen) return null;

  // Image compression & dataUrl conversion for mobile performance
  const handleImageFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (!file.type.startsWith('image/')) {
      setError('Please select a valid image file (PNG, JPG, WebP).');
      return;
    }

    const reader = new FileReader();
    reader.onload = (event) => {
      const img = new Image();
      img.onload = () => {
        // Create canvas to resize & compress image (max 800px width/height for fast mobile delivery)
        const canvas = document.createElement('canvas');
        let width = img.width;
        let height = img.height;
        const maxDim = 800;

        if (width > height && width > maxDim) {
          height = Math.round((height * maxDim) / width);
          width = maxDim;
        } else if (height > maxDim) {
          width = Math.round((width * maxDim) / height);
          height = maxDim;
        }

        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (ctx) {
          ctx.drawImage(img, 0, 0, width, height);
          const compressedDataUrl = canvas.toDataURL('image/jpeg', 0.82);
          setImage(compressedDataUrl);
          setError(null);
        }
      };
      img.src = event.target?.result as string;
    };
    reader.readAsDataURL(file);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!nameEn.trim() || !nameAm.trim()) {
      setError('Both English and Amharic names are required.');
      return;
    }

    const parsedPrice = Number(price);
    if (isNaN(parsedPrice) || parsedPrice <= 0) {
      setError('Please provide a valid price greater than 0 ETB.');
      return;
    }

    setIsSubmitting(true);
    setError(null);

    try {
      await onSubmit({
        id: item?.id,
        nameEn: nameEn.trim(),
        nameAm: nameAm.trim(),
        descriptionEn: descriptionEn.trim(),
        descriptionAm: descriptionAm.trim(),
        price: parsedPrice,
        categoryId: categoryId || categories[0]?.id,
        image: image || (categories.find((c) => c.id === categoryId)?.image || ''),
        available,
        featured,
      });
      onClose();
    } catch (err: any) {
      setError(err.message || 'Failed to save menu item.');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-black/50 backdrop-blur-xs overflow-y-auto">
      <div className="relative w-full max-w-2xl bg-white rounded-3xl shadow-2xl border border-stone-200 overflow-hidden my-auto max-h-[92vh] flex flex-col">
        {/* Modal Header */}
        <div className="p-4 sm:p-5 border-b border-stone-100 flex items-center justify-between bg-white shrink-0">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-emerald-100 text-emerald-800 flex items-center justify-center">
              <Sparkles className="w-5 h-5 text-emerald-700" />
            </div>
            <div>
              <h2 className="text-base sm:text-lg font-extrabold text-stone-900 font-serif">
                {isEditing ? 'Edit Menu Item' : 'Add New Food / Drink'}
              </h2>
              <p className="text-[11px] text-stone-500">
                {isEditing ? `Modifying “${item?.nameEn}” in real-time` : 'Enter details to publish to the live menu'}
              </p>
            </div>
          </div>

          <button
            onClick={onClose}
            className="p-2 rounded-xl text-stone-400 hover:text-stone-700 hover:bg-stone-100 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Modal Body / Scrollable Form */}
        <form onSubmit={handleSubmit} className="p-4 sm:p-6 overflow-y-auto space-y-4 sm:space-y-5 text-stone-800">
          {error && (
            <div className="p-3.5 rounded-2xl bg-red-50 border border-red-200 text-red-800 text-xs flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          {/* Names Row (English & Amharic) */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-bold text-stone-700 uppercase tracking-wider mb-1">
                Name (English) <span className="text-red-500">*</span>
              </label>
              <input
                type="text"
                required
                value={nameEn}
                onChange={(e) => setNameEn(e.target.value)}
                placeholder="e.g. Avocado Juice, Beef Burger"
                className="w-full px-3.5 py-2.5 rounded-xl border border-stone-200 focus:outline-none focus:ring-2 focus:ring-emerald-500 text-sm bg-stone-50/50 hover:bg-white"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-stone-700 uppercase tracking-wider mb-1">
                Name (Amharic / አማርኛ) <span className="text-red-500">*</span>
              </label>
              <input
                type="text"
                required
                value={nameAm}
                onChange={(e) => setNameAm(e.target.value)}
                placeholder="ምሳሌ፡ አቮካዶ ጁስ፣ ስጋ በርገር"
                className="w-full px-3.5 py-2.5 rounded-xl border border-stone-200 focus:outline-none focus:ring-2 focus:ring-emerald-500 text-sm bg-stone-50/50 hover:bg-white"
              />
            </div>
          </div>

          {/* Price & Category Row */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-bold text-stone-700 uppercase tracking-wider mb-1">
                Price (ETB / Birr) <span className="text-red-500">*</span>
              </label>
              <div className="relative">
                <input
                  type="number"
                  required
                  min="1"
                  step="any"
                  value={price}
                  onChange={(e) => setPrice(e.target.value)}
                  placeholder="e.g. 350"
                  className="w-full pl-3.5 pr-14 py-2.5 rounded-xl border border-stone-200 focus:outline-none focus:ring-2 focus:ring-emerald-500 text-sm font-mono font-bold bg-stone-50/50 hover:bg-white"
                />
                <span className="absolute right-3.5 top-1/2 -translate-y-1/2 text-xs font-bold text-stone-400 font-sans pointer-events-none">
                  ETB
                </span>
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold text-stone-700 uppercase tracking-wider mb-1">
                Category <span className="text-red-500">*</span>
              </label>
              <select
                value={categoryId}
                onChange={(e) => setCategoryId(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl border border-stone-200 focus:outline-none focus:ring-2 focus:ring-emerald-500 text-sm bg-stone-50/50 hover:bg-white cursor-pointer font-medium"
              >
                {categories.map((cat) => (
                  <option key={cat.id} value={cat.id}>
                    {cat.nameEn && cat.nameAm
                      ? `${cat.nameEn} (${cat.nameAm})`
                      : cat.nameEn || cat.nameAm}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Descriptions Row */}
          <div className="space-y-4">
            <div>
              <label className="block text-xs font-bold text-stone-700 uppercase tracking-wider mb-1">
                Description & Ingredients (English)
              </label>
              <textarea
                rows={2}
                value={descriptionEn}
                onChange={(e) => setDescriptionEn(e.target.value)}
                placeholder="e.g. Fresh avocado, whole milk, honey, banana"
                className="w-full px-3.5 py-2 rounded-xl border border-stone-200 focus:outline-none focus:ring-2 focus:ring-emerald-500 text-xs sm:text-sm bg-stone-50/50 hover:bg-white resize-none"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-stone-700 uppercase tracking-wider mb-1">
                Description & Ingredients (Amharic / አማርኛ)
              </label>
              <textarea
                rows={2}
                value={descriptionAm}
                onChange={(e) => setDescriptionAm(e.target.value)}
                placeholder="ምሳሌ፡ አቮካዶ፣ ወተት፣ ማር፣ ሙዝ"
                className="w-full px-3.5 py-2 rounded-xl border border-stone-200 focus:outline-none focus:ring-2 focus:ring-emerald-500 text-xs sm:text-sm bg-stone-50/50 hover:bg-white resize-none"
              />
            </div>
          </div>

          {/* Food Image Upload & Preview */}
          <div>
            <label className="block text-xs font-bold text-stone-700 uppercase tracking-wider mb-1.5">
              Food Image (Upload from phone/computer or use image URL)
            </label>

            <div className="flex flex-col sm:flex-row items-center gap-4">
              {/* Image Preview Box */}
              <div className="w-28 h-28 sm:w-32 sm:h-32 rounded-2xl border-2 border-dashed border-stone-300 overflow-hidden flex items-center justify-center bg-stone-50 shrink-0 relative group">
                {image ? (
                  <>
                    <img src={image} alt="Preview" className="w-full h-full object-cover" />
                    <button
                      type="button"
                      onClick={() => setImage('')}
                      className="absolute inset-0 bg-black/60 opacity-0 group-hover:opacity-100 transition-opacity flex flex-col items-center justify-center text-white text-xs font-bold gap-1 cursor-pointer"
                      title="Remove image"
                    >
                      <Trash2 className="w-4 h-4 text-red-400" />
                      <span>Remove</span>
                    </button>
                  </>
                ) : (
                  <div className="text-center p-2 text-stone-400">
                    <ImageIcon className="w-8 h-8 mx-auto mb-1 stroke-1" />
                    <span className="text-[10px] block">No image</span>
                  </div>
                )}
              </div>

              {/* Upload Buttons & URL Input */}
              <div className="flex-1 w-full space-y-2">
                <input
                  type="file"
                  ref={fileInputRef}
                  accept="image/*"
                  onChange={handleImageFileChange}
                  className="hidden"
                />

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-stone-100 hover:bg-stone-200 text-stone-800 text-xs font-bold border border-stone-300 transition-colors cursor-pointer"
                  >
                    <Upload className="w-3.5 h-3.5" />
                    <span>Upload Image from Device</span>
                  </button>
                  {image && (
                    <span className="text-[11px] font-semibold text-emerald-700 flex items-center gap-1">
                      <Check className="w-3 h-3" /> Ready
                    </span>
                  )}
                </div>

                <div className="relative">
                  <input
                    type="url"
                    value={image.startsWith('data:') ? '' : image}
                    onChange={(e) => setImage(e.target.value)}
                    placeholder="Or paste an image web link (http://...)"
                    className="w-full px-3 py-2 rounded-xl border border-stone-200 text-xs bg-stone-50 focus:outline-none focus:ring-1 focus:ring-emerald-500"
                  />
                </div>
                <p className="text-[10px] text-stone-400">
                  Mobile uploads are automatically compressed for high performance without reducing quality.
                </p>
              </div>
            </div>
          </div>

          {/* Toggles: Availability & Featured */}
          <div className="p-3.5 rounded-2xl bg-stone-50 border border-stone-200 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <label className="relative inline-flex items-center cursor-pointer">
                <input
                  type="checkbox"
                  checked={available}
                  onChange={(e) => setAvailable(e.target.checked)}
                  className="sr-only peer"
                />
                <div className="w-11 h-6 bg-stone-200 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-stone-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-emerald-600"></div>
              </label>
              <div>
                <span className="text-xs font-bold text-stone-900 block">
                  {available ? 'Available on Menu (አለ)' : 'Unavailable / Sold Out (ጊዜያዊ ያለቀ)'}
                </span>
                <span className="text-[10px] text-stone-500 block">
                  {available ? 'Visible and orderable by customers' : 'Temporarily hidden from customers'}
                </span>
              </div>
            </div>

            <label className="flex items-center gap-2 cursor-pointer text-xs font-semibold text-stone-700">
              <input
                type="checkbox"
                checked={featured}
                onChange={(e) => setFeatured(e.target.checked)}
                className="w-4 h-4 text-emerald-600 rounded focus:ring-emerald-500"
              />
              <span>Mark as Special / Featured</span>
            </label>
          </div>

          {/* Modal Footer */}
          <div className="pt-3 border-t border-stone-100 flex items-center justify-end gap-2.5">
            <button
              type="button"
              onClick={onClose}
              disabled={isSubmitting}
              className="px-4 py-2.5 rounded-xl border border-stone-200 text-stone-700 hover:bg-stone-100 text-xs font-bold transition-colors cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isSubmitting}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white text-xs sm:text-sm font-bold shadow-md transition-all active:scale-98 cursor-pointer disabled:opacity-60"
            >
              {isSubmitting ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>Saving...</span>
                </>
              ) : (
                <>
                  <Check className="w-4 h-4" />
                  <span>{isEditing ? 'Save Changes' : 'Publish to Menu'}</span>
                </>
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
