import React, { useContext, useEffect, useRef, useState } from 'react';
import axios from 'axios';
import { Eye, EyeOff, KeyRound, Mail, ShieldCheck, X } from 'lucide-react';
import { toast } from 'react-toastify';
import { StoreContext } from '../../Context/StoreContext';
import { isSupabaseConfigured, supabase } from '../../lib/supabaseClient';
import {
  classifyOtpError,
  CUSTOMER_OTP_COOLDOWN_KEY,
  OTP_COOLDOWN_SECONDS,
  readCooldownRemaining,
  saveCooldownUntil,
} from '../../lib/otpRateLimit';
import HeritageButton from '../ui/HeritageButton';
import './LoginPopup.css';

const OTP_LENGTH = 8;
const sanitizeOtp = (value) => String(value || '').replace(/\D/g, '').slice(0, OTP_LENGTH);

const LoginPopup = ({ setShowLogin, initialMode = 'password' }) => {
  const { setToken, url, syncAndLoadCartOnLogin, fetchUserProfile } = useContext(StoreContext);
  const supabaseActive = isSupabaseConfigured();

  // When Supabase Auth is configured, exclusively use Email OTP (legacy /api/user/login routes are retired)
  const [authMode, setAuthMode] = useState(
    supabaseActive || initialMode === 'otp' ? 'otp' : 'password'
  );
  const [currState, setCurrState] = useState('Login');
  const [showPassword, setShowPassword] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');

  // Password form state
  const [data, setData] = useState({
    name: '',
    email: '',
    password: '',
  });

  // Email OTP state
  const [otpEmail, setOtpEmail] = useState('');
  const [otpCode, setOtpCode] = useState('');
  const [otpStep, setOtpStep] = useState('request'); // 'request' | 'verify'
  const [otpInfo, setOtpInfo] = useState('');
  const [resendCooldown, setResendCooldown] = useState(() =>
    readCooldownRemaining(CUSTOMER_OTP_COOLDOWN_KEY)
  );
  const otpRequestInFlightRef = useRef(false);
  const otpVerifyInFlightRef = useRef(false);

  const startCooldown = (seconds = OTP_COOLDOWN_SECONDS) => {
    const applied = saveCooldownUntil(CUSTOMER_OTP_COOLDOWN_KEY, seconds);
    setResendCooldown(applied);
  };

  useEffect(() => {
    const onKeyDown = (e) => {
      if (e.key === 'Escape') setShowLogin(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [setShowLogin]);

  const isCoolingDown = resendCooldown > 0;
  useEffect(() => {
    if (!isCoolingDown) return undefined;
    const timer = setInterval(() => {
      const remaining = readCooldownRemaining(CUSTOMER_OTP_COOLDOWN_KEY);
      setResendCooldown(remaining);
      if (remaining <= 0) clearInterval(timer);
    }, 1000);
    return () => clearInterval(timer);
  }, [isCoolingDown]);

  const onChangeHandler = (event) => {
    const { name, value } = event.target;
    setErrorMessage('');
    setData((prev) => ({ ...prev, [name]: value }));
  };

  const completeAuthenticatedSession = async (authToken, refreshToken, successMessage) => {
    setToken(authToken);
    localStorage.setItem('token', authToken);
    if (refreshToken) {
      localStorage.setItem('refreshToken', refreshToken);
    }
    await Promise.all([syncAndLoadCartOnLogin(authToken), fetchUserProfile(authToken)]);
    toast.success(successMessage);
    setShowLogin(false);
  };

  const onPasswordSubmit = async (e) => {
    e.preventDefault();
    if (isSubmitting) return;
    setErrorMessage('');

    const endpoint = currState === 'Login' ? '/api/user/login' : '/api/user/register';
    const payload =
      currState === 'Login'
        ? { email: data.email.trim(), password: data.password }
        : { name: data.name.trim(), email: data.email.trim(), password: data.password };

    try {
      setIsSubmitting(true);
      const response = await axios.post(`${url}${endpoint}`, payload);
      if (response.data?.success && response.data.token) {
        await completeAuthenticatedSession(
          response.data.token,
          response.data.refreshToken,
          currState === 'Login'
            ? 'Welcome back to The Utopia Resort.'
            : 'Account created! Welcome to The Utopia Resort.'
        );
      } else {
        const msg = response.data?.message || 'Authentication failed.';
        setErrorMessage(msg);
        toast.error(msg);
      }
    } catch (error) {
      const msg =
        error.response?.data?.message || 'Unable to sign in right now. Please try again.';
      setErrorMessage(msg);
      toast.error(msg);
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleRequestOtp = async (e) => {
    if (e) e.preventDefault();
    if (otpRequestInFlightRef.current || isSubmitting || readCooldownRemaining(CUSTOMER_OTP_COOLDOWN_KEY) > 0) {
      return;
    }

    const cleanEmail = otpEmail.trim().toLowerCase();
    if (!cleanEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      setErrorMessage('Please enter a valid email address.');
      return;
    }

    setErrorMessage('');
    otpRequestInFlightRef.current = true;
    try {
      setIsSubmitting(true);
      if (isSupabaseConfigured() && supabase) {
        const { error } = await supabase.auth.signInWithOtp({
          email: cleanEmail,
          options: { shouldCreateUser: true },
        });
        if (error) {
          const classified = classifyOtpError(error);
          if (classified.retryAfterSeconds > 0) {
            startCooldown(classified.retryAfterSeconds);
          }
          setErrorMessage(classified.message);
          toast.error(classified.message);
          return;
        }
        setOtpStep('verify');
        setOtpCode('');
        startCooldown(OTP_COOLDOWN_SECONDS);
        setOtpInfo('An 8-digit verification code has been sent via Supabase Auth. Please check your email.');
        toast.success('Verification code sent. Please check your email.');
        return;
      }

      const response = await axios.post(`${url}/api/user/request-otp`, { email: cleanEmail });
      if (response.data?.success) {
        setOtpStep('verify');
        setOtpCode('');
        startCooldown(Number(response.data.cooldownSeconds) || OTP_COOLDOWN_SECONDS);
        setOtpInfo(
          response.data.message ||
            'An 8-digit verification code has been sent to your email address.'
        );
        toast.success('Verification code sent. Please check your email.');
      } else {
        const msg = response.data?.message || 'Unable to send verification code.';
        setErrorMessage(msg);
        toast.error(msg);
      }
    } catch (error) {
      const retryAfter = Number(error.response?.data?.retryAfterSeconds || 0);
      if (retryAfter > 0) {
        startCooldown(retryAfter);
      } else if (error.response?.status === 429) {
        startCooldown(OTP_COOLDOWN_SECONDS);
      }
      const classified = classifyOtpError({
        code: error.response?.data?.code,
        status: error.response?.status,
        message: error.response?.data?.message || 'Unable to send verification code. Please try again.',
      });
      setErrorMessage(classified.message);
      toast.error(classified.message);
    } finally {
      otpRequestInFlightRef.current = false;
      setIsSubmitting(false);
    }
  };

  const handleVerifyOtp = async (e) => {
    e.preventDefault();
    if (otpVerifyInFlightRef.current || isSubmitting) return;

    const cleanEmail = otpEmail.trim().toLowerCase();
    const cleanOtp = sanitizeOtp(otpCode);
    if (!/^\d{8}$/.test(cleanOtp)) {
      setErrorMessage('Please enter the complete 8-digit verification code.');
      return;
    }

    setErrorMessage('');
    otpVerifyInFlightRef.current = true;
    try {
      setIsSubmitting(true);
      if (isSupabaseConfigured() && supabase) {
        const { data: authData, error } = await supabase.auth.verifyOtp({
          email: cleanEmail,
          token: cleanOtp,
          type: 'email',
        });
        if (error || !authData?.session?.access_token) {
          const msg = error?.message || 'Invalid or expired verification code.';
          setErrorMessage(msg);
          toast.error(msg);
          return;
        }
        const accessToken = authData.session.access_token;
        // Idempotent backend profile synchronization (never trusts client-provided role)
        if (url) {
          await axios
            .post(
              `${url}/api/auth/supabase/sync`,
              {},
              { headers: { Authorization: `Bearer ${accessToken}` } }
            )
            .catch(() => {});
        }
        await completeAuthenticatedSession(
          accessToken,
          authData.session.refresh_token || '',
          'Email verified via Supabase! Welcome to The Utopia Resort.'
        );
        return;
      }

      const response = await axios.post(`${url}/api/user/verify-otp`, {
        email: cleanEmail,
        otp: cleanOtp,
      });
      if (response.data?.success && response.data.token) {
        await completeAuthenticatedSession(
          response.data.token,
          response.data.refreshToken,
          response.data.isNewUser
            ? 'Email verified! Welcome to The Utopia Resort.'
            : 'Email verified! Welcome back to The Utopia Resort.'
        );
      } else {
        const msg = response.data?.message || 'Invalid verification code.';
        setErrorMessage(msg);
        toast.error(msg);
      }
    } catch (error) {
      const msg =
        error.response?.data?.message || 'Verification failed. Please check the code and retry.';
      setErrorMessage(msg);
      toast.error(msg);
    } finally {
      otpVerifyInFlightRef.current = false;
      setIsSubmitting(false);
    }
  };

  return (
    <div
      className="login-popup"
      role="dialog"
      aria-modal="true"
      aria-labelledby="auth-modal-title"
      onClick={() => setShowLogin(false)}
    >
      <div className="login-popup-container" onClick={(e) => e.stopPropagation()}>
        <div className="login-popup-title">
          <div>
            <span className="login-popup-eyebrow">The Utopia Resort</span>
            <h2 id="auth-modal-title">
              {authMode === 'otp'
                ? 'Email OTP Sign In'
                : currState === 'Login'
                ? 'Welcome Back'
                : 'Create Account'}
            </h2>
          </div>
          <button
            type="button"
            className="login-popup-close"
            onClick={() => setShowLogin(false)}
            aria-label="Close sign in dialog"
          >
            <X size={20} />
          </button>
        </div>

        {!supabaseActive && (
          <div className="login-mode-tabs" role="tablist" aria-label="Sign in method">
            <button
              type="button"
              role="tab"
              aria-selected={authMode === 'password'}
              className={`login-mode-tab ${authMode === 'password' ? 'is-active' : ''}`}
              onClick={() => {
                setAuthMode('password');
                setErrorMessage('');
              }}
            >
              <KeyRound size={15} /> Password
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={authMode === 'otp'}
              className={`login-mode-tab ${authMode === 'otp' ? 'is-active' : ''}`}
              onClick={() => {
                setAuthMode('otp');
                setErrorMessage('');
              }}
            >
              <Mail size={15} /> Email OTP
            </button>
          </div>
        )}

        {errorMessage && (
          <div className="login-error-banner" role="alert">
            {errorMessage}
          </div>
        )}

        {authMode === 'otp' ? (
          otpStep === 'request' ? (
            <form onSubmit={handleRequestOtp} className="login-popup-form">
              <div className="login-popup-inputs">
                <div className="login-field">
                  <label htmlFor="otp-email">Email Address</label>
                  <input
                    id="otp-email"
                    name="otpEmail"
                    type="email"
                    value={otpEmail}
                    onChange={(e) => {
                      setOtpEmail(e.target.value);
                      setErrorMessage('');
                    }}
                    placeholder="guest@example.com"
                    autoComplete="email"
                    required
                  />
                </div>
              </div>

              <p className="login-otp-hint">
                <ShieldCheck size={14} /> We will send a one-time 8-digit code to your email.
                No password required.
              </p>

              <HeritageButton
                type="submit"
                variant="primary"
                size="md"
                fullWidth
                disabled={isSubmitting || resendCooldown > 0}
              >
                {isSubmitting
                  ? 'Sending OTP...'
                  : resendCooldown > 0
                  ? `Resend available in ${resendCooldown}s`
                  : 'Send OTP'}
              </HeritageButton>
            </form>
          ) : (
            <form onSubmit={handleVerifyOtp} className="login-popup-form">
              {otpInfo && <p className="login-otp-info">{otpInfo}</p>}

              <div className="login-popup-inputs">
                <div className="login-field">
                  <label htmlFor="otp-code">8-Digit Verification Code</label>
                  <input
                    id="otp-code"
                    name="otpCode"
                    type="text"
                    inputMode="numeric"
                    pattern="\d{8}"
                    maxLength={8}
                    value={otpCode}
                    onChange={(e) => {
                      setOtpCode(sanitizeOtp(e.target.value));
                      setErrorMessage('');
                    }}
                    onPaste={(e) => {
                      e.preventDefault();
                      const pasted = e.clipboardData?.getData('text') || '';
                      setOtpCode(sanitizeOtp(pasted));
                      setErrorMessage('');
                    }}
                    placeholder="Enter 8-digit code"
                    className="login-otp-input"
                    autoComplete="one-time-code"
                    aria-describedby={otpCode.length > 0 && otpCode.length < OTP_LENGTH ? 'otp-length-hint' : undefined}
                    required
                  />
                  {otpCode.length > 0 && otpCode.length < OTP_LENGTH && (
                    <span id="otp-length-hint" className="login-otp-hint" role="status">
                      Please enter all 8 digits ({otpCode.length}/{OTP_LENGTH}).
                    </span>
                  )}
                </div>
              </div>

              <HeritageButton
                type="submit"
                variant="primary"
                size="md"
                fullWidth
                disabled={isSubmitting || otpCode.length !== OTP_LENGTH}
              >
                {isSubmitting ? 'Verifying...' : 'Verify OTP'}
              </HeritageButton>

              <div className="login-otp-actions">
                <button
                  type="button"
                  className="login-otp-link"
                  disabled={isSubmitting || resendCooldown > 0}
                  onClick={handleRequestOtp}
                >
                  {resendCooldown > 0 ? `Resend OTP in ${resendCooldown}s` : 'Resend OTP'}
                </button>
                <button
                  type="button"
                  className="login-otp-link"
                  onClick={() => {
                    setOtpStep('request');
                    setOtpCode('');
                    setErrorMessage('');
                  }}
                >
                  Change email
                </button>
              </div>
            </form>
          )
        ) : (
          <form onSubmit={onPasswordSubmit} className="login-popup-form">
            <div className="login-popup-inputs">
              {currState === 'Sign Up' && (
                <div className="login-field">
                  <label htmlFor="auth-name">Full Name</label>
                  <input
                    id="auth-name"
                    name="name"
                    onChange={onChangeHandler}
                    value={data.name}
                    type="text"
                    placeholder="Your full name"
                    required
                  />
                </div>
              )}

              <div className="login-field">
                <label htmlFor="auth-email">Email Address</label>
                <input
                  id="auth-email"
                  name="email"
                  onChange={onChangeHandler}
                  value={data.email}
                  type="email"
                  placeholder="guest@example.com"
                  required
                />
              </div>

              <div className="login-field">
                <label htmlFor="auth-password">Password</label>
                <div className="login-password-wrap">
                  <input
                    id="auth-password"
                    name="password"
                    onChange={onChangeHandler}
                    value={data.password}
                    type={showPassword ? 'text' : 'password'}
                    placeholder="At least 8 characters"
                    minLength={8}
                    required
                  />
                  <button
                    type="button"
                    className="login-password-toggle"
                    onClick={() => setShowPassword((v) => !v)}
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                  >
                    {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                  </button>
                </div>
              </div>
            </div>

            {currState === 'Sign Up' && (
              <label className="login-popup-condition">
                <input type="checkbox" required />
                <span>I agree to the terms of use &amp; privacy policy.</span>
              </label>
            )}

            <HeritageButton
              type="submit"
              variant="primary"
              size="md"
              fullWidth
              disabled={isSubmitting}
            >
              {isSubmitting
                ? 'Please wait...'
                : currState === 'Login'
                ? 'Sign In'
                : 'Create Account'}
            </HeritageButton>

            <p className="login-popup-switch">
              {currState === 'Login' ? (
                <>
                  New to The Utopia Resort?{' '}
                  <button type="button" onClick={() => setCurrState('Sign Up')}>
                    Create an account
                  </button>
                </>
              ) : (
                <>
                  Already have an account?{' '}
                  <button type="button" onClick={() => setCurrState('Login')}>
                    Sign in here
                  </button>
                </>
              )}
            </p>
          </form>
        )}
      </div>
    </div>
  );
};

export default LoginPopup;
