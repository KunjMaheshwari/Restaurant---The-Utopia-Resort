import React, { useContext, useState } from 'react';
import axios from 'axios';
import { CheckCircle2, ExternalLink, Mail, MapPin, MessageCircle, Phone } from 'lucide-react';
import { toast } from 'react-toastify';
import PageHero from '../../components/ui/PageHero';
import HeritageButton from '../../components/ui/HeritageButton';
import HeritageCard from '../../components/ui/HeritageCard';
import { resortMedia } from '../../assets/assets';
import { RESORT_INFO } from '../../config/resortInfo';
import { StoreContext } from '../../Context/StoreContext';

const ContactPage = () => {
  const { url } = useContext(StoreContext);
  const [form, setForm] = useState({ name: '', email: '', phone: '', message: '' });
  const [submitting, setSubmitting] = useState(false);
  const [sent, setSent] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (submitting) return;
    try {
      setSubmitting(true);
      const res = await axios.post(`${url}/api/events/inquiries`, {
        name: form.name.trim(),
        email: form.email.trim(),
        phone: form.phone.trim(),
        eventType: 'General Contact Inquiry',
        eventDate: new Date().toISOString().split('T')[0],
        guestCount: 1,
        requirements: form.message.trim(),
      });
      if (res.data?.success) {
        setSent(true);
        toast.success('Message received! Our resort team will get back to you shortly.');
      } else {
        toast.error(res.data?.message || 'Unable to send message.');
      }
    } catch (error) {
      toast.error(error.response?.data?.message || 'Unable to send message right now.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="contact-page">
      <PageHero
        image={resortMedia.heroResort}
        imageAlt="THE UTOPIA RESORT exterior in Sanchi"
        eyebrow="Direct Concierge"
        title="Contact THE UTOPIA RESORT"
        subtitle="We are located along Bhopal Vidisha Highway in Sanchi, District Raisen, Madhya Pradesh."
        compact
      />

      <section className="heritage-section">
        <div className="heritage-container">
          <div className="home-location__grid">
            <HeritageCard framed className="location-card">
              <div className="location-card__block">
                <MapPin size={20} className="location-card__icon" />
                <div>
                  <h3>Official Address</h3>
                  <p>{RESORT_INFO.address.full}</p>
                </div>
              </div>
              <div className="location-card__block">
                <Phone size={20} className="location-card__icon" />
                <div>
                  <h3>Telephone</h3>
                  <p>
                    <a href={RESORT_INFO.contact.phoneHref}>{RESORT_INFO.contact.phoneDisplay}</a>
                  </p>
                </div>
              </div>
              <div className="location-card__block">
                <Mail size={20} className="location-card__icon" />
                <div>
                  <h3>Official Emails</h3>
                  <p>
                    <a href={RESORT_INFO.contact.emailHref}>{RESORT_INFO.contact.email}</a>
                    <br />
                    <a href={RESORT_INFO.contact.secondaryEmailHref}>
                      {RESORT_INFO.contact.secondaryEmail}
                    </a>
                  </p>
                </div>
              </div>
              <div className="location-card__actions">
                <HeritageButton variant="primary" size="sm" href={RESORT_INFO.contact.phoneHref}>
                  <Phone size={14} /> Call Now
                </HeritageButton>
                <HeritageButton
                  variant="secondary"
                  size="sm"
                  href={RESORT_INFO.contact.whatsappHref}
                  target="_blank"
                >
                  <MessageCircle size={14} /> WhatsApp
                </HeritageButton>
                <HeritageButton
                  variant="secondary"
                  size="sm"
                  href={RESORT_INFO.contact.mapsHref}
                  target="_blank"
                >
                  <MapPin size={14} /> Google Maps
                </HeritageButton>
                <HeritageButton
                  variant="gold"
                  size="sm"
                  href={RESORT_INFO.booking.resAvenueSearchUrl}
                  target="_blank"
                >
                  Book Stay <ExternalLink size={14} />
                </HeritageButton>
              </div>
            </HeritageCard>

            <HeritageCard className="location-card">
              <h2 style={{ fontSize: '1.8rem' }}>Send Us a Message</h2>
              {sent ? (
                <div className="reservation-success" role="status">
                  <CheckCircle2 size={32} className="reservation-success__icon" />
                  <h3>Message Sent</h3>
                  <p>Thank you for contacting THE UTOPIA RESORT. Our team will respond shortly.</p>
                  <HeritageButton variant="secondary" size="sm" onClick={() => setSent(false)}>
                    Send Another Message
                  </HeritageButton>
                </div>
              ) : (
                <form className="reservation-form" onSubmit={handleSubmit}>
                  <div className="reservation-field">
                    <label htmlFor="c-name">Full Name *</label>
                    <input
                      id="c-name"
                      type="text"
                      value={form.name}
                      onChange={(e) => setForm((p) => ({ ...p, name: e.target.value }))}
                      required
                    />
                  </div>
                  <div className="reservation-field">
                    <label htmlFor="c-email">Email Address *</label>
                    <input
                      id="c-email"
                      type="email"
                      value={form.email}
                      onChange={(e) => setForm((p) => ({ ...p, email: e.target.value }))}
                      required
                    />
                  </div>
                  <div className="reservation-field">
                    <label htmlFor="c-phone">Phone Number *</label>
                    <input
                      id="c-phone"
                      type="tel"
                      value={form.phone}
                      onChange={(e) => setForm((p) => ({ ...p, phone: e.target.value }))}
                      required
                    />
                  </div>
                  <div className="reservation-field">
                    <label htmlFor="c-msg">Your Message *</label>
                    <textarea
                      id="c-msg"
                      rows={4}
                      value={form.message}
                      onChange={(e) => setForm((p) => ({ ...p, message: e.target.value }))}
                      required
                    />
                  </div>
                  <HeritageButton type="submit" variant="primary" size="md" disabled={submitting}>
                    {submitting ? 'Sending...' : 'Send Message'}
                  </HeritageButton>
                </form>
              )}
            </HeritageCard>
          </div>
        </div>
      </section>
    </div>
  );
};

export default ContactPage;
