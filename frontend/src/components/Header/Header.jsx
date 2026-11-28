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
    <section id="top" className="heritage-hero" aria-label="The Utopia Resort Hero">
      <div className="heritage-hero__media" aria-hidden="true">
        <img
          src={resortMedia.heroResort}
          alt="The Utopia Resort Sanchi sandstone heritage palace and swimming pool at golden hour"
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
          Where timeless heritage, warm hospitality, and unforgettable dining come together at{' '}
          <strong>The Utopia Resort</strong> &amp; <strong>{RESORT_INFO.restaurantName}</strong>.
        </p>

        <div className="heritage-hero__actions">
          <HeritageButton
            variant="gold"
            size="lg"
            onClick={() => scrollTo('#explore-menu')}
          >
            Explore Our Menu <ArrowDownRight size={18} />
          </HeritageButton>
          <HeritageButton
            variant="outline-light"
            size="lg"
            onClick={() => scrollTo('#heritage')}
          >
            <Compass size={17} /> Discover Utopia
          </HeritageButton>
        </div>

        <div className="heritage-hero__highlights">
          <div className="heritage-hero__highlight">
            <span>Architecture</span>
            <strong>Mahal-Inspired Sandstone Retreat</strong>
          </div>
          <div className="heritage-hero__highlight">
            <span>Dining</span>
            <strong>The Second Wife · Multi-Cuisine</strong>
          </div>
          <div className="heritage-hero__highlight">
            <span>Location</span>
            <strong>Near Historic Sanchi Monuments</strong>
          </div>
        </div>
      </div>
    </section>
  );
};

export default Header;
