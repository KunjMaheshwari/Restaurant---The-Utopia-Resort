import React, { useContext, useState } from 'react';
import axios from 'axios';
import { CheckCircle2, Sparkles } from 'lucide-react';
import { toast } from 'react-toastify';
import { resortMedia } from '../../assets/assets';
import { RESORT_INFO } from '../../config/resortInfo';
import { StoreContext } from '../../Context/StoreContext';
import HeritageButton from '../ui/HeritageButton';
import HeritageCard from '../ui/HeritageCard';
import SectionHeading from '../ui/SectionHeading';
import './WeddingEvents.css';

const EVENT_TYPES = [
  'Royal / Mahal Wedding',
  'Wedding Reception & Banquet',
  'Anniversary / Social Celebration',
  'Corporate Conference & Meeting',
];

const WeddingEvents = () => {
  const { url } = useContext(StoreContext);
  const [form, setForm] = useState({
    name: '',
    phone: '',
    email: '',
    date: new Date().toISOString().split('T')[0],
    eventType: EVENT_TYPES[0],
    guests: '100',
    notes: '',
  });
  const [submitting, setSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (submitting) return;
    try {
      setSubmitting(true);
      const res = await axios.post(`${url}/api/reservations`, {
        name: form.name.trim(),
        phone: form.phone.trim(),
        email: form.email.trim(),
        date: form.date,
        time: form.eventType,
        guests: Math.min(30, Math.max(1, Math.round(Number(form.guests) / 10) || 10)),
        specialRequests: `[EVENT INQUIRY: ${form.eventType} | Est. Guests: ${form.guests}] ${form.notes.trim()}`.slice(
          0,
          490
        ),
      });
      if (res.data?.success) {
        setSubmitted(true);
        toast.success('Event inquiry received! Our events desk will contact you.');
      } else {
        toast.error(res.data?.message || 'Unable to submit event inquiry.');
      }
    } catch (error) {
      toast.error(error.response?.data?.message || 'Unable to submit event inquiry right now.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <section id="weddings" className="heritage-section wedding-section">
      <div className="heritage-container">
        <SectionHeading
          eyebrow="Weddings, Banquets & Conferences"
          title="Royal Celebrations & Memorable Gatherings"
          subtitle="Our customizable Mahal venues with separate entrances, banquet halls, and landscaped lawns host weddings, anniversaries, and corporate conferences in Sanchi."
        />

        <div className="wedding-showcase-grid">
          <div className="wedding-photos">
            <div className="wedding-photo-main">
              <img
                src={resortMedia.weddingCeremony}
                alt="Royal wedding ceremony at The Utopia Resort Sanchi"
                loading="lazy"
              />
            </div>
            <div className="wedding-photo-pair">
              <img
                src={resortMedia.weddingBanquet}
                alt="Banquet and conference hall at The Utopia Resort"
                loading="lazy"
              />
              <img
                src={resortMedia.weddingDecor}
                alt="Mahal wedding lighting and decor at The Utopia Resort"
                loading="lazy"
              />
            </div>
            <div className="wedding-highlights">
              <div>
                <Sparkles size={15} />
                <span>Customizable Mahal Halls with Separate Entrances</span>
              </div>
              <div>
                <Sparkles size={15} />
                <span>Banquet Dining, Manicured Lawns &amp; Corporate Meetings</span>
              </div>
              <div>
                <Sparkles size={15} />
                <span>
                  On-site Utopia Salon —{' '}
                  <a
                    href={RESORT_INFO.links.salonBrochurePdf}
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    View Salon Brochure (PDF)
                  </a>
                </span>
              </div>
            </div>
          </div>

          <HeritageCard framed className="wedding-inquiry-card">
            <h3>Wedding, Banquet &amp; Event Inquiry</h3>
            <p className="wedding-inquiry-sub">
              Share your celebration or conference requirements. This submits an inquiry only — our
              events coordinator will reach out to confirm venue availability.
            </p>

            {submitted ? (
              <div className="wedding-success" role="status">
                <CheckCircle2 size={32} />
                <h4>Event Inquiry Received</h4>
                <p>
                  Thank you for considering <strong>THE UTOPIA RESORT</strong>. Our events desk will
                  contact you shortly at {form.phone || form.email}.
                </p>
                <HeritageButton variant="secondary" size="sm" onClick={() => setSubmitted(false)}>
                  Submit Another Event Inquiry
                </HeritageButton>
              </div>
            ) : (
              <form className="wedding-form" onSubmit={handleSubmit}>
                <div className="wedding-form-row">
                  <div className="reservation-field">
                    <label htmlFor="ev-name">Full Name *</label>
                    <input
                      id="ev-name"
                      type="text"
                      value={form.name}
                      onChange={(e) => setForm((p) => ({ ...p, name: e.target.value }))}
                      required
                    />
                  </div>
                  <div className="reservation-field">
                    <label htmlFor="ev-phone">Phone Number *</label>
                    <input
                      id="ev-phone"
                      type="tel"
                      value={form.phone}
                      onChange={(e) => setForm((p) => ({ ...p, phone: e.target.value }))}
                      placeholder="+91 98765 43210"
                      required
                    />
                  </div>
                </div>

                <div className="wedding-form-row">
                  <div className="reservation-field">
                    <label htmlFor="ev-email">Email Address *</label>
                    <input
                      id="ev-email"
                      type="email"
                      value={form.email}
                      onChange={(e) => setForm((p) => ({ ...p, email: e.target.value }))}
                      required
                    />
                  </div>
                  <div className="reservation-field">
                    <label htmlFor="ev-date">Preferred Date *</label>
                    <input
                      id="ev-date"
                      type="date"
                      min={new Date().toISOString().split('T')[0]}
                      value={form.date}
                      onChange={(e) => setForm((p) => ({ ...p, date: e.target.value }))}
                      required
                    />
                  </div>
                </div>

                <div className="wedding-form-row">
                  <div className="reservation-field">
                    <label htmlFor="ev-type">Event Type *</label>
                    <select
                      id="ev-type"
                      value={form.eventType}
                      onChange={(e) => setForm((p) => ({ ...p, eventType: e.target.value }))}
                    >
                      {EVENT_TYPES.map((t) => (
                        <option key={t} value={t}>
                          {t}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="reservation-field">
                    <label htmlFor="ev-guests">Estimated Guest Count *</label>
                    <input
                      id="ev-guests"
                      type="number"
                      min="10"
                      max="2000"
                      value={form.guests}
                      onChange={(e) => setForm((p) => ({ ...p, guests: e.target.value }))}
                      required
                    />
                  </div>
                </div>

                <div className="reservation-field">
                  <label htmlFor="ev-notes">Event Details (Optional)</label>
                  <textarea
                    id="ev-notes"
                    rows={3}
                    value={form.notes}
                    onChange={(e) => setForm((p) => ({ ...p, notes: e.target.value }))}
                    placeholder="Tell us about your ceremony, catering, room block, or conference setup..."
                  />
                </div>

                <HeritageButton type="submit" variant="primary" size="md" fullWidth disabled={submitting}>
                  {submitting ? 'Sending Event Inquiry...' : 'Request Event Consultation'}
                </HeritageButton>
              </form>
            )}
          </HeritageCard>
        </div>
      </div>
    </section>
  );
};

export default WeddingEvents;
