import React from 'react';
import { CheckCircle2, Waves } from 'lucide-react';
import PageHero from '../../components/ui/PageHero';
import HeritageButton from '../../components/ui/HeritageButton';
import OrnamentalDivider from '../../components/ui/OrnamentalDivider';
import Reveal from '../../components/ui/Reveal';
import SectionHeading from '../../components/ui/SectionHeading';
import { resortMedia } from '../../assets/assets';
import { RESORT_INFO } from '../../config/resortInfo';

const ExperiencesPage = () => (
  <div className="experiences-page">
    <PageHero
      image={resortMedia.swimmingPool}
      imageAlt="Outdoor swimming pool at THE UTOPIA RESORT Sanchi"
      eyebrow="Leisure & Wellness"
      title="Poolside Serenity, Salon & Heritage Grounds"
      subtitle="Verified resort spaces designed for calm afternoons, family leisure, and effortless stays near historic Sanchi."
    />

    <section className="heritage-section home-chapter--pool">
      <div className="heritage-container">
        <Reveal className="pool-editorial">
          <figure className="pool-editorial__media">
            <img
              src={resortMedia.swimmingPool}
              alt="Swimming pool at THE UTOPIA RESORT Sanchi"
              loading="lazy"
            />
          </figure>
          <div>
            <span className="pool-kicker">
              <Waves size={15} /> Swimming Pool
            </span>
            <h2 className="editorial-title">A Refreshing Poolside Escape</h2>
            <OrnamentalDivider />
            <p className="editorial-body">
              Escape the afternoon sun in our serene outdoor swimming pool surrounded by manicured
              greenery — a tranquil centerpiece of THE UTOPIA RESORT experience.
            </p>
            <HeritageButton variant="primary" size="md" to="/stay">
              Request Demo Stay
            </HeritageButton>
          </div>
        </Reveal>
      </div>
    </section>

    <section className="heritage-section">
      <div className="heritage-container">
        <Reveal className="editorial-split">
          <div>
            <span className="editorial-kicker">Utopia Salon &amp; Landscaped Gardens</span>
            <h2 className="editorial-title">Personal Care &amp; Serene Evening Walks</h2>
            <OrnamentalDivider />
            <p className="editorial-body">
              Whether preparing for a royal wedding celebration at our on-site Utopia Salon or
              strolling through blooming garden pathways at dusk, every corner of the resort invites
              you to slow down.
            </p>
            <HeritageButton variant="secondary" size="md" to="/contact">
              Inquire About Salon Services (Demo)
            </HeritageButton>
          </div>
          <figure className="stay-room-spread__media">
            <img
              src={resortMedia.resortGrounds2}
              alt="Landscaped resort grounds at THE UTOPIA RESORT Sanchi"
              loading="lazy"
            />
          </figure>
        </Reveal>
      </div>
    </section>

    <section className="heritage-section home-chapter--sandstone">
      <div className="heritage-container">
        <SectionHeading
          eyebrow="Confirmed Hotel Facilities"
          title="Verified Guest Services"
          subtitle="Confirmed facilities available at THE UTOPIA RESORT, Sanchi."
        />
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 260px), 1fr))',
            gap: '1.25rem',
          }}
        >
          {RESORT_INFO.facilities.map((f) => (
            <div
              key={f.id}
              style={{
                background: 'var(--bg-surface)',
                padding: 'clamp(1.25rem, 3vw, 1.6rem)',
                borderRadius: 'var(--radius-md)',
                border: '1px solid var(--border-subtle)',
                borderTop: '3px solid var(--color-gold)',
                boxShadow: 'var(--shadow-sm)',
              }}
            >
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: '0.5rem',
                  color: 'var(--text-accent)',
                  marginBottom: '0.5rem',
                }}
              >
                <CheckCircle2 size={17} />
                <h3
                  style={{
                    fontFamily: 'var(--font-display)',
                    fontSize: '1.4rem',
                    fontWeight: 600,
                    lineHeight: 1.18,
                    color: 'var(--text-heading)',
                  }}
                >
                  {f.title}
                </h3>
              </div>
              <p style={{ fontSize: 'var(--text-sm)', color: 'var(--text-muted)', lineHeight: 1.65 }}>
                {f.description}
              </p>
            </div>
          ))}
        </div>
      </div>
    </section>
  </div>
);

export default ExperiencesPage;
