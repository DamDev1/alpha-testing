'use client';

import React, { createContext, useContext, useState, useEffect } from 'react';
import { User, UserRole } from '@/types';
import { getQueryClient } from '@/lib/queryClient';

export interface AuthActionResult {
  success: boolean;
  role?: UserRole;
  requiresVerification?: boolean;
  error?: string;
}

export interface ResendOtpResult {
  success: boolean;
  alreadyVerified?: boolean;
  message?: string;
  error?: string;
}

interface AuthContextType {
  user: User | null;
  isAuthenticated: boolean;
  isLoading: boolean;
  login: (email: string, password?: string) => Promise<AuthActionResult>;
  signup: (data: { name: string; email: string; role: UserRole; password?: string }) => Promise<AuthActionResult>;
  verifyEmail: (otp: string, email?: string) => Promise<AuthActionResult>;
  resendVerificationOtp: (email?: string) => Promise<ResendOtpResult>;
  logout: () => Promise<void>;
  updateUserMT5: (server: string, login: string, accountType: 'INVESTOR' | 'MASTER') => void;
  updateUserProfile: (patch: Partial<Pick<User, 'name' | 'payoutBank' | 'payoutAccount'>>) => void;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

const STORAGE_KEY = 'alphasync_current_user';

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  // Helper to bypass ngrok free warning and avoid hung requests
  const apiHeaders = {
    'Content-Type': 'application/json',
    'ngrok-skip-browser-warning': 'true',
  };

  // Sync user session on mount from /api/auth/me
  useEffect(() => {
    async function initSession() {
      try {
        const controller = new AbortController();
        const timeoutId = setTimeout(() => {
          try { controller.abort(); } catch {}
        }, 25000);

        const res = await fetch('/api/auth/me', {
          headers: { 'ngrok-skip-browser-warning': 'true' },
          signal: controller.signal,
        });
        clearTimeout(timeoutId);

        if (res.ok) {
          const contentType = res.headers.get('content-type') || '';
          if (contentType.includes('application/json')) {
            const data = await res.json();
            if (data.user) {
              setUser(data.user);
              localStorage.setItem(STORAGE_KEY, JSON.stringify(data.user));
              setIsLoading(false);
              return;
            }
          }
        }
      } catch (e: unknown) {
        if (!(e instanceof Error && e.name === 'AbortError')) {
          console.warn('[Auth] Session check failed:', e);
        }
      }

      // Check stored session
      try {
        const stored = localStorage.getItem(STORAGE_KEY);
        if (stored) {
          setUser(JSON.parse(stored));
        }
      } catch {
        // empty
      }
      setIsLoading(false);
    }

    initSession();
  }, []);

  const signup = async ({
    name,
    email,
    role,
    password,
  }: {
    name: string;
    email: string;
    role: UserRole;
    password?: string;
  }): Promise<AuthActionResult> => {
    try {
      const controller = new AbortController();
      const timeoutId = setTimeout(() => {
        try { controller.abort(); } catch {}
      }, 30000);

      const res = await fetch('/api/auth/signup', {
        method: 'POST',
        headers: apiHeaders,
        signal: controller.signal,
        body: JSON.stringify({
          name: name.trim(),
          email: email.trim().toLowerCase(),
          password: password,
          role,
        }),
      });
      clearTimeout(timeoutId);

      const contentType = res.headers.get('content-type') || '';
      if (!contentType.includes('application/json')) {
        const text = await res.text();
        if (text.includes('ngrok') || text.includes('ERR_NGROK')) {
          return {
            success: false,
            error: 'Ngrok blocked the request. Please visit your ngrok link directly and click "Visit Site" first.',
          };
        }
        return { success: false, error: 'Server returned unexpected response.' };
      }

      const data = await res.json();

      if (!res.ok) {
        return { success: false, error: data.error || 'Failed to create account.' };
      }

      const newUser: User = {
        id: data.user.id,
        name: data.user.name,
        email: data.user.email,
        role: data.user.role,
        emailVerified: Boolean(data.user.emailVerified),
        walletBalance: data.user.walletBalance || 0,
        escrowBalance: data.user.escrowBalance || 0,
        totalWithdrawn: data.user.totalWithdrawn || 0,
        createdAt: new Date().toISOString(),
      };

      setUser(newUser);
      localStorage.setItem(STORAGE_KEY, JSON.stringify(newUser));
      return {
        success: true,
        role: newUser.role,
        requiresVerification: Boolean(data.requiresVerification ?? !newUser.emailVerified),
      };
    } catch (err: unknown) {
      const errorMsg = err instanceof Error ? err.message : String(err);
      console.error('[Auth Signup Error]:', err);
      if (errorMsg.includes('abort') || errorMsg.includes('timeout')) {
        return {
          success: false,
          error: 'Connection timed out. Check that your local dev server and ngrok tunnel are running.',
        };
      }
      return {
        success: false,
        error: `Connection error: ${errorMsg}. Verify your server and database connection.`,
      };
    }
  };

