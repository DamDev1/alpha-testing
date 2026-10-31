'use client';

import React from 'react';
import Link from 'next/link';
import { useAuth } from '@/context/AuthContext';
import {
  Zap,
  TrendingUp,
  Users,
  Shield,
  ArrowRight,
  ChevronRight,
  Copy,
  DollarSign,
  Lock,
  CheckCircle2,
} from 'lucide-react';

export default function LandingPage() {
  const { user, isAuthenticated, isLoading } = useAuth();
  const isLoggedIn = !isLoading && (isAuthenticated || !!user);

  return (
    <div className="min-h-screen flex flex-col surface-base text-theme-primary font-sans">
      
      {/* ── NAVBAR ── */}
      <header className="fixed top-0 left-0 right-0 z-40 border-b border-theme-subtle bg-[var(--bg-surface)]/90 backdrop-blur-lg">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-xl bg-gradient-to-br from-[#00f576] to-[#00e5ff] flex items-center justify-center shadow-lg">
              <Zap className="w-4.5 h-4.5 text-black" />
            </div>
            <span className="font-black text-base tracking-tight text-theme-primary">
              AlphaSync
            </span>
          </div>

          <div className="flex items-center gap-3">
            {isLoggedIn ? (
              <Link
                href="/dashboard"
                className="px-5 py-2.5 rounded-xl btn-cta text-sm font-bold shadow-md flex items-center gap-2 hover:scale-[1.02] active:scale-[0.98] transition-all"
              >
                <span>Go to Dashboard</span>
                <ArrowRight className="w-4 h-4" />
              </Link>
            ) : (
              <>
                <Link
                  href="/login"
                  className="px-4 py-2 text-sm font-semibold text-theme-secondary hover:text-theme-primary transition-colors"
                >
                  Sign In
                </Link>
                <Link
                  href="/signup"
                  className="px-5 py-2.5 rounded-xl btn-cta text-sm font-bold shadow-md"
                >
                  Get Started
                </Link>
              </>
            )}
          </div>
        </div>
      </header>

      {/* ── HERO SECTION ── */}
      <section className="pt-32 sm:pt-40 pb-20 sm:pb-28 px-4 sm:px-6 max-w-6xl mx-auto w-full">
        <div className="text-center max-w-3xl mx-auto animate-fade-in-up">
          {/* Status badge */}
          <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full surface-glass text-xs font-semibold text-theme-secondary mb-8">
            <span className="w-2 h-2 rounded-full bg-[var(--profit)] animate-pulse" />
            MT5 Copy Trading Platform
          </div>

          <h1 className="text-4xl sm:text-5xl lg:text-6xl font-black tracking-tight leading-[1.1] text-theme-primary">
            Copy Profitable Traders{' '}
            <span className="text-gradient">Automatically</span>
          </h1>

          <p className="mt-6 text-base sm:text-lg text-theme-secondary leading-relaxed max-w-2xl mx-auto">
            Subscribe to real MT5 traders and have their trades open on your account 
            automatically. No manual trading required.
          </p>

          {/* Dual CTA */}
          <div className="mt-10 flex flex-col sm:flex-row items-center justify-center gap-4">
            {isLoggedIn ? (
              <Link
                href="/dashboard"
                className="w-full sm:w-auto px-8 py-4 rounded-2xl btn-cta text-sm font-bold shadow-xl flex items-center justify-center gap-2 hover:scale-[1.02] active:scale-[0.98] transition-transform"
              >
                Go to Dashboard
                <ArrowRight className="w-4 h-4" />
              </Link>
            ) : (
              <>
                <Link
                  href="/signup?role=COPIER"
                  className="w-full sm:w-auto px-8 py-4 rounded-2xl btn-cta text-sm font-bold shadow-xl flex items-center justify-center gap-2 hover:scale-[1.02] active:scale-[0.98] transition-transform"
                >
                  <Copy className="w-4.5 h-4.5" />
                  I Want to Copy Trades
                  <ArrowRight className="w-4 h-4" />
                </Link>
                <Link
                  href="/signup?role=TRADER"
                  className="w-full sm:w-auto px-8 py-4 rounded-2xl surface-card text-sm font-bold text-theme-primary shadow-lg flex items-center justify-center gap-2 hover:border-[var(--profit)] transition-all"
                >
                  <TrendingUp className="w-4.5 h-4.5 text-profit" />
                  I'm a Trader — Earn Money
                </Link>
              </>
            )}
          </div>
        </div>

        {/* Trust indicators */}
        <div className="mt-16 grid grid-cols-2 sm:grid-cols-4 gap-4 max-w-3xl mx-auto animate-fade-in-up delay-200" style={{ opacity: 0 }}>
          <div className="text-center p-4 rounded-2xl surface-glass">
            <span className="text-2xl sm:text-3xl font-black font-mono-nums text-profit">MT5</span>
            <span className="text-xs text-theme-muted block mt-1">Platform</span>
          </div>
          <div className="text-center p-4 rounded-2xl surface-glass">
            <span className="text-2xl sm:text-3xl font-black font-mono-nums text-theme-primary">Auto</span>
            <span className="text-xs text-theme-muted block mt-1">Trade Copying</span>
          </div>
          <div className="text-center p-4 rounded-2xl surface-glass">
            <span className="text-2xl sm:text-3xl font-black font-mono-nums text-theme-primary">24/7</span>
            <span className="text-xs text-theme-muted block mt-1">Monitoring</span>
          </div>
          <div className="text-center p-4 rounded-2xl surface-glass">
            <span className="text-2xl sm:text-3xl font-black font-mono-nums text-profit">Secure</span>
            <span className="text-xs text-theme-muted block mt-1">Encrypted</span>
          </div>
        </div>
      </section>

      {/* ── HOW IT WORKS ── */}
      <section className="py-20 sm:py-28 px-4 sm:px-6 border-t border-theme-subtle">
        <div className="max-w-6xl mx-auto">
          <div className="text-center mb-16">
            <h2 className="text-3xl sm:text-4xl font-black tracking-tight text-theme-primary">
              How It Works
            </h2>
            <p className="text-sm sm:text-base text-theme-muted mt-3 max-w-lg mx-auto">
              Whether you're a trader or a copier, getting started takes less than 5 minutes.
            </p>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-8 lg:gap-16">
            {/* Copy Trader Side */}
            <div className="space-y-6">
              <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-xl badge-profit text-xs font-bold">
                <Copy className="w-3.5 h-3.5" />
                FOR COPY TRADERS
              </div>

              <div className="space-y-4">
                <StepCard
                  number="1"
                  title="Browse Real Traders"
                  description="See verified traders with their win rate, gain %, drawdown, and monthly subscription price."
                  icon={<Users className="w-5 h-5 text-profit" />}
                />
                <StepCard
                  number="2"
                  title="Subscribe & Pay"
                  description="Choose a trader and pay their monthly subscription fee to start copying their trades."
                  icon={<DollarSign className="w-5 h-5 text-profit" />}
                />
                <StepCard
                  number="3"
                  title="Enter Your MT5 Login"
                  description="Provide your real MT5 account credentials so trades can be opened automatically on your account."
                  icon={<Lock className="w-5 h-5 text-profit" />}
                />
              </div>
            </div>

            {/* Real Trader Side */}
            <div className="space-y-6">
              <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-xl badge-cyan text-xs font-bold">
                <TrendingUp className="w-3.5 h-3.5" />
                FOR REAL TRADERS
              </div>

              <div className="space-y-4">
                <StepCard
                  number="1"
                  title="Submit Your Investor Password"
                  description="Connect your MT5 account with an investor (read-only) password so we can monitor your trades."
                  icon={<Shield className="w-5 h-5 text-cyan" />}
                  variant="cyan"
                />
                <StepCard
                  number="2"
                  title="Set Your Monthly Price"
                  description="Choose how much copy traders pay per month to subscribe to your signals."
                  icon={<DollarSign className="w-5 h-5 text-cyan" />}
                  variant="cyan"
                />
                <StepCard
                  number="3"
                  title="Earn When People Copy You"
                  description="Every trade you take gets automatically replicated. Earn recurring subscription income."
                  icon={<TrendingUp className="w-5 h-5 text-cyan" />}
                  variant="cyan"
                />
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ── SECURITY & TRUST ── */}
      <section className="py-20 sm:py-24 px-4 sm:px-6 border-t border-theme-subtle">
        <div className="max-w-4xl mx-auto">
          <div className="text-center mb-12">
            <h2 className="text-3xl sm:text-4xl font-black tracking-tight text-theme-primary">
              Built for Trust & Security
            </h2>
            <p className="text-sm sm:text-base text-theme-muted mt-3 max-w-lg mx-auto">
              Your credentials and trading accounts are protected at every step.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <SecurityCard
              icon={<Shield className="w-6 h-6 text-profit" />}
              title="Read-Only for Traders"
              description="Real traders only share their investor password — nobody can place trades or withdraw from their account."
            />
            <SecurityCard
              icon={<Lock className="w-6 h-6 text-profit" />}
              title="Encrypted Credentials"
              description="All MT5 credentials are encrypted with AES-256 before storage. Your data stays private."
            />
            <SecurityCard
              icon={<CheckCircle2 className="w-6 h-6 text-profit" />}
              title="Verified Traders"
              description="Each trader is reviewed and verified before they appear on the marketplace."
            />
          </div>
        </div>
      </section>

      {/* ── FINAL CTA ── */}
      <section className="py-20 sm:py-24 px-4 sm:px-6 border-t border-theme-subtle">
        <div className="max-w-2xl mx-auto text-center">
          <h2 className="text-3xl sm:text-4xl font-black tracking-tight text-theme-primary">
            Ready to Start?
          </h2>
          <p className="text-sm sm:text-base text-theme-muted mt-3 max-w-md mx-auto">
            Join AlphaSync today. Whether you want to copy trades or earn from your skills — we've got you covered.
          </p>
          <div className="mt-8 flex flex-col sm:flex-row items-center justify-center gap-4">
            {isLoggedIn ? (
              <Link
                href="/dashboard"
                className="w-full sm:w-auto px-8 py-4 rounded-2xl btn-cta text-sm font-bold shadow-xl flex items-center justify-center gap-2 hover:scale-[1.02] active:scale-[0.98] transition-transform"
              >
                Go to Dashboard
                <ArrowRight className="w-4 h-4" />
              </Link>
            ) : (
              <Link
                href="/signup"
                className="w-full sm:w-auto px-8 py-4 rounded-2xl btn-cta text-sm font-bold shadow-xl flex items-center justify-center gap-2 hover:scale-[1.02] active:scale-[0.98] transition-transform"
              >
                Create Free Account
                <ArrowRight className="w-4 h-4" />
              </Link>
            )}
          </div>
        </div>
      </section>

      {/* ── FOOTER ── */}
      <footer className="border-t border-theme-subtle py-8 px-4 sm:px-6">
        <div className="max-w-6xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-theme-muted">
          <div className="flex items-center gap-2">
            <div className="w-6 h-6 rounded-lg bg-gradient-to-br from-[#00f576] to-[#00e5ff] flex items-center justify-center">
              <Zap className="w-3 h-3 text-black" />
            </div>
            <span className="font-bold text-theme-primary">AlphaSync</span>
            <span>&copy; 2026</span>
          </div>
          <div className="text-center sm:text-right">
            MT5 Copy Trading Platform &bull; All rights reserved
          </div>
        </div>
      </footer>
    </div>
  );
}

