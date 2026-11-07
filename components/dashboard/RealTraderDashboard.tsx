'use client';

import React from 'react';
import Link from 'next/link';
import { useAuth } from '@/context/AuthContext';
import { useTrading } from '@/context/TradingContext';
import { Card, Badge } from '@/components/ui';
import { DashboardTab } from '@/components/dashboard/Sidebar';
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
  Clock,
  AlertTriangle,
  Lock,
} from 'lucide-react';

interface RealTraderDashboardProps {
  currentTab?: DashboardTab;
  onTabChange?: (tab: DashboardTab) => void;
}

export default function RealTraderDashboard({ currentTab: _currentTab = 'overview' }: RealTraderDashboardProps) {
  const { user } = useAuth();
  const { strategies, walletBalance, escrowBalance } = useTrading();

  // Find user's existing registered strategy
  const myStrategy = strategies.find(
    (s) => s.userId === user?.id || s.traderName.toLowerCase() === (user?.name || '').toLowerCase()
  );

  // 1 Strategy Limit & 5-Copier Quota for Phase 1
  const MAX_COPIER_QUOTA = 5;
  const subscribersCount = myStrategy?.subscribersCount || 0;
  const currentPrice = myStrategy?.monthlyPrice || 0;
  const status = myStrategy?.verifiedStatus;

  return (
    <div className="space-y-6 animate-fade-in">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-black tracking-tight text-theme-primary">
            Real Trader Portal
          </h1>
          <p className="text-sm text-theme-muted mt-1">
            Welcome, {user?.name || 'Trader'}. Connect your read-only MT5 investor account, complete your 90-day verification, and withdraw subscriber payouts.
          </p>
        </div>

        <Link
          href="/admin"
          className="px-3.5 py-2 rounded-xl surface-elevated border border-theme-subtle text-xs font-bold text-warning hover:text-theme-primary inline-flex items-center gap-1.5 shrink-0 transition-colors"
        >
          <ShieldCheck className="w-4 h-4 text-warning" />
          <span>Admin Verification Center</span>
        </Link>
      </div>

      {/* Quick Stats Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <Link href="/my-strategy" className="block group cursor-pointer">
          <Card hoverable padding="md">
            <div className="flex items-center justify-between text-theme-muted mb-2">
              <span className="text-xs uppercase font-semibold">Monthly Fee</span>
              <DollarSign className="w-4 h-4 text-profit" />
            </div>
            <span className="text-2xl font-black font-mono-nums text-theme-primary">
              ${currentPrice}
            </span>
            <span className="text-[11px] text-theme-muted block mt-1 group-hover:text-profit transition-colors">
              Per subscriber/month &rarr;
            </span>
          </Card>
        </Link>

        <Link href="/my-subscribers" className="block group cursor-pointer">
          <Card hoverable padding="md">
            <div className="flex items-center justify-between text-theme-muted mb-2">
              <span className="text-xs uppercase font-semibold">Active Subscribers</span>
              <Users className="w-4 h-4 text-cyan" />
            </div>
            <span className="text-2xl font-black font-mono-nums text-theme-primary">
              {subscribersCount} <span className="text-sm font-normal text-theme-muted">/ {MAX_COPIER_QUOTA}</span>
            </span>
            <span className="text-[11px] text-theme-muted block mt-1 group-hover:text-cyan transition-colors">
              View connected copiers &rarr;
            </span>
          </Card>
        </Link>

        <Link href="/earnings" className="block group cursor-pointer">
          <Card hoverable padding="md">
            <div className="flex items-center justify-between text-theme-muted mb-2">
              <span className="text-xs uppercase font-semibold">Withdrawable Wallet</span>
              <TrendingUp className="w-4 h-4 text-profit" />
            </div>
            <span className="text-2xl font-black font-mono-nums text-profit">
              ${walletBalance.toFixed(2)}
            </span>
            <span className="text-[11px] text-theme-muted block mt-1 group-hover:text-profit transition-colors">
              +${escrowBalance.toFixed(2)} in 30D Escrow &rarr;
            </span>
          </Card>
        </Link>

        <Link href="/my-strategy" className="block group cursor-pointer">
          <Card hoverable padding="md">
            <div className="flex items-center justify-between text-theme-muted mb-2">
              <span className="text-xs uppercase font-semibold">Verification Status</span>
              <Server className="w-4 h-4 text-warning" />
            </div>
            {status === 'VERIFIED' ? (
              <span className="text-base font-bold text-profit flex items-center gap-1.5 mt-1">
                <span className="w-2 h-2 rounded-full bg-[var(--profit)] animate-pulse" />
                Verified & Public
              </span>
            ) : status === 'PAUSED' ? (
              <span className="text-base font-bold text-loss flex items-center gap-1.5 mt-1">
                <AlertTriangle className="w-4 h-4 text-loss" />
                Auto-Paused (&gt;30% DD)
              </span>
            ) : status === 'REJECTED' ? (
              <span className="text-base font-bold text-loss flex items-center gap-1.5 mt-1">
                Declined (Unlisted)
              </span>
            ) : myStrategy ? (
              <span className="text-base font-bold text-warning flex items-center gap-1.5 mt-1">
                <Clock className="w-4 h-4 text-warning" />
                Pending Review (Unlisted)
              </span>
            ) : (
              <span className="text-base font-bold text-theme-muted flex items-center gap-1.5 mt-1">
                Setup Required
              </span>
            )}
            <span className="text-[11px] text-theme-muted block mt-1 group-hover:text-theme-primary transition-colors">
              {myStrategy?.mt5Server || 'Connect Investor MT5'} &rarr;
            </span>
          </Card>
        </Link>
      </div>

      {/* Active Strategy Status Card if configured */}
      {myStrategy ? (
        <Card padding="md" className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-center gap-3.5">
            <div
              className={`w-11 h-11 rounded-xl flex items-center justify-center font-black shrink-0 ${
                status === 'VERIFIED'
                  ? 'bg-profit/15 text-profit'
                  : status === 'PAUSED' || status === 'REJECTED'
                  ? 'bg-loss/15 text-loss'
                  : 'bg-warning/15 text-warning'
              }`}
            >
              {status === 'VERIFIED' ? (
                <CheckCircle2 className="w-6 h-6" />
              ) : status === 'PAUSED' || status === 'REJECTED' ? (
                <AlertTriangle className="w-6 h-6" />
              ) : (
                <Clock className="w-6 h-6" />
              )}
            </div>
            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <span className="text-xs uppercase font-extrabold tracking-wider text-theme-primary">
                  {myStrategy.strategyTitle}
                </span>
                {status === 'VERIFIED' ? (
                  <Badge variant="profit" pulse size="xs">
                    VERIFIED &amp; LISTED ON BROWSE TRADERS
                  </Badge>
                ) : status === 'PAUSED' ? (
                  <Badge variant="loss" size="xs">
                    AUTO-PAUSED (DRAWDOWN &gt; 30% &bull; COPIERS REFUNDED)
                  </Badge>
                ) : status === 'REJECTED' ? (
                  <Badge variant="loss" size="xs">
                    DECLINED (UNLISTED)
                  </Badge>
                ) : (
                  <Badge variant="warning" size="xs">
                    UNLISTED &bull; PENDING 90-DAY ADMIN VERIFICATION
                  </Badge>
                )}
              </div>
              <p className="text-xs text-theme-muted font-mono-nums mt-1">
                Server: {myStrategy.mt5Server} (#{myStrategy.mt5Login}) &bull; 90D Trades: {myStrategy.totalTrades || 0} &bull; Max Drawdown: {(myStrategy.drawdownPercent || 0).toFixed(1)}% &bull; Fee: ${myStrategy.monthlyPrice}/mo
              </p>
              {status !== 'VERIFIED' && (
                <p className="text-[11px] text-theme-secondary mt-1">
                  {status === 'PENDING_REVIEW'
                    ? 'Your profile exists on the website (click Preview Profile), but it is hidden from public Browse Traders until your 90-day trade history is verified.'
                    : myStrategy.rejectionReason}
                </p>
              )}
            </div>
          </div>

          <div className="flex items-center gap-2.5 shrink-0">
            <Link
              href={`/dashboard/traders/${myStrategy.id}`}
              className="px-3.5 py-2 rounded-xl surface-elevated text-xs font-bold text-cyan border border-theme-subtle flex items-center gap-1.5 transition-colors"
            >
              <span>Preview Profile</span>
              <ExternalLink className="w-3.5 h-3.5" />
            </Link>
            <Link
              href="/my-strategy"
              className="px-4 py-2 rounded-xl surface-elevated text-xs font-bold text-theme-primary hover:text-profit border border-theme-subtle flex items-center gap-1.5 transition-colors"
            >
              <Settings className="w-3.5 h-3.5" />
              <span>Audit &amp; Settings</span>
            </Link>
          </div>
        </Card>
      ) : null}

      {/* How It Works Banner for Real Traders */}
      <Card padding="lg" className="bg-gradient-to-r from-[var(--bg-elevated)] to-[var(--bg-surface)]">
        <h2 className="text-base font-bold text-theme-primary flex items-center gap-2">
          <Sparkles className="w-4 h-4 text-profit" />
          Real Trader Verification &amp; 30-Day Win-Guarantee Rules
        </h2>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-5 mt-4 text-xs">
          <div className="surface-elevated rounded-xl p-4">
            <div className="w-7 h-7 rounded-lg bg-[var(--cyan)]/20 text-cyan font-black flex items-center justify-center mb-2">
              <Lock className="w-3.5 h-3.5" />
            </div>
            <h3 className="font-bold text-theme-primary mb-1">1. Investor Password &amp; 90-Day Audit</h3>
            <p className="text-theme-muted leading-relaxed">
              Connect using only your <strong>Read-Only Investor Password</strong>. We inspect your past 3 months (90 days) of trades (min 20–30 trades, max 25–30% drawdown) before listing you publicly.
            </p>
          </div>

          <div className="surface-elevated rounded-xl p-4">
            <div className="w-7 h-7 rounded-lg bg-[var(--profit)]/20 text-profit font-black flex items-center justify-center mb-2">
              2
            </div>
            <h3 className="font-bold text-theme-primary mb-1">2. Withdraw-Only Trader Wallet</h3>
            <p className="text-theme-muted leading-relaxed">
              You only earn when you have subscribers connected to you. Subscriber fees are held in a 30-day escrow and unlock for withdrawal when you finish the month in profit.
            </p>
          </div>

          <div className="surface-elevated rounded-xl p-4">
            <div className="w-7 h-7 rounded-lg bg-warning/20 text-warning font-black flex items-center justify-center mb-2">
              3
            </div>
            <h3 className="font-bold text-theme-primary mb-1">3. Auto-Pause &amp; Copier Refund</h3>
            <p className="text-theme-muted leading-relaxed">
              If you do not win in a new subscriber&apos;s first month—or if your drawdown exceeds 30%—your strategy auto-pauses and the subscriber gets refunded to subscribe to another trader.
            </p>
          </div>
        </div>

        <div className="mt-5 flex justify-end">
          <Link
            href="/my-strategy"
            className="px-5 py-2.5 rounded-xl btn-cta text-xs font-bold inline-flex items-center gap-2 cursor-pointer shadow-md"
          >
            {myStrategy ? 'View 90-Day Audit & Strategy Settings' : 'Connect Investor Account for Verification'}
            <ArrowRight className="w-4 h-4" />
          </Link>
        </div>
      </Card>
    </div>
  );
}
