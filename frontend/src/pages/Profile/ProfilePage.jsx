import React, { useCallback, useContext, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import axios from 'axios';
import { BedDouble, CalendarDays, LogOut, ShoppingBag, UserCircle, UtensilsCrossed } from 'lucide-react';
import { toast } from 'react-toastify';
import { StoreContext } from '../../Context/StoreContext';
import HeritageButton from '../../components/ui/HeritageButton';
import HeritageCard from '../../components/ui/HeritageCard';
import { EmptyState, LoadingState } from '../../components/ui/StateViews';

const ProfilePage = () => {
  const { url, token, logout } = useContext(StoreContext);
  const [profile, setProfile] = useState(null);
  const [history, setHistory] = useState({ orders: [], reservations: [], stayInquiries: [] });
  const [loading, setLoading] = useState(Boolean(token));
  const [cancellingId, setCancellingId] = useState(null);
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
          stayInquiries: histRes.data.data.stayInquiries || [],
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
    <div className="heritage-section" style={{ paddingTop: 'calc(var(--nav-height) + 3rem)' }}>
      <div className="heritage-container" style={{ maxWidth: '820px', display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
        {!token ? (
          <EmptyState
            icon={UserCircle}
            title="Sign In to View Your Profile"
            description="Access your saved account details, order history, reservations, and stay inquiries."
            actionLabel="Return Home"
            actionTo="/"
          />
        ) : loading ? (
          <LoadingState count={2} label="Loading profile" />
        ) : (
          <>
            <HeritageCard framed style={{ padding: '2.25rem', display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
              <span className="editorial-kicker">Guest Account</span>
              <h1 style={{ fontSize: '2.3rem' }}>{profile?.name || 'Valued Guest'}</h1>
              <p style={{ color: 'var(--text-muted)', margin: 0 }}>
                {profile?.email}{' '}
                <span
                  style={{
                    display: 'inline-block',
                    marginLeft: '0.5rem',
                    padding: '0.15rem 0.55rem',
                    borderRadius: '999px',
                    fontSize: '0.75rem',
                    fontWeight: 700,
                    background: profile?.emailVerified ? '#ecfdf5' : '#fef3c7',
                    color: profile?.emailVerified ? '#065f46' : '#92400e',
                  }}
                >
                  {profile?.emailVerified ? 'Email Verified' : 'Email Unverified'}
                </span>
              </p>
              <div style={{ fontSize: '0.88rem', color: 'var(--text-muted)', display: 'flex', flexWrap: 'wrap', gap: '1rem' }}>
                {profile?.phone && <span>Phone: <strong>{profile.phone}</strong></span>}
                <span>Status: <strong>{profile?.status || (profile?.isActive === false ? 'suspended' : 'active')}</strong></span>
                {profile?.createdAt && (
                  <span>Member since: <strong>{new Date(profile.createdAt).toLocaleDateString('en-IN')}</strong></span>
                )}
              </div>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.85rem', marginTop: '0.5rem' }}>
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

            <HeritageCard style={{ padding: '1.75rem', display: 'flex', flexDirection: 'column', gap: '1rem' }}>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '0.5rem' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                  <UtensilsCrossed size={18} />
                  <h2 style={{ fontSize: '1.35rem', margin: 0 }}>My Recent Orders &amp; Payments ({history.orders.length})</h2>
                </div>
                {history.orders.length > 0 && (
                  <HeritageButton variant="ghost" size="sm" to="/myorders">
                    Manage All Orders
                  </HeritageButton>
                )}
              </div>
              {history.orders.length === 0 ? (
                <p style={{ color: 'var(--text-muted)', margin: 0 }}>No dining orders yet.</p>
              ) : (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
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
                      <div
                        key={o._id}
                        style={{
                          padding: '0.85rem 1rem',
                          border: '1px solid var(--border-subtle, rgba(198,167,123,0.35))',
                          borderRadius: '8px',
                          display: 'flex',
                          flexDirection: 'column',
                          gap: '0.3rem',
                        }}
                      >
                        <div style={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: '0.5rem' }}>
                          <strong>Order #{String(o._id).slice(-6).toUpperCase()} · ₹{Number(o.amount || 0).toFixed(2)}</strong>
                          <span style={{ fontSize: '0.85rem', fontWeight: 600 }}>{o.status}</span>
                        </div>
                        <div style={{ fontSize: '0.86rem', color: 'var(--text-muted)' }}>
                          Payment: <strong>{isUpi ? 'UPI QR' : 'COD'}</strong> · Status: <strong>{payStatusLabel}</strong>
                        </div>
                        {isUpi && o.upiTransactionReference && (
                          <div style={{ fontSize: '0.84rem', color: 'var(--text-muted)' }}>
                            Submitted UTR: <code style={{ fontWeight: 600 }}>{o.upiTransactionReference}</code>
                          </div>
                        )}
                        {isUpi && o.paymentStatus === 'rejected' && o.paymentRejectionReason && (
                          <div style={{ fontSize: '0.84rem', color: '#991b1b' }}>
                            Rejection reason: {o.paymentRejectionReason} — visit <strong>My Orders</strong> to resubmit a corrected UTR.
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </HeritageCard>

            <HeritageCard style={{ padding: '1.75rem', display: 'flex', flexDirection: 'column', gap: '1rem' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                <CalendarDays size={18} />
                <h2 style={{ fontSize: '1.35rem', margin: 0 }}>My Table Reservations ({history.reservations.length})</h2>
              </div>
              {history.reservations.length === 0 ? (
                <p style={{ color: 'var(--text-muted)', margin: 0 }}>No table reservations yet.</p>
              ) : (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
                  {history.reservations.map((r) => (
                    <div
                      key={r._id}
                      style={{
                        display: 'flex',
                        justifyContent: 'space-between',
                        alignItems: 'center',
                        flexWrap: 'wrap',
                        gap: '0.75rem',
                        padding: '0.85rem 1rem',
                        border: '1px solid var(--border-subtle, rgba(198,167,123,0.35))',
                        borderRadius: '8px',
                      }}
                    >
                      <div>
                        <strong>{r.date} · {r.time}</strong>
                        <div style={{ fontSize: '0.88rem', color: 'var(--text-muted)' }}>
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

            <HeritageCard style={{ padding: '1.75rem', display: 'flex', flexDirection: 'column', gap: '1rem' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                <BedDouble size={18} />
                <h2 style={{ fontSize: '1.35rem', margin: 0 }}>My Stay Inquiries ({history.stayInquiries.length})</h2>
              </div>
              {history.stayInquiries.length === 0 ? (
                <p style={{ color: 'var(--text-muted)', margin: 0 }}>No stay inquiries yet.</p>
              ) : (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
                  {history.stayInquiries.map((s) => (
                    <div
                      key={s._id}
                      style={{
                        padding: '0.85rem 1rem',
                        border: '1px solid var(--border-subtle, rgba(198,167,123,0.35))',
                        borderRadius: '8px',
                      }}
                    >
                      <strong>{s.roomCategory}</strong> ({s.checkIn} → {s.checkOut})
                      <div style={{ fontSize: '0.88rem', color: 'var(--text-muted)' }}>
                        Status: <strong>{s.status}</strong> · Inquiry only (confirmed via resort front desk)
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
