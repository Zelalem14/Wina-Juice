import React, { useState, useMemo, useEffect, useRef, useCallback } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { extraItems, takeAwayItems } from '../data/menuData';
import { useMenuData } from '../context/MenuDataContext';
import { MenuItemCard } from '../components/MenuItemCard';
import { itemMatchesSearch } from '../utils/searchUtils';
import {
  Utensils,
  Search,
  X,
  Layers,
  ArrowLeft,
  PackageCheck,
  PlusCircle,
  GlassWater,
  Citrus,
  Sandwich,
  Pizza,
  Drumstick,
  Salad,
  Carrot,
  Soup,
  Smile,
  ChevronRight,
  ChevronLeft,
  Sparkles
} from 'lucide-react';

interface MenuPageProps {
  searchQuery?: string;
  setSearchQuery?: (query: string) => void;
}

export const MenuPage: React.FC<MenuPageProps> = ({
  searchQuery: externalSearchQuery,
  setSearchQuery: externalSetSearchQuery,
}) => {
  const { menuItems, categories } = useMenuData();
  const [searchParams, setSearchParams] = useSearchParams();
  const initialCategory = searchParams.get('category');
  const [selectedCategory, setSelectedCategory] = useState<string | null>(initialCategory || null);
  const [internalSearchQuery, setInternalSearchQuery] = useState('');
  const searchQuery = externalSearchQuery !== undefined ? externalSearchQuery : internalSearchQuery;
  const setSearchQuery = externalSetSearchQuery || setInternalSearchQuery;
  // Dynamic header height measurement for seamless, flicker-free sticky category bar
  const [headerHeight, setHeaderHeight] = useState<number>(() => {
    if (typeof window !== 'undefined') {
      const header = document.querySelector('header');
      if (header) {
        const h = Math.round(header.getBoundingClientRect().height);
        if (h > 0) return h;
      }
      return window.innerWidth >= 768 ? 108 : 76;
    }
    return 76;
  });
  const categoryScrollRef = useRef<HTMLDivElement>(null);
  const [canScrollLeft, setCanScrollLeft] = useState(false);
  const [canScrollRight, setCanScrollRight] = useState(false);

  const updateScrollIndicators = useCallback(() => {
    const el = categoryScrollRef.current;
    if (!el) return;
    const { scrollLeft, scrollWidth, clientWidth } = el;
    setCanScrollLeft(scrollLeft > 6);
    setCanScrollRight(scrollLeft < scrollWidth - clientWidth - 6);
  }, []);

  const scrollCategoryNav = (direction: 'left' | 'right') => {
    const el = categoryScrollRef.current;
    if (!el) return;
    const scrollStep = Math.max(el.clientWidth * 0.65, 280);
    el.scrollBy({
      left: direction === 'left' ? -scrollStep : scrollStep,
      behavior: 'smooth',
    });
  };

  // Measure sticky header height to dynamically stick category bar directly beneath it
  useEffect(() => {
    const updateHeaderHeight = () => {
      const header = document.querySelector('header');
      if (header) {
        const h = Math.round(header.getBoundingClientRect().height);
        if (h > 0) {
          setHeaderHeight(h);
        }
      }
    };

    updateHeaderHeight();

    // Use ResizeObserver for instant, flicker-free header height tracking
    let ro: ResizeObserver | null = null;
    const header = document.querySelector('header');
    if (header && typeof ResizeObserver !== 'undefined') {
      ro = new ResizeObserver(() => {
        updateHeaderHeight();
      });
      ro.observe(header);
    }

    window.addEventListener('resize', updateHeaderHeight, { passive: true });
    window.addEventListener('scroll', updateHeaderHeight, { passive: true });

    return () => {
      if (ro) ro.disconnect();
      window.removeEventListener('resize', updateHeaderHeight);
      window.removeEventListener('scroll', updateHeaderHeight);
    };
  }, []);

  // Check scroll indicators on mount, categories change, and window resize
  useEffect(() => {
    updateScrollIndicators();
    window.addEventListener('resize', updateScrollIndicators);
    return () => window.removeEventListener('resize', updateScrollIndicators);
  }, [updateScrollIndicators, categories]);

  // Handle desktop mouse wheel horizontal scroll on category bar
  useEffect(() => {
    const el = categoryScrollRef.current;
    if (!el) return;

    const handleWheel = (e: WheelEvent) => {
      if (Math.abs(e.deltaY) > Math.abs(e.deltaX) && el.scrollWidth > el.clientWidth) {
        const atLeft = el.scrollLeft <= 2;
        const atRight = el.scrollLeft >= el.scrollWidth - el.clientWidth - 2;

        if ((e.deltaY > 0 && !atRight) || (e.deltaY < 0 && !atLeft)) {
          e.preventDefault();
          el.scrollBy({ left: e.deltaY * 1.25, behavior: 'auto' });
          updateScrollIndicators();
        }
      }
    };

    el.addEventListener('wheel', handleWheel, { passive: false });
    return () => el.removeEventListener('wheel', handleWheel);
  }, [updateScrollIndicators]);

  // Scroll to top on mount
  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  // Sync category state with search params if changed
  useEffect(() => {
    const cat = searchParams.get('category');
    if (cat) {
      setSelectedCategory(cat);
    }
  }, [searchParams]);

  const handleSelectCategory = (categoryId: string | null) => {
    setSelectedCategory(categoryId);
    if (categoryId) {
      setSearchParams({ category: categoryId });
      // Scroll to content top when switching category
      const contentEl = document.getElementById('menu-content-top');
      if (contentEl) {
        contentEl.scrollIntoView({ behavior: 'smooth' });
      }
    } else {
      setSearchParams({});
    }
  };

  const handleClearSearch = () => {
    setSearchQuery('');
    setSelectedCategory(null);
    setSearchParams({});
  };

  const getCategoryIcon = (iconName: string) => {
    switch (iconName) {
      case 'GlassWater': return <GlassWater className="w-4 h-4" />;
      case 'Citrus': return <Citrus className="w-4 h-4" />;
      case 'Sandwich': return <Sandwich className="w-4 h-4" />;
      case 'Pizza': return <Pizza className="w-4 h-4" />;
      case 'Drumstick': return <Drumstick className="w-4 h-4" />;
      case 'Salad': return <Salad className="w-4 h-4" />;
      case 'Utensils': return <Utensils className="w-4 h-4" />;
      case 'Carrot': return <Carrot className="w-4 h-4" />;
      case 'Soup': return <Soup className="w-4 h-4" />;
      case 'Smile': return <Smile className="w-4 h-4" />;
      case 'PackageCheck': return <PackageCheck className="w-4 h-4" />;
      default: return <Utensils className="w-4 h-4" />;
    }
  };

  const isSearching = Boolean(searchQuery.trim());

  // Filter items based on accurate search matching (name & alias, case-insensitive, bilingual)
  const filteredMenuItems = useMemo(() => {
    if (!isSearching) return menuItems;
    return menuItems.filter((item) => itemMatchesSearch(item, searchQuery));
  }, [searchQuery, isSearching]);

  const filteredExtraItems = useMemo(() => {
    if (!isSearching) return extraItems;
    return extraItems.filter((item) => itemMatchesSearch(item, searchQuery));
  }, [searchQuery, isSearching]);

  const filteredTakeAwayItems = useMemo(() => {
    if (!isSearching) return takeAwayItems;
    return takeAwayItems.filter((item) => itemMatchesSearch(item, searchQuery));
  }, [searchQuery, isSearching]);

  const totalMatchCount = useMemo(() => {
    return filteredMenuItems.length + filteredExtraItems.length + filteredTakeAwayItems.length;
  }, [filteredMenuItems, filteredExtraItems, filteredTakeAwayItems]);

  // Categories to display:
  // When searching, always search across ALL categories regardless of prior selection (Requirement 7)
  const activeCategories = useMemo(() => {
    if (isSearching) {
      return categories;
    }
    if (selectedCategory) {
      return categories.filter((c) => c.id === selectedCategory);
    }
    return categories;
  }, [isSearching, selectedCategory]);

  return (
    <div className="min-h-screen bg-[#fbfbf9] text-stone-800 pb-20">
      {/* 1. TOP HEADER BANNER */}
      <section className="bg-gradient-to-b from-emerald-950 via-emerald-900 to-emerald-950 text-white py-8 sm:py-12 px-3 sm:px-4 relative overflow-hidden">
        <div className="absolute top-0 right-0 -mr-20 -mt-20 w-72 sm:w-80 h-72 sm:h-80 rounded-full bg-emerald-500/10 blur-3xl pointer-events-none" />
        <div className="max-w-7xl mx-auto relative z-10 text-center">
          <div className="inline-flex items-center gap-1.5 sm:gap-2 px-3 sm:px-3.5 py-1.5 rounded-full bg-emerald-800/80 border border-emerald-500/40 text-emerald-200 text-[11px] sm:text-xs font-semibold mb-3 sm:mb-4 backdrop-blur-sm">
            <Sparkles className="w-3.5 h-3.5 text-yellow-300" />
            <span>Official Digital Menu • 100% Verified Prices</span>
          </div>

          <h1 className="text-2xl sm:text-4xl lg:text-5xl font-extrabold font-serif tracking-tight text-white mb-2 sm:mb-3">
            Wina Juice Menu <span className="text-red-400">|</span> <span className="text-emerald-300 font-sans text-xl sm:text-3xl">የዊና ጁስ ሜኑ</span>
          </h1>

          <p className="text-emerald-100/90 text-xs sm:text-sm lg:text-base max-w-2xl mx-auto leading-relaxed mb-5 sm:mb-6 px-2">
            Explore our complete selection of freshly pressed tropical juices, fruit smoothies, stone-baked pizzas, gourmet burgers, traditional fasting dishes, and takeaway packages.
          </p>

          {/* Quick Search Input */}
          <div className="max-w-md lg:max-w-xl mx-auto relative px-1">
            <Search className="w-4 h-4 sm:w-5 sm:h-5 text-stone-400 absolute left-4 sm:left-5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search food, juices, burgers... / ምግቦችን ይፈልጉ"
              className="w-full pl-10 sm:pl-12 pr-10 py-2.5 sm:py-3.5 lg:py-4 rounded-xl sm:rounded-2xl bg-white text-stone-900 placeholder:text-stone-400 text-xs sm:text-sm lg:text-base shadow-xl focus:outline-none focus:ring-2 focus:ring-emerald-400 border border-white/20 transition-all"
            />
            {searchQuery && (
              <button
                onClick={handleClearSearch}
                className="absolute right-4 top-1/2 -translate-y-1/2 p-1 text-stone-400 hover:text-stone-700 rounded-full cursor-pointer"
                aria-label="Clear search"
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>
        </div>
      </section>

      {/* 2. STICKY HORIZONTAL CATEGORY NAVIGATION BAR */}
      <div
        className="sticky z-30 bg-[#fbfbf9]/95 backdrop-blur-md border-b border-stone-200/90 py-2 sm:py-2.5 px-3 sm:px-4 lg:px-6 shadow-xs"
        style={{ top: `${headerHeight}px` }}
      >
        <div className="max-w-7xl xl:max-w-[1360px] 2xl:max-w-[1500px] mx-auto relative flex items-center">
          {/* Subtle Left Scroll Button & Indicator (Desktop) */}
          {canScrollLeft && (
            <div className="hidden sm:flex absolute left-0 top-0 bottom-0 z-20 items-center pr-5 pl-0.5 bg-gradient-to-r from-[#fbfbf9] via-[#fbfbf9]/95 to-transparent pointer-events-none">
              <button
                type="button"
                onClick={() => scrollCategoryNav('left')}
                className="w-8 h-8 rounded-full bg-white hover:bg-emerald-50 text-stone-700 hover:text-emerald-800 border border-stone-200/90 shadow-md flex items-center justify-center transition-all hover:scale-105 active:scale-95 pointer-events-auto cursor-pointer"
                title="Scroll categories left"
                aria-label="Scroll categories left"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
            </div>
          )}

          {/* Horizontal Food Category Navigation Bar */}
          <div
            ref={categoryScrollRef}
            onScroll={updateScrollIndicators}
            className="w-full flex items-center gap-1.5 sm:gap-2 lg:gap-2.5 overflow-x-auto no-scrollbar scroll-smooth py-1 px-1"
          >
            {/* All Categories Button */}
            <button
              onClick={(e) => {
                if (isSearching) {
                  const contentEl = document.getElementById('menu-content-top');
                  if (contentEl) contentEl.scrollIntoView({ behavior: 'smooth' });
                } else {
                  handleSelectCategory(null);
                }
                (e.currentTarget as HTMLElement).scrollIntoView({ behavior: 'smooth', inline: 'center', block: 'nearest' });
              }}
              className={`flex items-center gap-1.5 px-3.5 sm:px-4 lg:px-5 py-1.5 sm:py-2 lg:py-2.5 rounded-xl sm:rounded-2xl text-xs sm:text-sm font-bold shrink-0 whitespace-nowrap transition-all duration-200 cursor-pointer ${
                (!isSearching && selectedCategory === null) || isSearching
                  ? 'bg-emerald-700 text-white shadow-md shadow-emerald-900/10 scale-[1.02] border border-emerald-700'
                  : 'bg-white text-stone-700 hover:bg-stone-50 hover:text-emerald-800 border border-stone-200/90 hover:border-emerald-300'
              }`}
            >
              <Layers className="w-3.5 h-3.5 sm:w-4 sm:h-4 shrink-0" />
              <span>All ({isSearching ? totalMatchCount : menuItems.length + extraItems.length + takeAwayItems.length})</span>
            </button>

            {/* Category Buttons */}
            {categories.map((cat) => {
              const isActive = !isSearching && selectedCategory === cat.id;
              let count = 0;
              if (isSearching) {
                if (cat.id === 'extra-takeaway') {
                  count = filteredExtraItems.length + filteredTakeAwayItems.length;
                } else {
                  count = filteredMenuItems.filter((i) => i.categoryId === cat.id).length;
                }
              } else {
                if (cat.id === 'extra-takeaway') {
                  count = extraItems.length + takeAwayItems.length;
                } else {
                  count = menuItems.filter((i) => i.categoryId === cat.id).length;
                }
              }

              const hasMatches = !isSearching || count > 0;

              return (
                <button
                  key={cat.id}
                  onClick={(e) => {
                    if (isSearching) {
                      const el = document.getElementById(cat.id);
                      if (el) {
                        el.scrollIntoView({ behavior: 'smooth' });
                      }
                    } else {
                      handleSelectCategory(cat.id);
                    }
                    (e.currentTarget as HTMLElement).scrollIntoView({ behavior: 'smooth', inline: 'center', block: 'nearest' });
                  }}
                  className={`flex items-center gap-1.5 px-3 sm:px-4 lg:px-4.5 py-1.5 sm:py-2 lg:py-2.5 rounded-xl sm:rounded-2xl text-xs sm:text-sm font-bold shrink-0 whitespace-nowrap transition-all duration-200 cursor-pointer ${
                    isActive
                      ? 'bg-emerald-700 text-white shadow-md shadow-emerald-900/10 scale-[1.02] border border-emerald-700'
                      : hasMatches
                      ? 'bg-white text-stone-700 hover:bg-stone-50 hover:text-emerald-800 border border-stone-200/90 hover:border-emerald-300'
                      : 'bg-stone-100/70 text-stone-400 border border-stone-200/50 opacity-60'
                  }`}
                >
                  <span className="shrink-0">{getCategoryIcon(cat.iconName)}</span>
                  <span className="whitespace-nowrap">{cat.nameEn || cat.nameAm}</span>
                  <span className={`text-[10px] sm:text-[11px] px-1.5 py-0.5 rounded-full shrink-0 ${
                    isActive
                      ? 'bg-emerald-800 text-emerald-100 font-extrabold'
                      : isSearching && count > 0
                      ? 'bg-emerald-100 text-emerald-800 font-extrabold'
                      : 'bg-stone-100 text-stone-500'
                  }`}>
                    {count}
                  </span>
                </button>
              );
            })}
          </div>

          {/* Subtle Right Scroll Button & Indicator (Desktop) */}
          {canScrollRight && (
            <div className="hidden sm:flex absolute right-0 top-0 bottom-0 z-20 items-center pl-5 pr-0.5 bg-gradient-to-l from-[#fbfbf9] via-[#fbfbf9]/95 to-transparent pointer-events-none">
              <button
                type="button"
                onClick={() => scrollCategoryNav('right')}
                className="w-8 h-8 rounded-full bg-white hover:bg-emerald-50 text-stone-700 hover:text-emerald-800 border border-stone-200/90 shadow-md flex items-center justify-center transition-all hover:scale-105 active:scale-95 pointer-events-auto cursor-pointer"
                title="Scroll categories right"
                aria-label="Scroll categories right"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          )}
        </div>
      </div>

      {/* 3. MENU CONTENT SECTIONS */}
      <div id="menu-content-top" className="max-w-7xl xl:max-w-[1360px] 2xl:max-w-[1500px] mx-auto px-4 sm:px-6 lg:px-8 xl:px-10 pt-6 sm:pt-10 scroll-mt-44 sm:scroll-mt-48 lg:scroll-mt-52">
        {/* Search Results Summary Banner */}
        {isSearching && (
          <div className="mb-8 p-4 rounded-2xl bg-emerald-50 border border-emerald-200 flex flex-wrap items-center justify-between gap-3 shadow-2xs">
            <div className="flex items-center gap-2.5">
              <div className="p-2 rounded-xl bg-emerald-600 text-white">
                <Search className="w-4 h-4" />
              </div>
              <div>
                <div className="text-xs sm:text-sm text-stone-900 font-bold">
                  {totalMatchCount > 0 ? (
                    <>
                      Found <span className="text-emerald-700 font-extrabold">{totalMatchCount}</span> item{totalMatchCount === 1 ? '' : 's'} matching &ldquo;<span className="text-emerald-800">{searchQuery}</span>&rdquo;
                    </>
                  ) : (
                    <>
                      No items matching &ldquo;<span className="text-red-600">{searchQuery}</span>&rdquo;
                    </>
                  )}
                </div>
                <div className="text-[11px] text-stone-500">
                  Searching across all food & drink categories (በሁሉም ምድቦች ውስጥ)
                </div>
              </div>
            </div>

            <button
              onClick={handleClearSearch}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white hover:bg-emerald-100 text-stone-700 hover:text-emerald-900 text-xs font-bold border border-emerald-300 transition-colors cursor-pointer shadow-2xs"
            >
              <X className="w-3.5 h-3.5" />
              <span>Clear Search (ሙሉ ሜኑ አሳይ)</span>
            </button>
          </div>
        )}

        {/* Back Link if single category selected and not searching */}
        {!isSearching && selectedCategory && (
          <div className="mb-6 flex flex-wrap items-center justify-between gap-2.5">
            <button
              onClick={() => handleSelectCategory(null)}
              className="inline-flex items-center gap-1.5 text-xs font-bold text-emerald-700 hover:text-emerald-900 bg-emerald-50 px-3 py-1.5 sm:px-3.5 sm:py-2 rounded-xl border border-emerald-200 transition-colors whitespace-nowrap active:scale-95"
            >
              <ArrowLeft className="w-3.5 h-3.5 shrink-0" />
              <span>Show All Categories</span>
            </button>
            <span className="text-[11px] sm:text-xs text-stone-500 whitespace-nowrap">
              Single category view
            </span>
          </div>
        )}

        {/* Categories Loop */}
        <div className="space-y-10 sm:space-y-12">
          {activeCategories.map((cat) => {
            if (cat.id === 'extra-takeaway') {
              // If searching and neither extraItems nor takeAwayItems match, hide this category entirely
              if (isSearching && filteredExtraItems.length === 0 && filteredTakeAwayItems.length === 0) {
                return null;
              }

              return (
                <section key={cat.id} id={cat.id} className="scroll-mt-44 sm:scroll-mt-48 lg:scroll-mt-52">
                  {/* Category Header */}
                  <div className="flex flex-wrap items-end justify-between gap-4 mb-6 pb-4 border-b border-stone-200">
                    <div>
                      <div className="flex items-center gap-2 text-xs font-bold text-emerald-700 mb-1">
                        {getCategoryIcon(cat.iconName)}
                        <span>{cat.nameAm}</span>
                      </div>
                      <h2 className="text-2xl sm:text-3xl font-extrabold text-stone-900 font-serif">
                        {cat.nameEn}
                      </h2>
                      <p className="text-xs sm:text-sm text-stone-500 mt-1 max-w-xl">
                        {cat.description}
                      </p>
                    </div>

                    <Link
                      to={`/category/${cat.id}`}
                      className="inline-flex items-center gap-1.5 text-xs font-bold text-emerald-700 hover:text-emerald-900 hover:underline"
                    >
                      <span>Dedicated {cat.nameEn} Page</span>
                      <ChevronRight className="w-3.5 h-3.5" />
                    </Link>
                  </div>

                  {/* Extra & Takeaway 2-column layout */}
                  <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                    {/* Extra Add-ons */}
                    {filteredExtraItems.length > 0 && (
                      <div className={`${filteredTakeAwayItems.length > 0 ? 'lg:col-span-2' : 'lg:col-span-3'} bg-white rounded-3xl p-6 sm:p-7 border border-stone-200 shadow-sm`}>
                        <div className="flex items-center justify-between mb-4 pb-3 border-b border-stone-100">
                          <div className="flex items-center gap-2.5">
                            <div className="p-2 rounded-xl bg-emerald-100 text-emerald-800">
                              <PlusCircle className="w-5 h-5" />
                            </div>
                            <div>
                              <h3 className="text-lg font-bold text-stone-900">
                                ተጨማሪ (Extra Items)
                              </h3>
                              <p className="text-xs text-stone-500">Add-ons & toppings</p>
                            </div>
                          </div>
                          <span className="text-xs font-bold text-stone-500 bg-stone-100 px-2.5 py-1 rounded-full">
                            {filteredExtraItems.length} items
                          </span>
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-3 sm:gap-3.5">
                          {filteredExtraItems.map((item) => (
                            <div
                              key={item.id}
                              className="flex items-center justify-between p-3.5 rounded-2xl bg-stone-50 border border-stone-200/80 hover:border-emerald-300 transition-all"
                            >
                              <div>
                                <div className="font-bold text-sm text-stone-900">{item.nameAm}</div>
                                <div className="text-xs text-stone-500">{item.nameEn}</div>
                              </div>
                              <div className="flex items-center gap-1">
                                <span className="font-mono font-extrabold text-emerald-800 text-sm">
                                  {item.price}
                                </span>
                                <span className="text-[10px] font-bold text-stone-400">ETB</span>
                              </div>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}

                    {/* Takeaway Packaging */}
                    {filteredTakeAwayItems.length > 0 && (
                      <div className={`${filteredExtraItems.length > 0 ? '' : 'lg:col-span-3'} bg-white rounded-3xl p-6 sm:p-7 border border-stone-200 shadow-sm flex flex-col justify-between`}>
                        <div>
                          <div className="flex items-center gap-2.5 mb-4 pb-3 border-b border-stone-100">
                            <div className="p-2 rounded-xl bg-red-100 text-red-800">
                              <PackageCheck className="w-5 h-5" />
                            </div>
                            <div>
                              <h3 className="text-lg font-bold text-stone-900">
                                ማሸጊያ (Take Away)
                              </h3>
                              <p className="text-xs text-stone-500">Hygienic packaging</p>
                            </div>
                          </div>

                          <div className="space-y-3">
                            {filteredTakeAwayItems.map((item) => (
                              <div
                                key={item.id}
                                className="flex items-center justify-between p-3.5 rounded-2xl bg-stone-50 border border-stone-200/80 hover:border-red-300 transition-all"
                              >
                                <div>
                                  <div className="font-bold text-sm text-stone-900">{item.nameAm}</div>
                                  <div className="text-xs text-stone-500">{item.nameEn}</div>
                                </div>
                                <div className="flex items-center gap-1">
                                  <span className="font-mono font-extrabold text-red-800 text-sm">
                                    {item.price}
                                  </span>
                                  <span className="text-[10px] font-bold text-stone-400">ETB</span>
                                </div>
                              </div>
                            ))}
                          </div>
                        </div>

                        <div className="mt-6 p-3 rounded-2xl bg-stone-50 border border-stone-200 text-[11px] text-stone-600">
                          💡 Container prices apply per take-out order according to container type.
                        </div>
                      </div>
                    )}
                  </div>
                </section>
              );
            }

            // Normal Category Section
            const items = filteredMenuItems.filter((i) => i.categoryId === cat.id);
            if (items.length === 0 && isSearching) {
              return null; // Skip empty category during search
            }

            return (
              <section key={cat.id} id={cat.id} className="scroll-mt-44 sm:scroll-mt-48 lg:scroll-mt-52">
                {/* Category Header Banner */}
                <div className="flex flex-wrap items-end justify-between gap-3 mb-4 sm:mb-5 pb-3 border-b border-stone-200">
                  <div>
                    <div className="flex items-center gap-2 text-xs font-bold text-emerald-700 mb-1">
                      {getCategoryIcon(cat.iconName)}
                      <span>{cat.nameAm || cat.nameEn}</span>
                    </div>
                    <h2 className="text-2xl sm:text-3xl font-extrabold text-stone-900 font-serif">
                      {cat.nameEn || cat.nameAm}
                    </h2>
                    <p className="text-xs sm:text-sm text-stone-500 mt-1 max-w-xl">
                      {cat.description}
                    </p>
                  </div>

                  <div className="flex items-center gap-3">
                    <span className="text-xs font-bold text-stone-600 bg-stone-100 px-3 py-1 rounded-full border border-stone-200">
                      {items.length} items
                    </span>
                    <Link
                      to={`/category/${cat.id}`}
                      className="inline-flex items-center gap-1.5 text-xs font-bold text-emerald-700 hover:text-emerald-900 hover:underline"
                    >
                      <span>Dedicated Page</span>
                      <ChevronRight className="w-3.5 h-3.5" />
                    </Link>
                  </div>
                </div>

                {/* Items Grid */}
                {items.length === 0 ? (
                  <div className="text-center py-8 px-4 bg-stone-50 rounded-2xl border border-dashed border-stone-200">
                    <p className="text-xs sm:text-sm text-stone-500 font-medium">
                      New items coming soon to this category.
                    </p>
                    <p className="text-[11px] text-stone-400 mt-0.5">
                      በዚህ ምድብ ውስጥ ያሉ ምግቦች በቅርቡ ይጨመራሉ።
                    </p>
                  </div>
                ) : (
                  <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-4 gap-3 sm:gap-4 lg:gap-5">
                    {items.map((item) => (
                      <MenuItemCard
                        key={item.id}
                        item={item}
                        category={cat}
                      />
                    ))}
                  </div>
                )}
              </section>
            );
          })}
        </div>

        {/* Empty Search Result Fallback */}
        {isSearching && totalMatchCount === 0 && (
          <div className="text-center py-16 sm:py-20 bg-white rounded-3xl border border-stone-200 p-8 max-w-md mx-auto my-8 shadow-xs">
            <Utensils className="w-12 h-12 text-stone-300 mx-auto mb-3" />
            <h3 className="text-lg font-bold text-stone-800">No menu items match &ldquo;{searchQuery}&rdquo;</h3>
            <p className="text-xs text-stone-500 mt-1 mb-5 leading-relaxed">
              Try searching with food names like &ldquo;Mango&rdquo;, &ldquo;Burger&rdquo;, &ldquo;Pizza&rdquo;, &ldquo;Firfir&rdquo;, or in Amharic &ldquo;ማንጎ&rdquo;, &ldquo;በርገር&rdquo;, &ldquo;ፍርፍር&rdquo;.
            </p>
            <button
              onClick={handleClearSearch}
              className="px-5 py-2.5 rounded-xl text-xs font-bold bg-emerald-700 text-white hover:bg-emerald-800 transition-colors shadow-sm cursor-pointer"
            >
              Clear Search (ሙሉ ሜኑ አሳይ)
            </button>
          </div>
        )}
      </div>
    </div>
  );
};
