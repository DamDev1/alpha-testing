'use client';

import React, { useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { useAuth } from '@/context/AuthContext';
import { UserRole } from '@/types';
import { ArrowLeft, Activity } from 'lucide-react';

export default function LoginPage() {
  const router = useRouter();
  const { login } = useAuth();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [role, setRole] = useState<UserRole>('COPIER');

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!email) return;
    login(email, role);
    router.push('/');
  };

  const handleQuickLogin = (quickEmail: string, quickRole: UserRole) => {
    login(quickEmail, quickRole);
    router.push('/');
  };

  return (
    <div className="min-h-screen surface-base text-theme-primary flex flex-col justify-between p-4 sm:p-8 font-sans">
      
      {/* Top Header */}
      <div className="max-w-6xl w-full mx-auto flex items-center justify-between">
        <Link 
          href="/" 
          className="inline-flex items-center gap-2 text-xs font-semibold text-theme-secondary hover:text-theme-primary transition-colors"
        >
          <ArrowLeft className="w-4 h-4" />
          Back to Terminal
        </Link>

        <div className="flex items-center gap-2">
          <div className="w-7 h-7 rounded-lg surface-elevated flex items-center justify-center">
            <Activity className="w-4 h-4 text-profit" />
          </div>
          <span className="font-bold text-sm tracking-tight text-theme-primary">
            AlphaSync <span className="text-theme-muted font-mono-nums text-xs">MT5</span>
          </span>
        </div>
      </div>

      {/* Main Card */}
      <div className="max-w-md w-full mx-auto my-8">
        <div className="surface-card rounded-2xl p-6 sm:p-8 shadow-2xl">
          
          <div className="mb-6">
            <h1 className="text-xl font-bold tracking-tight text-theme-primary">
              Terminal Login
            </h1>
            <p className="text-xs text-theme-muted mt-1">
              Sign in to manage your connected MT5 terminals and active subscriptions.
            </p>
          </div>

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="block text-[11px] uppercase tracking-wider font-semibold text-theme-muted mb-1">
                Email Address
              </label>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="name@domain.com"
                className="w-full px-3.5 py-2.5 rounded-xl border border-theme-subtle bg-[var(--bg-elevated)] text-sm text-theme-primary placeholder:text-theme-muted focus:outline-none focus:border-[var(--border-focus)] transition-colors"
              />
            </div>

            <div>
              <div className="flex items-center justify-between mb-1">
                <label className="block text-[11px] uppercase tracking-wider font-semibold text-theme-muted">
                  Password
                </label>
                <span className="text-[11px] text-theme-muted hover:text-theme-primary cursor-pointer">
                  Forgot?
                </span>
              </div>
              <input
                type="password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••••••"
                className="w-full px-3.5 py-2.5 rounded-xl border border-theme-subtle bg-[var(--bg-elevated)] text-sm text-theme-primary placeholder:text-theme-muted focus:outline-none focus:border-[var(--border-focus)] transition-colors"
              />
            </div>

            <button
              type="submit"
              className="w-full py-3 px-4 rounded-xl btn-cta text-xs font-bold transition-all shadow-md mt-2 cursor-pointer"
            >
              Sign In to Platform
            </button>
          </form>

          {/* Quick Sign-In for Immediate Testing */}
          <div className="mt-6 pt-5 border-t border-theme-subtle">
            <span className="text-[10px] uppercase font-bold tracking-wider text-theme-muted block mb-2 text-center">
              Quick Test Sign-In
            </span>
            <div className="grid grid-cols-3 gap-2">
              <button
                type="button"
                onClick={() => handleQuickLogin('copier@demo.com', 'COPIER')}
                className="py-2 px-2 rounded-lg surface-elevated text-[11px] font-semibold text-theme-secondary text-center hover:text-theme-primary transition-colors cursor-pointer"
              >
                Copier
              </button>
              <button
                type="button"
                onClick={() => handleQuickLogin('mastertrader@demo.com', 'TRADER')}
                className="py-2 px-2 rounded-lg surface-elevated text-[11px] font-semibold text-theme-secondary text-center hover:text-theme-primary transition-colors cursor-pointer"
              >
                Master Trader
              </button>
              <button
                type="button"
                onClick={() => handleQuickLogin('admin@platform.com', 'ADMIN')}
                className="py-2 px-2 rounded-lg surface-elevated text-[11px] font-semibold text-warning text-center hover:opacity-90 transition-colors cursor-pointer"
              >
                Admin (Opt 1)
              </button>
            </div>
          </div>

          {/* Footer link */}
          <div className="mt-6 text-center text-xs text-theme-muted">
            Don&apos;t have an account?{' '}
            <Link href="/signup" className="text-theme-primary font-semibold hover:underline">
              Create an Account
            </Link>
          </div>

        </div>
      </div>

      {/* Footer */}
      <div className="max-w-6xl w-full mx-auto text-center text-[11px] text-theme-muted">
        AlphaSync Institutional MT5 Execution Engine • Secured with Flutterwave Settlements
      </div>

    </div>
  );
}
