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
} from 'lucide-react';
import './Sidebar.css';

const LINKS = [
  { to: '/', label: 'Dashboard', icon: LayoutDashboard, end: true },
  { to: '/orders', label: 'Orders', icon: ShoppingBag },
  { to: '/payments', label: 'UPI Payments', icon: QrCode },
  { to: '/list', label: 'Menu Items', icon: UtensilsCrossed },
  { to: '/add', label: 'Add Dish', icon: PlusCircle },
  { to: '/reservations', label: 'Table Reservations', icon: CalendarDays },
  { to: '/events', label: 'Weddings & Events', icon: Sparkles },
  { to: '/stays', label: 'Stay Inquiries', icon: BedDouble },
  { to: '/contacts', label: 'Contact Desk', icon: Mail },
  { to: '/customers', label: 'Customers', icon: Users },
];

const Sidebar = () => {
  return (
    <aside className="admin-sidebar" aria-label="Admin navigation">
      <nav className="admin-sidebar__nav">
        {LINKS.map(({ to, label, icon: Icon, end }) => (
          <NavLink
            key={to}
            to={to}
            end={end}
            className={({ isActive }) =>
              `admin-sidebar__link ${isActive ? 'is-active' : ''}`
            }
          >
            <Icon size={18} />
            <span>{label}</span>
          </NavLink>
        ))}
      </nav>
    </aside>
  );
};

export default Sidebar;
