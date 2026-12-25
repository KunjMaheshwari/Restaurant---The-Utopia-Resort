import React, { useCallback, useContext, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import axios from 'axios';
import { BedDouble, CalendarDays, LogOut, ShoppingBag, Sparkles, UserCircle, UtensilsCrossed } from 'lucide-react';
import { toast } from 'react-toastify';
import { StoreContext } from '../../Context/StoreContext';
import HeritageButton from '../../components/ui/HeritageButton';
import HeritageCard from '../../components/ui/HeritageCard';
import { EmptyState, LoadingState } from '../../components/ui/StateViews';
import './ProfilePage.css';

const ProfilePage = () => {
  const { url, token, logout } = useContext(StoreContext);
  const [profile, setProfile] = useState(null);
  const [history, setHistory] = useState({
    orders: [],
    reservations: [],
    roomBookings: [],
    stayInquiries: [],
    eventInquiries: [],
  });
  const [loading, setLoading] = useState(Boolean(token));
  const [cancellingId, setCancellingId] = useState(null);
  const [cancellingBookingId, setCancellingBookingId] = useState(null);
  const navigate = useNavigate();

  const loadAccountData = useCallback(async () => {
    if (!token) return;
    try {
      setLoading(true);
      const headers = { Authorization: `Bearer ${token}`, token };
      const [meRes, histRes] = await Promise.all([
        axios.get(`${url}/api/user/profile`, { headers }),
        axios.get(`${url}/api/user/history`, { headers }).catch(() => ({ data: { success: false } })),
      ]);
      if (meRes.data?.success) setProfile(meRes.data.profile || meRes.data.user);
      if (histRes.data?.success && histRes.data.data) {
        setHistory({
          orders: histRes.data.data.orders || [],
          reservations: histRes.data.data.reservations || [],
          roomBookings: histRes.data.data.roomBookings || [],
          stayInquiries: histRes.data.data.stayInquiries || [],
          eventInquiries: histRes.data.data.eventInquiries || [],
        });
      }
    } catch {
      // Handled by empty state
    } finally {
      setLoading(false);
    }
  }, [url, token]);

  useEffect(() => {
    loadAccountData();
  }, [loadAccountData]);

  const handleCancelRoomBooking = async (id) => {
    setCancellingBookingId(id);
    try {
      const res = await axios.post(
        `${url}/api/room-bookings/${id}/cancel`,
        { reason: 'Cancelled by guest from profile' },
        { headers: { Authorization: `Bearer ${token}`, token } }
      );
      if (res.data?.success) {
        toast.success('Room booking cancelled.');
        await loadAccountData();
      } else {
        toast.error(res.data?.message || 'Unable to cancel room booking.');
      }
    } catch (err) {
      toast.error(err.response?.data?.message || 'Unable to cancel room booking.');
    } finally {
      setCancellingBookingId(null);
    }
  };

  const handleCancelReservation = async (id) => {
    setCancellingId(id);
    try {
      const res = await axios.patch(
        `${url}/api/reservations/${id}/cancel`,
        {},
        { headers: { Authorization: `Bearer ${token}`, token } }
      );
      if (res.data?.success) {
        toast.success('Reservation cancelled.');
        await loadAccountData();
      } else {
        toast.error(res.data?.message || 'Unable to cancel reservation.');
      }
    } catch (err) {
      toast.error(err.response?.data?.message || 'Unable to cancel reservation.');
    } finally {
      setCancellingId(null);
    }
  };

  return (
    <div className="heritage-section profile-page">
      <div className="heritage-container profile-container">
        {!token ? (
          <>
            <div className="cart-page__header" style={{ marginBottom: '0.5rem' }}>
              <div>
                <span className="cart-page__eyebrow">Guest Account</span>
                <h1>My Profile</h1>
              </div>
            </div>
            <EmptyState
              icon={UserCircle}
              title="Sign In to View Your Profile"
              description="Access your saved account details, order history, reservations, stay inquiries, and event inquiries."
              actionLabel="Return Home"
              actionTo="/"
            />
          </>
        ) : loading ? (
          <LoadingState count={2} label="Loading profile" />
        ) : (
          <>
            <HeritageCard framed className="profile-hero-card">
              <div>
                <span className="editorial-kicker">Guest Account</span>
                <h1>{profile?.name || 'Valued Guest'}</h1>
              </div>
              <div className="profile-email-row">
                <span>{profile?.email}</span>
                <span
                  className={`profile-verify-pill ${
                    profile?.emailVerified ? 'profile-verify-pill--ok' : 'profile-verify-pill--warn'
                  }`}
                >
                  {profile?.emailVerified ? 'Email Verified' : 'Email Unverified'}
                </span>
              </div>
              <div className="profile-meta-row">
                {profile?.phone && (
                  <span>
                    Phone: <strong>{profile.phone}</strong>
                  </span>
                )}
                <span>
                  Status: <strong>{profile?.status || (profile?.isActive === false ? 'suspended' : 'active')}</strong>
                </span>
                {profile?.createdAt && (
                  <span>
                    Member since: <strong>{new Date(profile.createdAt).toLocaleDateString('en-IN')}</strong>
                  </span>
                )}
              </div>
              <div className="profile-actions">
                <HeritageButton variant="primary" size="md" to="/myorders">
                  <UtensilsCrossed size={16} /> My Orders
                </HeritageButton>
                <HeritageButton variant="secondary" size="md" to="/cart">
                  <ShoppingBag size={16} /> View Cart
                </HeritageButton>
                <HeritageButton
                  variant="ghost"
                  size="md"
                  onClick={() => {
                    logout();
                    navigate('/');
                  }}
                >
                  <LogOut size={16} /> Sign Out
                </HeritageButton>
              </div>
            </HeritageCard>

            <HeritageCard className="profile-section-card">
              <div className="profile-section-head">
                <div className="profile-section-title">
                  <UtensilsCrossed size={18} />
                  <h2>My Recent Orders &amp; Payments ({history.orders.length})</h2>
                </div>
                {history.orders.length > 0 && (
                  <HeritageButton variant="ghost" size="sm" to="/myorders">
                    Manage All Orders
                  </HeritageButton>
                )}
              </div>
              {history.orders.length === 0 ? (
                <p className="profile-empty">No dining orders yet.</p>
              ) : (
                <div className="profile-records">
                  {history.orders.slice(0, 5).map((o) => {
                    const isUpi = o.paymentMethod === 'UPI_QR';
                    const payStatusLabel = isUpi
                      ? o.paymentStatus === 'verified'
                        ? 'UPI Verified'
                        : o.paymentStatus === 'submitted'
                          ? 'UPI Submitted · Pending Verification'
                          : o.paymentStatus === 'rejected'
                            ? 'UPI Payment Rejected'
                            : 'UPI Pending UTR'
                      : o.paymentStatus === 'paid'
                        ? 'COD Paid'
                        : 'Cash on Delivery (Pending)';

                    return (
                      <div key={o._id} className="profile-record">
                        <div className="profile-record__top">
                          <strong>
                            Order #{String(o._id).slice(-6).toUpperCase()} · ₹{Number(o.amount || 0).toFixed(2)}
                          </strong>
                          <span className="profile-record__status">{o.status}</span>
                        </div>
                        <div className="profile-record__sub">
                          Payment: <strong>{isUpi ? 'UPI QR' : 'COD'}</strong> · Status: <strong>{payStatusLabel}</strong>
                        </div>
                        {isUpi && o.upiTransactionReference && (
                          <div className="profile-record__sub">
                            Submitted UTR: <code>{o.upiTransactionReference}</code>
                          </div>
                        )}
                        {isUpi && o.paymentStatus === 'rejected' && o.paymentRejectionReason && (
                          <div className="profile-record__reject">
                            Rejection reason: {o.paymentRejectionReason} — visit <strong>My Orders</strong> to resubmit a corrected UTR.
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </HeritageCard>

            <HeritageCard className="profile-section-card">
              <div className="profile-section-title">
                <CalendarDays size={18} />
                <h2>My Table Reservations ({history.reservations.length})</h2>
              </div>
              {history.reservations.length === 0 ? (
                <p className="profile-empty">No table reservations yet.</p>
              ) : (
                <div className="profile-records">
                  {history.reservations.map((r) => (
                    <div key={r._id} className="profile-record profile-record--split">
                      <div>
                        <strong>
                          {r.date} · {r.time}
                        </strong>
                        <div className="profile-record__sub">
                          {r.guests} guest(s) · Status: <strong>{r.status}</strong>
                        </div>
                      </div>
                      {['pending', 'confirmed'].includes(r.status) && (
                        <HeritageButton
                          variant="ghost"
                          size="sm"
                          disabled={cancellingId === r._id}
                          onClick={() => handleCancelReservation(r._id)}
                        >
                          {cancellingId === r._id ? 'Cancelling...' : 'Cancel Reservation'}
                        </HeritageButton>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </HeritageCard>

            <HeritageCard className="profile-section-card">
              <div className="profile-section-head">
                <div className="profile-section-title">
                  <BedDouble size={18} />
                  <h2>My Room Bookings ({history.roomBookings.length})</h2>
                </div>
                <HeritageButton variant="ghost" size="sm" to="/stay#stay-inquiry">
                  New Booking Request
                </HeritageButton>
              </div>
              {history.roomBookings.length === 0 ? (
                <p className="profile-empty">No room booking requests yet.</p>
              ) : (
                <div className="profile-records">
                  {history.roomBookings.map((rb) => (
                    <div key={rb._id} className="profile-record profile-record--split">
                      <div>
                        <strong>
                          {rb.bookingReference} · {rb.roomCategory}
                        </strong>
                        <div className="profile-record__sub">
                          {rb.checkIn} → {rb.checkOut} ({rb.nights} night(s), {rb.numberOfRooms} room(s), {rb.adults} adult(s), {rb.children || 0} child(ren))
                        </div>
                        <div className="profile-record__sub">
                          Status: <strong>{rb.bookingStatus}</strong> · Payment: <strong>{rb.paymentStatus}</strong>
                          {rb.isSamplePricing ? ' · Tariff pending resort confirmation' : ` · Total: ₹${Number(rb.totalAmount || 0).toFixed(2)}`}
                        </div>
                      </div>
                      {['Pending', 'Confirmed'].includes(rb.bookingStatus) && (
                        <HeritageButton
                          variant="ghost"
                          size="sm"
                          disabled={cancellingBookingId === rb._id}
                          onClick={() => handleCancelRoomBooking(rb._id)}
                        >
                          {cancellingBookingId === rb._id ? 'Cancelling...' : 'Cancel Booking'}
                        </HeritageButton>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </HeritageCard>

            <HeritageCard className="profile-section-card">
              <div className="profile-section-title">
                <BedDouble size={18} />
                <h2>My Stay Inquiries ({history.stayInquiries.length})</h2>
              </div>
              {history.stayInquiries.length === 0 ? (
                <p className="profile-empty">No stay inquiries yet.</p>
              ) : (
                <div className="profile-records">
                  {history.stayInquiries.map((s) => (
                    <div key={s._id} className="profile-record">
                      <div>
                        <strong>{s.roomCategory}</strong> ({s.checkIn} → {s.checkOut})
                      </div>
                      <div className="profile-record__sub">
                        Status: <strong>{s.status}</strong> · Inquiry only (confirmed via resort front desk)
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </HeritageCard>

            <HeritageCard className="profile-section-card">
              <div className="profile-section-title">
                <Sparkles size={18} />
                <h2>My Wedding &amp; Event Inquiries ({history.eventInquiries.length})</h2>
              </div>
              {history.eventInquiries.length === 0 ? (
                <p className="profile-empty">No wedding or event inquiries yet.</p>
              ) : (
                <div className="profile-records">
                  {history.eventInquiries.map((ev) => (
                    <div key={ev._id} className="profile-record">
                      <div>
                        <strong>{ev.eventType}</strong> ({ev.eventDate} · {ev.guestCount} guests)
                      </div>
                      <div className="profile-record__sub">
                        Status: <strong>{ev.status}</strong>
                        {ev.budgetRange ? ` · Budget: ${ev.budgetRange}` : ''}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </HeritageCard>
          </>
        )}
      </div>
    </div>
  );
};

export default ProfilePage;
