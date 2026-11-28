import React from 'react';
import { Link } from 'react-router-dom';
import { Mail, MapPin, MessageCircle, Phone } from 'lucide-react';
import { assets } from '../../assets/assets';
import { RESORT_INFO } from '../../config/resortInfo';
import './Footer.css';

const Footer = () => {
  return (
    <footer className="site-footer" id="footer">
      <div className="heritage-container site-footer__grid">
        <div className="site-footer__brand">
          <img src={assets.logo} alt="THE UTOPIA RESORT logo" className="site-footer__logo" />
          <p className="site-footer__desc">
            <strong>{RESORT_INFO.brandName}</strong> — interactive prototype showcasing Mahal-style
            heritage rooms, swimming pool, royal wedding venues, and pure vegetarian dining at{' '}
            <strong>{RESORT_INFO.restaurantName}</strong>.
          </p>
          <p className="site-footer__desc" style={{ fontSize: '0.82rem', opacity: 0.8 }}>
            Prototype Notice: All contact details, tariffs, and inquiries shown are illustrative
            samples for management review only.
          </p>
        </div>

        <div className="site-footer__col">
          <h3>Explore</h3>
          <ul>
            <li><Link to="/">Home</Link></li>
            <li><Link to="/stay">Stay &amp; Rooms</Link></li>
            <li><Link to="/dining">Pure Veg Restaurant</Link></li>
            <li><Link to="/experiences">Experiences &amp; Pool</Link></li>
            <li><Link to="/weddings">Weddings &amp; Events</Link></li>
            <li><Link to="/gallery">Photo Gallery</Link></li>
            <li><Link to="/contact">Contact Us</Link></li>
          </ul>
        </div>

        <div className="site-footer__col">
          <h3>Demo Actions</h3>
          <ul>
            <li><Link to="/stay">Sample Room Inquiry</Link></li>
            <li><Link to="/dining">Online Food Ordering Demo</Link></li>
            <li><Link to="/dining">Table Reservation Demo</Link></li>
            <li><Link to="/weddings">Wedding &amp; Event Inquiry</Link></li>
            <li><Link to="/contact">Concierge Contact Form</Link></li>
            <li><Link to="/profile">Guest Profile &amp; History</Link></li>
          </ul>
        </div>

        <div className="site-footer__col">
          <h3>Sample Contact Details</h3>
          <ul className="site-footer__contact">
            <li>
              <MapPin size={15} />
              <Link to="/contact">{RESORT_INFO.address.full}</Link>
            </li>
            <li>
              <Phone size={15} />
              <Link to="/contact">{RESORT_INFO.contact.phoneDisplay}</Link>
            </li>
            <li>
              <MessageCircle size={15} />
              <Link to="/contact">Demo Concierge Desk (WhatsApp Disabled in Prototype)</Link>
            </li>
            <li>
              <Mail size={15} />
              <div>
                <Link to="/contact">{RESORT_INFO.contact.email}</Link>
                <br />
                <Link to="/contact">{RESORT_INFO.contact.secondaryEmail}</Link>
              </div>
            </li>
          </ul>
        </div>
      </div>

      <div className="heritage-container site-footer__bottom">
        <p>
          © {new Date().getFullYear()} {RESORT_INFO.brandName} — {RESORT_INFO.legalEntity}.
        </p>
        <p>{RESORT_INFO.address.full}</p>
      </div>
    </footer>
  );
};

export default Footer;
