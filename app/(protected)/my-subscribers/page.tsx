'use client';

import React, { Suspense } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useTrading } from '@/context/TradingContext';
import { useAuth } from '@/context/AuthContext';
import DashboardSidebar from '@/components/dashboard/Sidebar';
import { Card, Badge } from '@/components/ui';
import {
  Users,
  DollarSign,
  Zap,
} from 'lucide-react';

export default function MySubscribersPage() {
  const router = useRouter();
  const { user } = useAuth();
  const { subscriptions } = useTrading();

  React.useEffect(() => {
    if (user && user.role !== 'TRADER') {
      router.replace('/dashboard');
    }
  }, [user, router]);

  const activeSubs = subscriptions.filter((s) => s.status === 'ACTIVE');
  const totalMonthlyRevenue = activeSubs.length * 49;

  return (
    <div className="min-h-screen surface-base text-theme-primary font-sans flex flex-col lg:flex-row">
      {/* ── SIDEBAR NAVIGATION ── */}
      <Suspense fallback={<div className="w-64 bg-[var(--bg-surface)] hidden lg:block" />}>
        <DashboardSidebar
          currentTab="subscribers"
          setCurrentTab={() => {}}
        />
      </Suspense>

      {/* ── MAIN CONTENT ── */}
      <main className="flex-1 min-w-0 overflow-x-clip lg:ml-64 pt-14 lg:pt-0 min-h-screen flex flex-col">
        {/* Top Header */}
        <header className="border-b border-theme-subtle bg-[var(--bg-surface)]/80 backdrop-blur-md px-4 sm:px-8 py-3 flex flex-wrap items-center justify-between gap-2 sticky top-14 lg:top-0 z-20">
          <div className="flex min-w-0 items-center gap-2">
            <Link
              href="/dashboard"
              className="text-xs text-theme-muted hover:text-theme-primary transition-colors flex items-center gap-1 font-semibold shrink-0"
            >
              Dashboard
            </Link>
            <span className="text-theme-muted text-xs shrink-0">/</span>
            <span className="text-xs font-bold text-theme-primary truncate">My Subscribers</span>
          </div>

          <div className="flex flex-wrap shrink-0 items-center gap-2">
            <Link
              href="/wallet"
              className="px-2.5 sm:px-3 py-1.5 rounded-xl surface-elevated text-xs font-bold text-theme-muted hover:text-theme-primary border border-theme-subtle transition-colors whitespace-nowrap"
            >
              <span className="sm:hidden">Wallet</span>
              <span className="hidden sm:inline">Wallet &amp; Subscriptions</span>
            </Link>
            <Link
              href="/earnings"
              className="px-2.5 sm:px-3.5 py-1.5 rounded-xl surface-elevated text-xs font-bold text-profit border border-profit/30 flex items-center gap-1.5 transition-colors whitespace-nowrap"
            >
              <DollarSign className="w-3.5 h-3.5 shrink-0" />
              <span>Earnings</span>
            </Link>
          </div>
        </header>

        <div className="flex-1 p-4 sm:p-6 lg:p-8 max-w-6xl w-full mx-auto space-y-6">
          {/* ── HERO BANNER ── */}
          <Card className="flex flex-col md:flex-row md:items-center justify-between gap-4 sm:gap-6">
            <div className="space-y-1 min-w-0">
              <div className="flex items-start sm:items-center gap-2.5">
                <div className="w-10 h-10 shrink-0 rounded-xl bg-profit/15 text-profit flex items-center justify-center font-black">
                  <Users className="w-5 h-5" />
                </div>
                <div className="min-w-0">
                  <h1 className="text-xl sm:text-2xl font-black tracking-tight text-theme-primary">
                    My Copy Subscribers
                  </h1>
                  <p className="text-xs text-theme-muted mt-0.5">
                    Accounts currently copying your live trades.
                  </p>
                </div>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2.5 sm:gap-3 w-full md:w-auto">
              <div className="surface-elevated px-4 py-2.5 rounded-xl border border-theme-subtle flex-1 sm:flex-initial">
                <span className="text-[10px] uppercase font-bold text-theme-muted block">Active Subscribers</span>
                <span className="text-base font-black font-mono-nums text-profit block mt-0.5">
                  {activeSubs.length} Traders
                </span>
              </div>
              <div className="surface-elevated px-4 py-2.5 rounded-xl border border-theme-subtle flex-1 sm:flex-initial">
                <span className="text-[10px] uppercase font-bold text-theme-muted block">Monthly MRR</span>
                <span className="text-base font-black font-mono-nums text-theme-primary block mt-0.5">
                  ${totalMonthlyRevenue.toLocaleString()}
                </span>
              </div>
            </div>
          </Card>

          {/* ── SUBSCRIBERS TABLE ── */}
          <Card className="space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-theme-subtle">
              <h3 className="text-base font-bold text-theme-primary flex items-center gap-2">
                <span>Active Copier List</span>
                <Badge variant="profit" size="xs">
                  {activeSubs.length}
                </Badge>
              </h3>
            </div>

            {activeSubs.length > 0 ? (
              <div className="overflow-x-auto -mx-4 px-4 sm:mx-0 sm:px-0">
                <table className="w-full min-w-[780px] text-left text-xs font-sans">
                  <thead>
                    <tr className="border-b border-theme-subtle text-theme-muted text-[10px] uppercase tracking-wider">
                      <th className="py-2.5 px-2.5 font-bold whitespace-nowrap">Subscriber</th>
                      <th className="py-2.5 px-2.5 font-bold whitespace-nowrap">MT5 Broker Account</th>
                      <th className="py-2.5 px-2.5 font-bold whitespace-nowrap">Connected Capital</th>
                      <th className="py-2.5 px-2.5 font-bold whitespace-nowrap">Current Balance</th>
                      <th className="py-2.5 px-2.5 font-bold whitespace-nowrap">Sizing Mode</th>
                      <th className="py-2.5 px-2.5 font-bold whitespace-nowrap">Subscribed Date</th>
                      <th className="py-2.5 px-2.5 font-bold text-right whitespace-nowrap">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-theme-subtle font-mono-nums">
                    {activeSubs.map((sub, idx) => {
                      const initCap = sub.initialBalance || 0;
                      const currCap = sub.currentEquity ?? sub.currentBalance ?? initCap;
                      const diff = Number((currCap - initCap).toFixed(2));
                      return (
                        <tr key={sub.id} className="hover:bg-[var(--bg-elevated)] transition-colors">
                          <td className="py-3 px-2.5 font-bold text-theme-primary font-sans whitespace-nowrap">
                            <div className="flex items-center gap-2">
                              <div className="w-7 h-7 shrink-0 rounded-lg bg-profit/15 text-profit flex items-center justify-center font-bold text-xs">
                                C{idx + 1}
                              </div>
                              <div>
                                <span className="block">Copier #{sub.copierUserId?.slice(-6) || '200218'}</span>
                                <span className="text-[10px] text-theme-muted font-normal">{sub.strategyTitle}</span>
                              </div>
                            </div>
                          </td>
                          <td className="py-3 px-2.5 text-theme-muted whitespace-nowrap">
                            {sub.mt5Server} (#{sub.mt5Login})
                          </td>
                          <td className="py-3 px-2.5 font-bold text-theme-primary whitespace-nowrap">
                            ${initCap.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                          </td>
                          <td className="py-3 px-2.5 whitespace-nowrap">
                            <span className="font-bold text-profit block">
                              ${currCap.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                            </span>
                            {initCap > 0 && (
                              <span className="text-[10px] text-theme-muted">
                                {diff >= 0 ? `+$${diff.toLocaleString()}` : `-$${Math.abs(diff).toLocaleString()}`}
                              </span>
                            )}
                          </td>
                          <td className="py-3 px-2.5 text-cyan font-bold whitespace-nowrap">
                            {sub.lotSizingMode || 'PROPORTIONAL'} ({sub.lotMultiplier || 1.0}x)
                          </td>
                          <td className="py-3 px-2.5 text-theme-muted whitespace-nowrap">
                            {sub.startDate ? new Date(sub.startDate).toLocaleDateString() : 'N/A'}
                          </td>
                          <td className="py-3 px-2.5 text-right whitespace-nowrap">
                            <Badge variant="profit" pulse size="xs">
                              Copying
                            </Badge>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            ) : (
              <Card className="text-center py-12 space-y-3">
                <Users className="w-8 h-8 text-theme-muted mx-auto mb-1" />
                <p className="font-bold text-sm text-theme-primary">No Active Subscribers Yet</p>
                <p className="text-xs text-theme-muted max-w-sm mx-auto">
                  As copy traders discover and subscribe to your strategy on the leaderboard, they will appear here.
                </p>
                <div className="flex flex-wrap items-center justify-center gap-2 pt-2">
                  <Link
                    href="/my-strategy"
                    className="btn-cta px-4 py-2 rounded-xl text-xs font-bold inline-flex items-center gap-1.5 shadow-md"
                  >
                    <Zap className="w-3.5 h-3.5" />
                    <span>Configure Master Strategy</span>
                  </Link>
                  <Link
                    href="/wallet"
                    className="px-4 py-2 rounded-xl surface-elevated text-xs font-bold text-theme-primary hover:text-profit border border-theme-subtle inline-flex items-center gap-1.5"
                  >
                    <span>View Traders You&apos;re Copying</span>
                  </Link>
                </div>
              </Card>
            )}
          </Card>
        </div>
      </main>
    </div>
  );
}
