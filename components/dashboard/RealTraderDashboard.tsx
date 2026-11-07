'use client';

import React from 'react';
import Link from 'next/link';
import {
  ArrowRight,
  Check,
  Clock,
  ExternalLink,
  ShieldCheck,
  TrendingUp,
  UsersRound,
  Wallet,
} from 'lucide-react';
import { useAuth } from '@/context/AuthContext';
import { useTrading } from '@/context/TradingContext';
import { DashboardTab } from '@/components/dashboard/Sidebar';

interface RealTraderDashboardProps {
  currentTab?: DashboardTab;
  onTabChange?: (tab: DashboardTab) => void;
}

export default function RealTraderDashboard({
  currentTab: _currentTab = 'overview',
}: RealTraderDashboardProps) {
  const { user } = useAuth();
  const { strategies, walletBalance, escrowBalance } = useTrading();

  const myStrategy = strategies.find(
    (s) =>
      s.userId === user?.id ||
      s.traderName.toLowerCase() === (user?.name || '').toLowerCase()
  );

  const status = myStrategy?.verifiedStatus;
  const subscribersCount = myStrategy?.subscribersCount || 0;
  const initialBalance = myStrategy?.initialBalance || myStrategy?.balance || 0;
  const currentBalance = myStrategy?.balance || 0;
  const currentEquity = myStrategy?.equity || currentBalance;
  const balanceDelta = Number((currentBalance - initialBalance).toFixed(2));
  const gainPercent = myStrategy?.gainPercent || 0;
  const drawdownPercent = myStrategy?.drawdownPercent || 0;
  const winRatePercent = myStrategy?.winRatePercent || 0;
  const totalTrades = myStrategy?.totalTrades || 0;
  const recentTrades = myStrategy?.recentTrades || [];

  const checklist = [
    {
      label: 'Connect read-only MT5 investor credentials',
      done: Boolean(myStrategy?.mt5Login && myStrategy?.mt5Server),
    },
    {
      label: '90-day track record audit (min 20 trades, max 30% drawdown)',
      done: totalTrades >= 20 && drawdownPercent <= 30,
    },
    {
      label: 'Admin verification & public marketplace listing',
      done: status === 'VERIFIED',
    },
  ];

  const statusBadgeLabel =
    status === 'VERIFIED'
      ? 'Verified & Public'
      : status === 'PAUSED'
      ? 'Auto-Paused (>30% DD)'
      : status === 'REJECTED'
      ? 'Declined (Unlisted)'
      : myStrategy
      ? 'Pending Review (Unlisted)'
      : 'Not Connected';

  return (
    <div className="space-y-8">
      {/* Page Header */}
      <header className="flex flex-col gap-4 border-b border-alpha-border pb-5 sm:flex-row sm:items-end sm:justify-between">
        <div className="space-y-1">
          <h1 className="text-2xl font-semibold tracking-tight text-alpha-navy">
            Trader Dashboard
          </h1>
          <p className="text-sm text-alpha-navy/70">
            Manage your MT5 investor connection, verification status, and subscriber payouts.
          </p>
        </div>
        <div className="flex items-center gap-2">
          {myStrategy && (
            <Link
              href={`/dashboard/traders/${myStrategy.id}`}
              className="inline-flex h-10 items-center justify-center gap-1.5 rounded-lg border border-alpha-border bg-alpha-white px-4 text-xs font-semibold text-alpha-navy transition hover:bg-alpha-border/30"
            >
              <span>Preview Profile</span>
              <ExternalLink className="size-3.5" />
            </Link>
          )}
          <Link
            href="/my-strategy"
            className="inline-flex h-10 items-center justify-center gap-1.5 rounded-lg bg-alpha-orange px-4 text-xs font-semibold text-alpha-navy transition hover:bg-alpha-orange/85"
          >
            <span>{myStrategy ? 'Manage Strategy' : 'Connect MT5 Account'}</span>
            <ArrowRight className="size-3.5" />
          </Link>
        </div>
      </header>

      {/* Top 4 Metric Cards */}
      <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-xl border border-alpha-border bg-alpha-white p-6 space-y-2">
          <div className="flex items-center justify-between">
            <p className="text-xs uppercase tracking-wider text-alpha-navy/70 font-semibold">
              Account Status
            </p>
            <ShieldCheck className="size-4 text-alpha-navy/60" />
          </div>
          <p className="text-xl font-semibold text-alpha-navy">
            {statusBadgeLabel}
          </p>
          <p className="text-xs text-alpha-navy/70">
            {myStrategy ? `${myStrategy.mt5Server} · #${myStrategy.mt5Login}` : 'Investor read-only required'}
          </p>
        </div>

        <Link
          href="/my-subscribers"
          className="rounded-xl border border-alpha-border bg-alpha-white p-6 space-y-2 transition-colors hover:border-alpha-navy"
        >
          <div className="flex items-center justify-between">
            <p className="text-xs uppercase tracking-wider text-alpha-navy/70 font-semibold">
              Subscribers
            </p>
            <UsersRound className="size-4 text-alpha-navy/60" />
          </div>
          <p className="text-2xl font-semibold text-alpha-navy">
            {subscribersCount}
          </p>
          <p className="text-xs text-alpha-navy/70">
            ${myStrategy?.monthlyPrice || 0}/month fee
          </p>
        </Link>

        <Link
          href="/earnings"
          className="rounded-xl border border-alpha-border bg-alpha-white p-6 space-y-2 transition-colors hover:border-alpha-navy"
        >
          <div className="flex items-center justify-between">
            <p className="text-xs uppercase tracking-wider text-alpha-navy/70 font-semibold">
              Withdrawable Wallet
            </p>
            <Wallet className="size-4 text-alpha-navy/60" />
          </div>
          <p className="text-2xl font-semibold text-alpha-navy">
            ${walletBalance.toFixed(2)}
          </p>
          <p className="text-xs text-alpha-navy/70">
            Withdraw-only subscriber earnings
          </p>
        </Link>

        <div className="rounded-xl border border-alpha-border bg-alpha-white p-6 space-y-2">
          <div className="flex items-center justify-between">
            <p className="text-xs uppercase tracking-wider text-alpha-navy/70 font-semibold">
              90-Day Return
            </p>
            <TrendingUp className="size-4 text-alpha-navy/60" />
          </div>
          <p className="text-2xl font-semibold text-alpha-navy">
            {gainPercent >= 0 ? `+${gainPercent.toFixed(1)}%` : `${gainPercent.toFixed(1)}%`}
          </p>
          <p className="text-xs text-alpha-navy/70">
            Max Drawdown: {drawdownPercent.toFixed(1)}%
          </p>
        </div>
      </section>

      {/* Strategy Overview & Verification Checklist */}
      <section className="grid gap-6 lg:grid-cols-3">
        <div className="rounded-xl border border-alpha-border bg-alpha-white p-6 space-y-5 lg:col-span-2">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div className="space-y-1">
              <span className="inline-flex items-center rounded-full border border-alpha-border bg-alpha-white px-2.5 py-0.5 text-xs font-medium text-alpha-navy">
                {statusBadgeLabel}
              </span>
              <h2 className="text-lg font-semibold text-alpha-navy mt-1">
                {myStrategy?.strategyTitle || 'No Strategy Configured Yet'}
              </h2>
              <p className="text-sm text-alpha-navy/70">
                {myStrategy?.description ||
                  'Connect your live MT5 account using your read-only investor password to submit your 90-day track record for verification.'}
              </p>
            </div>
            <Link
              href="/my-strategy"
              className="inline-flex h-9 items-center justify-center rounded-lg border border-alpha-border bg-alpha-white px-3 text-xs font-medium text-alpha-navy transition hover:bg-alpha-border/30"
            >
              Edit Strategy
            </Link>
          </div>

          <div className="grid gap-4 border-t border-alpha-border pt-4 sm:grid-cols-5">
            <div>
              <p className="text-xs text-alpha-navy/70">Connected Balance</p>
              <p className="mt-1 text-lg font-semibold font-mono text-alpha-navy">
                ${initialBalance.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
              </p>
            </div>
            <div>
              <p className="text-xs text-alpha-navy/70">Current Balance</p>
              <p className="mt-1 text-lg font-semibold font-mono text-alpha-navy">
                ${currentEquity.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
              </p>
              {myStrategy && (
                <p className="text-[11px] font-mono font-semibold text-alpha-navy/75">
                  {balanceDelta >= 0 ? `+$${balanceDelta.toLocaleString()}` : `-$${Math.abs(balanceDelta).toLocaleString()}`} since connected
                </p>
              )}
            </div>
            <div>
              <p className="text-xs text-alpha-navy/70">Win Rate (90D)</p>
              <p className="mt-1 text-lg font-semibold text-alpha-navy">
                {winRatePercent.toFixed(1)}%
              </p>
            </div>
            <div>
              <p className="text-xs text-alpha-navy/70">Closed Trades (90D)</p>
              <p className="mt-1 text-lg font-semibold text-alpha-navy">
                {totalTrades}
              </p>
            </div>
            <div>
              <p className="text-xs text-alpha-navy/70">Subscription Price</p>
              <p className="mt-1 text-lg font-semibold text-alpha-navy">
                ${myStrategy?.monthlyPrice || 0} / month
              </p>
            </div>
          </div>
        </div>

        <div className="rounded-xl border border-alpha-border bg-alpha-white p-6 space-y-4">
          <h2 className="text-lg font-semibold text-alpha-navy">
            Verification Checklist
          </h2>
          <ul className="space-y-3 text-sm text-alpha-navy">
            {checklist.map((item) => (
              <li
                key={item.label}
                className="flex items-start gap-2.5 rounded-lg border border-alpha-border p-3"
              >
                <span
                  className={`mt-0.5 flex size-4 shrink-0 items-center justify-center rounded-full ${
                    item.done
                      ? 'bg-alpha-navy text-alpha-white'
                      : 'border border-alpha-border bg-alpha-white text-alpha-navy/40'
                  }`}
                >
                  {item.done ? <Check className="size-2.5" strokeWidth={3} /> : <Clock className="size-2.5" />}
                </span>
                <span className="text-xs leading-relaxed">{item.label}</span>
              </li>
            ))}
          </ul>
        </div>
      </section>

      {/* Recent Trade History */}
      <section className="rounded-xl border border-alpha-border bg-alpha-white p-6 space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-semibold text-alpha-navy">
            Recent Audited Trades
          </h2>
          <span className="inline-flex items-center rounded-full border border-alpha-border bg-alpha-white px-2.5 py-0.5 text-xs font-medium text-alpha-navy">
            {recentTrades.length} Recorded
          </span>
        </div>

        {recentTrades.length > 0 ? (
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left text-sm">
              <thead>
                <tr className="border-b border-alpha-border text-xs uppercase text-alpha-navy/70">
                  <th className="py-3 font-medium">Pair</th>
                  <th className="py-3 font-medium">Side</th>
                  <th className="py-3 font-medium">Lots</th>
                  <th className="py-3 font-medium">Entry → Exit</th>
                  <th className="py-3 text-right font-medium">Result</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-alpha-border">
                {recentTrades.slice(0, 10).map((trade) => (
                  <tr key={trade.id}>
                    <td className="py-3 font-medium text-alpha-navy">
                      {trade.symbol}
                    </td>
                    <td className="py-3 text-alpha-navy">{trade.type}</td>
                    <td className="py-3 text-alpha-navy">{trade.lots}</td>
                    <td className="py-3 text-alpha-navy/70">
                      {trade.openPrice} → {trade.closePrice}
                    </td>
                    <td className="py-3 text-right font-semibold text-alpha-navy">
                      {trade.profit >= 0
                        ? `+$${trade.profit.toFixed(2)}`
                        : `-$${Math.abs(trade.profit).toFixed(2)}`}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <p className="py-6 text-center text-xs text-alpha-navy/70">
            No audited trades synced yet. Connect your read-only MT5 investor credentials in Strategy Settings to pull your 90-day trade history.
          </p>
        )}
      </section>
    </div>
  );
}
