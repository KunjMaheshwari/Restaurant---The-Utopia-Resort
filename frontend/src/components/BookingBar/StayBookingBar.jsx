import React, { useState } from 'react';
import { Calendar, ExternalLink, Users } from 'lucide-react';
import { RESORT_INFO } from '../../config/resortInfo';
import HeritageButton from '../ui/HeritageButton';
import './StayBookingBar.css';

const addDaysISO = (days) => {
  const d = new Date();
  d.setDate(d.getDate() + days);
  return d.toISOString().split('T')[0];
};

const formatResAvenueDate = (isoDate) => {
  if (!isoDate) return '';
  const [y, m, d] = isoDate.split('-');
  return `${d}/${m}/${y}`;
};

const StayBookingBar = () => {
  const [checkIn, setCheckIn] = useState(addDaysISO(1));
  const [checkOut, setCheckOut] = useState(addDaysISO(2));
  const [adults, setAdults] = useState('2');
  const [children, setChildren] = useState('0');

  return (
    <section className="stay-booking-strip" aria-label="Book your stay via ResAvenue">
      <div className="heritage-container">
        <form
          className="stay-booking-bar"
          action={RESORT_INFO.booking.resAvenueFormAction}
          method="post"
          target="_blank"
          rel="noopener noreferrer"
        >
          <input type="hidden" name="regCode" value={RESORT_INFO.booking.regCode} />
          <input type="hidden" name="curr" value="INR" />
          <input type="hidden" name="arr_date" value={formatResAvenueDate(checkIn)} />
          <input type="hidden" name="dep_date" value={formatResAvenueDate(checkOut)} />
          <input type="hidden" name="arrDate" value={formatResAvenueDate(checkIn)} />
          <input type="hidden" name="depDate" value={formatResAvenueDate(checkOut)} />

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
              name="adult_1"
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
              name="child_1"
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
              Book Your Stay <ExternalLink size={15} />
            </HeritageButton>
            <span className="stay-booking-caption">
              Opens official ResAvenue booking engine
            </span>
          </div>
        </form>
      </div>
    </section>
  );
};

export default StayBookingBar;
