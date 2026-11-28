import React from 'react';
import { ArrowRight, ExternalLink, MapPin } from 'lucide-react';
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
    <section id="top" className="royal-hero" aria-label="THE UTOPIA RESORT Hero">
      <div className="royal-hero__backdrop" aria-hidden="true" />

      <div className="heritage-container royal-hero__grid">
        <div className="royal-hero__copy fade-in">
          <span className="royal-hero__eyebrow">
            <MapPin size={13} />
            <span>BHOPAL VIDISHA HIGHWAY · SANCHI · MADHYA PRADESH</span>
          </span>

          <h1 className="royal-hero__title">Where Heritage Meets Hospitality</h1>

          <p className="royal-hero__subtitle">
            Discover a timeless escape at Utopia Resort, Sanchi — an experience shaped by warm
            hospitality, elegant surroundings and memorable moments.
          </p>

          <div className="royal-hero__actions">
            <HeritageButton variant="gold" size="lg" onClick={scrollToStory}>
              Discover Utopia
            </HeritageButton>
            <HeritageButton variant="outline-light" size="lg" to="/stay">
              Explore Your Stay <ArrowRight size={17} />
            </HeritageButton>
          </div>

          <div className="royal-hero__pillars">
            <div>
              <span>Architecture</span>
              <strong>Mahal-Style Heritage</strong>
            </div>
            <div>
              <span>Dining</span>
              <strong>Pure Vegetarian Kitchen</strong>
            </div>
            <div>
              <span>Reservations</span>
              <a
                href={RESORT_INFO.booking.resAvenueSearchUrl}
                target="_blank"
                rel="noopener noreferrer"
              >
                Book via ResAvenue <ExternalLink size={12} />
              </a>
            </div>
          </div>
        </div>

        <div className="royal-hero__showcase fade-in">
          <figure className="royal-hero__building-frame">
            <img
              src={resortMedia.heroResort}
              alt="Complete exterior view of The Utopia Resort sandstone heritage palace building in Sanchi"
              className="royal-hero__building-img"
            />
            <figcaption className="royal-hero__caption">
              <span>THE UTOPIA RESORT</span>
              <span>Sanchi · Madhya Pradesh</span>
            </figcaption>
          </figure>
        </div>
      </div>
    </section>
  );
};

export default Header;
