import React from 'react';
import { CheckCircle2, ExternalLink } from 'lucide-react';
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
              eyebrow="Sanchi · District Raisen · Madhya Pradesh"
              title="A Regal Sanctuary Along Bhopal Vidisha Highway"
              subtitle="THE UTOPIA RESORT is Sanchi's preferred destination for travelers, families, and royal celebrations — combining Mahal-inspired architecture, landscaped gardens, and warm Indian hospitality."
            />
            <p className="resort-story__body">
              Enjoy spacious accommodations across five room categories, refresh by our outdoor
              swimming pool, prepare for celebrations at Utopia Salon, and dine at{' '}
              <strong>{RESORT_INFO.restaurantName}</strong>.
            </p>
            <div className="resort-story__actions">
              <HeritageButton
                variant="primary"
                size="md"
                href={RESORT_INFO.booking.resAvenueSearchUrl}
                target="_blank"
              >
                Book Your Stay (ResAvenue) <ExternalLink size={15} />
              </HeritageButton>
              <HeritageButton
                variant="secondary"
                size="md"
                href={RESORT_INFO.links.mainWebsite}
                target="_blank"
              >
                Official Website <ExternalLink size={15} />
              </HeritageButton>
            </div>
          </div>

          <div className="resort-story__visuals">
            <div className="resort-story__primary-frame">
              <img
                src={resortMedia.resortGrounds1}
                alt="Heritage architecture and gardens at THE UTOPIA RESORT Sanchi"
                loading="lazy"
              />
            </div>
            <div className="resort-story__secondary-frame">
              <img
                src={resortMedia.swimmingPool}
                alt="Outdoor swimming pool at THE UTOPIA RESORT Sanchi"
                loading="lazy"
              />
            </div>
          </div>
        </div>

        <div className="resort-experiences">
          <SectionHeading
            eyebrow="Resort Spaces"
            title="Pool, Pure Veg Dining, Celebrations & Salon"
            subtitle="Actual spaces across THE UTOPIA RESORT crafted for unhurried leisure and memorable gatherings."
          />
          <div className="resort-experiences__grid">
            {RESORT_INFO.experiences.map((exp) => (
              <HeritageCard key={exp.id} interactive className="experience-card" style={{ padding: 0, overflow: 'hidden' }}>
                <img
                  src={exp.image}
                  alt={exp.alt}
                  loading="lazy"
                  style={{ width: '100%', aspectRatio: '16/10', objectFit: 'cover' }}
                />
                <div style={{ padding: '1.35rem', display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
                  <span className="experience-card__index">{exp.eyebrow}</span>
                  <h3 className="experience-card__title">{exp.title}</h3>
                  <p className="experience-card__desc">{exp.description}</p>
                </div>
              </HeritageCard>
            ))}
          </div>
        </div>

        <div style={{ marginTop: '3.5rem' }}>
          <SectionHeading
            eyebrow="Confirmed Property Offerings"
            title="Verified Hotel Facilities"
            subtitle="Essential comforts available for guests staying at THE UTOPIA RESORT."
          />
          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))',
              gap: '1rem',
            }}
          >
            {RESORT_INFO.facilities.map((facility) => (
              <HeritageCard key={facility.id} framed style={{ padding: '1.35rem' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginBottom: '0.4rem', color: 'var(--color-terracotta)' }}>
                  <CheckCircle2 size={17} />
                  <h3 style={{ fontSize: '1.25rem', color: 'var(--color-charcoal)' }}>{facility.title}</h3>
                </div>
                <p style={{ fontSize: 'var(--text-sm)', color: 'var(--text-muted)', lineHeight: 1.6 }}>
                  {facility.description}
                </p>
              </HeritageCard>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
};

export default ResortStory;
