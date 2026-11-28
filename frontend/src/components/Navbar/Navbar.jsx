import React, { useContext, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import {
  ExternalLink,
  LogOut,
  Menu,
  Search,
  ShoppingBag,
  User,
  UtensilsCrossed,
  X,
} from 'lucide-react';
import { assets } from '../../assets/assets';
import { RESORT_INFO } from '../../config/resortInfo';
import { StoreContext } from '../../Context/StoreContext';
import HeritageButton from '../ui/HeritageButton';
import './Navbar.css';

const NAV_LINKS = [
  { id: 'home', label: 'Home', hash: '#top' },
  { id: 'rooms', label: 'Rooms', hash: '#rooms' },
  { id: 'menu', label: 'Restaurant', hash: '#explore-menu' },
  { id: 'weddings', label: 'Weddings', hash: '#weddings' },
  { id: 'gallery', label: 'Gallery', hash: '#gallery' },
  { id: 'location', label: 'Contact', hash: '#location' },
];

const Navbar = ({ setShowLogin }) => {
  const [mobileOpen, setMobileOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const { getTotalCartCount, token, logout } = useContext(StoreContext);
  const navigate = useNavigate();
  const location = useLocation();
  const cartCount = getTotalCartCount();

  const handleSectionLink = (hash) => {
    setMobileOpen(false);
    if (location.pathname !== '/') {
      navigate('/');
      setTimeout(() => {
        const target = document.querySelector(hash);
        if (target) target.scrollIntoView({ behavior: 'smooth' });
      }, 150);
    } else {
      const target = document.querySelector(hash);
      if (target) target.scrollIntoView({ behavior: 'smooth' });
    }
  };

  const handleSearchClick = () => {
    setMobileOpen(false);
    const focusSearch = () => {
      const searchEl = document.getElementById('menu-search-input');
      if (searchEl) {
        searchEl.scrollIntoView({ behavior: 'smooth', block: 'center' });
        searchEl.focus();
      }
    };
    if (location.pathname !== '/') {
      navigate('/');
      setTimeout(focusSearch, 200);
    } else {
      focusSearch();
    }
  };

  const handleLogout = () => {
    setProfileOpen(false);
    setMobileOpen(false);
    logout();
    navigate('/');
  };

  return (
    <header className="site-navbar">
      <div className="heritage-container site-navbar__inner">
        <Link to="/" className="site-navbar__brand" aria-label="THE UTOPIA RESORT Home">
          <img className="site-navbar__logo" src={assets.logo} alt="THE UTOPIA RESORT" />
          <div className="site-navbar__brand-text">
            <span className="site-navbar__brand-name">{RESORT_INFO.brandName}</span>
            <span className="site-navbar__brand-sub">Sanchi · Pure Veg Dining &amp; Stay</span>
          </div>
        </Link>

        <nav className="site-navbar__nav" aria-label="Primary navigation">
          {NAV_LINKS.map((item) => (
            <button
              key={item.id}
              type="button"
              className="site-navbar__link"
              onClick={() => handleSectionLink(item.hash)}
            >
              {item.label}
            </button>
          ))}
        </nav>

        <div className="site-navbar__actions">
          <button
            type="button"
            className="site-navbar__icon-btn"
            onClick={handleSearchClick}
            aria-label="Search menu dishes"
          >
            <Search size={18} />
          </button>

          <Link
            to="/cart"
            className="site-navbar__icon-btn site-navbar__cart-btn"
            aria-label={`View cart, ${cartCount} items`}
          >
            <ShoppingBag size={18} />
            {cartCount > 0 && <span className="site-navbar__badge">{cartCount}</span>}
          </Link>

          <a
            href={RESORT_INFO.booking.resAvenueSearchUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="site-navbar__stay-link"
          >
            Book Stay <ExternalLink size={13} />
          </a>

          {!token ? (
            <HeritageButton
              variant="gold"
              size="sm"
              onClick={() => setShowLogin(true)}
              className="site-navbar__signin"
            >
              Sign In
            </HeritageButton>
          ) : (
            <div className="site-navbar__profile">
              <button
                type="button"
                className="site-navbar__icon-btn"
                onClick={() => setProfileOpen((v) => !v)}
                aria-expanded={profileOpen}
                aria-label="Account menu"
              >
                <User size={18} />
              </button>
              {profileOpen && (
                <div className="site-navbar__dropdown" role="menu">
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
            className="site-navbar__mobile-toggle"
            onClick={() => setMobileOpen((v) => !v)}
            aria-expanded={mobileOpen}
            aria-label={mobileOpen ? 'Close navigation menu' : 'Open navigation menu'}
          >
            {mobileOpen ? <X size={22} /> : <Menu size={22} />}
          </button>
        </div>
      </div>

      {mobileOpen && (
        <div className="site-navbar__mobile-drawer" role="dialog" aria-label="Mobile menu">
          <nav className="site-navbar__mobile-links">
            {NAV_LINKS.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => handleSectionLink(item.hash)}
              >
                {item.label}
              </button>
            ))}
            <Link to="/cart" onClick={() => setMobileOpen(false)}>
              Order Cart ({cartCount})
            </Link>
            {token && (
              <Link to="/myorders" onClick={() => setMobileOpen(false)}>
                My Orders
              </Link>
            )}
            <a
              href={RESORT_INFO.booking.resAvenueSearchUrl}
              target="_blank"
              rel="noopener noreferrer"
              onClick={() => setMobileOpen(false)}
            >
              Book Your Stay (ResAvenue) <ExternalLink size={14} />
            </a>
          </nav>
          <div className="site-navbar__mobile-footer">
            {!token ? (
              <HeritageButton
                variant="gold"
                size="md"
                fullWidth
                onClick={() => {
                  setMobileOpen(false);
                  setShowLogin(true);
                }}
              >
                Sign In / Create Account
              </HeritageButton>
            ) : (
              <HeritageButton variant="outline-light" size="md" fullWidth onClick={handleLogout}>
                Sign Out
              </HeritageButton>
            )}
          </div>
        </div>
      )}
    </header>
  );
};

export default Navbar;
