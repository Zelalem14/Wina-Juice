import React from 'react';
import { MenuItem, MenuCategory } from '../types';
import { Sparkles, Leaf, Fish } from 'lucide-react';

interface MenuItemCardProps {
  item: MenuItem;
  category?: MenuCategory;
}

export const MenuItemCard: React.FC<MenuItemCardProps> = ({ item, category }) => {
  const theme = category?.themeColor || 'red';

  // Physical menu border colors
  let cardBorderClass = 'border-red-200 hover:border-red-500 hover:shadow-red-50';
  let priceBgClass = 'bg-red-50 text-red-800 border-red-200';

  if (theme === 'green') {
    cardBorderClass = 'border-emerald-200 hover:border-emerald-500 hover:shadow-emerald-50';
    priceBgClass = 'bg-emerald-50 text-emerald-800 border-emerald-200';
  } else if (theme === 'teal') {
    cardBorderClass = 'border-cyan-200 hover:border-cyan-500 hover:shadow-cyan-50';
    priceBgClass = 'bg-cyan-50 text-cyan-800 border-cyan-200';
  }

  const isFasting = item.dietary?.includes('fasting');
  const isFish = item.dietary?.includes('fish');
  const isChicken = item.dietary?.includes('chicken');
  const isBeef = item.dietary?.includes('beef');
  const isJuice = item.dietary?.includes('juice');
  const hasDietaryTags = Boolean(isFasting || isFish || isChicken || isBeef || isJuice);
  const hasDescription = Boolean(item.descriptionEn || item.descriptionAm);
  const isUnavailable = item.available === false;

  return (
    <div
      className={`rounded-2xl p-3.5 sm:p-4 lg:p-5 border-2 ${cardBorderClass} shadow-2xs hover:shadow-md hover:-translate-y-0.5 transition-all duration-200 flex flex-col justify-between h-full group ${
        isUnavailable ? 'opacity-70 bg-stone-100/60' : 'bg-white'
      }`}
    >
      <div>
        {/* Top Header: Title, Special Badge, Price */}
        <div className="flex items-start justify-between gap-2.5 sm:gap-3">
          <div className="flex-1 min-w-0">
            {/* Naturally displayed Amharic & English names */}
            {(item.nameAm || item.featured || isUnavailable) && (
              <div className="flex items-center gap-1.5 flex-wrap">
                {item.nameAm && (
                  <span className="text-xs sm:text-[13px] font-bold text-emerald-800 leading-snug">
                    {item.nameAm}
                  </span>
                )}
                {item.featured && (
                  <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded text-[10px] font-semibold bg-amber-100 text-amber-800 border border-amber-200">
                    <Sparkles className="w-2.5 h-2.5 text-amber-600" />
                    Special
                  </span>
                )}
                {isUnavailable && (
                  <span className="inline-flex items-center gap-0.5 px-2 py-0.5 rounded text-[10px] font-bold bg-red-100 text-red-800 border border-red-200">
                    ጊዜያዊ ያለቀ / Unavailable
                  </span>
                )}
              </div>
            )}
            <h3 className="text-[15px] sm:text-base lg:text-[17px] font-extrabold text-stone-900 group-hover:text-emerald-700 transition-colors tracking-tight mt-0.5 leading-snug">
              {item.nameEn}
            </h3>
          </div>

          {/* Price Badge in ETB */}
          <div className="shrink-0 text-right">
            <div className={`px-2.5 sm:px-3 py-1 rounded-xl font-mono font-extrabold text-sm sm:text-base ${priceBgClass} border shadow-2xs`}>
              {item.price} <span className="text-[10px] sm:text-[11px] font-sans font-bold uppercase tracking-wider text-stone-500">ETB</span>
            </div>
            {item.priceNote && (
              <span className="text-[9px] sm:text-[10px] text-amber-600 block mt-1 font-medium max-w-[100px] sm:max-w-[120px] leading-tight" title={item.priceNote}>
                *{item.priceNote}
              </span>
            )}
          </div>
        </div>

        {/* Dot Leader Visual Divider & Descriptions */}
        {hasDescription && (
          <>
            <div className="w-full border-b border-dashed border-stone-200 my-2" />
            <div className="space-y-1 text-xs sm:text-[13px] leading-snug sm:leading-relaxed">
              {item.descriptionEn && (
                <p className="text-stone-600 font-normal">
                  {item.descriptionEn}
                </p>
              )}

              {item.descriptionAm && (
                <p className="text-stone-800 font-medium text-xs sm:text-[13px]">
                  <span className="text-stone-400 font-normal mr-1">•</span>
                  {item.descriptionAm}
                </p>
              )}
            </div>
          </>
        )}
      </div>

      {/* Dietary Tags Bottom Row (only rendered when tags exist) */}
      {hasDietaryTags && (
        <div className="pt-2.5 border-t border-stone-100 flex flex-wrap items-center gap-1.5 text-[11px] mt-2.5">
          {isFasting && (
            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-emerald-100/80 text-emerald-800 text-[11px] font-bold border border-emerald-300">
              <Leaf className="w-3 h-3 text-emerald-600" />
              የፆም / Fasting
            </span>
          )}

          {isFish && (
            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-blue-50 text-blue-700 text-[11px] font-semibold border border-blue-200">
              <Fish className="w-3 h-3 text-blue-500" />
              Fish / አሳ
            </span>
          )}

          {isChicken && (
            <span className="px-2 py-0.5 rounded-lg bg-amber-50 text-amber-800 text-[11px] font-medium border border-amber-200">
              Chicken / ዶሮ
            </span>
          )}

          {isBeef && (
            <span className="px-2 py-0.5 rounded-lg bg-stone-100 text-stone-700 text-[11px] font-medium border border-stone-200">
              Beef / ስጋ
            </span>
          )}

          {isJuice && (
            <span className="px-2 py-0.5 rounded-lg bg-purple-50 text-purple-700 text-[11px] font-medium border border-purple-200">
              100% Fresh
            </span>
          )}
        </div>
      )}
    </div>
  );
};
