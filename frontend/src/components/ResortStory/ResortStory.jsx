import React from 'react';
import { ExternalLink, Sparkles } from 'lucide-react';
import { resortMedia } from '../../assets/assets';
import { RESORT_INFO } from '../../config/resortInfo';
import HeritageButton from '../ui/HeritageButton';
import HeritageCard from '../ui/HeritageCard';
import SectionHeading from '../ui/SectionHeading';
import './ResortStory.css';

const ResortStory = () => {
  return (
    <section id="heritage" className="heritage-section resort-story">
      <div className="heritage-container">
        <div className="resort-story__editorial">
          <div className="resort-story__copy">
            <SectionHeading
              align="left"
              eyebrow="Sanchi · Madhya Pradesh"
              title="A Palace-Inspired Retreat Rooted in Warm Hospitality"
              subtitle="Set in the serene landscape of Gram Nonakhedi near the historic monuments of Sanchi, The Utopia Resort brings together Mahal-inspired sandstone architecture, tranquil poolside leisure, and heartfelt hospitality."
            />
            <p className="resort-story__body">
              Whether you are visiting Sanchi for heritage exploration, celebrating a family
              milestone across our landscaped lawns, or joining us for dinner at{' '}
              <strong>{RESORT_INFO.restaurantName}</strong>, every detail is shaped around
              unhurried comfort and authentic regional warmth.
            </p>
            <div className="resort-story__actions">
              <HeritageButton
                variant="primary"
                size="md"
                href={RESORT_INFO.links.agodaBooking}
                target="_blank"
              >
                Book Accommodation on Agoda <ExternalLink size={15} />
              </HeritageButton>
              <HeritageButton
                variant="secondary"
                size="md"
                href={RESORT_INFO.links.mainWebsite}
                target="_blank"
              >
                Visit Resort Website <ExternalLink size={15} />
              </HeritageButton>
            </div>
          </div>

          <div className="resort-story__visuals">
            <div className="resort-story__primary-frame">
              <img
                src={resortMedia.resortCourtyard}
                alt="Lantern-lit sandstone courtyard arches at The Utopia Resort"
                loading="lazy"
              />
            </div>
            <div className="resort-story__secondary-frame">
              <img
                src={resortMedia.diningHall}
                alt="The Second Wife multi-cuisine heritage dining hall"
                loading="lazy"
              />
            </div>
          </div>
        </div>

        <div className="resort-experiences">
          <SectionHeading
            eyebrow="Property Highlights"
            title="Verified Experiences at Utopia"
            subtitle="Thoughtful spaces and services designed for travelers, families, and celebratory gatherings in Sanchi."
          />
          <div className="resort-experiences__grid">
            {RESORT_INFO.experiences.map((exp, idx) => (
              <HeritageCard key={exp.id} interactive framed className="experience-card">
                <div className="experience-card__index">
                  <Sparkles size={14} />
                  <span>0{idx + 1} · {exp.eyebrow}</span>
                </div>
                <h3 className="experience-card__title">{exp.title}</h3>
                <p className="experience-card__desc">{exp.description}</p>
              </HeritageCard>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
};

export default ResortStory;
