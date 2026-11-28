import React from 'react';
import { motion } from 'motion/react';
import { ArrowRight, ExternalLink, MapPin } from 'lucide-react';
import { resortMedia } from '../../assets/assets';
import { RESORT_INFO } from '../../config/resortInfo';
import HeritageButton from '../ui/HeritageButton';
import Tilt3D from '../ui/Tilt3D';
import './Header.css';

const HERO_WORDS = ['Where', 'Heritage', 'Meets', 'Hospitality'];
const EASE = [0.22, 1, 0.36, 1];

const Header = () => {
  const scrollToStory = () => {
    const el = document.getElementById('editorial-intro');
    if (el) el.scrollIntoView({ behavior: 'smooth' });
  };

  return (
    <section id="top" className="royal-hero" aria-label="THE UTOPIA RESORT Hero">
      <div className="royal-hero__backdrop" aria-hidden="true" />
      <div className="royal-hero__ambient-orb" aria-hidden="true" />

      <div className="heritage-container royal-hero__grid">
        <div className="royal-hero__copy">
          <motion.span
            className="royal-hero__eyebrow"
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5, ease: EASE }}
          >
            <MapPin size={13} />
            <span>BHOPAL VIDISHA HIGHWAY · SANCHI · MADHYA PRADESH</span>
          </motion.span>

          <h1 className="royal-hero__title" aria-label="Where Heritage Meets Hospitality">
            {HERO_WORDS.map((word, idx) => (
              <span key={word} className="royal-hero__word-mask">
                <motion.span
                  className="royal-hero__word"
                  initial={{ y: '105%', opacity: 0 }}
                  animate={{ y: '0%', opacity: 1 }}
                  transition={{
                    duration: 0.68,
                    delay: 0.1 + idx * 0.08,
                    ease: EASE,
                  }}
                >
                  {word}
                </motion.span>
                {idx < HERO_WORDS.length - 1 ? '\u00A0' : ''}
              </span>
            ))}
          </h1>

          <motion.p
            className="royal-hero__subtitle"
            initial={{ opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6, delay: 0.38, ease: EASE }}
          >
            Discover a timeless escape at Utopia Resort, Sanchi — an experience shaped by warm
            hospitality, elegant surroundings and memorable moments.
          </motion.p>

          <motion.div
            className="royal-hero__actions"
            initial={{ opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.55, delay: 0.48, ease: EASE }}
          >
            <HeritageButton variant="gold" size="lg" onClick={scrollToStory}>
              Discover Utopia
            </HeritageButton>
            <HeritageButton variant="outline-light" size="lg" to="/stay">
              Explore Your Stay <ArrowRight size={17} />
            </HeritageButton>
          </motion.div>

          <motion.div
            className="royal-hero__pillars"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ duration: 0.65, delay: 0.6, ease: EASE }}
          >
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
          </motion.div>
        </div>

        <motion.div
          className="royal-hero__showcase"
          initial={{ opacity: 0, scale: 0.96, y: 16 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          transition={{ duration: 0.85, delay: 0.16, ease: EASE }}
        >
          <Tilt3D maxTilt={5} glare className="royal-hero__tilt-wrap">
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
          </Tilt3D>
        </motion.div>
      </div>
    </section>
  );
};

export default Header;
