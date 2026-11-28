import React from 'react';
import { Check, ExternalLink } from 'lucide-react';
import { RESORT_INFO } from '../../config/resortInfo';
import HeritageButton from '../ui/HeritageButton';
import HeritageCard from '../ui/HeritageCard';
import SectionHeading from '../ui/SectionHeading';
import './RoomsShowcase.css';

const RoomsShowcase = () => {
  return (
    <section id="rooms" className="heritage-section rooms-section">
      <div className="heritage-container">
        <SectionHeading
          eyebrow="Accommodation · 5 Room Categories"
          title="Royal Comfort Across Every Room"
          subtitle="Spread across two buildings and three floors, our rooms feature bay windows or balconies, tasteful interiors, and modern amenities for a serene stay in Sanchi."
        />

        <div className="rooms-grid">
          {RESORT_INFO.rooms.map((room, idx) => (
            <HeritageCard
              key={room.id}
              interactive
              className={`room-card ${idx === 0 ? 'room-card--featured' : ''}`}
            >
              <div className="room-card__media">
                <img src={room.image} alt={room.alt} loading="lazy" />
                <span className="room-card__badge">{room.badge}</span>
              </div>
              <div className="room-card__body">
                <h3 className="room-card__title">{room.name}</h3>
                <p className="room-card__desc">{room.description}</p>
                <ul className="room-card__highlights">
                  {room.highlights.map((h) => (
                    <li key={h}>
                      <Check size={14} /> {h}
                    </li>
                  ))}
                </ul>
                <div className="room-card__footer">
                  <HeritageButton
                    variant="primary"
                    size="sm"
                    href={RESORT_INFO.booking.resAvenueSearchUrl}
                    target="_blank"
                  >
                    Book Your Stay <ExternalLink size={14} />
                  </HeritageButton>
                  <HeritageButton variant="ghost" size="sm" href={RESORT_INFO.contact.phoneHref}>
                    Call Desk
                  </HeritageButton>
                </div>
              </div>
            </HeritageCard>
          ))}
        </div>

        <HeritageCard framed className="room-amenities-strip">
          <h3>Confirmed In-Room Amenities</h3>
          <div className="room-amenities-list">
            {RESORT_INFO.roomAmenities.map((amenity) => (
              <span key={amenity} className="room-amenity-pill">
                <Check size={13} /> {amenity}
              </span>
            ))}
          </div>
        </HeritageCard>
      </div>
    </section>
  );
};

export default RoomsShowcase;
