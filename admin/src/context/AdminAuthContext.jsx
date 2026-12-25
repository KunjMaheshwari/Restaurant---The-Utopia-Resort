import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import axios from 'axios';
import { url } from '../assets/assets';
import { isSupabaseConfigured, supabase } from '../lib/supabaseClient';
import { classifyOtpError } from '../lib/otpRateLimit';

const ADMIN_TOKEN_KEY = 'utopia_admin_token';
const AdminAuthContext = createContext(null);

export const AdminAuthProvider = ({ children }) => {
  const [token, setToken] = useState(() => localStorage.getItem(ADMIN_TOKEN_KEY) || '');
  const [adminUser, setAdminUser] = useState(null);
  const [checkingAuth, setCheckingAuth] = useState(Boolean(localStorage.getItem(ADMIN_TOKEN_KEY)));

  const logout = useCallback(() => {
    const activeToken = localStorage.getItem(ADMIN_TOKEN_KEY);
    if (isSupabaseConfigured() && supabase) {
      supabase.auth.signOut().catch(() => {});
    }
    if (activeToken && url) {
      axios
        .post(
          `${url}/api/user/logout`,
          {},
          { headers: { Authorization: `Bearer ${activeToken}`, token: activeToken } }
        )
        .catch(() => {});
    }
    localStorage.removeItem(ADMIN_TOKEN_KEY);
    setToken('');
    setAdminUser(null);
  }, []);

  const authHeaders = useMemo(
    () => (token ? { Authorization: `Bearer ${token}`, token } : {}),
    [token]
  );

  useEffect(() => {
    let active = true;
    const verifySession = async () => {
      if (!token) {
        setCheckingAuth(false);
        return;
      }
      try {
        setCheckingAuth(true);
        const res = await axios.get(`${url}/api/user/me`, {
          headers: { Authorization: `Bearer ${token}`, token },
        });
        if (!active) return;
        if (res.data?.success && res.data.user?.role === 'admin') {
          setAdminUser(res.data.user);
        } else {
          logout();
        }
      } catch {
        if (active) logout();
      } finally {
        if (active) setCheckingAuth(false);
      }
    };
    verifySession();
    return () => {
      active = false;
    };
  }, [token, logout]);

  // Keep admin token synchronized on Supabase TOKEN_REFRESHED / SIGNED_OUT.
  // Role authorization is ALWAYS re-verified server-side via /api/user/me when token updates.
  useEffect(() => {
    if (!isSupabaseConfigured() || !supabase || typeof supabase.auth?.onAuthStateChange !== 'function') {
      return undefined;
    }
    const { data } = supabase.auth.onAuthStateChange((event, session) => {
      if (event === 'TOKEN_REFRESHED' && session?.access_token) {
        localStorage.setItem(ADMIN_TOKEN_KEY, session.access_token);
        setToken(session.access_token);
      } else if (event === 'SIGNED_OUT') {
        localStorage.removeItem(ADMIN_TOKEN_KEY);
        setToken('');
        setAdminUser(null);
      }
    });
    return () => {
      data?.subscription?.unsubscribe?.();
    };
  }, []);

  const login = async (identifier, password) => {
    const clean = String(identifier || '').trim();
    const res = await axios.post(`${url}/api/user/admin/login`, {
      identifier: clean,
      username: clean,
      email: clean,
      password,
    });
    if (res.data?.success && res.data.token && res.data.user?.role === 'admin') {
      localStorage.setItem(ADMIN_TOKEN_KEY, res.data.token);
      setToken(res.data.token);
      setAdminUser(res.data.user);
      return { success: true };
    }
    return { success: false, message: res.data?.message || 'Administrator access denied.' };
  };

  const requestAdminOtp = async (email) => {
    const cleanEmail = String(email || '').trim().toLowerCase();
    if (!isSupabaseConfigured() || !supabase) {
      return { success: false, message: 'Supabase Auth is not yet configured for Email OTP.' };
    }
    const { error } = await supabase.auth.signInWithOtp({
      email: cleanEmail,
      options: { shouldCreateUser: false },
    });
    if (error) {
      const classified = classifyOtpError(error);
      return {
        success: false,
        message: classified.message,
        code: classified.code,
        kind: classified.kind,
        retryAfterSeconds: classified.retryAfterSeconds,
      };
    }
    return { success: true };
  };

  const verifyAdminOtp = async (email, otp) => {
    const cleanEmail = String(email || '').trim().toLowerCase();
    const cleanOtp = String(otp || '').replace(/\D/g, '').trim();
    if (!/^\d{8}$/.test(cleanOtp)) {
      return { success: false, message: 'Please enter the complete 8-digit verification code.' };
    }
    if (!isSupabaseConfigured() || !supabase) {
      return { success: false, message: 'Supabase Auth is not yet configured.' };
    }
    const { data: authData, error } = await supabase.auth.verifyOtp({
      email: cleanEmail,
      token: cleanOtp,
      type: 'email',
    });
    if (error || !authData?.session?.access_token) {
      return { success: false, message: error?.message || 'Invalid or expired OTP.' };
    }
    const accessToken = authData.session.access_token;
    try {
      const verifyRes = await axios.get(`${url}/api/auth/supabase/admin/verify`, {
        headers: { Authorization: `Bearer ${accessToken}` },
      });
      if (verifyRes.data?.success && verifyRes.data?.authorized) {
        localStorage.setItem(ADMIN_TOKEN_KEY, accessToken);
        setToken(accessToken);
        setAdminUser(verifyRes.data.user);
        return { success: true };
      }
      await supabase.auth.signOut().catch(() => {});
      return { success: false, message: 'Administrator privileges required.' };
    } catch (err) {
      await supabase.auth.signOut().catch(() => {});
      return {
        success: false,
        message: err.response?.data?.message || 'Administrator access denied.',
      };
    }
  };

  return (
    <AdminAuthContext.Provider
      value={{
        token,
        adminUser,
        checkingAuth,
        isAuthenticated: Boolean(token && adminUser?.role === 'admin'),
        authHeaders,
        supabaseConfigured: isSupabaseConfigured(),
        login,
        requestAdminOtp,
        verifyAdminOtp,
        logout,
      }}
    >
      {children}
    </AdminAuthContext.Provider>
  );
};

export const useAdminAuth = () => useContext(AdminAuthContext);
