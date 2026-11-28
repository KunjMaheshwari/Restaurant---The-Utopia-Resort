import React from 'react';
import { ArrowRight, ChevronDown } from 'lucide-react';
import { resortMedia } from '../../assets/assets';
import { RESORT_INFO } from '../../config/resortInfo';
import HeritageButton from '../ui/HeritageButton';
import './Header.css';

const Header = () => {
  const scrollToStory = () => {
    const el = document.getElementById('editorial-intro');
    if (el) el.scrollIntoView({ behavior: 'smooth' });
  };

  return (
    <section id="top" className="cinematic-hero" aria-label="THE UTOPIA RESORT Hero">
      <div className="cinematic-hero__media" aria-hidden="true">
        <img
          src={resortMedia.heroResort}
          alt="THE UTOPIA RESORT sandstone heritage exterior on Bhopal Vidisha Highway, Sanchi"
          className="cinematic-hero__img"
        />
        <div className="cinematic-hero__scrim" />
      </div>

      <div className="cinematic-hero__frame" aria-hidden="true" />

      <div className="heritage-container cinematic-hero__content fade-in">
        <span className="cinematic-hero__eyebrow">
          {RESORT_INFO.address.line1} · Sanchi · Madhya Pradesh
        </span>

        <h1 className="cinematic-hero__title">Where Heritage Meets Hospitality</h1>

        <p className="cinematic-hero__subtitle">
          Discover a timeless escape at Utopia Resort, Sanchi — an experience shaped by warm
          hospitality, elegant surroundings and memorable moments.
        </p>

        <div className="cinematic-hero__actions">
          <HeritageButton variant="gold" size="lg" onClick={scrollToStory}>
            Discover Utopia
          </HeritageButton>
          <HeritageButton variant="outline-light" size="lg" to="/stay">
            Explore Your Stay <ArrowRight size={17} />
          </HeritageButton>
        </div>
      </div>

      <button
        type="button"
        className="cinematic-hero__scroll"
        onClick={scrollToStory}
        aria-label="Scroll to discover Utopia Resort"
      >
        <span>Scroll</span>
        <ChevronDown size={16} />
      </button>
    </section>
  );
};

export default Header;
