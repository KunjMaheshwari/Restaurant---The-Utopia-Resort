import React, { useContext, useRef, useState } from 'react';
import axios from 'axios';
import { CheckCircle2, Mail, MapPin, Phone } from 'lucide-react';
import { toast } from 'react-toastify';
import PageHero from '../../components/ui/PageHero';
import HeritageButton from '../../components/ui/HeritageButton';
import OrnamentalDivider from '../../components/ui/OrnamentalDivider';
import { resortMedia } from '../../assets/assets';
import { RESORT_INFO } from '../../config/resortInfo';
import { StoreContext } from '../../Context/StoreContext';
import './ContactPage.css';

const ContactPage = () => {
  const { url, token } = useContext(StoreContext);
  const [form, setForm] = useState({ name: '', email: '', phone: '', message: '', website: '' });
  const [errors, setErrors] = useState({});
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState('');
  const [sent, setSent] = useState(false);
  const submitInFlightRef = useRef(false);

  const validate = () => {
    const next = {};
    if (!form.name.trim() || form.name.trim().length < 2) {
      next.name = 'Please enter your full name.';
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email.trim())) {
      next.email = 'Please enter a valid email address.';
    }
    const cleanPhone = form.phone.replace(/[\s\-()]/g, '');
    if (!/^\+?[0-9]{10,15}$/.test(cleanPhone)) {
      next.phone = 'Please enter a valid 10–15 digit phone number.';
    }
    if (!form.message.trim() || form.message.trim().length < 8) {
      next.message = 'Please share a brief message (at least 8 characters).';
    }
    return next;
  };

  const handleChange = (field, value) => {
    setForm((p) => ({ ...p, [field]: value }));
    if (errors[field]) setErrors((p) => ({ ...p, [field]: '' }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (submitInFlightRef.current || submitting) return;
    setSubmitError('');
    const validationErrors = validate();
    if (Object.keys(validationErrors).length > 0) {
      setErrors(validationErrors);
      return;
    }

    submitInFlightRef.current = true;
    try {
      setSubmitting(true);
      const res = await axios.post(
        `${url}/api/contact`,
        {
          name: form.name.trim(),
          email: form.email.trim(),
          phone: form.phone.trim(),
          subject: 'General Contact Inquiry',
          message: form.message.trim(),
          website: form.website,
        },
        token ? { headers: { Authorization: `Bearer ${token}`, token } } : undefined
      );
      if (res.data?.success) {
        setSent(true);
        setForm({ name: '', email: '', phone: '', message: '', website: '' });
        toast.success('Message received! Our resort team will get back to you shortly.');
      } else {
        const msg = res.data?.message || 'Unable to send message.';
        setSubmitError(msg);
        toast.error(msg);
      }
    } catch (error) {
      const msg = error.response?.data?.message || 'Unable to send message right now.';
      setSubmitError(msg);
      toast.error(msg);
    } finally {
      submitInFlightRef.current = false;
      setSubmitting(false);
    }
  };

  return (
    <div className="contact-page">
      <PageHero
        image={resortMedia.heroResort}
        imageAlt="Complete exterior view of THE UTOPIA RESORT in Sanchi"
        eyebrow="Direct Concierge · Prototype Demo"
        title="Contact THE UTOPIA RESORT"
        subtitle="Explore sample contact details and send a demonstration concierge inquiry below. In Prototype Mode, external phone and messaging links are disabled."
        orientation="portrait"
      />

      <section className="heritage-section contact-section">
        <div className="heritage-container">
          <div className="contact-layout">
            <div className="contact-info-panel">
              <span className="editorial-kicker">Property Information</span>
              <h2 className="contact-panel-title">Visit or Reach Our Desk</h2>
              <OrnamentalDivider />

              <div className="contact-detail-list">
                <div className="contact-detail-item">
                  <div className="contact-detail-icon" aria-hidden="true">
                    <MapPin size={19} />
                  </div>
                  <div className="contact-detail-content">
                    <h3>Sample Address (Prototype)</h3>
                    <p>{RESORT_INFO.address.full}</p>
                  </div>
                </div>

                <div className="contact-detail-item">
                  <div className="contact-detail-icon" aria-hidden="true">
                    <Phone size={19} />
                  </div>
                  <div className="contact-detail-content">
                    <h3>Demo Front Desk Number</h3>
                    <p>{RESORT_INFO.contact.phoneDisplay}</p>
                  </div>
                </div>

                <div className="contact-detail-item">
                  <div className="contact-detail-icon" aria-hidden="true">
                    <Mail size={19} />
                  </div>
                  <div className="contact-detail-content">
                    <h3>Sample Demo Emails</h3>
                    <div className="contact-email-stack">
                      <span>{RESORT_INFO.contact.email}</span>
                      <span>{RESORT_INFO.contact.secondaryEmail}</span>
                    </div>
                  </div>
                </div>
              </div>

              <div className="contact-action-grid">
                <HeritageButton variant="primary" size="md" fullWidth to="/stay">
                  Demo Stay Inquiry
                </HeritageButton>
                <HeritageButton variant="secondary" size="md" fullWidth to="/dining">
                  Dining &amp; Menu Demo
                </HeritageButton>
                <HeritageButton variant="secondary" size="md" fullWidth to="/weddings">
                  Event Consultation
                </HeritageButton>
                <HeritageButton variant="gold" size="md" fullWidth to="/gallery">
                  Photo Gallery
                </HeritageButton>
              </div>
            </div>

            <div className="contact-form-panel">
              <span className="editorial-kicker">Guest Inquiry</span>
              <h2 className="contact-panel-title">Send Us a Message</h2>
              <p className="contact-form-intro">
                Questions about rooms, group dining, airport transfers, or celebrations? Fill out
                the form below and our hospitality team will reply promptly.
              </p>

              {sent ? (
                <div className="reservation-success" role="status">
                  <CheckCircle2 size={34} className="reservation-success__icon" />
                  <h3>Message Received</h3>
                  <p>
                    Thank you for contacting <strong>THE UTOPIA RESORT</strong>. Our team will
                    respond shortly.
                  </p>
                  <HeritageButton variant="secondary" size="sm" onClick={() => setSent(false)}>
                    Send Another Message
                  </HeritageButton>
                </div>
              ) : (
                <form className="heritage-form" onSubmit={handleSubmit} noValidate>
                  {submitError && (
                    <div className="stay-form-error" role="alert">
                      {submitError}
                    </div>
                  )}
                  <input
                    type="text"
                    name="website"
                    value={form.website}
                    onChange={(e) => handleChange('website', e.target.value)}
                    tabIndex={-1}
                    autoComplete="off"
                    aria-hidden="true"
                    style={{ position: 'absolute', left: '-9999px', width: '1px', height: '1px', opacity: 0 }}
                  />
                  <div className="heritage-field">
                    <label htmlFor="c-name">Full Name *</label>
                    <input
                      id="c-name"
                      type="text"
                      value={form.name}
                      onChange={(e) => handleChange('name', e.target.value)}
                      placeholder="e.g. Aarav Sharma"
                      required
                    />
                    {errors.name && <span className="field-error">{errors.name}</span>}
                  </div>

                  <div className="heritage-form__grid-2">
                    <div className="heritage-field">
                      <label htmlFor="c-email">Email Address *</label>
                      <input
                        id="c-email"
                        type="email"
                        value={form.email}
                        onChange={(e) => handleChange('email', e.target.value)}
                        placeholder="guest@example.com"
                        required
                      />
                      {errors.email && <span className="field-error">{errors.email}</span>}
                    </div>

                    <div className="heritage-field">
                      <label htmlFor="c-phone">Phone Number *</label>
                      <input
                        id="c-phone"
                        type="tel"
                        value={form.phone}
                        onChange={(e) => handleChange('phone', e.target.value)}
                        placeholder="+91 98765 43210"
                        required
                      />
                      {errors.phone && <span className="field-error">{errors.phone}</span>}
                    </div>
                  </div>

                  <div className="heritage-field">
                    <label htmlFor="c-msg">Your Message *</label>
                    <textarea
                      id="c-msg"
                      rows={5}
                      value={form.message}
                      onChange={(e) => handleChange('message', e.target.value)}
                      placeholder="Tell us how we can assist with your stay, dining, or event..."
                      required
                    />
                    {errors.message && <span className="field-error">{errors.message}</span>}
                  </div>

                  <HeritageButton
                    type="submit"
                    variant="primary"
                    size="lg"
                    fullWidth
                    disabled={submitting}
                  >
                    {submitting ? 'Sending Message...' : 'Send Message'}
                  </HeritageButton>
                </form>
              )}
            </div>
          </div>
        </div>
      </section>
    </div>
  );
};

export default ContactPage;
