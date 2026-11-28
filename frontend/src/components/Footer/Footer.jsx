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
          <img src={assets.logo} alt="THE UTOPIA RESORT logo" className="site-footer__logo" />
          <p className="site-footer__desc">
            <strong>{RESORT_INFO.brandName}</strong> is the preferred destination for travelers
            exploring Sanchi. Experience Mahal-style heritage rooms, swimming pool, royal weddings,
            and pure vegetarian dining at <strong>{RESORT_INFO.restaurantName}</strong>.
          </p>
          <div className="site-footer__socials">
            <a href={RESORT_INFO.links.facebook} target="_blank" rel="noopener noreferrer">
              Facebook
            </a>
            <a href={RESORT_INFO.links.instagram} target="_blank" rel="noopener noreferrer">
              Instagram
            </a>
            <a href={RESORT_INFO.links.twitter} target="_blank" rel="noopener noreferrer">
              X (Twitter)
            </a>
          </div>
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
          <h3>Bookings &amp; Policies</h3>
          <ul>
            <li>
              <a href={RESORT_INFO.booking.resAvenueSearchUrl} target="_blank" rel="noopener noreferrer">
                Book Your Stay (ResAvenue) <ExternalLink size={12} />
              </a>
            </li>
            <li>
              <a href={RESORT_INFO.booking.resAvenueDirectPayUrl} target="_blank" rel="noopener noreferrer">
                Direct Pay <ExternalLink size={12} />
              </a>
            </li>
            <li>
              <a href={RESORT_INFO.links.menuPdf} target="_blank" rel="noopener noreferrer">
                Restaurant Menu (PDF) <ExternalLink size={12} />
              </a>
            </li>
            <li>
              <a href={RESORT_INFO.links.privacyPolicy} target="_blank" rel="noopener noreferrer">
                Privacy Policy <ExternalLink size={12} />
              </a>
            </li>
            <li>
              <a href={RESORT_INFO.links.refundPolicy} target="_blank" rel="noopener noreferrer">
                Refund &amp; Cancellation Policy <ExternalLink size={12} />
              </a>
            </li>
            <li>
              <a href={RESORT_INFO.links.termsAndConditions} target="_blank" rel="noopener noreferrer">
                Terms &amp; Conditions <ExternalLink size={12} />
              </a>
            </li>
          </ul>
        </div>

        <div className="site-footer__col">
          <h3>Contact Us</h3>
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
              <div>
                <a href={RESORT_INFO.contact.emailHref}>{RESORT_INFO.contact.email}</a>
                <br />
                <a href={RESORT_INFO.contact.secondaryEmailHref}>
                  {RESORT_INFO.contact.secondaryEmail}
                </a>
              </div>
            </li>
          </ul>
        </div>
      </div>

      <div className="heritage-container site-footer__bottom">
        <p>
          © {new Date().getFullYear()} {RESORT_INFO.brandName}, {RESORT_INFO.legalEntity} All rights
          reserved.
        </p>
        <p>Bhopal Vidisha Highway, Sanchi, Madhya Pradesh – 464661</p>
      </div>
    </footer>
  );
};

export default Footer;
