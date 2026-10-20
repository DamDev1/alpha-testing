'use client';

import React, { createContext, useContext, useState, useEffect } from 'react';
import { User, UserRole } from '@/types';

interface AuthContextType {
  user: User | null;
  isAuthenticated: boolean;
  login: (email: string, role?: UserRole) => boolean;
  signup: (data: { name: string; email: string; role: UserRole; password?: string }) => void;
  logout: () => void;
  updateUserMT5: (server: string, login: string, accountType: 'INVESTOR' | 'MASTER') => void;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

const STORAGE_KEY = 'alphasync_current_user';

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);

  useEffect(() => {
    try {
      const stored = localStorage.getItem(STORAGE_KEY);
      if (stored) {
        setUser(JSON.parse(stored));
      }
    } catch (e) {
      console.error('Failed to load user session', e);
    }
  }, []);

  const signup = ({ name, email, role }: { name: string; email: string; role: UserRole; password?: string }) => {
    const newUser: User = {
      id: `usr_${Date.now()}`,
      name: name.trim(),
      email: email.trim().toLowerCase(),
      role,
      createdAt: new Date().toISOString(),
    };

    setUser(newUser);
    localStorage.setItem(STORAGE_KEY, JSON.stringify(newUser));
  };

  const login = (email: string, fallbackRole: UserRole = 'COPIER') => {
    const existing = localStorage.getItem(STORAGE_KEY);
    if (existing) {
      const parsed: User = JSON.parse(existing);
      if (parsed.email.toLowerCase() === email.toLowerCase()) {
        setUser(parsed);
        return true;
      }
    }

    // Auto-login or create session with clean name
    const defaultName = email.split('@')[0] || 'User';
    const cleanUser: User = {
      id: `usr_${Date.now()}`,
      name: defaultName.charAt(0).toUpperCase() + defaultName.slice(1),
      email: email.trim().toLowerCase(),
      role: email.includes('admin') ? 'ADMIN' : fallbackRole,
      createdAt: new Date().toISOString(),
    };

    setUser(cleanUser);
    localStorage.setItem(STORAGE_KEY, JSON.stringify(cleanUser));
    return true;
  };

  const logout = () => {
    setUser(null);
    localStorage.removeItem(STORAGE_KEY);
  };

  const updateUserMT5 = (server: string, login: string, accountType: 'INVESTOR' | 'MASTER') => {
    if (!user) return;
    const updated: User = {
      ...user,
      mt5Account: {
        server,
        login,
        accountType,
        connectedAt: new Date().toISOString(),
      },
    };
    setUser(updated);
    localStorage.setItem(STORAGE_KEY, JSON.stringify(updated));
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        isAuthenticated: !!user,
        login,
        signup,
        logout,
        updateUserMT5,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
}
