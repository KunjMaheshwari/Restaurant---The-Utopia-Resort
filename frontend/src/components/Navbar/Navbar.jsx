import React, { useContext, useEffect, useState } from 'react';
import { Link, NavLink, useLocation, useNavigate } from 'react-router-dom';
import { AnimatePresence, motion } from 'motion/react';
import {
  ExternalLink,
  LogOut,
  Menu,
  ShoppingBag,
  User,
  UserCircle,
  UtensilsCrossed,
  X,
} from 'lucide-react';
import { assets } from '../../assets/assets';
import { RESORT_INFO } from '../../config/resortInfo';
import { StoreContext } from '../../Context/StoreContext';
import HeritageButton from '../ui/HeritageButton';
import './Navbar.css';

const NAV_LINKS = [
  { to: '/', label: 'Home', end: true },
  { to: '/stay', label: 'Stay' },
  { to: '/dining', label: 'Dining' },
  { to: '/experiences', label: 'Experiences' },
  { to: '/weddings', label: 'Weddings & Events' },
  { to: '/gallery', label: 'Gallery' },
  { to: '/contact', label: 'Contact' },
];

const HERO_ROUTES = ['/', '/stay', '/dining', '/experiences', '/weddings', '/gallery', '/contact'];

const Navbar = ({ setShowLogin }) => {
  const [mobileOpen, setMobileOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const { getTotalCartCount, token, logout } = useContext(StoreContext);
  const navigate = useNavigate();
  const location = useLocation();

  const cartCount = getTotalCartCount();
  const hasHeroHeader = HERO_ROUTES.includes(location.pathname);
  const isTransparent = hasHeroHeader && !scrolled && !mobileOpen;

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 36);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  useEffect(() => {
    setMobileOpen(false);
    setProfileOpen(false);
  }, [location.pathname]);

  const handleLogout = () => {
    setProfileOpen(false);
    setMobileOpen(false);
    logout();
    navigate('/');
  };

  return (
    <header
      className={`royal-nav ${isTransparent ? 'royal-nav--transparent' : 'royal-nav--solid'}`}
    >
      <div className="heritage-container royal-nav__inner">
        <Link to="/" className="royal-nav__brand" aria-label="THE UTOPIA RESORT Home">
          <img className="royal-nav__logo" src={assets.logo} alt="THE UTOPIA RESORT" />
          <div className="royal-nav__brand-text">
            <span className="royal-nav__brand-name">{RESORT_INFO.brandName}</span>
            <span className="royal-nav__brand-sub">Sanchi · Madhya Pradesh</span>
          </div>
        </Link>

        <nav className="royal-nav__links" aria-label="Primary navigation">
          {NAV_LINKS.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.end}
              className={({ isActive }) =>
                `royal-nav__link ${isActive ? 'is-active' : ''}`
              }
            >
              {item.label}
            </NavLink>
          ))}
        </nav>

        <div className="royal-nav__actions">
          <Link to="/dining" className="royal-nav__order-cta">
            Order Food
          </Link>

          <a
            href={RESORT_INFO.booking.resAvenueSearchUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="royal-nav__book-cta"
          >
            Book Your Stay <ExternalLink size={12} />
          </a>

          <Link
            to="/cart"
            className="royal-nav__icon-btn"
            aria-label={`View cart, ${cartCount} items`}
          >
            <ShoppingBag size={17} />
            {cartCount > 0 && (
              <motion.span
                key={cartCount}
                className="royal-nav__badge"
                initial={{ scale: 0.65 }}
                animate={{ scale: 1 }}
                transition={{ type: 'spring', stiffness: 420, damping: 22 }}
              >
                {cartCount}
              </motion.span>
            )}
          </Link>

          {!token ? (
            <button
              type="button"
              className="royal-nav__signin"
              onClick={() => setShowLogin(true)}
            >
              Sign In
            </button>
          ) : (
            <div className="royal-nav__profile">
              <button
                type="button"
                className="royal-nav__icon-btn"
                onClick={() => setProfileOpen((v) => !v)}
                aria-expanded={profileOpen}
                aria-label="Account menu"
              >
                <User size={17} />
              </button>
              {profileOpen && (
                <div className="royal-nav__dropdown" role="menu">
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      setProfileOpen(false);
                      navigate('/profile');
                    }}
                  >
                    <UserCircle size={15} /> Profile
                  </button>
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      setProfileOpen(false);
                      navigate('/myorders');
                    }}
                  >
                    <UtensilsCrossed size={15} /> My Orders
                  </button>
                  <button type="button" role="menuitem" onClick={handleLogout}>
                    <LogOut size={15} /> Sign Out
                  </button>
                </div>
              )}
            </div>
          )}

          <button
            type="button"
            className="royal-nav__mobile-toggle"
            onClick={() => setMobileOpen((v) => !v)}
            aria-expanded={mobileOpen}
            aria-label={mobileOpen ? 'Close navigation menu' : 'Open navigation menu'}
          >
            {mobileOpen ? <X size={22} /> : <Menu size={22} />}
          </button>
        </div>
      </div>

      <AnimatePresence>
        {mobileOpen && (
          <motion.div
            className="royal-nav__drawer"
            role="dialog"
            aria-label="Mobile navigation"
            initial={{ opacity: 0, y: -12 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -10 }}
            transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
          >
            <nav className="royal-nav__drawer-links">
              {NAV_LINKS.map((item) => (
                <NavLink
                  key={item.to}
                  to={item.to}
                  end={item.end}
                  className={({ isActive }) => (isActive ? 'is-active' : '')}
                >
                  {item.label}
                </NavLink>
              ))}
              <Link to="/cart">Order Cart ({cartCount})</Link>
              {token && (
                <>
                  <Link to="/myorders">My Orders</Link>
                  <Link to="/profile">My Profile</Link>
                </>
              )}
            </nav>

            <div className="royal-nav__drawer-ctas">
              <HeritageButton
                variant="gold"
                size="md"
                fullWidth
                href={RESORT_INFO.booking.resAvenueSearchUrl}
                target="_blank"
              >
                Book Your Stay <ExternalLink size={14} />
              </HeritageButton>
              <HeritageButton variant="outline-light" size="md" fullWidth to="/dining">
                Order Food Online
              </HeritageButton>
              {!token ? (
                <HeritageButton
                  variant="outline-light"
                  size="sm"
                  fullWidth
                  onClick={() => {
                    setMobileOpen(false);
                    setShowLogin(true);
                  }}
                >
                  Sign In / Register
                </HeritageButton>
              ) : (
                <HeritageButton variant="outline-light" size="sm" fullWidth onClick={handleLogout}>
                  Sign Out
                </HeritageButton>
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </header>
  );
};

export default Navbar;
