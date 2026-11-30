import React, { useState } from 'react';
import { Link, useLocation, useNavigate, Outlet } from 'react-router-dom';
import { useAdminAuth } from '../../context/AdminAuthContext';
import {
  LayoutDashboard,
  UtensilsCrossed,
  PlusCircle,
  FolderTree,
  LogOut,
  Menu,
  X,
  ExternalLink,
  ShieldCheck,
  ChevronRight,
  Sparkles,
} from 'lucide-react';

export const AdminLayout: React.FC = () => {
  const { user, logout } = useAdminAuth();
  const location = useLocation();
  const navigate = useNavigate();
  const [mobileSidebarOpen, setMobileSidebarOpen] = useState(false);

  const handleLogout = () => {
    logout();
    navigate('/admin/login');
  };

  const navItems = [
    {
      title: 'Dashboard',
      path: '/admin',
      icon: <LayoutDashboard className="w-5 h-5" />,
      exact: true,
    },
    {
      title: 'Manage Menu',
      path: '/admin/menu',
      icon: <UtensilsCrossed className="w-5 h-5" />,
      exact: false,
    },
    {
      title: 'Categories',
      path: '/admin/categories',
      icon: <FolderTree className="w-5 h-5" />,
      exact: false,
    },
  ];

  const isActive = (item: { path: string; exact: boolean }) => {
    if (item.exact) {
      return location.pathname === item.path;
    }
    return location.pathname.startsWith(item.path);
  };

  return (
    <div className="min-h-screen bg-stone-50 text-stone-900 flex flex-col md:flex-row">
      {/* MOBILE TOP BAR */}
      <header className="md:hidden sticky top-0 z-40 bg-white border-b border-stone-200 px-4 py-3 flex items-center justify-between shadow-2xs">
        <div className="flex items-center gap-2.5">
          <button
            onClick={() => setMobileSidebarOpen(!mobileSidebarOpen)}
            className="p-2 rounded-xl text-stone-700 hover:bg-stone-100 transition-colors"
            aria-label="Toggle navigation menu"
          >
            {mobileSidebarOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-xl bg-white border border-stone-200 overflow-hidden flex items-center justify-center p-0.5 shadow-2xs">
              <img src="/wina-logo.png" alt="Wina Juice Logo" className="w-full h-full object-cover" />
            </div>
            <div>
              <span className="font-extrabold text-sm tracking-tight text-emerald-900 font-serif">Wina Juice</span>
              <span className="text-[10px] block font-bold text-emerald-700 uppercase tracking-wider">Admin Portal</span>
            </div>
          </div>
        </div>

        <Link
          to="/menu"
          target="_blank"
          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-stone-100 hover:bg-stone-200 text-stone-700 text-xs font-semibold transition-colors"
          title="Open live customer menu in new tab"
        >
          <span className="text-[11px]">View Menu</span>
          <ExternalLink className="w-3 h-3 text-stone-500" />
        </Link>
      </header>

      {/* SIDEBAR (Desktop: sticky, Mobile: slide-over) */}
      <aside
        className={`fixed md:sticky top-0 left-0 z-50 h-screen w-72 bg-white border-r border-stone-200 flex flex-col justify-between transition-transform duration-200 ease-in-out md:translate-x-0 ${
          mobileSidebarOpen ? 'translate-x-0 shadow-2xl' : '-translate-x-full md:translate-x-0'
        }`}
      >
        <div>
          {/* Brand & Admin Badge */}
          <div className="p-5 border-b border-stone-100 flex items-center justify-between">
            <Link to="/admin" className="flex items-center gap-3 group">
              <div className="w-10 h-10 rounded-2xl bg-white border border-stone-200 overflow-hidden flex items-center justify-center p-1 shadow-xs group-hover:scale-105 transition-transform">
                <img src="/wina-logo.png" alt="Wina Juice Logo" className="w-full h-full object-cover" />
              </div>
              <div>
                <div className="flex items-center gap-1.5">
                  <span className="font-extrabold text-base tracking-tight text-emerald-950 font-serif">Wina Juice</span>
                  <span className="p-0.5 rounded bg-emerald-100 text-emerald-800 text-[10px] font-bold">PRO</span>
                </div>
                <div className="flex items-center gap-1 text-[11px] font-semibold text-emerald-700">
                  <ShieldCheck className="w-3.5 h-3.5 text-emerald-600" />
                  <span>Admin Management</span>
                </div>
              </div>
            </Link>

            <button
              onClick={() => setMobileSidebarOpen(false)}
              className="md:hidden p-1.5 rounded-lg text-stone-400 hover:text-stone-700"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          {/* Quick Action: Add New Food Item */}
          <div className="px-4 py-3">
            <Link
              to="/admin/menu?new=true"
              onClick={() => setMobileSidebarOpen(false)}
              className="w-full flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white font-bold text-xs sm:text-sm shadow-sm transition-all hover:shadow cursor-pointer active:scale-98"
            >
              <PlusCircle className="w-4 h-4" />
              <span>Add New Food / Drink</span>
            </Link>
          </div>

          {/* Navigation Links */}
          <nav className="px-3 py-2 space-y-1">
            {navItems.map((item) => {
              const active = isActive(item);
              return (
                <Link
                  key={item.path}
                  to={item.path}
                  onClick={() => setMobileSidebarOpen(false)}
                  className={`flex items-center justify-between px-3.5 py-2.5 rounded-xl text-xs sm:text-sm font-semibold transition-all ${
                    active
                      ? 'bg-emerald-50 text-emerald-900 border border-emerald-200 font-bold shadow-2xs'
                      : 'text-stone-700 hover:bg-stone-100 hover:text-stone-900'
                  }`}
                >
                  <div className="flex items-center gap-3">
                    <span className={active ? 'text-emerald-700' : 'text-stone-400'}>{item.icon}</span>
                    <span>{item.title}</span>
                  </div>
                  {active && <ChevronRight className="w-4 h-4 text-emerald-700" />}
                </Link>
              );
            })}
          </nav>
        </div>

        {/* Bottom Section: Customer Link & Logout */}
        <div className="p-4 border-t border-stone-100 space-y-2">
          {/* Customer Live Menu Link */}
          <Link
            to="/menu"
            target="_blank"
            className="flex items-center justify-between px-3.5 py-2.5 rounded-xl bg-stone-50 hover:bg-stone-100 text-stone-700 text-xs font-semibold border border-stone-200 transition-colors"
          >
            <div className="flex items-center gap-2">
              <Sparkles className="w-3.5 h-3.5 text-amber-500" />
              <span>Customer Menu</span>
            </div>
            <ExternalLink className="w-3.5 h-3.5 text-stone-400" />
          </Link>

          {/* User profile & Logout */}
          <div className="pt-2 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <div className="w-8 h-8 rounded-full bg-emerald-800 text-white font-bold text-xs flex items-center justify-center">
                {user?.username ? user.username[0].toUpperCase() : 'A'}
              </div>
              <div className="truncate">
                <span className="block text-xs font-bold text-stone-900 truncate max-w-[100px]">{user?.username || 'Admin'}</span>
                <span className="block text-[10px] text-stone-400 font-medium">Administrator</span>
              </div>
            </div>

            <button
              onClick={handleLogout}
              className="p-2 rounded-xl text-red-600 hover:bg-red-50 transition-colors"
              title="Logout from Admin Dashboard"
              aria-label="Logout"
            >
              <LogOut className="w-4 h-4" />
            </button>
          </div>
        </div>
      </aside>

      {/* MOBILE BACKDROP */}
      {mobileSidebarOpen && (
        <div
          onClick={() => setMobileSidebarOpen(false)}
          className="fixed inset-0 z-40 bg-black/40 backdrop-blur-xs md:hidden"
        />
      )}

      {/* MAIN CONTENT AREA */}
      <main className="flex-1 min-w-0 bg-[#fbfbf9] p-4 sm:p-6 lg:p-8 overflow-y-auto">
        <Outlet />
      </main>
    </div>
  );
};
