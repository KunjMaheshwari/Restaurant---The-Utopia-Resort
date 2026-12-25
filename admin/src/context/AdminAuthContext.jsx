import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import axios from 'axios';
import { url } from '../assets/assets';

const ADMIN_TOKEN_KEY = 'utopia_admin_token';
const AdminAuthContext = createContext(null);

export const AdminAuthProvider = ({ children }) => {
  const [token, setToken] = useState(() => localStorage.getItem(ADMIN_TOKEN_KEY) || '');
  const [adminUser, setAdminUser] = useState(null);
  const [checkingAuth, setCheckingAuth] = useState(Boolean(localStorage.getItem(ADMIN_TOKEN_KEY)));

  const logout = useCallback(() => {
    const activeToken = localStorage.getItem(ADMIN_TOKEN_KEY);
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

  return (
    <AdminAuthContext.Provider
      value={{
        token,
        adminUser,
        checkingAuth,
        isAuthenticated: Boolean(token && adminUser?.role === 'admin'),
        authHeaders,
        login,
        logout,
      }}
    >
      {children}
    </AdminAuthContext.Provider>
  );
};

export const useAdminAuth = () => useContext(AdminAuthContext);
