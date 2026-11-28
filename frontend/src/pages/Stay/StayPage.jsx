import React, { useContext, useState } from 'react';
import axios from 'axios';
import { Check, CheckCircle2, ExternalLink, Phone } from 'lucide-react';
import { toast } from 'react-toastify';
import PageHero from '../../components/ui/PageHero';
import StayBookingBar from '../../components/BookingBar/StayBookingBar';
import HeritageButton from '../../components/ui/HeritageButton';
import OrnamentalDivider from '../../components/ui/OrnamentalDivider';
import Reveal from '../../components/ui/Reveal';
import SectionHeading from '../../components/ui/SectionHeading';
import Tilt3D from '../../components/ui/Tilt3D';
import { RESORT_INFO } from '../../config/resortInfo';
import { StoreContext } from '../../Context/StoreContext';
import './StayPage.css';

const StayPage = () => {
  const { url, token } = useContext(StoreContext);
  const [inquiry, setInquiry] = useState({
    guestName: '',
    email: '',
    phone: '',
    roomCategory: RESORT_INFO.rooms[0].name,
    checkIn: new Date(Date.now() + 86400000).toISOString().split('T')[0],
    checkOut: new Date(Date.now() + 172800000).toISOString().split('T')[0],
    adults: '2',
    children: '0',
    specialRequests: '',
  });
  const [submitting, setSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);

  const handleInquiry = async (e) => {
    e.preventDefault();
    if (submitting) return;
    try {
      setSubmitting(true);
      const res = await axios.post(
        `${url}/api/accommodation/inquiries`,
        {
          ...inquiry,
          adults: Number(inquiry.adults),
          children: Number(inquiry.children),
        },
        token ? { headers: { token } } : undefined
      );
      if (res.data?.success) {
        setSubmitted(true);
        toast.success('Stay inquiry received! Our reservations desk will contact you.');
      } else {
        toast.error(res.data?.message || 'Unable to submit inquiry.');
      }
    } catch (error) {
      toast.error(error.response?.data?.message || 'Unable to submit stay inquiry right now.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="stay-page">
      <PageHero
        image="/assets/rooms/suite-room.jpg"
        imageAlt="Suite Room at THE UTOPIA RESORT Sanchi"
        eyebrow="Accommodations · Sanchi"
        title="Five Heritage Sanctuaries of Rest"
        subtitle="Spread over two buildings and three floors, our rooms offer bay windows or balconies, tasteful interiors, and modern comforts."
        orientation="landscape"
      >
        <HeritageButton
          variant="gold"
          size="md"
          href={RESORT_INFO.booking.resAvenueSearchUrl}
          target="_blank"
        >
          Live Availability on ResAvenue <ExternalLink size={15} />
        </HeritageButton>
      </PageHero>

      <StayBookingBar />

      <section className="heritage-section">
        <div className="heritage-container stay-rooms-stack">
          {RESORT_INFO.rooms.map((room, idx) => (
            <Reveal
              key={room.id}
              className={`stay-room-spread ${idx % 2 === 1 ? 'stay-room-spread--reverse' : ''}`}
            >
              <Tilt3D maxTilt={4} glare>
                <figure className="stay-room-spread__media">
                  <img src={room.image} alt={room.alt} loading="lazy" />
                  <span className="stay-room-spread__badge">{room.badge}</span>
                </figure>
              </Tilt3D>
              <div className="stay-room-spread__copy">
                <span className="editorial-kicker">0{idx + 1} · Room Category</span>
                <h2>{room.name}</h2>
                <OrnamentalDivider />
                <p>{room.description}</p>
                <ul className="stay-room-spread__list">
                  {room.highlights.map((h) => (
                    <li key={h}>
                      <Check size={15} /> {h}
                    </li>
                  ))}
                </ul>
                <div className="stay-room-spread__actions">
                  <HeritageButton
                    variant="primary"
                    size="md"
                    href={RESORT_INFO.booking.resAvenueSearchUrl}
                    target="_blank"
                  >
                    Book via ResAvenue <ExternalLink size={15} />
                  </HeritageButton>
                  <HeritageButton variant="secondary" size="md" href={RESORT_INFO.contact.phoneHref}>
                    <Phone size={15} /> Call Front Desk
                  </HeritageButton>
                </div>
              </div>
            </Reveal>
          ))}
        </div>
      </section>

      <section className="heritage-section home-chapter--sandstone">
        <div className="heritage-container">
          <SectionHeading
            eyebrow="Confirmed Room Amenities"
            title="Every Stay Includes Thoughtful Essentials"
            subtitle="Verified in-room amenities available across THE UTOPIA RESORT."
          />
          <div className="stay-amenities-grid">
            {RESORT_INFO.roomAmenities.map((item) => (
              <div key={item} className="stay-amenity-item">
                <Check size={16} />
                <span>{item}</span>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section id="stay-inquiry" className="heritage-section">
        <div className="heritage-container">
          <div className="stay-inquiry-panel">
            <SectionHeading
              eyebrow="Custom Stay & Group Block Inquiry"
              title="Request a Personalized Stay Inquiry"
              subtitle="For live instant bookings, use the ResAvenue engine above. For family group blocks or custom requests, send an inquiry directly to our front desk (subject to confirmation)."
            />

            {submitted ? (
              <div className="reservation-success" role="status">
                <CheckCircle2 size={34} className="reservation-success__icon" />
                <h3>Stay Inquiry Received — Pending Confirmation</h3>
                <p>
                  Thank you. Our front desk will contact you shortly to confirm availability and
                  tariffs for your selected dates.
                </p>
                <HeritageButton variant="secondary" size="sm" onClick={() => setSubmitted(false)}>
                  Send Another Inquiry
                </HeritageButton>
              </div>
            ) : (
              <form className="reservation-form" onSubmit={handleInquiry}>
                <div className="reservation-form__grid">
                  <div className="reservation-field">
                    <label htmlFor="si-name">Guest Name *</label>
                    <input
                      id="si-name"
                      type="text"
                      value={inquiry.guestName}
                      onChange={(e) => setInquiry((p) => ({ ...p, guestName: e.target.value }))}
                      required
                    />
                  </div>
                  <div className="reservation-field">
                    <label htmlFor="si-phone">Phone *</label>
                    <input
                      id="si-phone"
                      type="tel"
                      value={inquiry.phone}
                      onChange={(e) => setInquiry((p) => ({ ...p, phone: e.target.value }))}
                      required
                    />
                  </div>
                  <div className="reservation-field">
                    <label htmlFor="si-email">Email *</label>
                    <input
                      id="si-email"
                      type="email"
                      value={inquiry.email}
                      onChange={(e) => setInquiry((p) => ({ ...p, email: e.target.value }))}
                      required
                    />
                  </div>
                  <div className="reservation-field">
                    <label htmlFor="si-room">Room Category *</label>
                    <select
                      id="si-room"
                      value={inquiry.roomCategory}
                      onChange={(e) => setInquiry((p) => ({ ...p, roomCategory: e.target.value }))}
                    >
                      {RESORT_INFO.rooms.map((r) => (
                        <option key={r.id} value={r.name}>
                          {r.name}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="reservation-field">
                    <label htmlFor="si-in">Check-In *</label>
                    <input
                      id="si-in"
                      type="date"
                      value={inquiry.checkIn}
                      onChange={(e) => setInquiry((p) => ({ ...p, checkIn: e.target.value }))}
                      required
                    />
                  </div>
                  <div className="reservation-field">
                    <label htmlFor="si-out">Check-Out *</label>
                    <input
                      id="si-out"
                      type="date"
                      value={inquiry.checkOut}
                      onChange={(e) => setInquiry((p) => ({ ...p, checkOut: e.target.value }))}
                      required
                    />
                  </div>
                </div>
                <div className="reservation-field">
                  <label htmlFor="si-notes">Special Requests (Optional)</label>
                  <textarea
                    id="si-notes"
                    rows={3}
                    value={inquiry.specialRequests}
                    onChange={(e) => setInquiry((p) => ({ ...p, specialRequests: e.target.value }))}
                    placeholder="Airport transfer, extra bed, or group room requirements..."
                  />
                </div>
                <div className="reservation-form__footer">
                  <p className="reservation-form__note">
                    Note: This form submits a stay inquiry only and does not guarantee room
                    confirmation until confirmed by our reservations desk.
                  </p>
                  <HeritageButton type="submit" variant="primary" size="md" disabled={submitting}>
                    {submitting ? 'Submitting...' : 'Send Stay Inquiry'}
                  </HeritageButton>
                </div>
              </form>
            )}
          </div>
        </div>
      </section>
    </div>
  );
};

export default StayPage;
