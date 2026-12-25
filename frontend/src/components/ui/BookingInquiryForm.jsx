import React, { useContext, useRef, useState } from 'react';
import axios from 'axios';
import { Calendar, CheckCircle2, Clock, Users } from 'lucide-react';
import { toast } from 'react-toastify';
import { StoreContext } from '../../Context/StoreContext';
import { RESORT_INFO } from '../../config/resortInfo';
import HeritageButton from './HeritageButton';
import './BookingInquiryForm.css';

const TIME_SLOTS = [
  '12:30 PM',
  '01:30 PM',
  '02:30 PM',
  '07:00 PM',
  '08:00 PM',
  '09:00 PM',
  '09:30 PM',
];

const getTodayISO = () => {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
};

const BookingInquiryForm = () => {
  const { url, token } = useContext(StoreContext);
  const [form, setForm] = useState({
    name: '',
    phone: '',
    email: '',
    date: getTodayISO(),
    time: '07:00 PM',
    guests: '2',
    specialRequests: '',
  });
  const [errors, setErrors] = useState({});
  const [submitError, setSubmitError] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submittedRef, setSubmittedRef] = useState(null);
  const submitInFlightRef = useRef(false);

  const validate = () => {
    const nextErrors = {};
    if (!form.name.trim() || form.name.trim().length < 2) {
      nextErrors.name = 'Please enter your full name.';
    }
    const cleanPhone = form.phone.replace(/[\s\-()]/g, '');
    if (!/^\+?[0-9]{10,15}$/.test(cleanPhone)) {
      nextErrors.phone = 'Please enter a valid 10–15 digit phone number.';
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email.trim())) {
      nextErrors.email = 'Please enter a valid email address.';
    }
    if (!form.date || form.date < getTodayISO()) {
      nextErrors.date = 'Please select today or a future date.';
    }
    const guestCount = Number(form.guests);
    if (!Number.isInteger(guestCount) || guestCount < 1 || guestCount > 30) {
      nextErrors.guests = 'Guests must be between 1 and 30.';
    }
    return nextErrors;
  };

  const handleChange = (e) => {
    const { name, value } = e.target;
    setForm((prev) => ({ ...prev, [name]: value }));
    if (errors[name]) {
      setErrors((prev) => ({ ...prev, [name]: '' }));
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (submitInFlightRef.current || isSubmitting) return;
    setSubmitError('');
    const validationErrors = validate();
    if (Object.keys(validationErrors).length > 0) {
      setErrors(validationErrors);
      return;
    }

    submitInFlightRef.current = true;
    try {
      setIsSubmitting(true);
      const response = await axios.post(
        `${url}/api/reservations`,
        {
          name: form.name.trim(),
          phone: form.phone.trim(),
          email: form.email.trim(),
          date: form.date,
          time: form.time,
          guests: Number(form.guests),
          specialRequests: form.specialRequests.trim(),
        },
        token ? { headers: { Authorization: `Bearer ${token}`, token } } : undefined
      );

      if (response.data?.success) {
        setSubmittedRef(response.data.data?._id || 'RECEIVED');
        toast.success('Reservation inquiry received! Our host team will contact you shortly.');
        setForm({
          name: '',
          phone: '',
          email: '',
          date: getTodayISO(),
          time: '07:00 PM',
          guests: '2',
          specialRequests: '',
        });
      } else {
        const msg = response.data?.message || 'Unable to submit inquiry. Please try again.';
        setSubmitError(msg);
        toast.error(msg);
      }
    } catch (error) {
      const msg =
        error.response?.data?.message ||
        'Unable to submit inquiry right now. Please call us directly.';
      setSubmitError(msg);
      toast.error(msg);
    } finally {
      submitInFlightRef.current = false;
      setIsSubmitting(false);
    }
  };

  if (submittedRef) {
    return (
      <div className="reservation-success" role="status">
        <CheckCircle2 size={36} className="reservation-success__icon" />
        <h3>Inquiry Received — Pending Confirmation</h3>
        <p>
          Thank you for reaching out to <strong>{RESORT_INFO.restaurantName}</strong>.
          Your dining request has been recorded (Reference: <code>{String(submittedRef).slice(-8).toUpperCase()}</code>).
          Please note that a reservation is confirmed only once our hospitality desk calls or emails you.
        </p>
        <HeritageButton variant="secondary" size="sm" onClick={() => setSubmittedRef(null)}>
          Submit Another Inquiry
        </HeritageButton>
      </div>
    );
  }

  return (
    <form className="reservation-form" onSubmit={handleSubmit} noValidate>
      {submitError && (
        <div className="stay-form-error" role="alert">
          {submitError}
        </div>
      )}
      <div className="reservation-form__grid">
        <div className="reservation-field">
          <label htmlFor="res-name">Full Name *</label>
          <input
            id="res-name"
            name="name"
            type="text"
            value={form.name}
            onChange={handleChange}
            placeholder="e.g. Aarav Sharma"
            required
          />
          {errors.name && <span className="field-error">{errors.name}</span>}
        </div>

        <div className="reservation-field">
          <label htmlFor="res-phone">Phone Number *</label>
          <input
            id="res-phone"
            name="phone"
            type="tel"
            value={form.phone}
            onChange={handleChange}
            placeholder="+91 98765 43210"
            required
          />
          {errors.phone && <span className="field-error">{errors.phone}</span>}
        </div>

        <div className="reservation-field">
          <label htmlFor="res-email">Email Address *</label>
          <input
            id="res-email"
            name="email"
            type="email"
            value={form.email}
            onChange={handleChange}
            placeholder="guest@example.com"
            required
          />
          {errors.email && <span className="field-error">{errors.email}</span>}
        </div>

        <div className="reservation-field">
          <label htmlFor="res-date">
            <Calendar size={14} /> Preferred Date *
          </label>
          <input
            id="res-date"
            name="date"
            type="date"
            min={getTodayISO()}
            value={form.date}
            onChange={handleChange}
            required
          />
          {errors.date && <span className="field-error">{errors.date}</span>}
        </div>

        <div className="reservation-field">
          <label htmlFor="res-time">
            <Clock size={14} /> Preferred Time *
          </label>
          <select id="res-time" name="time" value={form.time} onChange={handleChange}>
            {TIME_SLOTS.map((slot) => (
              <option key={slot} value={slot}>
                {slot}
              </option>
            ))}
          </select>
        </div>

        <div className="reservation-field">
          <label htmlFor="res-guests">
            <Users size={14} /> Number of Guests *
          </label>
          <input
            id="res-guests"
            name="guests"
            type="number"
            min="1"
            max="30"
            value={form.guests}
            onChange={handleChange}
            required
          />
          {errors.guests && <span className="field-error">{errors.guests}</span>}
        </div>
      </div>

      <div className="reservation-field">
        <label htmlFor="res-requests">Special Requests (Optional)</label>
        <textarea
          id="res-requests"
          name="specialRequests"
          rows={3}
          maxLength={400}
          value={form.specialRequests}
          onChange={handleChange}
          placeholder="Seating preference, celebration note, or dietary requests..."
        />
      </div>

      <div className="reservation-form__footer">
        <p className="reservation-form__note">
          Table inquiries are subject to availability and will be confirmed directly by our restaurant team.
        </p>
        <HeritageButton type="submit" variant="primary" size="md" disabled={isSubmitting}>
          {isSubmitting ? 'Sending Inquiry...' : 'Request Table Inquiry'}
        </HeritageButton>
      </div>
    </form>
  );
};

export default BookingInquiryForm;
