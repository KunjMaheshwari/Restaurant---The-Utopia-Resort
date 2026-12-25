import React, { Suspense, lazy, useEffect, useState } from 'react';
import { Navigate, Route, Routes, useLocation } from 'react-router-dom';
import { AnimatePresence, MotionConfig, motion } from 'motion/react';
import { ToastContainer } from 'react-toastify';
import 'react-toastify/dist/ReactToastify.css';
import Navbar from './components/Navbar/Navbar';
import Footer from './components/Footer/Footer';
import LoginPopup from './components/LoginPopup/LoginPopup';
import ScrollProgress from './components/ui/ScrollProgress';
import PrototypeBanner from './components/ui/PrototypeBanner';
import Home from './pages/Home/Home';
import { LoadingState } from './components/ui/StateViews';
import { useTheme } from './Context/ThemeContext';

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

const PageTransition = ({ children }) => (
  <motion.div
    initial={{ opacity: 0, y: 8 }}
    animate={{ opacity: 1, y: 0 }}
    exit={{ opacity: 0, y: -6 }}
    transition={{ duration: 0.24, ease: [0.22, 1, 0.36, 1] }}
  >
    {children}
  </motion.div>
);

const App = () => {
  const [showLogin, setShowLogin] = useState(false);
  const [loginMode, setLoginMode] = useState('password');
  const { isDark } = useTheme();
  const location = useLocation();

  const openLogin = (mode = 'password') => {
    setLoginMode(mode === 'otp' ? 'otp' : 'password');
    setShowLogin(true);
  };

  return (
    <MotionConfig reducedMotion="user">
      <div className="app-shell">
        <ScrollProgress />
        <ScrollToTop />
        <a href="#main-content" className="skip-link">
          Skip to content
        </a>
        <ToastContainer position="bottom-right" autoClose={3200} theme={isDark ? 'dark' : 'light'} />
        {showLogin && <LoginPopup setShowLogin={setShowLogin} initialMode={loginMode} />}
        <PrototypeBanner />
        <Navbar setShowLogin={openLogin} />
        <main id="main-content" className="app-main">
          <Suspense fallback={<RouteFallback />}>
            <AnimatePresence mode="wait">
              <Routes location={location} key={location.pathname}>
                <Route path="/" element={<PageTransition><Home /></PageTransition>} />
                <Route path="/stay" element={<PageTransition><StayPage openLogin={openLogin} /></PageTransition>} />
                <Route path="/dining" element={<PageTransition><DiningPage /></PageTransition>} />
                <Route path="/experiences" element={<PageTransition><ExperiencesPage /></PageTransition>} />
                <Route path="/weddings" element={<PageTransition><WeddingsPage /></PageTransition>} />
                <Route path="/gallery" element={<PageTransition><GalleryPage /></PageTransition>} />
                <Route path="/contact" element={<PageTransition><ContactPage /></PageTransition>} />
                <Route path="/profile" element={<PageTransition><ProfilePage /></PageTransition>} />
                <Route path="/cart" element={<PageTransition><Cart setShowLogin={setShowLogin} /></PageTransition>} />
                <Route path="/order" element={<PageTransition><PlaceOrder /></PageTransition>} />
                <Route path="/myorders" element={<PageTransition><MyOrders /></PageTransition>} />
                <Route path="/verify" element={<PageTransition><Verify /></PageTransition>} />
                <Route path="*" element={<Navigate to="/" replace />} />
              </Routes>
            </AnimatePresence>
          </Suspense>
        </main>
        <Footer />
      </div>
    </MotionConfig>
  );
};

export default App;
