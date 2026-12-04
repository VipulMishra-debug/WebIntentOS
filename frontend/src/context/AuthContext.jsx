import React, { createContext, useContext, useEffect, useState, useCallback } from 'react';
import apiClient, { getStoredToken, setStoredToken } from '../api/client.js';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [permissions, setPermissions] = useState([]);
  const [loading, setLoading] = useState(true);

  const fetchMe = useCallback(async () => {
    const token = getStoredToken();
    if (!token) {
      setUser(null);
      setPermissions([]);
      setLoading(false);
      return;
    }
    try {
      const { data } = await apiClient.get('/auth/me');
      setUser(data.user);
      setPermissions(data.permissions || []);
    } catch (_err) {
      setStoredToken(null);
      setUser(null);
      setPermissions([]);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchMe();
  }, [fetchMe]);

  const login = async (email, password) => {
    const { data } = await apiClient.post('/auth/login', { email, password });
    setStoredToken(data.token);
    setUser(data.user);
    setPermissions(data.permissions || []);
    return data;
  };

  const register = async ({ name, email, password, department }) => {
    const { data } = await apiClient.post('/auth/register', {
      name,
      email,
      password,
      department,
    });
    setStoredToken(data.token);
    setUser(data.user);
    setPermissions(data.permissions || []);
    return data;
  };

  const logout = async () => {
    try {
      if (getStoredToken()) {
        await apiClient.post('/auth/logout');
      }
    } catch (_err) {
      // Clear local session regardless of server response
    } finally {
      setStoredToken(null);
      setUser(null);
      setPermissions([]);
    }
  };

  const hasPermission = useCallback(
    (perm) => permissions.includes(perm),
    [permissions]
  );

  return (
    <AuthContext.Provider
      value={{
        user,
        permissions,
        loading,
        isAuthenticated: Boolean(user),
        login,
        register,
        logout,
        refreshProfile: fetchMe,
        hasPermission,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used within AuthProvider');
  }
  return ctx;
}
