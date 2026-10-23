'use client';

import React, { useState, Suspense } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useTrading } from '@/context/TradingContext';
import { useAuth } from '@/context/AuthContext';
import DashboardSidebar from '@/components/dashboard/Sidebar';
import {
  DollarSign,
  TrendingUp,
  Wallet,
  ArrowUpRight,
  Calendar,
  CheckCircle2,
  Clock,
  Download,
  CreditCard,
  Building,
} from 'lucide-react';

export default function EarningsPage() {
  const router = useRouter();
  const { user } = useAuth();
  const { subscriptions } = useTrading();

  React.useEffect(() => {
    if (user && user.role !== 'TRADER') {
      router.replace('/dashboard');
    }
  }, [user, router]);

  const activeSubs = subscriptions.filter((s) => s.status === 'ACTIVE');
  const monthlyRevenue = activeSubs.length * 49;
  const availableBalance = monthlyRevenue * 0.85; // 85% payout to trader

  return (
    <div className="min-h-screen surface-base text-theme-primary font-sans flex flex-col lg:flex-row">
      {/* ── SIDEBAR NAVIGATION ── */}
      <Suspense fallback={<div className="w-64 bg-[var(--bg-surface)] hidden lg:block" />}>
        <DashboardSidebar
          currentTab="earnings"
          setCurrentTab={() => {}}
        />
      </Suspense>

      {/* ── MAIN CONTENT ── */}
      <main className="flex-1 lg:ml-64 pt-14 lg:pt-0 min-h-screen flex flex-col">
        {/* Top Header */}
        <header className="border-b border-theme-subtle bg-[var(--bg-surface)]/80 backdrop-blur-md px-4 sm:px-8 py-3.5 flex items-center justify-between sticky top-14 lg:top-0 z-20">
          <div className="flex items-center gap-2.5">
            <Link
              href="/dashboard"
              className="text-xs text-theme-muted hover:text-theme-primary transition-colors flex items-center gap-1 font-semibold"
            >
              Dashboard
            </Link>
            <span className="text-theme-muted text-xs">/</span>
            <span className="text-xs font-bold text-theme-primary">Earnings & Payouts</span>
          </div>

          <div className="flex items-center gap-2.5">
            <Link
              href="/my-subscribers"
              className="px-3.5 py-1.5 rounded-xl surface-elevated text-xs font-bold text-theme-primary hover:text-profit border border-theme-subtle flex items-center gap-1.5 transition-colors"
            >
              <span>Subscribers</span>
            </Link>
          </div>
        </header>

        <div className="flex-1 p-4 sm:p-6 lg:p-8 max-w-5xl w-full mx-auto space-y-6">
          {/* ── HERO BANNER ── */}
          <div className="surface-card rounded-2xl p-6 border border-theme-subtle flex flex-col sm:flex-row sm:items-center justify-between gap-6">
            <div className="flex items-center gap-3.5">
              <div className="w-12 h-12 rounded-2xl bg-profit/15 text-profit flex items-center justify-center font-black">
                <DollarSign className="w-6 h-6" />
              </div>
              <div>
                <h1 className="text-2xl font-black tracking-tight text-theme-primary">
                  Trader Payouts & Earnings
                </h1>
                <p className="text-xs text-theme-muted mt-0.5">
                  Monthly recurring revenue generated from active copy trading subscribers.
                </p>
              </div>
            </div>

            <button
              onClick={() => alert('Payout requests process every Monday automatically.')}
              className="btn-cta px-4 py-2.5 rounded-xl text-xs font-bold flex items-center gap-1.5 shadow-md cursor-pointer shrink-0"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Request Payout</span>
            </button>
          </div>

          {/* ── METRICS TILES ── */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="surface-card rounded-2xl p-5 border border-theme-subtle">
              <span className="text-xs uppercase font-extrabold text-theme-muted block">Available Balance</span>
              <span className="text-2xl sm:text-3xl font-black font-mono-nums text-profit block mt-1">
                ${availableBalance.toFixed(2)}
              </span>
              <p className="text-[11px] text-theme-muted mt-2">Ready for withdrawal to linked bank account</p>
            </div>

            <div className="surface-card rounded-2xl p-5 border border-theme-subtle">
              <span className="text-xs uppercase font-extrabold text-theme-muted block">Monthly Recurring (MRR)</span>
              <span className="text-2xl sm:text-3xl font-black font-mono-nums text-theme-primary block mt-1">
                ${monthlyRevenue.toFixed(2)}
              </span>
              <p className="text-[11px] text-theme-muted mt-2">From {activeSubs.length} active paying subscribers</p>
            </div>

            <div className="surface-card rounded-2xl p-5 border border-theme-subtle">
              <span className="text-xs uppercase font-extrabold text-theme-muted block">Revenue Share</span>
              <span className="text-2xl sm:text-3xl font-black font-mono-nums text-cyan block mt-1">
                85%
              </span>
              <p className="text-[11px] text-theme-muted mt-2">Master trader retainment rate on subscription fees</p>
            </div>
          </div>

          {/* ── PAYOUT METHOD CARD ── */}
          <div className="surface-card rounded-2xl p-5 border border-theme-subtle space-y-3">
            <div className="flex items-center justify-between pb-3 border-b border-theme-subtle">
              <h3 className="text-sm font-bold text-theme-primary flex items-center gap-2">
                <Building className="w-4 h-4 text-profit" />
                <span>Default Payout Destination</span>
              </h3>
              <Link
                href="/my-strategy"
                className="text-xs font-bold text-profit hover:underline"
              >
                Change Bank
              </Link>
            </div>

            <div className="flex items-center gap-3 surface-elevated p-3.5 rounded-xl border border-theme-subtle">
              <div className="w-9 h-9 rounded-xl bg-profit/15 text-profit flex items-center justify-center font-bold">
                <CreditCard className="w-4 h-4" />
              </div>
              <div>
                <p className="text-xs font-bold text-theme-primary">First Bank of Nigeria &bull; 3049182941</p>
                <p className="text-[11px] text-theme-muted">Weekly automatic ACH / Wire transfer on Mondays</p>
              </div>
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}
