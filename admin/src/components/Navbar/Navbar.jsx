import React from 'react';
import { LogOut, ShieldCheck } from 'lucide-react';
import { assets } from '../../assets/assets';
import { useAdminAuth } from '../../context/AdminAuthContext';
import './Navbar.css';

const Navbar = () => {
  const { adminUser, logout } = useAdminAuth();

  return (
    <header className="admin-navbar">
      <div className="admin-navbar__brand">
        <img className="admin-navbar__logo" src={assets.logo} alt="The Utopia Resort" />
        <div>
          <span className="admin-navbar__title">The Utopia Resort</span>
          <span className="admin-navbar__sub">Restaurant Operations Console</span>
        </div>
      </div>

      <div className="admin-navbar__right">
        <div className="admin-navbar__user">
          <ShieldCheck size={16} />
          <span>{adminUser?.name || 'Administrator'}</span>
        </div>
        <button type="button" className="admin-navbar__logout" onClick={logout}>
          <LogOut size={15} /> Sign Out
        </button>
      </div>
    </header>
  );
};

export default Navbar;
