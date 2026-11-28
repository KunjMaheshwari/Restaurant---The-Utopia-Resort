import React from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, ExternalLink, Mail, MapPin, MessageCircle, Phone, Waves } from 'lucide-react';
import Header from '../../components/Header/Header';
import StayBookingBar from '../../components/BookingBar/StayBookingBar';
import HeritageButton from '../../components/ui/HeritageButton';
import OrnamentalDivider from '../../components/ui/OrnamentalDivider';
import Reveal from '../../components/ui/Reveal';
import SectionHeading from '../../components/ui/SectionHeading';
import { gallery_images, resortMedia } from '../../assets/assets';
import { RESORT_INFO } from '../../config/resortInfo';
import './Home.css';

const Home = () => {
  const curatedGallery = gallery_images.slice(0, 6);

  return (
    <div className="editorial-home">
      <Header />
      <StayBookingBar />

      {/* Chapter 1 — Architectural Introduction (Warm Ivory) */}
      <section id="editorial-intro" className="heritage-section home-chapter--ivory">
        <div className="heritage-container">
          <Reveal className="editorial-split">
            <div className="editorial-split__copy">
              <span className="editorial-kicker">Sanchi · District Raisen · Madhya Pradesh</span>
              <h2 className="editorial-title">
                A Timeless Sanctuary Crafted in Royal Sandstone &amp; Calm
              </h2>
              <OrnamentalDivider />
              <p className="editorial-lead">
                Along the serene Bhopal Vidisha Highway near the UNESCO heritage monuments of
                Sanchi, <strong>THE UTOPIA RESORT</strong> unites Mahal-inspired architecture,
                manicured lawns, and heartfelt Indian hospitality.
              </p>
              <p className="editorial-body">
                Whether arriving for a family retreat, a quiet weekend beside our swimming pool,
                pure vegetarian dining, or a grand destination wedding, every space is composed for
                effortless serenity.
              </p>
              <div className="editorial-actions">
                <HeritageButton variant="primary" size="md" to="/stay">
                  Explore Accommodations <ArrowRight size={16} />
                </HeritageButton>
                <HeritageButton variant="secondary" size="md" to="/experiences">
                  Discover Experiences
                </HeritageButton>
              </div>
            </div>

            <div className="editorial-arch-composition">
              <figure className="editorial-arch-main">
                <img
                  src={resortMedia.resortGrounds1}
                  alt="Sandstone heritage architecture and lawns at THE UTOPIA RESORT Sanchi"
                  loading="lazy"
                />
              </figure>
              <figure className="editorial-arch-inset">
                <img
                  src={resortMedia.resortGrounds2}
                  alt="Courtyard view of THE UTOPIA RESORT Sanchi"
                  loading="lazy"
                />
              </figure>
            </div>
          </Reveal>
        </div>
      </section>

      {/* Chapter 2 — Five Verified Room Categories (Sandstone Tint) */}
      <section className="heritage-section home-chapter--sandstone">
        <div className="heritage-container">
          <Reveal>
            <SectionHeading
              eyebrow="Accommodations"
              title="Five Distinct Sanctuaries of Rest"
              subtitle="Spread across two buildings and three floors, each room pairs bay windows or balconies with modern comforts."
            />
          </Reveal>

          <div className="home-rooms-mosaic">
            {RESORT_INFO.rooms.map((room, idx) => (
              <Reveal
                key={room.id}
                delay={idx * 70}
                className={`home-room-tile ${idx < 2 ? 'home-room-tile--wide' : ''}`}
              >
                <Link to="/stay" className="home-room-tile__link">
                  <div className="home-room-tile__media">
                    <img src={room.image} alt={room.alt} loading="lazy" />
                  </div>
                  <div className="home-room-tile__meta">
                    <span className="home-room-tile__badge">{room.badge}</span>
                    <h3>{room.name}</h3>
                    <p>{room.description}</p>
                    <span className="home-room-tile__cta">
                      View Room Details <ArrowRight size={14} />
                    </span>
                  </div>
                </Link>
              </Reveal>
            ))}
          </div>
        </div>
      </section>

      {/* Chapter 3 — Utopia Pure Vegetarian Restaurant (Deep Charcoal) */}
      <section className="heritage-section home-chapter--charcoal">
        <div className="heritage-container">
          <Reveal className="dining-editorial">
            <div className="dining-editorial__copy">
              <span className="editorial-kicker editorial-kicker--gold">
                100% Pure Vegetarian Culinary Craft
              </span>
              <h2 className="editorial-title editorial-title--light">
                {RESORT_INFO.restaurantName}
              </h2>
              <OrnamentalDivider />
              <p className="editorial-lead editorial-lead--light">
                From wholesome morning breakfasts to aromatic North Indian gravies, tandoori
                specialties, and global comfort plates — every dish is freshly prepared in our pure
                vegetarian kitchen.
              </p>
              <div className="dining-food-strip">
                <img src={resortMedia.food1} alt="Pure vegetarian dish at Utopia" loading="lazy" />
                <img src={resortMedia.food2} alt="Fresh vegetarian meal at Utopia" loading="lazy" />
                <img src={resortMedia.food3} alt="Signature vegetarian plate at Utopia" loading="lazy" />
              </div>
              <div className="editorial-actions">
                <HeritageButton variant="gold" size="md" to="/dining">
                  Order Food Online <ArrowRight size={16} />
                </HeritageButton>
                <HeritageButton
                  variant="outline-light"
                  size="md"
                  href={RESORT_INFO.links.menuPdf}
                  target="_blank"
                >
                  Official Menu PDF <ExternalLink size={15} />
                </HeritageButton>
              </div>
            </div>

            <figure className="dining-editorial__hero">
              <img
                src={resortMedia.restaurantInterior}
                alt="Dining room interior of Utopia Pure Vegetarian Restaurant"
                loading="lazy"
              />
            </figure>
          </Reveal>
        </div>
      </section>

      {/* Chapter 4 — Swimming Pool Sanctuary (Pool Blue Accent) */}
      <section className="heritage-section home-chapter--pool">
        <div className="heritage-container">
          <Reveal className="pool-editorial">
            <figure className="pool-editorial__media">
              <img
                src={resortMedia.swimmingPool}
                alt="Outdoor swimming pool at THE UTOPIA RESORT Sanchi"
                loading="lazy"
              />
            </figure>
            <div className="pool-editorial__copy">
              <span className="pool-kicker">
                <Waves size={15} /> Leisure &amp; Rejuvenation
              </span>
              <h2 className="editorial-title">Unwind Beside Our Tranquil Pool</h2>
              <p className="editorial-body">
                Step away from the afternoon warmth into our serene outdoor swimming pool framed by
                lush resort greenery — complemented by Utopia Salon, landscaped gardens, and 24×7
                room service.
              </p>
              <div className="pool-facilities-inline">
                {RESORT_INFO.facilities.map((f) => (
                  <span key={f.id}>{f.title}</span>
                ))}
              </div>
              <HeritageButton variant="primary" size="md" to="/experiences">
                Explore Resort Experiences <ArrowRight size={16} />
              </HeritageButton>
            </div>
          </Reveal>
        </div>
      </section>

      {/* Chapter 5 — Royal Weddings, Banquets & Conferences */}
      <section className="heritage-section home-chapter--ivory">
        <div className="heritage-container">
          <Reveal className="editorial-split editorial-split--reverse">
            <div className="editorial-split__copy">
              <span className="editorial-kicker">Weddings · Banquets · Conferences</span>
              <h2 className="editorial-title">
                Royal Mahal Celebrations &amp; Distinguished Gatherings
              </h2>
              <OrnamentalDivider />
              <p className="editorial-body">
                Host unforgettable destination weddings, anniversaries, and corporate conferences
                across our customizable Mahal venues with separate entrances, banquet halls, and
                expansive open lawns.
              </p>
              <div className="editorial-actions">
                <HeritageButton variant="primary" size="md" to="/weddings">
                  Plan Your Event <ArrowRight size={16} />
                </HeritageButton>
                <HeritageButton
                  variant="secondary"
                  size="md"
                  href={RESORT_INFO.links.salonBrochurePdf}
                  target="_blank"
                >
                  Utopia Salon Brochure <ExternalLink size={15} />
                </HeritageButton>
              </div>
            </div>

            <div className="wedding-triptych">
              <img
                src={resortMedia.weddingCeremony}
                alt="Royal wedding ceremony at THE UTOPIA RESORT"
                className="wedding-triptych__main"
                loading="lazy"
              />
              <img
                src={resortMedia.weddingBanquet}
                alt="Banquet and conference hall at THE UTOPIA RESORT"
                loading="lazy"
              />
              <img
                src={resortMedia.weddingDecor}
                alt="Evening wedding decor at THE UTOPIA RESORT"
                loading="lazy"
              />
            </div>
          </Reveal>
        </div>
      </section>

      {/* Chapter 6 — Curated Editorial Gallery Preview */}
      <section className="heritage-section home-chapter--sandstone">
        <div className="heritage-container">
          <Reveal>
            <SectionHeading
              eyebrow="Visual Chronicle"
              title="Glimpses of THE UTOPIA RESORT"
              subtitle="Authentic photography of our architecture, rooms, pure vegetarian restaurant, swimming pool, and celebration venues."
            />
          </Reveal>
          <div className="home-gallery-preview">
            {curatedGallery.map((img) => (
              <Link key={img.src} to="/gallery" className="home-gallery-tile">
                <img src={img.src} alt={img.alt} loading="lazy" />
                <div className="home-gallery-tile__label">
                  <span>{img.category}</span>
                  <strong>{img.title}</strong>
                </div>
              </Link>
            ))}
          </div>
          <div className="home-gallery-cta">
            <HeritageButton variant="primary" size="md" to="/gallery">
              Explore Full Gallery <ArrowRight size={16} />
            </HeritageButton>
          </div>
        </div>
      </section>

      {/* Chapter 7 — Location & Direct Concierge */}
      <section className="heritage-section home-chapter--ivory">
        <div className="heritage-container">
          <Reveal className="concierge-band">
            <div>
              <span className="editorial-kicker">Sanchi · Madhya Pradesh</span>
              <h2 className="editorial-title">We Look Forward to Welcoming You</h2>
              <p className="editorial-body">{RESORT_INFO.address.full}</p>
              <div className="concierge-links">
                <a href={RESORT_INFO.contact.phoneHref}>
                  <Phone size={15} /> {RESORT_INFO.contact.phoneDisplay}
                </a>
                <a href={RESORT_INFO.contact.emailHref}>
                  <Mail size={15} /> {RESORT_INFO.contact.email}
                </a>
                <a href={RESORT_INFO.contact.secondaryEmailHref}>
                  <Mail size={15} /> {RESORT_INFO.contact.secondaryEmail}
                </a>
              </div>
            </div>
            <div className="concierge-actions">
              <HeritageButton
                variant="gold"
                size="md"
                href={RESORT_INFO.booking.resAvenueSearchUrl}
                target="_blank"
              >
                Book Your Stay <ExternalLink size={15} />
              </HeritageButton>
              <HeritageButton
                variant="secondary"
                size="md"
                href={RESORT_INFO.contact.whatsappHref}
                target="_blank"
              >
                <MessageCircle size={15} /> WhatsApp
              </HeritageButton>
              <HeritageButton
                variant="secondary"
                size="md"
                href={RESORT_INFO.contact.mapsHref}
                target="_blank"
              >
                <MapPin size={15} /> Directions
              </HeritageButton>
              <HeritageButton variant="ghost" size="md" to="/contact">
                Contact Desk <ArrowRight size={15} />
              </HeritageButton>
            </div>
          </Reveal>
        </div>
      </section>
    </div>
  );
};

export default Home;
