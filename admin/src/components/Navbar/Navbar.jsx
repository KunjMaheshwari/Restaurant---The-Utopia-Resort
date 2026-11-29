import React from 'react';
import { LogOut, Menu, ShieldCheck, X } from 'lucide-react';
import { assets } from '../../assets/assets';
import { useAdminAuth } from '../../context/AdminAuthContext';
import ThemeToggle from '../ThemeToggle/ThemeToggle';
import './Navbar.css';

const Navbar = ({ sidebarOpen = false, onToggleSidebar }) => {
  const { adminUser, logout } = useAdminAuth();

  return (
    <header className="admin-navbar">
      <div className="admin-navbar__left">
        <button
          type="button"
          className="admin-navbar__menu-btn"
          onClick={onToggleSidebar}
          aria-expanded={sidebarOpen}
          aria-label={sidebarOpen ? 'Close navigation menu' : 'Open navigation menu'}
        >
          {sidebarOpen ? <X size={21} /> : <Menu size={21} />}
        </button>

        <div className="admin-navbar__brand">
          <img className="admin-navbar__logo" src={assets.logo} alt="The Utopia Resort" />
          <div className="admin-navbar__brand-copy">
            <span className="admin-navbar__title">The Utopia Resort</span>
            <span className="admin-navbar__sub">Operations Console</span>
          </div>
        </div>
      </div>

      <div className="admin-navbar__right">
        <div className="admin-navbar__user">
          <ShieldCheck size={16} />
          <span>{adminUser?.name || 'Administrator'}</span>
        </div>
        <ThemeToggle />
        <button type="button" className="admin-navbar__logout" onClick={logout}>
          <LogOut size={15} /> <span>Sign Out</span>
        </button>
      </div>
    </header>
  );
};

export default Navbar;