  const login = async (
    email: string,
    password?: string
  ): Promise<AuthActionResult> => {
    try {
      const controller = new AbortController();
      const timeoutId = setTimeout(() => {
        try { controller.abort(); } catch {}
      }, 30000);

      const res = await fetch('/api/auth/login', {
        method: 'POST',
        headers: apiHeaders,
        signal: controller.signal,
        body: JSON.stringify({
          email: email.trim().toLowerCase(),
          password: password,
        }),
      });
      clearTimeout(timeoutId);

      const contentType = res.headers.get('content-type') || '';
      if (!contentType.includes('application/json')) {
        const text = await res.text();
        if (text.includes('ngrok') || text.includes('ERR_NGROK')) {
          return {
            success: false,
            error: 'Ngrok blocked the API request with its warning page. Please click "Visit Site" on ngrok first.',
          };
        }
        return { success: false, error: 'Server returned unexpected response.' };
      }

      const data = await res.json();

      if (!res.ok) {
        return {
          success: false,
          error: data.error || 'Invalid email or password. Please create an account first.',
        };
      }

      if (data.user) {
        const loggedUser: User = {
          id: data.user.id,
          name: data.user.name,
          email: data.user.email,
          role: data.user.role,
          emailVerified:
            data.user.role === 'ADMIN' ? true : Boolean(data.user.emailVerified),
          walletBalance: data.user.walletBalance || 0,
          escrowBalance: data.user.escrowBalance || 0,
          totalWithdrawn: data.user.totalWithdrawn || 0,
          createdAt: new Date().toISOString(),
          mt5Account: data.user.mt5Account,
        };
        setUser(loggedUser);
        localStorage.setItem(STORAGE_KEY, JSON.stringify(loggedUser));
        try {
          getQueryClient().clear();
        } catch {
          // ignore
        }
        return {
          success: true,
          role: loggedUser.role,
          requiresVerification: Boolean(data.requiresVerification ?? !loggedUser.emailVerified),
        };
      }

      return {
        success: false,
        error: 'Authentication failed. Please verify credentials.',
      };
    } catch (err: unknown) {
      const errorMsg = err instanceof Error ? err.message : String(err);
      console.error('[Auth Login Error]:', err);
      if (errorMsg.includes('abort') || errorMsg.includes('timeout')) {
        return {
          success: false,
          error: 'Connection timed out. Check that your local dev server and ngrok tunnel are active.',
        };
      }
      return {
        success: false,
        error: `Connection error: ${errorMsg}. Verify your MONGODB_URI connection.`,
      };
    }
  };

  const verifyEmail = async (otp: string, email?: string): Promise<AuthActionResult> => {
    try {
      const res = await fetch('/api/auth/verify-email', {
        method: 'POST',
        headers: apiHeaders,
        body: JSON.stringify({
          otp: otp.trim(),
          ...(email ? { email: email.trim().toLowerCase() } : {}),
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        return { success: false, error: data.error || 'Verification failed.' };
      }
      if (data.user) {
        const verifiedUser: User = {
          id: data.user.id,
          name: data.user.name,
          email: data.user.email,
          role: data.user.role,
          emailVerified: true,
          walletBalance: data.user.walletBalance || 0,
          escrowBalance: data.user.escrowBalance || 0,
          totalWithdrawn: data.user.totalWithdrawn || 0,
          payoutBank: data.user.payoutBank,
          payoutAccount: data.user.payoutAccount,
          createdAt: user?.createdAt || new Date().toISOString(),
          mt5Account: data.user.mt5Account,
        };
        setUser(verifiedUser);
        localStorage.setItem(STORAGE_KEY, JSON.stringify(verifiedUser));
        return { success: true, role: verifiedUser.role };
      }
      return { success: true };
    } catch (err: unknown) {
      const errorMsg = err instanceof Error ? err.message : String(err);
      return { success: false, error: errorMsg || 'Network error while verifying email.' };
    }
  };

  const resendVerificationOtp = async (email?: string): Promise<ResendOtpResult> => {
    try {
      const res = await fetch('/api/auth/resend-otp', {
        method: 'POST',
        headers: apiHeaders,
        body: JSON.stringify({
          ...(email ? { email: email.trim().toLowerCase() } : {}),
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        return { success: false, error: data.error || 'Failed to resend code.' };
      }
      return {
        success: true,
        alreadyVerified: Boolean(data.alreadyVerified),
        message: data.message,
      };
    } catch (err: unknown) {
      const errorMsg = err instanceof Error ? err.message : String(err);
      return { success: false, error: errorMsg || 'Network error while resending code.' };
    }
  };

  const logout = async () => {
    try {
      await fetch('/api/auth/logout', { method: 'POST', headers: apiHeaders });
    } catch {
      // ignore
    }
    setUser(null);
    localStorage.removeItem(STORAGE_KEY);
    try {
      getQueryClient().clear();
    } catch {
      // ignore
    }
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

  const updateUserProfile = (
    patch: Partial<Pick<User, 'name' | 'payoutBank' | 'payoutAccount'>>
  ) => {
    setUser((prev) => {
      if (!prev) return prev;
      const updated: User = { ...prev, ...patch };
      try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(updated));
      } catch {
        // ignore
      }
      return updated;
    });
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        isAuthenticated: !!user,
        isLoading,
        login,
        signup,
        verifyEmail,
        resendVerificationOtp,
        logout,
        updateUserMT5,
        updateUserProfile,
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
