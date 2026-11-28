import React from 'react';
import { Link } from 'react-router-dom';
import { ExternalLink, Mail, MapPin, MessageCircle, Phone } from 'lucide-react';
import { assets } from '../../assets/assets';
import { RESORT_INFO } from '../../config/resortInfo';
import './Footer.css';

const Footer = () => {
  return (
    <footer className="site-footer" id="footer">
      <div className="heritage-container site-footer__grid">
        <div className="site-footer__brand">
          <img src={assets.logo} alt="The Utopia Resort logo" className="site-footer__logo" />
          <p className="site-footer__desc">
            Utopia is an established heritage-inspired resort in Sanchi offering warm hospitality,
            Mahal-like sandstone architecture, 360-degree sightseeing assistance, and refined
            multi-cuisine dining at <strong>{RESORT_INFO.restaurantName}</strong>.
          </p>
          <div className="site-footer__socials">
            <a
              href={RESORT_INFO.links.facebook}
              target="_blank"
              rel="noopener noreferrer"
              aria-label="The Utopia Resort on Facebook"
            >
              Facebook
            </a>
            <a
              href={RESORT_INFO.links.instagram}
              target="_blank"
              rel="noopener noreferrer"
              aria-label="The Utopia Resort on Instagram"
            >
              Instagram
            </a>
            <a
              href={RESORT_INFO.links.twitter}
              target="_blank"
              rel="noopener noreferrer"
              aria-label="The Utopia Resort on X"
            >
              X (Twitter)
            </a>
          </div>
        </div>

        <div className="site-footer__col">
          <h3>Explore</h3>
          <ul>
            <li><Link to="/">Home</Link></li>
            <li><a href="/#heritage">Resort Heritage</a></li>
            <li><a href="/#explore-menu">Restaurant Menu</a></li>
            <li><a href="/#gallery">Photo Gallery</a></li>
            <li><a href="/#reservations">Table Inquiry</a></li>
            <li><Link to="/cart">Order Cart</Link></li>
          </ul>
        </div>

        <div className="site-footer__col">
          <h3>Official Links</h3>
          <ul>
            <li>
              <a href={RESORT_INFO.links.mainWebsite} target="_blank" rel="noopener noreferrer">
                Main Resort Website <ExternalLink size={12} />
              </a>
            </li>
            <li>
              <a href={RESORT_INFO.links.menuPdf} target="_blank" rel="noopener noreferrer">
                Full Restaurant Menu (PDF) <ExternalLink size={12} />
              </a>
            </li>
            <li>
              <a href={RESORT_INFO.links.agodaBooking} target="_blank" rel="noopener noreferrer">
                Book Accommodation (Agoda) <ExternalLink size={12} />
              </a>
            </li>
          </ul>
        </div>

        <div className="site-footer__col">
          <h3>Get in Touch</h3>
          <ul className="site-footer__contact">
            <li>
              <MapPin size={15} />
              <a href={RESORT_INFO.contact.mapsHref} target="_blank" rel="noopener noreferrer">
                {RESORT_INFO.address.full}
              </a>
            </li>
            <li>
              <Phone size={15} />
              <a href={RESORT_INFO.contact.phoneHref}>{RESORT_INFO.contact.phoneDisplay}</a>
            </li>
            <li>
              <MessageCircle size={15} />
              <a href={RESORT_INFO.contact.whatsappHref} target="_blank" rel="noopener noreferrer">
                WhatsApp Concierge
              </a>
            </li>
            <li>
              <Mail size={15} />
              <a href={RESORT_INFO.contact.emailHref}>{RESORT_INFO.contact.email}</a>
            </li>
          </ul>
        </div>
      </div>

      <div className="heritage-container site-footer__bottom">
        <p>© {new Date().getFullYear()} The Utopia Resort &amp; Restaurant, Sanchi. All rights reserved.</p>
        <p>Crafted with heritage warmth · Sanchi, Madhya Pradesh</p>
      </div>
    </footer>
  );
};

export default Footer;
