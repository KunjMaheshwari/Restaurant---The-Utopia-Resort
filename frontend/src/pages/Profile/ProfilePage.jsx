import React, { useContext, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import axios from 'axios';
import { LogOut, ShoppingBag, UserCircle, UtensilsCrossed } from 'lucide-react';
import { StoreContext } from '../../Context/StoreContext';
import HeritageButton from '../../components/ui/HeritageButton';
import HeritageCard from '../../components/ui/HeritageCard';
import { EmptyState, LoadingState } from '../../components/ui/StateViews';

const ProfilePage = () => {
  const { url, token, logout } = useContext(StoreContext);
  const [profile, setProfile] = useState(null);
  const [loading, setLoading] = useState(Boolean(token));
  const navigate = useNavigate();

  useEffect(() => {
    if (!token) return;
    let active = true;
    const load = async () => {
      try {
        setLoading(true);
        const res = await axios.get(`${url}/api/user/me`, {
          headers: { Authorization: `Bearer ${token}`, token },
        });
        if (active && res.data?.success) setProfile(res.data.user);
      } catch {
        // Handled by empty state
      } finally {
        if (active) setLoading(false);
      }
    };
    load();
    return () => {
      active = false;
    };
  }, [url, token]);

  return (
    <div className="heritage-section" style={{ paddingTop: 'calc(var(--nav-height) + 3rem)' }}>
      <div className="heritage-container" style={{ maxWidth: '720px' }}>
        {!token ? (
          <EmptyState
            icon={UserCircle}
            title="Sign In to View Your Profile"
            description="Access your saved account details, order history, and quick reorders."
            actionLabel="Return Home"
            actionTo="/"
          />
        ) : loading ? (
          <LoadingState count={2} label="Loading profile" />
        ) : (
          <HeritageCard framed style={{ padding: '2.25rem', display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
            <span className="editorial-kicker">Guest Account</span>
            <h1 style={{ fontSize: '2.3rem' }}>{profile?.name || 'Valued Guest'}</h1>
            <p style={{ color: 'var(--text-muted)' }}>{profile?.email}</p>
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
        )}
      </div>
    </div>
  );
};

export default ProfilePage;
