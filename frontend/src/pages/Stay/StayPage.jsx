import React, { useContext, useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import axios from 'axios';
import { Check, CheckCircle2, Mail, Phone } from 'lucide-react';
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

const defaultDate = (daysAhead) => new Date(Date.now() + daysAhead * 86400000).toISOString().split('T')[0];

const computeSelectedNights = (checkIn, checkOut) => {
  if (!checkIn || !checkOut || checkOut <= checkIn) return 0;
  const diffMs = new Date(`${checkOut}T00:00:00Z`).getTime() - new Date(`${checkIn}T00:00:00Z`).getTime();
  return Math.max(0, Math.round(diffMs / 86400000));
};

const StayPage = ({ openLogin }) => {
  const { url, token, userProfile } = useContext(StoreContext);
  const [bookingForm, setBookingForm] = useState({
    customerName: '',
    email: '',
    phone: '',
    roomCategory: RESORT_INFO.rooms[0].name,
    numberOfRooms: '1',
    checkIn: defaultDate(1),
    checkOut: defaultDate(2),
    adults: '2',
    children: '0',
    paymentMethod: 'PAY_AT_RESORT',
    specialRequests: '',
  });
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState('');
  const [submittedBooking, setSubmittedBooking] = useState(null);
  const submitInFlightRef = useRef(false);
  const todayIso = defaultDate(0);
  const selectedNights = computeSelectedNights(bookingForm.checkIn, bookingForm.checkOut);

  useEffect(() => {
    if (!userProfile) return;
    setBookingForm((prev) => ({
      ...prev,
      customerName: prev.customerName || userProfile.name || '',
      email: prev.email || userProfile.email || '',
      phone: prev.phone || userProfile.phone || '',
    }));
  }, [userProfile]);

  const handleBookingSubmit = async (e) => {
    e.preventDefault();
    if (submitInFlightRef.current || submitting) return;

    setFormError('');
    if (!bookingForm.customerName.trim() || bookingForm.customerName.trim().length < 2) {
      setFormError('Please enter your full name (at least 2 characters).');
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(bookingForm.email.trim())) {
      setFormError('Please enter a valid email address.');
      return;
    }
    const cleanPhone = bookingForm.phone.replace(/[\s\-()]/g, '');
    if (!/^\+?[0-9]{10,18}$/.test(cleanPhone)) {
      setFormError('Please enter a valid phone number (10–18 digits).');
      return;
    }
    if (!bookingForm.checkIn || bookingForm.checkIn < todayIso) {
      setFormError('Check-in date must be today or a future date.');
      return;
    }
    if (!bookingForm.checkOut || bookingForm.checkOut <= bookingForm.checkIn) {
      setFormError('Check-out date must be after the check-in date.');
      return;
    }
    if (selectedNights > 90) {
      setFormError('Stays cannot exceed 90 nights per enquiry.');
      return;
    }

    if (!token) {
      toast.info('Please verify your email via OTP to submit your booking request.');
      if (typeof openLogin === 'function') openLogin('otp');
      return;
    }

    submitInFlightRef.current = true;
    try {
      setSubmitting(true);
      const idempotencyKey = `rb-${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;
      const res = await axios.post(
        `${url}/api/room-bookings`,
        {
          customerName: bookingForm.customerName.trim(),
          email: bookingForm.email.trim(),
          phone: bookingForm.phone.trim(),
          roomCategory: bookingForm.roomCategory,
          numberOfRooms: Number(bookingForm.numberOfRooms),
          checkIn: bookingForm.checkIn,
          checkOut: bookingForm.checkOut,
          adults: Number(bookingForm.adults),
          children: Number(bookingForm.children),
          paymentMethod: bookingForm.paymentMethod,
          specialRequests: bookingForm.specialRequests.trim(),
          idempotencyKey,
        },
        { headers: { Authorization: `Bearer ${token}`, token } }
      );
      if (res.data?.success && res.data.data) {
        setSubmittedBooking(res.data.data);
        toast.success(`Booking request received! Reference: ${res.data.data.bookingReference}`);
      } else {
        const msg = res.data?.message || 'Unable to submit booking request.';
        setFormError(msg);
        toast.error(msg);
      }
    } catch (error) {
      const msg = error.response?.data?.message || 'Unable to submit room booking request right now.';
      setFormError(msg);
      toast.error(msg);
    } finally {
      submitInFlightRef.current = false;
      setSubmitting(false);
    }
  };

  return (
    <div className="stay-page">
      <PageHero
        image="/assets/rooms/suite-room.jpg"
        imageAlt="Suite Room at THE UTOPIA RESORT"
        eyebrow="Accommodations · Booking Request Workflow"
        title="Five Heritage Sanctuaries of Rest"
        subtitle="Explore our five room categories, facilities, and submit a room booking request. All submissions are recorded as Pending Confirmation until verified by resort management."
        orientation="landscape"
      >
        <HeritageButton variant="gold" size="md" href="#stay-inquiry">
          Request Room Booking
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
                    href="#stay-inquiry"
                    onClick={() => setBookingForm((p) => ({ ...p, roomCategory: room.name }))}
                  >
                    Request {room.name}
                  </HeritageButton>
                  <HeritageButton variant="secondary" size="md" to="/contact">
                    <Phone size={15} /> Front Desk Contact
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
              eyebrow="Room Booking Request"
              title="Submit a Room Booking Request"
              subtitle="Sign in with Email OTP to track your booking reference and live status updates. Live inventory and final tariffs are confirmed by resort management before confirmation."
            />

            {submittedBooking ? (
              <div className="reservation-success" role="status">
                <CheckCircle2 size={34} className="reservation-success__icon" />
                <h3>Booking Request Received — Pending Confirmation</h3>
                <p>
                  Reference: <strong>{submittedBooking.bookingReference}</strong>
                </p>
                <p>
                  {submittedBooking.roomCategory} · {submittedBooking.numberOfRooms} room(s) ·{' '}
                  {submittedBooking.checkIn} to {submittedBooking.checkOut} ({submittedBooking.nights} night(s))
                </p>
                <p>
                  Status: <strong>{submittedBooking.bookingStatus}</strong> · Payment:{' '}
                  <strong>{submittedBooking.paymentStatus}</strong>
                </p>
                <div style={{ display: 'flex', gap: '0.75rem', justifyContent: 'center', flexWrap: 'wrap' }}>
                  <HeritageButton variant="primary" size="sm" to="/profile">
                    Track in My Profile
                  </HeritageButton>
                  <HeritageButton variant="secondary" size="sm" onClick={() => setSubmittedBooking(null)}>
                    Submit Another Request
                  </HeritageButton>
                </div>
              </div>
            ) : (
              <form className="reservation-form" onSubmit={handleBookingSubmit} noValidate>
                {formError && (
                  <div className="stay-form-error" role="alert">
                    {formError}
                  </div>
                )}
                {!token && (
                  <div
                    role="note"
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      gap: '1rem',
                      flexWrap: 'wrap',
                      padding: '0.9rem 1rem',
                      borderRadius: '8px',
                      border: '1px solid rgba(198,167,123,0.55)',
                      background: 'rgba(198,167,123,0.1)',
                      marginBottom: '1rem',
                      fontSize: '0.9rem',
                    }}
                  >
                    <span>
                      Verify your email via OTP to link this booking request to your guest profile.
                    </span>
                    <HeritageButton
                      type="button"
                      variant="secondary"
                      size="sm"
                      onClick={() => openLogin && openLogin('otp')}
                    >
                      <Mail size={15} /> Sign In with Email OTP
                    </HeritageButton>
                  </div>
                )}

                <div className="reservation-form__grid">
                  <div className="reservation-field">
                    <label htmlFor="rb-name">Guest Full Name *</label>
                    <input
                      id="rb-name"
                      type="text"
                      value={bookingForm.customerName}
                      onChange={(e) => setBookingForm((p) => ({ ...p, customerName: e.target.value }))}
                      required
                    />
                  </div>
                  <div className="reservation-field">
                    <label htmlFor="rb-phone">Phone *</label>
                    <input
                      id="rb-phone"
                      type="tel"
                      value={bookingForm.phone}
                      onChange={(e) => setBookingForm((p) => ({ ...p, phone: e.target.value }))}
                      placeholder="+91 98765 43210"
                      required
                    />
                  </div>
                  <div className="reservation-field">
                    <label htmlFor="rb-email">Email *</label>
                    <input
                      id="rb-email"
                      type="email"
                      value={bookingForm.email}
                      onChange={(e) => setBookingForm((p) => ({ ...p, email: e.target.value }))}
                      required
                    />
                  </div>
                  <div className="reservation-field">
                    <label htmlFor="rb-room">Room Category *</label>
                    <select
                      id="rb-room"
                      value={bookingForm.roomCategory}
                      onChange={(e) => setBookingForm((p) => ({ ...p, roomCategory: e.target.value }))}
                    >
                      {RESORT_INFO.rooms.map((r) => (
                        <option key={r.id} value={r.name}>
                          {r.name}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="reservation-field">
                    <label htmlFor="rb-in">Check-In *</label>
                    <input
                      id="rb-in"
                      type="date"
                      min={todayIso}
                      value={bookingForm.checkIn}
                      onChange={(e) => {
                        setFormError('');
                        setBookingForm((p) => ({ ...p, checkIn: e.target.value }));
                      }}
                      required
                    />
                  </div>
                  <div className="reservation-field">
                    <label htmlFor="rb-out">
                      Check-Out *{selectedNights > 0 ? ` (${selectedNights} night${selectedNights === 1 ? '' : 's'})` : ''}
                    </label>
                    <input
                      id="rb-out"
                      type="date"
                      min={bookingForm.checkIn || todayIso}
                      value={bookingForm.checkOut}
                      onChange={(e) => {
                        setFormError('');
                        setBookingForm((p) => ({ ...p, checkOut: e.target.value }));
                      }}
                      required
                    />
                  </div>
                  <div className="reservation-field">
                    <label htmlFor="rb-rooms">Number of Rooms *</label>
                    <input
                      id="rb-rooms"
                      type="number"
                      min={1}
                      max={20}
                      value={bookingForm.numberOfRooms}
                      onChange={(e) => setBookingForm((p) => ({ ...p, numberOfRooms: e.target.value }))}
                      required
                    />
                  </div>
                  <div className="reservation-field">
                    <label htmlFor="rb-adults">Adults *</label>
                    <input
                      id="rb-adults"
                      type="number"
                      min={1}
                      max={40}
                      value={bookingForm.adults}
                      onChange={(e) => setBookingForm((p) => ({ ...p, adults: e.target.value }))}
                      required
                    />
                  </div>
                  <div className="reservation-field">
                    <label htmlFor="rb-children">Children</label>
                    <input
                      id="rb-children"
                      type="number"
                      min={0}
                      max={40}
                      value={bookingForm.children}
                      onChange={(e) => setBookingForm((p) => ({ ...p, children: e.target.value }))}
                    />
                  </div>
                  <div className="reservation-field">
                    <label htmlFor="rb-pay">Payment Preference</label>
                    <select
                      id="rb-pay"
                      value={bookingForm.paymentMethod}
                      onChange={(e) => setBookingForm((p) => ({ ...p, paymentMethod: e.target.value }))}
                    >
                      <option value="PAY_AT_RESORT">Pay at Resort (Upon Confirmation)</option>
                      <option value="UPI_QR">UPI QR (Verified by Resort Desk)</option>
                    </select>
                  </div>
                </div>
                <div className="reservation-field">
                  <label htmlFor="rb-notes">Special Requests (Optional)</label>
                  <textarea
                    id="rb-notes"
                    rows={3}
                    value={bookingForm.specialRequests}
                    onChange={(e) => setBookingForm((p) => ({ ...p, specialRequests: e.target.value }))}
                    placeholder="Airport transfer, extra bed, early check-in request, or group needs..."
                  />
                </div>
                <div className="reservation-form__footer">
                  <p className="reservation-form__note">
                    Note: Submissions create a <strong>Pending Confirmation</strong> booking request. No
                    real room reservation is finalized or charged until confirmed by our reservations desk.
                    Already submitted? <Link to="/profile">Track in My Profile</Link>.
                  </p>
                  <HeritageButton type="submit" variant="primary" size="md" disabled={submitting}>
                    {submitting
                      ? 'Submitting Request...'
                      : token
                        ? 'Submit Booking Request'
                        : 'Verify Email & Submit Request'}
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
