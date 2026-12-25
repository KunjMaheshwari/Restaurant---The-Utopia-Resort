import React, { useState } from 'react';
import { ShieldCheck } from 'lucide-react';
import { toast } from 'react-toastify';
import { assets } from '../../assets/assets';
import ThemeToggle from '../../components/ThemeToggle/ThemeToggle';
import { useAdminAuth } from '../../context/AdminAuthContext';
import './AdminLogin.css';

const AdminLogin = () => {
  const { login } = useAdminAuth();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (isSubmitting) return;
    try {
      setIsSubmitting(true);
      const result = await login(email, password);
      if (result.success) {
        toast.success('Signed in to Utopia Resort Admin Console.');
      } else {
        toast.error(result.message || 'Invalid credentials.');
      }
    } catch (error) {
      toast.error(error.response?.data?.message || 'Administrator authentication failed.');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="admin-login-page">
      <div className="admin-login-topbar">
        <ThemeToggle />
      </div>
      <form className="admin-login-card" onSubmit={handleSubmit}>
        <div className="admin-login-header">
          <img src={assets.logo} alt="The Utopia Resort" className="admin-login-logo" />
          <span className="admin-login-eyebrow">
            <ShieldCheck size={14} /> Restricted Management Portal
          </span>
          <h1>Utopia Admin Console</h1>
          <p>Sign in with your administrator credentials to manage menu, orders, and reservations.</p>
        </div>

        <div className="admin-login-field">
          <label htmlFor="admin-email">Administrator Username or Email</label>
          <input
            id="admin-email"
            type="text"
            autoComplete="username"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="Enter admin username or email"
            required
          />
        </div>

        <div className="admin-login-field">
          <label htmlFor="admin-password">Password</label>
          <input
            id="admin-password"
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="Enter password"
            required
          />
        </div>

        <button type="submit" className="admin-btn admin-btn--primary admin-login-submit" disabled={isSubmitting}>
          {isSubmitting ? 'Authenticating...' : 'Sign In to Dashboard'}
        </button>
      </form>
    </div>
  );
};

export default AdminLogin;
