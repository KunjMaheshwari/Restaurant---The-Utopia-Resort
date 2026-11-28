import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowRight, Calendar, Users } from 'lucide-react';
import { RESORT_INFO } from '../../config/resortInfo';
import HeritageButton from '../ui/HeritageButton';
import './StayBookingBar.css';

const addDaysISO = (days) => {
  const d = new Date();
  d.setDate(d.getDate() + days);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
};

const StayBookingBar = () => {
  const navigate = useNavigate();
  const [checkIn, setCheckIn] = useState(addDaysISO(1));
  const [checkOut, setCheckOut] = useState(addDaysISO(2));
  const [adults, setAdults] = useState('2');
  const [children, setChildren] = useState('0');

  const handleDemoBooking = (e) => {
    e.preventDefault();
    const params = new URLSearchParams({ checkIn, checkOut, adults, children });
    navigate(`/stay?${params.toString()}#stay-inquiry`);
    setTimeout(() => {
      const el = document.getElementById('stay-inquiry');
      if (el) el.scrollIntoView({ behavior: 'smooth' });
    }, 120);
  };

  return (
    <section className="stay-booking-strip" aria-label="Sample stay inquiry bar">
      <div className="heritage-container">
        <form className="stay-booking-bar" onSubmit={handleDemoBooking}>
          <div className="stay-booking-field">
            <label htmlFor="stay-checkin">
              <Calendar size={14} /> Check-In
            </label>
            <input
              id="stay-checkin"
              type="date"
              min={addDaysISO(0)}
              value={checkIn}
              onChange={(e) => {
                setCheckIn(e.target.value);
                if (e.target.value >= checkOut) {
                  const nextDay = new Date(e.target.value);
                  nextDay.setDate(nextDay.getDate() + 1);
                  setCheckOut(nextDay.toISOString().split('T')[0]);
                }
              }}
              required
            />
          </div>

          <div className="stay-booking-field">
            <label htmlFor="stay-checkout">
              <Calendar size={14} /> Check-Out
            </label>
            <input
              id="stay-checkout"
              type="date"
              min={checkIn}
              value={checkOut}
              onChange={(e) => setCheckOut(e.target.value)}
              required
            />
          </div>

          <div className="stay-booking-field">
            <label htmlFor="stay-adults">
              <Users size={14} /> Adults
            </label>
            <select
              id="stay-adults"
              name="adults"
              value={adults}
              onChange={(e) => setAdults(e.target.value)}
            >
              {[1, 2, 3, 4, 5, 6].map((n) => (
                <option key={n} value={String(n)}>
                  {n} {n === 1 ? 'Adult' : 'Adults'}
                </option>
              ))}
            </select>
          </div>

          <div className="stay-booking-field">
            <label htmlFor="stay-children">Children</label>
            <select
              id="stay-children"
              name="children"
              value={children}
              onChange={(e) => setChildren(e.target.value)}
            >
              {[0, 1, 2, 3, 4].map((n) => (
                <option key={n} value={String(n)}>
                  {n} {n === 1 ? 'Child' : 'Children'}
                </option>
              ))}
            </select>
          </div>

          <div className="stay-booking-cta">
            <HeritageButton type="submit" variant="gold" size="md" fullWidth>
              {RESORT_INFO.booking.modeLabel} <ArrowRight size={15} />
            </HeritageButton>
            <span className="stay-booking-caption">
              {RESORT_INFO.booking.caption}
            </span>
          </div>
        </form>
      </div>
    </section>
  );
};

export default StayBookingBar;
