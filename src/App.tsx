import { useState, useEffect } from 'react';
import { BrowserRouter, Routes, Route, Navigate, useLocation } from 'react-router-dom';
import { Navbar } from './components/Navbar';
import { Footer } from './components/Footer';
import { QRCodeModal } from './components/QRCodeModal';
import { CallBranchModal } from './components/CallBranchModal';
import { MobileBottomNav } from './components/MobileBottomNav';
import { HomePage } from './pages/HomePage';
import { MenuPage } from './pages/MenuPage';
import { AboutPage } from './pages/AboutPage';
import { BranchesPage } from './pages/BranchesPage';
import { CategoryPage } from './pages/CategoryPage';
import { QRCodePage } from './pages/QRCodePage';
import { LanguageProvider } from './context/LanguageContext';
import { AdminAuthProvider } from './context/AdminAuthContext';
import { MenuDataProvider } from './context/MenuDataContext';
import { ProtectedRoute } from './components/admin/ProtectedRoute';
import { AdminLayout } from './components/admin/AdminLayout';
import { AdminLoginPage } from './pages/admin/AdminLoginPage';
import { AdminDashboardPage } from './pages/admin/AdminDashboardPage';
import { AdminMenuPage } from './pages/admin/AdminMenuPage';
import { AdminCategoriesPage } from './pages/admin/AdminCategoriesPage';
import { branchContacts } from './data/menuData';
import { SHOW_CUSTOMER_QR_CODE } from './config/features';
import { ArrowUp } from 'lucide-react';

function AppContent() {
  const [selectedBranch, setSelectedBranch] = useState(branchContacts[0].id);
  const [isQRModalOpen, setIsQRModalOpen] = useState(false);
  const [isCallModalOpen, setIsCallModalOpen] = useState(false);
  const [showScrollTop, setShowScrollTop] = useState(false);
  const [menuSearchQuery, setMenuSearchQuery] = useState('');
  const location = useLocation();

  const isAdminRoute = location.pathname.startsWith('/admin');
  const isHomePage = location.pathname === '/';
  const isAboutPage = location.pathname === '/about';
  const isMenuPage = location.pathname === '/menu' || location.pathname.startsWith('/category');
  const isBranchesPage = location.pathname === '/branches';
  const isQRCodePage = location.pathname === '/qrcode' || location.pathname === '/qr';

  // Clear menu search query when navigating away from menu/category pages
  useEffect(() => {
    if (location.pathname !== '/menu' && !location.pathname.startsWith('/category')) {
      setMenuSearchQuery('');
    }
  }, [location.pathname]);

  useEffect(() => {
    const handleScroll = () => {
      setShowScrollTop(window.scrollY > 300);
    };
    window.addEventListener('scroll', handleScroll, { passive: true });
    return () => window.removeEventListener('scroll', handleScroll);
  }, []);

  const scrollToTop = () => {
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  return (
    <div
      className={`min-h-screen flex flex-col text-stone-800 ${
        isAdminRoute
          ? 'bg-stone-50'
          : isHomePage
          ? 'bg-emerald-950'
          : 'bg-[#fbfbf9]'
      }`}
    >
      {/* Main Top Navbar (Hidden on Admin routes) */}
      {!isAdminRoute && (
        <Navbar
          onOpenQRCode={() => SHOW_CUSTOMER_QR_CODE && setIsQRModalOpen(true)}
          selectedBranch={selectedBranch}
          setSelectedBranch={setSelectedBranch}
          onOpenCallModal={() => setIsCallModalOpen(true)}
          searchQuery={menuSearchQuery}
          setSearchQuery={setMenuSearchQuery}
        />
      )}

      {/* Page Routing */}
      <main
        className={`flex-1 flex flex-col ${
          isAdminRoute
            ? ''
            : isHomePage
            ? 'pb-20 sm:pb-16 md:pb-0 bg-emerald-950'
            : isAboutPage
            ? 'md:pb-0'
            : 'pb-20 sm:pb-16 md:pb-0'
        }`}
      >
        <Routes>
          {/* Home Page (Short, clean, focused hero section) */}
          <Route path="/" element={<HomePage />} />

          {/* Dedicated Menu Page (Complete menu with categories, items, prices, images) */}
          <Route
            path="/menu"
            element={
              <MenuPage
                searchQuery={menuSearchQuery}
                setSearchQuery={setMenuSearchQuery}
              />
            }
          />

          {/* Dedicated About Page (Popular categories, hours, branches & story) */}
          <Route path="/about" element={<AboutPage />} />

          {/* Dedicated Branches Page (All 6 branches) */}
          <Route path="/branches" element={<BranchesPage />} />

          {/* Dedicated Category Pages */}
          <Route path="/category/:categoryId" element={<CategoryPage />} />

          {/* Dedicated Digital QR Code Page (gated by feature flag while temporarily hidden) */}
          <Route path="/qrcode" element={SHOW_CUSTOMER_QR_CODE ? <QRCodePage /> : <Navigate to="/" replace />} />
          <Route path="/qr" element={SHOW_CUSTOMER_QR_CODE ? <QRCodePage /> : <Navigate to="/" replace />} />

          {/* Admin Routes */}
          <Route path="/admin/login" element={<AdminLoginPage />} />
          <Route
            path="/admin"
            element={
              <ProtectedRoute>
                <AdminLayout />
              </ProtectedRoute>
            }
          >
            <Route index element={<AdminDashboardPage />} />
            <Route path="menu" element={<AdminMenuPage />} />
            <Route path="categories" element={<AdminCategoriesPage />} />
          </Route>

          {/* Fallback */}
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </main>

      {/* Footer (Rendered on About page only, keeping Home, Menu, Branches & QR Code short & focused) */}
      {!isAdminRoute && !isHomePage && !isMenuPage && !isBranchesPage && !isQRCodePage && <Footer />}

      {/* Mobile Sticky Bottom Navigation Bar (md:hidden, hidden on admin) */}
      {!isAdminRoute && <MobileBottomNav />}

      {/* Direct Branch Call Modal / Bottom Sheet */}
      {!isAdminRoute && (
        <CallBranchModal
          isOpen={isCallModalOpen}
          onClose={() => setIsCallModalOpen(false)}
        />
      )}

      {/* QR Code & Printable Table Card Modal */}
      {!isAdminRoute && SHOW_CUSTOMER_QR_CODE && (
        <QRCodeModal
          isOpen={isQRModalOpen}
          onClose={() => setIsQRModalOpen(false)}
        />
      )}

      {/* Back to Top Floating Button (Visible only after scrolling down on non-home pages) */}
      {showScrollTop && !isHomePage && !isAdminRoute && (
        <button
          onClick={scrollToTop}
          className="fixed bottom-20 md:bottom-6 right-4 sm:right-6 p-2.5 sm:p-3 rounded-full bg-emerald-700 text-white shadow-xl hover:bg-emerald-800 transition-all hover:-translate-y-1 z-30"
          title="Back to Top"
          aria-label="Back to top"
        >
          <ArrowUp className="w-5 h-5" />
        </button>
      )}
    </div>
  );
}

export function App() {
  return (
    <LanguageProvider>
      <AdminAuthProvider>
        <MenuDataProvider>
          <BrowserRouter>
            <AppContent />
          </BrowserRouter>
        </MenuDataProvider>
      </AdminAuthProvider>
    </LanguageProvider>
  );
}

export default App;
