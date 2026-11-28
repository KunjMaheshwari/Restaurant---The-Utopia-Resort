import React, { useContext, useEffect, useState } from 'react';
import axios from 'axios';
import { Eye, EyeOff, X } from 'lucide-react';
import { toast } from 'react-toastify';
import { StoreContext } from '../../Context/StoreContext';
import HeritageButton from '../ui/HeritageButton';
import './LoginPopup.css';

const LoginPopup = ({ setShowLogin }) => {
  const { setToken, url, syncAndLoadCartOnLogin } = useContext(StoreContext);
  const [currState, setCurrState] = useState('Login');
  const [showPassword, setShowPassword] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [data, setData] = useState({
    name: '',
    email: '',
    password: '',
  });

  useEffect(() => {
    const onKeyDown = (e) => {
      if (e.key === 'Escape') setShowLogin(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [setShowLogin]);

  const onChangeHandler = (event) => {
    const { name, value } = event.target;
    setData((prev) => ({ ...prev, [name]: value }));
  };

  const onLogin = async (e) => {
    e.preventDefault();
    if (isSubmitting) return;

    const endpoint = currState === 'Login' ? '/api/user/login' : '/api/user/register';
    const payload =
      currState === 'Login'
        ? { email: data.email.trim(), password: data.password }
        : { name: data.name.trim(), email: data.email.trim(), password: data.password };

    try {
      setIsSubmitting(true);
      const response = await axios.post(`${url}${endpoint}`, payload);
      if (response.data?.success && response.data.token) {
        setToken(response.data.token);
        localStorage.setItem('token', response.data.token);
        await syncAndLoadCartOnLogin(response.data.token);
        toast.success(
          currState === 'Login'
            ? 'Welcome back to The Utopia Resort.'
            : 'Account created! Welcome to The Utopia Resort.'
        );
        setShowLogin(false);
      } else {
        toast.error(response.data?.message || 'Authentication failed.');
      }
    } catch (error) {
      toast.error(
        error.response?.data?.message || 'Unable to sign in right now. Please try again.'
      );
    } finally {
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
      <form
        onSubmit={onLogin}
        className="login-popup-container"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="login-popup-title">
          <div>
            <span className="login-popup-eyebrow">The Utopia Resort</span>
            <h2 id="auth-modal-title">{currState === 'Login' ? 'Welcome Back' : 'Create Account'}</h2>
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

        <HeritageButton type="submit" variant="primary" size="md" fullWidth disabled={isSubmitting}>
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
    </div>
  );
};

export default LoginPopup;