/* ── Step Card Component ── */
function StepCard({
  number,
  title,
  description,
  icon,
  variant = 'green',
}: {
  number: string;
  title: string;
  description: string;
  icon: React.ReactNode;
  variant?: 'green' | 'cyan';
}) {
  return (
    <div className="flex items-start gap-4 p-5 rounded-2xl surface-card hover:border-[var(--border-focus)] transition-all group">
      <div
        className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${
          variant === 'cyan' ? 'badge-cyan' : 'badge-profit'
        }`}
      >
        <span className="text-sm font-black">{number}</span>
      </div>
      <div>
        <div className="flex items-center gap-2 mb-1">
          {icon}
          <h3 className="text-sm font-bold text-theme-primary">{title}</h3>
        </div>
        <p className="text-xs text-theme-muted leading-relaxed">{description}</p>
      </div>
    </div>
  );
}

/* ── Security Card Component ── */
function SecurityCard({
  icon,
  title,
  description,
}: {
  icon: React.ReactNode;
  title: string;
  description: string;
}) {
  return (
    <div className="p-6 rounded-2xl surface-card text-center hover:border-[var(--border-focus)] transition-all">
      <div className="w-12 h-12 rounded-2xl badge-profit flex items-center justify-center mx-auto mb-4">
        {icon}
      </div>
      <h3 className="text-sm font-bold text-theme-primary mb-2">{title}</h3>
      <p className="text-xs text-theme-muted leading-relaxed">{description}</p>
    </div>
  );
}
