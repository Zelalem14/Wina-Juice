import React from 'react';
import { Link } from 'react-router-dom';
import { useMenuData } from '../../context/MenuDataContext';
import {
  UtensilsCrossed,
  FolderTree,
  CheckCircle2,
  XCircle,
  PlusCircle,
  ExternalLink,
  ChevronRight,
  Sparkles,
  RefreshCw,
  Database,
  AlertTriangle,
} from 'lucide-react';

export const AdminDashboardPage: React.FC = () => {
  const { menuItems, categories, stats, toggleAvailability, isLoading, refreshData, isCloudConnected, cloudWarning } = useMenuData();

  // Top 6 recent items or highlighted items
  const recentItems = menuItems.slice(0, 6);

  return (
    <div className="max-w-7xl mx-auto space-y-6 sm:space-y-8">
      {/* 1. TOP GREETING & QUICK SHORTCUTS */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-white p-5 sm:p-6 rounded-3xl border border-stone-200/80 shadow-2xs">
        <div>
          <div className="flex items-center gap-2 flex-wrap mb-2">
            <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-100 text-emerald-800 text-xs font-bold">
              <Sparkles className="w-3.5 h-3.5 text-emerald-600" />
              <span>Wina Juice Real-Time Control Center</span>
            </div>
            <div className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-bold ${
              isCloudConnected
                ? 'bg-blue-100 text-blue-800 border border-blue-200'
                : 'bg-amber-100 text-amber-900 border border-amber-300'
            }`}>
              <Database className="w-3 h-3" />
              <span>{isCloudConnected ? 'Cloud DB: Supabase Connected' : 'Temporary Storage (Cloud DB Not Active)'}</span>
            </div>
          </div>
          {!isCloudConnected && cloudWarning && (
            <div className="mt-2 mb-3 p-3 rounded-2xl bg-amber-50 border border-amber-200 text-amber-900 text-xs flex items-start gap-2">
              <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
              <span>{cloudWarning}</span>
            </div>
          )}
          <h1 className="text-xl sm:text-2xl lg:text-3xl font-extrabold text-stone-900 font-serif tracking-tight">
            Menu Management Dashboard
          </h1>
          <p className="text-xs sm:text-sm text-stone-500 mt-1">
            Manage live prices, ingredients, descriptions, food availability, and categories in real-time.
          </p>
        </div>

        <div className="flex items-center gap-2.5 flex-wrap">
          <button
            onClick={() => refreshData()}
            disabled={isLoading}
            className="inline-flex items-center gap-1.5 px-3 py-2.5 rounded-xl border border-stone-200 text-stone-600 hover:bg-stone-50 text-xs sm:text-sm font-semibold transition-colors cursor-pointer"
            title="Synchronize and fetch latest menu from database"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${isLoading ? 'animate-spin text-emerald-700' : ''}`} />
            <span>{isLoading ? 'Syncing...' : 'Sync Menu'}</span>
          </button>
          <Link
            to="/admin/menu?new=true"
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white font-bold text-xs sm:text-sm shadow-sm transition-all hover:shadow cursor-pointer active:scale-98"
          >
            <PlusCircle className="w-4 h-4" />
            <span>Add New Item</span>
          </Link>
          <Link
            to="/menu"
            target="_blank"
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-stone-100 hover:bg-stone-200 text-stone-700 font-semibold text-xs sm:text-sm transition-colors border border-stone-200 cursor-pointer"
          >
            <span>Live Customer View</span>
            <ExternalLink className="w-3.5 h-3.5 text-stone-500" />
          </Link>
        </div>
      </div>

      {/* 2. OVERVIEW METRIC CARDS (4 CARDS) */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-5">
        {/* Total Menu Items */}
        <div className="bg-white p-4 sm:p-5 rounded-2xl sm:rounded-3xl border border-stone-200 shadow-2xs hover:shadow-xs transition-shadow">
          <div className="flex items-center justify-between mb-3">
            <span className="text-xs font-bold text-stone-500 uppercase tracking-wider">Total Items</span>
            <div className="p-2 sm:p-2.5 rounded-xl sm:rounded-2xl bg-emerald-50 text-emerald-700 border border-emerald-100">
              <UtensilsCrossed className="w-4 h-4 sm:w-5 sm:h-5" />
            </div>
          </div>
          <div className="text-2xl sm:text-3xl lg:text-4xl font-extrabold text-stone-900 font-serif tracking-tight">
            {stats.totalItems}
          </div>
          <div className="text-[11px] sm:text-xs text-stone-400 mt-1 flex items-center gap-1 font-medium">
            <span>Verified in database</span>
          </div>
        </div>

        {/* Total Categories */}
        <div className="bg-white p-4 sm:p-5 rounded-2xl sm:rounded-3xl border border-stone-200 shadow-2xs hover:shadow-xs transition-shadow">
          <div className="flex items-center justify-between mb-3">
            <span className="text-xs font-bold text-stone-500 uppercase tracking-wider">Categories</span>
            <div className="p-2 sm:p-2.5 rounded-xl sm:rounded-2xl bg-amber-50 text-amber-700 border border-amber-100">
              <FolderTree className="w-4 h-4 sm:w-5 sm:h-5" />
            </div>
          </div>
          <div className="text-2xl sm:text-3xl lg:text-4xl font-extrabold text-stone-900 font-serif tracking-tight">
            {stats.totalCategories}
          </div>
          <div className="text-[11px] sm:text-xs text-stone-400 mt-1 flex items-center gap-1 font-medium">
            <span>Across menu sides 1 & 2</span>
          </div>
        </div>

        {/* Available Items */}
        <div className="bg-white p-4 sm:p-5 rounded-2xl sm:rounded-3xl border border-stone-200 shadow-2xs hover:shadow-xs transition-shadow">
          <div className="flex items-center justify-between mb-3">
            <span className="text-xs font-bold text-stone-500 uppercase tracking-wider">Available</span>
            <div className="p-2 sm:p-2.5 rounded-xl sm:rounded-2xl bg-emerald-100/80 text-emerald-800 border border-emerald-200">
              <CheckCircle2 className="w-4 h-4 sm:w-5 sm:h-5" />
            </div>
          </div>
          <div className="text-2xl sm:text-3xl lg:text-4xl font-extrabold text-emerald-700 font-serif tracking-tight">
            {stats.availableItems}
          </div>
          <div className="text-[11px] sm:text-xs text-emerald-600 mt-1 flex items-center gap-1 font-medium">
            <span>Active on public menu</span>
          </div>
        </div>

        {/* Unavailable Items */}
        <div className="bg-white p-4 sm:p-5 rounded-2xl sm:rounded-3xl border border-stone-200 shadow-2xs hover:shadow-xs transition-shadow">
          <div className="flex items-center justify-between mb-3">
            <span className="text-xs font-bold text-stone-500 uppercase tracking-wider">Unavailable</span>
            <div className="p-2 sm:p-2.5 rounded-xl sm:rounded-2xl bg-red-50 text-red-700 border border-red-100">
              <XCircle className="w-4 h-4 sm:w-5 sm:h-5" />
            </div>
          </div>
          <div className="text-2xl sm:text-3xl lg:text-4xl font-extrabold text-red-700 font-serif tracking-tight">
            {stats.unavailableItems}
          </div>
          <div className="text-[11px] sm:text-xs text-stone-400 mt-1 flex items-center gap-1 font-medium">
            <span>Hidden / Temporarily sold out</span>
          </div>
        </div>
      </div>

      {/* 3. CATEGORY DISTRIBUTION OVERVIEW */}
      <div className="bg-white p-5 sm:p-6 rounded-3xl border border-stone-200 shadow-2xs">
        <div className="flex items-center justify-between mb-4 pb-3 border-b border-stone-100">
          <div>
            <h2 className="text-base sm:text-lg font-extrabold text-stone-900 font-serif">
              Category Distribution
            </h2>
            <p className="text-xs text-stone-500">Quick breakdown of menu items per category</p>
          </div>
          <Link
            to="/admin/categories"
            className="text-xs font-bold text-emerald-700 hover:text-emerald-900 flex items-center gap-1 hover:underline"
          >
            <span>Manage Categories</span>
            <ChevronRight className="w-3.5 h-3.5" />
          </Link>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3">
          {categories.map((cat) => {
            const count = menuItems.filter((i) => i.categoryId === cat.id).length;
            return (
              <Link
                key={cat.id}
                to={`/admin/menu?category=${cat.id}`}
                className="p-3.5 rounded-2xl bg-stone-50 hover:bg-emerald-50/50 border border-stone-200/80 hover:border-emerald-300 transition-all flex items-center justify-between group"
              >
                <div className="truncate pr-2">
                  <span className="font-bold text-xs sm:text-sm text-stone-900 group-hover:text-emerald-900 block truncate">
                    {cat.nameEn || cat.nameAm}
                  </span>
                  {cat.nameAm && cat.nameEn && (
                    <span className="text-[11px] text-stone-500 block truncate">{cat.nameAm}</span>
                  )}
                </div>
                <span className="px-2 py-0.5 rounded-full bg-white font-mono text-xs font-extrabold text-emerald-800 border border-stone-200 shadow-2xs shrink-0">
                  {count}
                </span>
              </Link>
            );
          })}
        </div>
      </div>

      {/* 4. RECENT ITEMS PREVIEW */}
      <div className="bg-white p-5 sm:p-6 rounded-3xl border border-stone-200 shadow-2xs">
        <div className="flex items-center justify-between mb-4 pb-3 border-b border-stone-100">
          <div>
            <h2 className="text-base sm:text-lg font-extrabold text-stone-900 font-serif">
              Recently Updated Food Items
            </h2>
            <p className="text-xs text-stone-500">Click to instantly toggle availability or manage</p>
          </div>
          <Link
            to="/admin/menu"
            className="text-xs font-bold text-emerald-700 hover:text-emerald-900 flex items-center gap-1 hover:underline"
          >
            <span>View Full Menu Table ({menuItems.length})</span>
            <ChevronRight className="w-3.5 h-3.5" />
          </Link>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3.5">
          {recentItems.map((item) => {
            const isAvail = item.available !== false;
            return (
              <div
                key={item.id}
                className="p-3.5 rounded-2xl bg-stone-50 border border-stone-200 flex items-center justify-between gap-3 hover:border-stone-300 transition-all"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <div className="w-12 h-12 rounded-xl overflow-hidden bg-stone-200 border border-stone-200 shrink-0">
                    <img
                      src={item.image || 'https://images.unsplash.com/photo-1546069901-ba9599a7e63c?auto=format&fit=crop&w=200&q=80'}
                      alt={item.nameEn}
                      className="w-full h-full object-cover"
                    />
                  </div>
                  <div className="min-w-0">
                    <div className="font-bold text-xs sm:text-sm text-stone-900 truncate">{item.nameEn}</div>
                    <div className="text-[11px] text-stone-500 truncate">{item.nameAm}</div>
                    <div className="font-mono text-xs font-extrabold text-emerald-800">{item.price} ETB</div>
                  </div>
                </div>

                <div className="shrink-0 flex items-center gap-2">
                  <button
                    onClick={() => toggleAvailability(item.id, !isAvail)}
                    className={`px-2 py-1 rounded-lg text-[10px] font-bold transition-all cursor-pointer ${
                      isAvail
                        ? 'bg-emerald-100 text-emerald-800 hover:bg-emerald-200'
                        : 'bg-red-100 text-red-800 hover:bg-red-200'
                    }`}
                    title={isAvail ? 'Click to mark unavailable' : 'Click to mark available'}
                  >
                    {isAvail ? 'Available' : 'Unavailable'}
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};
