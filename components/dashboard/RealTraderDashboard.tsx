'use client';

import React from 'react';
import Link from 'next/link';
import { useAuth } from '@/context/AuthContext';
import { useTrading } from '@/context/TradingContext';
import {
  TrendingUp,
  DollarSign,
  Users,
  Settings,
  Server,
  ShieldCheck,
  CheckCircle2,
  Sparkles,
  ArrowRight,
  ExternalLink,
} from 'lucide-react';

interface RealTraderDashboardProps {
  currentTab?: string;
  onTabChange?: (tab: any) => void;
}

export default function RealTraderDashboard({ currentTab = 'overview', onTabChange }: RealTraderDashboardProps) {
  const { user } = useAuth();
  const { strategies } = useTrading();

  // Find user's existing registered strategy
  const myStrategy = strategies.find(
    (s) => s.userId === user?.id || s.traderName.toLowerCase() === (user?.name || '').toLowerCase()
  );

  // 1 Strategy Limit & 5-Copier Quota for Phase 1
  const MAX_COPIER_QUOTA = 5;
  const subscribersCount = myStrategy?.subscribersCount || 0;
  const currentPrice = myStrategy?.monthlyPrice || 0;
  const monthlyRevenue = subscribersCount * currentPrice;
  const traderShare = monthlyRevenue * 0.9; // 90% to Trader (10% Platform fee)

  return (
    <div className="space-y-6 animate-fade-in">
      <div>
        <h1 className="text-2xl font-black tracking-tight text-theme-primary">
          Master Trader Portal
        </h1>
        <p className="text-sm text-theme-muted mt-1">
          Welcome, {user?.name || 'Trader'}. Manage your MT5 strategy, set subscription fees, and track your copiers.
        </p>
      </div>

      {/* Quick Stats Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <Link
          href="/my-strategy"
          className="surface-card rounded-2xl p-5 border border-theme-subtle hover:border-[var(--profit)]/40 transition-colors block group cursor-pointer"
        >
          <div className="flex items-center justify-between text-theme-muted mb-2">
            <span className="text-xs uppercase font-semibold">Monthly Price</span>
            <DollarSign className="w-4 h-4 text-profit" />
          </div>
          <span className="text-2xl font-black font-mono-nums text-theme-primary">
            ${currentPrice}
          </span>
          <span className="text-[11px] text-theme-muted block mt-1 group-hover:text-profit transition-colors">
            Per subscriber/month &rarr;
          </span>
        </Link>

        <Link
          href="/my-subscribers"
          className="surface-card rounded-2xl p-5 border border-theme-subtle hover:border-[var(--cyan)]/40 transition-colors block group cursor-pointer"
        >
          <div className="flex items-center justify-between text-theme-muted mb-2">
            <span className="text-xs uppercase font-semibold">Active Copiers</span>
            <Users className="w-4 h-4 text-cyan" />
          </div>
          <span className="text-2xl font-black font-mono-nums text-theme-primary">
            {subscribersCount} <span className="text-sm font-normal text-theme-muted">/ {MAX_COPIER_QUOTA}</span>
          </span>
          <span className="text-[11px] text-theme-muted block mt-1 group-hover:text-cyan transition-colors">
            View subscribers &rarr;
          </span>
        </Link>

        <Link
          href="/earnings"
          className="surface-card rounded-2xl p-5 border border-theme-subtle hover:border-[var(--profit)]/40 transition-colors block group cursor-pointer"
        >
          <div className="flex items-center justify-between text-theme-muted mb-2">
            <span className="text-xs uppercase font-semibold">Monthly Earnings</span>
            <TrendingUp className="w-4 h-4 text-profit" />
          </div>
          <span className="text-2xl font-black font-mono-nums text-profit">
            ${traderShare.toLocaleString()}
          </span>
          <span className="text-[11px] text-theme-muted block mt-1 group-hover:text-profit transition-colors">
            90% payout share &rarr;
          </span>
        </Link>

        <Link
          href="/my-strategy"
          className="surface-card rounded-2xl p-5 border border-theme-subtle hover:border-[var(--warning)]/40 transition-colors block group cursor-pointer"
        >
          <div className="flex items-center justify-between text-theme-muted mb-2">
            <span className="text-xs uppercase font-semibold">MT5 Broadcast</span>
            <Server className="w-4 h-4 text-warning" />
          </div>
          <span className="text-base font-bold text-profit flex items-center gap-1.5 mt-1">
            <span className="w-2 h-2 rounded-full bg-[var(--profit)] animate-pulse" />
            {myStrategy ? 'Connected' : 'Setup Required'}
          </span>
          <span className="text-[11px] text-theme-muted block mt-1 group-hover:text-theme-primary transition-colors">
            {myStrategy?.mt5Server || 'Configure account &rarr;'}
          </span>
        </Link>
      </div>

      {/* Active Strategy Card if configured */}
      {myStrategy ? (
        <div className="surface-card rounded-2xl p-6 border border-theme-subtle flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-center gap-3.5">
            <div className="w-11 h-11 rounded-xl bg-profit/15 text-profit flex items-center justify-center font-black shrink-0">
              <CheckCircle2 className="w-6 h-6" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="text-xs uppercase font-extrabold tracking-wider text-profit">
                  Live Master Strategy
                </span>
                <span className="text-[10px] px-2 py-0.5 rounded-full bg-profit/20 text-profit font-bold">
                  BROADCASTING
                </span>
              </div>
              <h2 className="text-base font-bold text-theme-primary mt-0.5">
                {myStrategy.strategyTitle}
              </h2>
              <p className="text-xs text-theme-muted font-mono-nums mt-0.5">
                Server: {myStrategy.mt5Server} • Login: {myStrategy.mt5Login} • Fee: ${myStrategy.monthlyPrice}/mo
              </p>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <Link
              href="/my-strategy"
              className="px-4 py-2 rounded-xl surface-elevated text-xs font-bold text-theme-primary hover:text-profit border border-theme-subtle flex items-center gap-1.5 transition-colors"
            >
              <Settings className="w-3.5 h-3.5" />
              <span>Edit Strategy & Pricing</span>
            </Link>
          </div>
        </div>
      ) : null}

      {/* How It Works Banner for Real Traders */}
      <div className="surface-card rounded-2xl p-6 border border-theme-subtle bg-gradient-to-r from-[var(--bg-elevated)] to-[var(--bg-surface)]">
        <h2 className="text-base font-bold text-theme-primary flex items-center gap-2">
          <Sparkles className="w-4 h-4 text-profit" />
          How Master Trading Works on AlphaSync
        </h2>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-5 mt-4 text-xs">
          <div className="surface-elevated rounded-xl p-4">
            <div className="w-7 h-7 rounded-lg bg-[var(--profit)]/20 text-profit font-black flex items-center justify-center mb-2">
              1
            </div>
            <h3 className="font-bold text-theme-primary mb-1">Set Subscription Price</h3>
            <p className="text-theme-muted leading-relaxed">
              Decide how much copy traders pay every month to access your trades (e.g. $50/mo).
            </p>
          </div>

          <div className="surface-elevated rounded-xl p-4">
            <div className="w-7 h-7 rounded-lg bg-[var(--cyan)]/20 text-cyan font-black flex items-center justify-center mb-2">
              2
            </div>
            <h3 className="font-bold text-theme-primary mb-1">Drop Investor Password</h3>
            <p className="text-theme-muted leading-relaxed">
              Provide your MT5 server, login, and investor password. Investor passwords are strictly read-only for 100% security.
            </p>
          </div>

          <div className="surface-elevated rounded-xl p-4">
            <div className="w-7 h-7 rounded-lg bg-[var(--profit)]/20 text-profit font-black flex items-center justify-center mb-2">
              3
            </div>
            <h3 className="font-bold text-theme-primary mb-1">Trade & Earn</h3>
            <p className="text-theme-muted leading-relaxed">
              You simply trade on your MT5 as usual. Our engine mirrors your orders to copiers and you earn 90% monthly fees.
            </p>
          </div>
        </div>

        <div className="mt-5 flex justify-end">
          <Link
            href="/my-strategy"
            className="px-5 py-2.5 rounded-xl btn-cta text-xs font-bold inline-flex items-center gap-2 cursor-pointer shadow-md"
          >
            {myStrategy ? 'Manage Strategy & Pricing' : 'Configure Strategy & Pricing'}
            <ArrowRight className="w-4 h-4" />
          </Link>
        </div>
      </div>
    </div>
  );
}
