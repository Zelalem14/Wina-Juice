import React from 'react';
import { Link, useLocation } from 'react-router-dom';
import { Heart, ShieldCheck, Clock, MapPin } from 'lucide-react';

export const Footer: React.FC = () => {
  const location = useLocation();
  const isMenuPage = location.pathname === '/menu' || location.pathname.startsWith('/category');
  const isBranchesPage = location.pathname === '/branches';

  if (isMenuPage || isBranchesPage) {
    return null;
  }

  return (
    <footer className="bg-stone-900 text-stone-300 pt-10 sm:pt-12 pb-24 sm:pb-20 md:pb-8 px-4 border-t border-stone-800 relative z-10">
      <div className="max-w-7xl xl:max-w-[1360px] 2xl:max-w-[1500px] mx-auto">
        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-6 sm:gap-8 mb-8 sm:mb-10">
          {/* Brand Info */}
          <div className="sm:col-span-2">
            <div className="flex items-center gap-3 mb-3">
              <div className="w-10 h-10 rounded-xl overflow-hidden shadow-sm border border-stone-700 bg-white shrink-0">
                <img
                  src="/wina-logo.png"
                  alt="Wina Juice Official Logo"
                  className="w-full h-full object-cover"
                />
              </div>
              <div>
                <span className="text-xl sm:text-2xl font-extrabold text-white font-serif tracking-tight">
                  Wina Juice
                </span>
                <span className="text-base sm:text-lg font-bold text-red-500 ml-2">
                  ዊና ጁስ
                </span>
              </div>
            </div>
            <p className="text-stone-400 text-xs sm:text-sm leading-relaxed max-w-md mb-4">
              Your premier destination for natural fresh juices, handcrafted smoothies, burgers, Italian pizza, traditional Ethiopian favorites, and savory shawarma wraps in Addis Ababa.
            </p>
            <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-xl bg-stone-800 border border-stone-700 text-xs text-stone-300">
              <ShieldCheck className="w-4 h-4 text-emerald-400" />
              <span>100% Fresh Natural Juices & Dine-In / Takeaway</span>
            </div>
          </div>

          {/* Quick Categories */}
          <div>
            <h4 className="text-white font-bold text-sm mb-3 uppercase tracking-wider">
              Popular Categories
            </h4>
            <ul className="space-y-1.5 text-xs text-stone-400">
              <li>• Smoothies & Special Juice (ስሙዚ)</li>
              <li>• Seasonal Fresh Juices (ወቅታዊ ጁስ)</li>
              <li>• Burgers & Club Sandwiches (በርገር)</li>
              <li>• Pizza Varieties (ፒዛ)</li>
              <li>• Traditional Dishes (የባህል ምግቦች)</li>
              <li>• Fresh Vegitable Platters (አትክልት)</li>
            </ul>
          </div>

          {/* Opening Hours & Branches */}
          <div>
            <h4 className="text-white font-bold text-sm mb-3 uppercase tracking-wider">
              Opening Hours
            </h4>
            <div className="space-y-2 text-xs text-stone-400 mb-4">
              <div className="flex items-center gap-2 text-stone-300 font-medium">
                <Clock className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                <span>Mon – Sun: 7:00 AM – 10:00 PM</span>
              </div>
              <p className="leading-relaxed">
                Fresh juices, smoothies, dine-in & takeaway prepared daily across all 6 branches.
              </p>
            </div>
            <div>
              <Link
                to="/branches"
                className="inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold bg-emerald-700 text-white hover:bg-emerald-600 transition-all shadow-sm"
              >
                <MapPin className="w-3.5 h-3.5" />
                <span>View All 6 Branches</span>
              </Link>
            </div>
          </div>
        </div>

        {/* Bottom Bar */}
        <div className="pt-8 border-t border-stone-800 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-stone-500 text-center sm:text-left">
          <div>
            © {new Date().getFullYear()} Wina Juice (ዊና ጁስ). All rights reserved.
          </div>
          <div className="flex flex-wrap items-center justify-center sm:justify-end gap-2.5 sm:gap-3 sm:pr-16">
            <div className="flex items-center gap-1">
              <span>Built with</span>
              <Heart className="w-3.5 h-3.5 text-red-500 fill-red-500" />
              <span>for Wina Juice Customers across Addis Ababa</span>
            </div>
            <span className="text-stone-700 hidden sm:inline">•</span>
            <Link
              to="/admin/login"
              className="py-1.5 px-3 sm:py-0 sm:px-0 rounded-lg sm:rounded-none bg-stone-800/90 sm:bg-transparent border border-stone-700/70 sm:border-0 font-medium sm:font-normal text-stone-300 sm:text-stone-500 hover:text-white sm:hover:text-stone-300 transition-colors inline-flex items-center gap-1.5 active:scale-95 sm:active:scale-100"
              title="Admin Management Portal"
            >
              <span>Admin Portal</span>
            </Link>
          </div>
        </div>
      </div>
    </footer>
  );
};
