import React, { useEffect, useState } from 'react';
import { Mail, ShieldCheck } from 'lucide-react';
import { toast } from 'react-toastify';
import { assets } from '../../assets/assets';
import ThemeToggle from '../../components/ThemeToggle/ThemeToggle';
import { useAdminAuth } from '../../context/AdminAuthContext';
import './AdminLogin.css';

const OTP_LENGTH = 8;
const sanitizeOtp = (value) => String(value || '').replace(/\D/g, '').slice(0, OTP_LENGTH);

const AdminLogin = () => {
  const { login, requestAdminOtp, verifyAdminOtp, supabaseConfigured } = useAdminAuth();
  const [mode, setMode] = useState(supabaseConfigured ? 'otp' : 'password');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [otp, setOtp] = useState('');
  const [otpError, setOtpError] = useState('');
  const [otpStep, setOtpStep] = useState('request');
  const [cooldown, setCooldown] = useState(0);
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    if (cooldown <= 0) return undefined;
    const t = setInterval(() => setCooldown((prev) => (prev <= 1 ? 0 : prev - 1)), 1000);
    return () => clearInterval(t);
  }, [cooldown]);

  const handlePasswordSubmit = async (e) => {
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

  const handleRequestOtp = async (e) => {
    if (e) e.preventDefault();
    if (isSubmitting || cooldown > 0) return;
    try {
      setIsSubmitting(true);
      const res = await requestAdminOtp(email);
      if (res.success) {
        setOtpStep('verify');
        setOtp('');
        setCooldown(60);
        toast.success('Verification code sent to registered admin email.');
      } else {
        toast.error(res.message || 'Unable to send admin OTP.');
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleVerifyOtp = async (e) => {
    e.preventDefault();
    if (isSubmitting) return;
    const cleanOtp = sanitizeOtp(otp);
    if (!/^\d{8}$/.test(cleanOtp)) {
      setOtpError('Please enter the complete 8-digit verification code.');
      return;
    }
    setOtpError('');
    try {
      setIsSubmitting(true);
      const res = await verifyAdminOtp(email, cleanOtp);
      if (res.success) {
        toast.success('Admin email verified. Welcome to Utopia Admin Console.');
      } else {
        setOtpError(res.message || 'Administrator access denied.');
        toast.error(res.message || 'Administrator access denied.');
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="admin-login-page">
      <div className="admin-login-topbar">
        <ThemeToggle />
      </div>
      <div className="admin-login-card">
        <div className="admin-login-header">
          <img src={assets.logo} alt="The Utopia Resort" className="admin-login-logo" />
          <span className="admin-login-eyebrow">
            <ShieldCheck size={14} /> Restricted Management Portal
          </span>
          <h1>Utopia Admin Console</h1>
          <p>Sign in with your administrator credentials to manage menu, orders, and room bookings.</p>
        </div>

        {!supabaseConfigured && (
          <div style={{ display: 'flex', gap: '0.5rem', marginBottom: '1rem' }} role="tablist" aria-label="Admin sign in method">
            <button
              type="button"
              role="tab"
              aria-selected={mode === 'password'}
              className={`admin-btn ${mode === 'password' ? 'admin-btn--primary' : 'admin-btn--secondary'}`}
              style={{ flex: 1 }}
              onClick={() => setMode('password')}
            >
              Password
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={mode === 'otp'}
              className={`admin-btn ${mode === 'otp' ? 'admin-btn--primary' : 'admin-btn--secondary'}`}
              style={{ flex: 1 }}
              onClick={() => setMode('otp')}
            >
              <Mail size={14} /> Email OTP
            </button>
          </div>
        )}

        {mode === 'password' ? (
          <form onSubmit={handlePasswordSubmit}>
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
        ) : otpStep === 'request' ? (
          <form onSubmit={handleRequestOtp}>
            <div className="admin-login-field">
              <label htmlFor="admin-otp-email">Registered Admin Email</label>
              <input
                id="admin-otp-email"
                type="email"
                autoComplete="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="admin@theutopiaresort.example.com"
                required
              />
            </div>
            <button
              type="submit"
              className="admin-btn admin-btn--primary admin-login-submit"
              disabled={isSubmitting || cooldown > 0}
            >
              {isSubmitting ? 'Sending OTP...' : cooldown > 0 ? `Resend in ${cooldown}s` : 'Send Admin OTP'}
            </button>
          </form>
        ) : (
          <form onSubmit={handleVerifyOtp}>
            {otpError && (
              <p role="alert" style={{ color: '#b42318', fontSize: '0.85rem', marginBottom: '0.75rem' }}>
                {otpError}
              </p>
            )}
            <div className="admin-login-field">
              <label htmlFor="admin-otp-code">8-Digit Verification Code</label>
              <input
                id="admin-otp-code"
                type="text"
                inputMode="numeric"
                pattern="\d{8}"
                maxLength={8}
                value={otp}
                onChange={(e) => {
                  setOtp(sanitizeOtp(e.target.value));
                  setOtpError('');
                }}
                onPaste={(e) => {
                  e.preventDefault();
                  const pasted = e.clipboardData?.getData('text') || '';
                  setOtp(sanitizeOtp(pasted));
                  setOtpError('');
                }}
                placeholder="Enter 8-digit code"
                autoComplete="one-time-code"
                aria-describedby={otp.length > 0 && otp.length < OTP_LENGTH ? 'admin-otp-length-hint' : undefined}
                style={{ textAlign: 'center', fontVariantNumeric: 'tabular-nums', letterSpacing: '0.16em', fontWeight: 700 }}
                required
              />
              {otp.length > 0 && otp.length < OTP_LENGTH && (
                <span id="admin-otp-length-hint" role="status" style={{ display: 'block', marginTop: '0.35rem', fontSize: '0.8rem', opacity: 0.8 }}>
                  Please enter all 8 digits ({otp.length}/{OTP_LENGTH}).
                </span>
              )}
            </div>
            <button
              type="submit"
              className="admin-btn admin-btn--primary admin-login-submit"
              disabled={isSubmitting || otp.length !== OTP_LENGTH}
            >
              {isSubmitting ? 'Verifying...' : 'Verify & Access Console'}
            </button>
            <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: '0.75rem', fontSize: '0.85rem' }}>
              <button
                type="button"
                className="admin-btn admin-btn--secondary"
                disabled={isSubmitting || cooldown > 0}
                onClick={handleRequestOtp}
              >
                {cooldown > 0 ? `Resend in ${cooldown}s` : 'Resend OTP'}
              </button>
              <button
                type="button"
                className="admin-btn admin-btn--secondary"
                onClick={() => {
                  setOtpStep('request');
                  setOtp('');
                  setOtpError('');
                }}
              >
                Change Email
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
};

export default AdminLogin;
