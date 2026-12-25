import React from 'react';
import { NavLink } from 'react-router-dom';
import {
  BedDouble,
  CalendarDays,
  LayoutDashboard,
  Mail,
  PlusCircle,
  QrCode,
  ShoppingBag,
  Sparkles,
  Users,
  UtensilsCrossed,
  X,
} from 'lucide-react';
import ThemeToggle from '../ThemeToggle/ThemeToggle';
import './Sidebar.css';

const LINKS = [
  { to: '/', label: 'Dashboard', icon: LayoutDashboard, end: true },
  { to: '/room-bookings', label: 'Room Bookings', icon: BedDouble },
  { to: '/orders', label: 'Food Orders', icon: ShoppingBag },
  { to: '/payments', label: 'UPI Payments', icon: QrCode },
  { to: '/list', label: 'Menu Items', icon: UtensilsCrossed },
  { to: '/add', label: 'Add Dish', icon: PlusCircle },
  { to: '/reservations', label: 'Table Reservations', icon: CalendarDays },
  { to: '/events', label: 'Weddings & Events', icon: Sparkles },
  { to: '/stays', label: 'Stay Inquiries', icon: BedDouble },
  { to: '/contacts', label: 'Contact Desk', icon: Mail },
  { to: '/customers', label: 'Customers', icon: Users },
];

const Sidebar = ({ isOpen = false, onClose }) => {
  return (
    <>
      {isOpen && (
        <div
          className="admin-sidebar-backdrop"
          onClick={onClose}
          aria-hidden="true"
        />
      )}
      <aside
        className={`admin-sidebar ${isOpen ? 'is-open' : ''}`}
        aria-label="Admin navigation"
      >
        <div className="admin-sidebar__mobile-head">
          <span>Navigation</span>
          <button
            type="button"
            className="admin-sidebar__close"
            onClick={onClose}
            aria-label="Close navigation drawer"
          >
            <X size={18} />
          </button>
        </div>

        <nav className="admin-sidebar__nav">
          {LINKS.map(({ to, label, icon: Icon, end }) => (
            <NavLink
              key={to}
              to={to}
              end={end}
              onClick={onClose}
              className={({ isActive }) =>
                `admin-sidebar__link ${isActive ? 'is-active' : ''}`
              }
            >
              <Icon size={18} />
              <span>{label}</span>
            </NavLink>
          ))}
        </nav>

        <div className="admin-sidebar__mobile-theme">
          <ThemeToggle variant="drawer" />
        </div>
      </aside>
    </>
  );
};

export default Sidebar;
