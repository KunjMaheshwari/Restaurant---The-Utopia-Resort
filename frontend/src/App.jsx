import React, { Suspense, lazy, useEffect, useState } from 'react';
import { Route, Routes, useLocation } from 'react-router-dom';
import { ToastContainer } from 'react-toastify';
import 'react-toastify/dist/ReactToastify.css';
import Navbar from './components/Navbar/Navbar';
import Footer from './components/Footer/Footer';
import LoginPopup from './components/LoginPopup/LoginPopup';
import Home from './pages/Home/Home';
import { LoadingState } from './components/ui/StateViews';

const StayPage = lazy(() => import('./pages/Stay/StayPage'));
const DiningPage = lazy(() => import('./pages/Dining/DiningPage'));
const ExperiencesPage = lazy(() => import('./pages/Experiences/ExperiencesPage'));
const WeddingsPage = lazy(() => import('./pages/Weddings/WeddingsPage'));
const GalleryPage = lazy(() => import('./pages/Gallery/GalleryPage'));
const ContactPage = lazy(() => import('./pages/Contact/ContactPage'));
const ProfilePage = lazy(() => import('./pages/Profile/ProfilePage'));
const Cart = lazy(() => import('./pages/Cart/Cart'));
const PlaceOrder = lazy(() => import('./pages/PlaceOrder/PlaceOrder'));
const MyOrders = lazy(() => import('./pages/MyOrders/MyOrders'));
const Verify = lazy(() => import('./pages/Verify/Verify'));

const ScrollToTop = () => {
  const { pathname } = useLocation();
  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'auto' });
  }, [pathname]);
  return null;
};

const RouteFallback = () => (
  <div className="heritage-section" style={{ paddingTop: 'calc(var(--nav-height) + 3rem)' }}>
    <div className="heritage-container">
      <LoadingState count={3} label="Loading page" />
    </div>
  </div>
);

const App = () => {
  const [showLogin, setShowLogin] = useState(false);

  return (
    <div className="app-shell">
      <ScrollToTop />
      <a href="#main-content" className="skip-link">
        Skip to content
      </a>
      <ToastContainer position="bottom-right" autoClose={3200} theme="colored" />
      {showLogin && <LoginPopup setShowLogin={setShowLogin} />}
      <Navbar setShowLogin={setShowLogin} />
      <main id="main-content" className="app-main">
        <Suspense fallback={<RouteFallback />}>
          <Routes>
            <Route path="/" element={<Home />} />
            <Route path="/stay" element={<StayPage />} />
            <Route path="/dining" element={<DiningPage />} />
            <Route path="/experiences" element={<ExperiencesPage />} />
            <Route path="/weddings" element={<WeddingsPage />} />
            <Route path="/gallery" element={<GalleryPage />} />
            <Route path="/contact" element={<ContactPage />} />
            <Route path="/profile" element={<ProfilePage />} />
            <Route path="/cart" element={<Cart setShowLogin={setShowLogin} />} />
            <Route path="/order" element={<PlaceOrder />} />
            <Route path="/myorders" element={<MyOrders />} />
            <Route path="/verify" element={<Verify />} />
          </Routes>
        </Suspense>
      </main>
      <Footer />
    </div>
  );
};

export default App;
