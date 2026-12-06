import { createContext, useContext, useEffect, useState } from 'react';
import {
  getMe,
  getStoredToken,
  loginUser,
  registerUser,
  setStoredToken,
} from '../services/api';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(Boolean(getStoredToken()));

  useEffect(() => {
    const token = getStoredToken();
    if (!token) {
      setLoading(false);
      return;
    }

    let active = true;
    getMe()
      .then(({ user: fetched }) => {
        if (active) setUser(fetched);
      })
      .catch(() => {
        setStoredToken(null);
        if (active) setUser(null);
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, []);

  async function login(credentials) {
    const { token, user: loggedIn } = await loginUser(credentials);
    setStoredToken(token);
    setUser(loggedIn);
    return loggedIn;
  }

  async function register(details) {
    const { token, user: registered } = await registerUser(details);
    setStoredToken(token);
    setUser(registered);
    return registered;
  }

  function logout() {
    setStoredToken(null);
    setUser(null);
  }

  return (
    <AuthContext.Provider value={{ user, loading, login, register, logout }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  return useContext(AuthContext);
}
