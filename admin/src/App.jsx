import React, { Suspense, lazy, useEffect, useState } from 'react';
import { Navigate, Route, Routes, useLocation } from 'react-router-dom';
import { ToastContainer } from 'react-toastify';
import 'react-toastify/dist/ReactToastify.css';
import { AdminAuthProvider, useAdminAuth } from './context/AdminAuthContext';
import { useTheme } from './context/ThemeContext';
import Navbar from './components/Navbar/Navbar';
import Sidebar from './components/Sidebar/Sidebar';
import AdminLogin from './pages/Login/AdminLogin';
import { ADMIN_PROTOTYPE_CONFIG } from './config/prototypeConfig';

const Dashboard = lazy(() => import('./pages/Dashboard/Dashboard'));
const Add = lazy(() => import('./pages/Add/Add'));
const List = lazy(() => import('./pages/List/List'));
const Orders = lazy(() => import('./pages/Orders/Orders'));
const RoomBookings = lazy(() => import('./pages/RoomBookings/RoomBookings'));
const Reservations = lazy(() => import('./pages/Reservations/Reservations'));
const Events = lazy(() => import('./pages/Events/Events'));
const StayInquiries = lazy(() => import('./pages/StayInquiries/StayInquiries'));
const Customers = lazy(() => import('./pages/Customers/Customers'));
const Contacts = lazy(() => import('./pages/Contacts/Contacts'));
const Payments = lazy(() => import('./pages/Payments/Payments'));

const RouteFallback = () => (
  <div className="admin-empty" role="status" style={{ padding: '3rem 1rem' }}>
    Loading module...
  </div>
);

const AdminPrototypeBanner = () => {
  if (!ADMIN_PROTOTYPE_CONFIG.isPrototype) return null;
  return (
    <div role="region" aria-label="Admin prototype notice" className="admin-proto-banner">
      <strong>{ADMIN_PROTOTYPE_CONFIG.bannerTitle}</strong>
      <span>{ADMIN_PROTOTYPE_CONFIG.bannerSubtext}</span>
    </div>
  );
};

const AdminRoutes = () => {
  const { isAuthenticated, checkingAuth } = useAdminAuth();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const location = useLocation();

  useEffect(() => {
    setSidebarOpen(false);
  }, [location.pathname]);

  if (checkingAuth) {
    return (
      <div className="admin-empty" style={{ minHeight: '100dvh', display: 'grid', placeItems: 'center' }}>
        Verifying administrator session...
      </div>
    );
  }

  if (!isAuthenticated) {
    return <AdminLogin />;
  }

  return (
    <div className="admin-shell">
      <Navbar
        sidebarOpen={sidebarOpen}
        onToggleSidebar={() => setSidebarOpen((prev) => !prev)}
      />
      <div className="admin-body">
        <Sidebar isOpen={sidebarOpen} onClose={() => setSidebarOpen(false)} />
        <main className="admin-main">
          <Suspense fallback={<RouteFallback />}>
            <Routes>
              <Route path="/" element={<Dashboard />} />
              <Route path="/room-bookings" element={<RoomBookings />} />
              <Route path="/add" element={<Add />} />
              <Route path="/list" element={<List />} />
              <Route path="/orders" element={<Orders />} />
              <Route path="/payments" element={<Payments />} />
              <Route path="/reservations" element={<Reservations />} />
              <Route path="/events" element={<Events />} />
              <Route path="/stays" element={<StayInquiries />} />
              <Route path="/contacts" element={<Contacts />} />
              <Route path="/customers" element={<Customers />} />
              <Route path="*" element={<Navigate to="/" replace />} />
            </Routes>
          </Suspense>
        </main>
      </div>
    </div>
  );
};

const App = () => {
  const { isDark } = useTheme();
  return (
    <AdminAuthProvider>
      <AdminPrototypeBanner />
      <ToastContainer position="bottom-right" autoClose={3000} theme={isDark ? 'dark' : 'light'} />
      <AdminRoutes />
    </AdminAuthProvider>
  );
};

export default App;
