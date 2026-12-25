import React, { useEffect, useState } from 'react';
import { Navigate, Route, Routes, useLocation } from 'react-router-dom';
import { ToastContainer } from 'react-toastify';
import 'react-toastify/dist/ReactToastify.css';
import { AdminAuthProvider, useAdminAuth } from './context/AdminAuthContext';
import { useTheme } from './context/ThemeContext';
import Navbar from './components/Navbar/Navbar';
import Sidebar from './components/Sidebar/Sidebar';
import AdminLogin from './pages/Login/AdminLogin';
import Dashboard from './pages/Dashboard/Dashboard';
import Add from './pages/Add/Add';
import List from './pages/List/List';
import Orders from './pages/Orders/Orders';
import RoomBookings from './pages/RoomBookings/RoomBookings';
import Reservations from './pages/Reservations/Reservations';
import Events from './pages/Events/Events';
import StayInquiries from './pages/StayInquiries/StayInquiries';
import Customers from './pages/Customers/Customers';
import Contacts from './pages/Contacts/Contacts';
import Payments from './pages/Payments/Payments';
import { ADMIN_PROTOTYPE_CONFIG } from './config/prototypeConfig';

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
