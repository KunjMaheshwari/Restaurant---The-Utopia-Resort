import React from 'react';
import { ArrowDownRight, Compass, MapPin } from 'lucide-react';
import { resortMedia } from '../../assets/assets';
import { RESORT_INFO } from '../../config/resortInfo';
import HeritageButton from '../ui/HeritageButton';
import './Header.css';

const Header = () => {
  const scrollTo = (selector) => {
    const el = document.querySelector(selector);
    if (el) el.scrollIntoView({ behavior: 'smooth' });
  };

  return (
    <section id="top" className="heritage-hero" aria-label="THE UTOPIA RESORT Hero">
      <div className="heritage-hero__media" aria-hidden="true">
        <img
          src={resortMedia.heroResort}
          alt="THE UTOPIA RESORT exterior on Bhopal Vidisha Highway, Sanchi"
          className="heritage-hero__img"
          fetchPriority="high"
        />
        <div className="heritage-hero__overlay" />
      </div>

      <div className="heritage-container heritage-hero__content fade-in">
        <div className="heritage-hero__eyebrow">
          <MapPin size={14} />
          <span>{RESORT_INFO.address.line1}, Sanchi · Madhya Pradesh</span>
        </div>

        <h1 className="heritage-hero__title">
          Experience the Royal Essence of Hospitality
        </h1>

        <p className="heritage-hero__subtitle">
          Where timeless heritage architecture, serene stays, and pure vegetarian dining come
          together at <strong>{RESORT_INFO.brandName}</strong>.
        </p>

        <div className="heritage-hero__actions">
          <HeritageButton
            variant="gold"
            size="lg"
            onClick={() => scrollTo('#explore-menu')}
          >
            Explore Pure Veg Menu <ArrowDownRight size={18} />
          </HeritageButton>
          <HeritageButton
            variant="outline-light"
            size="lg"
            onClick={() => scrollTo('#rooms')}
          >
            <Compass size={17} /> Explore Rooms &amp; Resort
          </HeritageButton>
        </div>

        <div className="heritage-hero__highlights">
          <div className="heritage-hero__highlight">
            <span>Accommodation</span>
            <strong>5 Heritage Room Categories</strong>
          </div>
          <div className="heritage-hero__highlight">
            <span>Dining</span>
            <strong>{RESORT_INFO.restaurantName}</strong>
          </div>
          <div className="heritage-hero__highlight">
            <span>Celebrations</span>
            <strong>Royal Mahal Weddings &amp; Banquets</strong>
          </div>
        </div>
      </div>
    </section>
  );
};

export default Header;
