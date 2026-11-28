import React from 'react';
import { Navigate, Route, Routes } from 'react-router-dom';
import { ToastContainer } from 'react-toastify';
import 'react-toastify/dist/ReactToastify.css';
import { AdminAuthProvider, useAdminAuth } from './context/AdminAuthContext';
import Navbar from './components/Navbar/Navbar';
import Sidebar from './components/Sidebar/Sidebar';
import AdminLogin from './pages/Login/AdminLogin';
import Dashboard from './pages/Dashboard/Dashboard';
import Add from './pages/Add/Add';
import List from './pages/List/List';
import Orders from './pages/Orders/Orders';
import Reservations from './pages/Reservations/Reservations';
import Events from './pages/Events/Events';
import StayInquiries from './pages/StayInquiries/StayInquiries';
import Customers from './pages/Customers/Customers';
import Contacts from './pages/Contacts/Contacts';

const AdminRoutes = () => {
  const { isAuthenticated, checkingAuth } = useAdminAuth();

  if (checkingAuth) {
    return (
      <div className="admin-empty" style={{ minHeight: '100vh', display: 'grid', placeItems: 'center' }}>
        Verifying administrator session...
      </div>
    );
  }

  if (!isAuthenticated) {
    return <AdminLogin />;
  }

  return (
    <div className="admin-shell">
      <Navbar />
      <div className="admin-body">
        <Sidebar />
        <main className="admin-main">
          <Routes>
            <Route path="/" element={<Dashboard />} />
            <Route path="/add" element={<Add />} />
            <Route path="/list" element={<List />} />
            <Route path="/orders" element={<Orders />} />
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

const App = () => (
  <AdminAuthProvider>
    <ToastContainer position="bottom-right" autoClose={3000} theme="colored" />
    <AdminRoutes />
  </AdminAuthProvider>
);

export default App;
