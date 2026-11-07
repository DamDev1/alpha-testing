'use client';

import React, { useMemo, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  ArrowRight,
  CandlestickChart,
  Check,
  Compass,
  Link2,
  RefreshCw,
  Search,
  Shield,
  SlidersHorizontal,
  Sparkles,
  Wallet,
} from 'lucide-react';
import { useAuth } from '@/context/AuthContext';
import { useTrading } from '@/context/TradingContext';
import { useCopierAccounts } from '@/lib/queries';
import { TraderStrategy } from '@/types';

interface CopierOverviewProps {
  onNavigate: (tab: 'browse' | 'subscriptions' | 'trades' | 'copier-mt5') => void;
}

const onboardingSteps = [
  {
    step: '01',
    title: 'Connect your MT5 account',
    description:
      'Link your broker trading account so copied trades can run in your account.',
    Icon: Link2,
    active: true,
    href: '/my-mt5-accounts',
  },
  {
    step: '02',
    title: 'Discover verified strategies',
    description:
      'Compare master traders by return, drawdown, and risk profile.',
    Icon: Compass,
    active: false,
    href: '/browse-traders',
  },
  {
    step: '03',
    title: 'Start copying with control',
    description:
      'Set your copy amount, stop level, and trade limits before activating.',
    Icon: Shield,
    active: false,
    href: '/my-subscription',
  },
];

function MetricCard({
  children,
  className = '',
  id,
}: {
  children: React.ReactNode;
  className?: string;
  id?: string;
}) {
  return (
    <section
      id={id}
      className={`flex flex-col justify-between rounded-xl border border-alpha-border bg-alpha-white p-6 ${className}`}
    >
      {children}
    </section>
  );
}

function StrategyCard({
  strategy,
  onView,
}: {
  strategy: TraderStrategy;
  onView: (id: string) => void;
}) {
  const initials = strategy.traderName.slice(0, 2).toUpperCase();
  const isLowDd = (strategy.drawdownPercent || 0) <= 10;

  return (
    <article className="flex flex-col rounded-xl border border-alpha-border bg-alpha-white p-5 transition-colors hover:border-alpha-navy">
      <div className="mb-4 flex items-start justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="flex size-10 shrink-0 items-center justify-center rounded-lg border border-alpha-border bg-alpha-border/50 text-sm font-bold text-alpha-navy">
            {initials}
          </div>
          <div>
            <div className="flex items-center gap-1.5">
              <h3 className="text-sm font-semibold text-alpha-black">
                {strategy.strategyTitle}
              </h3>
              <span
                aria-label="Verified strategy"
                className="inline-flex size-4 items-center justify-center rounded-full bg-alpha-navy text-alpha-white"
              >
                <Check aria-hidden="true" className="size-2.5" strokeWidth={3} />
              </span>
            </div>
            <p className="text-xs text-alpha-navy/70">by {strategy.traderName}</p>
          </div>
        </div>
        <span className="rounded border border-alpha-border bg-alpha-border/50 px-2 py-0.5 text-[10px] font-semibold uppercase text-alpha-navy">
          {isLowDd ? 'Conservative' : 'Active'}
        </span>
      </div>

      <div className="my-2 grid grid-cols-3 gap-2 rounded-lg border border-alpha-border bg-alpha-border/25 p-3">
        <div>
          <span className="block text-[10px] text-alpha-navy/70">Return</span>
          <span className="text-sm font-bold text-alpha-navy">
            +{(strategy.gainPercent || 0).toFixed(1)}%
          </span>
        </div>
        <div className="border-x border-alpha-border px-2">
          <span className="block text-[10px] text-alpha-navy/70">Drawdown</span>
          <span className="text-sm font-semibold text-alpha-black">
            {(strategy.drawdownPercent || 0).toFixed(1)}%
          </span>
        </div>
        <div className="pl-1">
          <span className="block text-[10px] text-alpha-navy/70">Win Rate</span>
          <span className="text-sm font-semibold text-alpha-black">
            {(strategy.winRatePercent || 0).toFixed(1)}%
          </span>
        </div>
      </div>

      <div className="mt-4 flex items-center justify-between gap-2 border-t border-alpha-border pt-3">
        <span className="text-xs font-semibold text-alpha-navy">
          ${strategy.monthlyPrice}/mo · {strategy.subscribersCount || 0} copiers
        </span>
        <button
          type="button"
          onClick={() => onView(strategy.id)}
          className="rounded-lg bg-alpha-navy px-4 py-1.5 text-xs font-medium text-alpha-white transition-colors hover:bg-alpha-black cursor-pointer"
        >
          View Strategy
        </button>
      </div>
    </article>
  );
}

export default function CopierOverview({ onNavigate }: CopierOverviewProps) {
  const router = useRouter();
  const { user } = useAuth();
  const {
    strategies,
    subscriptions,
    openPositions,
    walletBalance,
    escrowBalance,
    refreshPositions,
  } = useTrading();
  const { data: accountsData } = useCopierAccounts();

  const accounts = accountsData?.accounts || [];
  const activeSubs = subscriptions.filter((s) => s.status === 'ACTIVE');
  const verifiedStrategies = useMemo(
    () => strategies.filter((s) => s.verifiedStatus === 'VERIFIED'),
    [strategies]
  );

  const [search, setSearch] = useState('');
  const [buyOnly, setBuyOnly] = useState(false);
  const [updatedAt, setUpdatedAt] = useState('');

  const filteredStrategies = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return verifiedStrategies;
    return verifiedStrategies.filter((s) =>
      `${s.strategyTitle} ${s.traderName} ${s.description || ''}`
        .toLowerCase()
        .includes(q)
    );
  }, [verifiedStrategies, search]);

  const visiblePositions = useMemo(
    () =>
      buyOnly
        ? openPositions.filter((position) => position.type === 'BUY')
        : openPositions,
    [buyOnly, openPositions]
  );

  const totalAccountEquity = accounts.reduce(
    (sum: number, acc: { equity?: number; balance?: number }) =>
      sum + (acc.equity ?? acc.balance ?? 0),
    0
  );
  const totalFloatingPnL = openPositions.reduce(
    (sum, p) => sum + (p.floatingProfit || 0),
    0
  );
  const hasConnectedMT5 = accounts.length > 0 || activeSubs.length > 0;

  if (!hasConnectedMT5) {
    return (
      <div className="flex flex-col gap-6">
        {/* Welcome & Onboarding */}
        <section
          aria-labelledby="welcome-heading"
          className="rounded-2xl border border-alpha-border bg-alpha-white p-5 sm:p-7"
        >
          <div className="flex flex-col gap-6 lg:flex-row lg:items-center lg:justify-between">
            <div className="max-w-2xl">
              <div className="mb-3 inline-flex items-center gap-2 rounded-full border border-alpha-border bg-alpha-border/35 px-3 py-1">
                <span className="size-2 rounded-full bg-alpha-orange" />
                <span className="text-[11px] font-semibold uppercase tracking-wider text-alpha-navy">
                  Copier account ready
                </span>
              </div>
              <h1
                id="welcome-heading"
                className="text-2xl font-semibold tracking-tight text-alpha-black sm:text-3xl"
              >
                Welcome, {user?.name?.split(' ')[0] || 'Trader'}. Connect your MT5 account to start copying.
              </h1>
              <p className="mt-2 text-sm leading-relaxed text-alpha-navy/70">
                Your capital stays with your broker. Connect your MT5 trading account, fund your subscription wallet, or explore verified strategies first.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-3">
              <Link
                href="/my-mt5-accounts"
                className="inline-flex min-h-11 items-center justify-center gap-2 rounded-lg bg-alpha-orange px-5 py-2.5 text-sm font-semibold text-alpha-navy transition-colors hover:bg-alpha-orange/85"
              >
                Connect MT5 Account
                <ArrowRight aria-hidden="true" className="size-4" />
              </Link>
              <Link
                href="/my-subscription"
                className="inline-flex min-h-11 items-center justify-center gap-2 rounded-lg border border-alpha-border bg-alpha-white px-4 py-2.5 text-sm font-semibold text-alpha-navy transition-colors hover:bg-alpha-border/40"
              >
                Wallet: ${walletBalance.toFixed(2)}
              </Link>
            </div>
          </div>

          <div className="mt-6 grid grid-cols-1 gap-3 border-t border-alpha-border pt-6 md:grid-cols-3">
            {onboardingSteps.map(({ active, description, href, Icon, step, title }) => (
              <Link
                key={step}
                href={href}
                className={`rounded-xl border p-4 transition-colors hover:border-alpha-navy ${
                  active
                    ? 'border-alpha-navy bg-alpha-white'
                    : 'border-alpha-border bg-alpha-white/80'
                }`}
              >
                <div className="mb-3 flex items-center justify-between gap-2">
                  <span className="flex size-8 items-center justify-center rounded-lg bg-alpha-border/60 text-alpha-navy">
                    <Icon aria-hidden="true" className="size-4" />
                  </span>
                  <span className="text-[11px] font-semibold uppercase tracking-wider text-alpha-navy/60">
                    Step {step}
                  </span>
                </div>
                <h2 className="text-sm font-semibold text-alpha-black">{title}</h2>
                <p className="mt-1 text-xs leading-relaxed text-alpha-navy/70">
                  {description}
                </p>
              </Link>
            ))}
          </div>
        </section>

        {/* Empty Account Overview */}
        <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
          <div className="rounded-xl border border-alpha-border bg-alpha-white p-5">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-semibold uppercase tracking-wider text-alpha-navy/65">
                Subscription Wallet
              </span>
              <Wallet aria-hidden="true" className="size-4 text-alpha-navy/55" />
            </div>
            <p className="mt-3 text-2xl font-bold tracking-tight text-alpha-navy">
              ${walletBalance.toFixed(2)}
            </p>
            <p className="mt-1 text-xs text-alpha-navy/65">
              Fund-only · 100% refunded if trader doesn&apos;t win in 30 days
            </p>
          </div>

          <div className="rounded-xl border border-alpha-border bg-alpha-white p-5">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-semibold uppercase tracking-wider text-alpha-navy/65">
                Active Strategies
              </span>
              <Sparkles aria-hidden="true" className="size-4 text-alpha-navy/55" />
            </div>
            <p className="mt-3 text-2xl font-bold tracking-tight text-alpha-navy">
              {activeSubs.length}
            </p>
            <p className="mt-1 text-xs text-alpha-navy/65">
              Choose a verified master trader when you are ready
            </p>
          </div>

          <div className="rounded-xl border border-alpha-border bg-alpha-white p-5">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-semibold uppercase tracking-wider text-alpha-navy/65">
                30-Day Win-Guarantee Escrow
              </span>
              <Shield aria-hidden="true" className="size-4 text-alpha-navy/55" />
            </div>
            <p className="mt-3 text-2xl font-bold tracking-tight text-alpha-navy">
              ${escrowBalance.toFixed(2)}
            </p>
            <p className="mt-1 text-xs text-alpha-navy/65">
              Protected subscription fees in active 30-day cycles
            </p>
          </div>
        </div>

        {/* Verified Strategies Marketplace */}
        <section id="strategies" className="flex flex-col gap-4">
          <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-end">
            <div>
              <h2 className="text-base font-semibold tracking-tight text-alpha-black">
                Verified Strategies to Explore
              </h2>
              <p className="text-xs text-alpha-navy/70">
                90-day audited MT5 master traders available on the marketplace
              </p>
            </div>
            <div className="relative w-full sm:w-64">
              <Search
                aria-hidden="true"
                className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-alpha-navy/60"
              />
              <input
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search strategies..."
                aria-label="Search strategies"
                className="h-9 w-full rounded-lg border border-alpha-border bg-alpha-white pl-9 pr-3 text-xs text-alpha-black placeholder:text-alpha-navy/60 focus:border-alpha-navy focus:outline-none"
              />
            </div>
          </div>

          {filteredStrategies.length > 0 ? (
            <div className="grid grid-cols-1 gap-5 md:grid-cols-2 xl:grid-cols-3">
              {filteredStrategies.map((strategy) => (
                <StrategyCard
                  key={strategy.id}
                  strategy={strategy}
                  onView={(id) => router.push(`/dashboard/traders/${id}`)}
                />
              ))}
            </div>
          ) : (
            <div className="rounded-xl border border-alpha-border bg-alpha-white p-8 text-center">
              <p className="text-sm font-semibold text-alpha-black">
                No verified strategies yet
              </p>
              <p className="mt-1 text-xs text-alpha-navy/70">
                Strategies will appear here once master traders pass the 90-day MT5 audit and admin verification.
              </p>
            </div>
          )}
        </section>

        {/* Empty Positions */}
        <section
          id="positions"
          aria-labelledby="empty-positions-title"
          className="rounded-xl border border-alpha-border bg-alpha-white p-6 text-center sm:p-8"
        >
          <div className="mx-auto flex size-11 items-center justify-center rounded-xl bg-alpha-border/50 text-alpha-navy">
            <CandlestickChart aria-hidden="true" className="size-5" />
          </div>
          <h2 id="empty-positions-title" className="mt-3 text-base font-semibold text-alpha-black">
            No copied positions yet
          </h2>
          <p className="mx-auto mt-1 max-w-md text-xs leading-relaxed text-alpha-navy/70">
            Once your MT5 account is connected and you start copying a strategy, live positions and P&amp;L will appear here.
          </p>
          <Link
            href="/my-mt5-accounts"
            className="mt-4 inline-flex min-h-10 items-center justify-center gap-2 rounded-lg bg-alpha-navy px-4 py-2 text-xs font-semibold text-alpha-white transition-colors hover:bg-alpha-black"
          >
            Connect MT5 Account
            <ArrowRight aria-hidden="true" className="size-3.5" />
          </Link>
        </section>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-6">
      {/* Top 3 Metric Cards */}
      <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
        <MetricCard className="xl:col-span-5">
          <div className="flex flex-col gap-2">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-semibold uppercase tracking-wider text-alpha-navy/70">
                Total MT5 Equity
              </span>
              <Wallet aria-hidden="true" className="size-5 text-alpha-navy/50" />
            </div>
            <div className="mt-1 flex items-baseline gap-2">
              <span className="text-3xl font-bold tracking-tight text-alpha-navy">
                ${totalAccountEquity.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
              </span>
              <span className="text-xs text-alpha-navy/70">USD</span>
            </div>
          </div>
          <div className="mt-5 grid grid-cols-2 gap-4 border-t border-alpha-border pt-5">
            <div className="flex flex-col">
              <span className="text-xs text-alpha-navy/70">Floating P&amp;L</span>
              <div className="mt-0.5 flex flex-wrap items-center gap-1">
                <span className="text-sm font-semibold text-alpha-navy">
                  {totalFloatingPnL >= 0
                    ? `+$${totalFloatingPnL.toFixed(2)}`
                    : `-$${Math.abs(totalFloatingPnL).toFixed(2)}`}
                </span>
              </div>
            </div>
            <div className="flex flex-col">
              <span className="text-xs text-alpha-navy/70">Subscription Wallet</span>
              <div className="mt-0.5 flex flex-wrap items-center gap-1">
                <span className="text-sm font-semibold text-alpha-navy">
                  ${walletBalance.toFixed(2)}
                </span>
                <span className="rounded bg-alpha-border px-1.5 py-0.5 text-[10px] font-medium text-alpha-navy">
                  ${escrowBalance.toFixed(0)} Escrow
                </span>
              </div>
            </div>
          </div>
        </MetricCard>

        <MetricCard className="xl:col-span-4">
          <div className="flex flex-col gap-3">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[11px] font-semibold uppercase tracking-wider text-alpha-navy/70">
                Portfolio Deployment
              </span>
              <span className="inline-flex items-center gap-1 rounded-full bg-alpha-border px-2 py-0.5 text-[10px] font-semibold text-alpha-navy">
                <span className="size-1.5 rounded-full bg-alpha-orange" />
                Synchronized
              </span>
            </div>
            <div>
              <div className="text-base font-semibold text-alpha-black">
                {activeSubs.length} Active {activeSubs.length === 1 ? 'Strategy' : 'Strategies'}
              </div>
              <p className="mt-0.5 text-xs text-alpha-navy/70">
                Connected MT5 Accounts:{' '}
                <strong className="font-semibold text-alpha-black">
                  {accounts.length}
                </strong>
              </p>
            </div>
          </div>
          <div className="flex flex-col gap-2 pt-4">
            <div className="flex items-center justify-between text-xs text-alpha-navy/70">
              <span>30-Day Win-Guarantee</span>
              <span className="font-semibold text-alpha-black">Active</span>
            </div>
            <Link
              href="/my-mt5-accounts"
              className="mt-1 inline-flex items-center gap-1 text-sm font-medium text-alpha-navy transition-colors hover:text-alpha-orange"
            >
              Manage MT5 Accounts
              <ArrowRight aria-hidden="true" className="size-4" />
            </Link>
          </div>
        </MetricCard>

        <MetricCard id="risk" className="xl:col-span-3">
          <div className="flex flex-col gap-3">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-semibold uppercase tracking-wider text-alpha-navy/70">
                Safety Shield
              </span>
              <Shield aria-hidden="true" className="size-5 text-alpha-navy" />
            </div>
            <div>
              <div className="text-sm font-semibold text-alpha-black">
                Risk Protection Active
              </div>
              <span className="text-xs text-alpha-navy/70">
                Automated protective drawdown
              </span>
            </div>
          </div>
          <div className="flex flex-col gap-2 border-t border-alpha-border pt-3">
            <div className="flex items-center justify-between gap-2 text-xs">
              <span className="text-alpha-navy/70">Emergency Stop</span>
              <span className="font-semibold text-alpha-black">
                ${activeSubs[0]?.emergencyStopEquity || 500}.00
              </span>
            </div>
            <div className="flex items-center justify-between gap-2 text-xs">
              <span className="text-alpha-navy/70">Open Trades</span>
              <span className="font-semibold text-alpha-black">
                {openPositions.length} Active
              </span>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('subscriptions')}
              className="mt-1 inline-flex items-center gap-1 text-sm font-medium text-alpha-navy transition-colors hover:text-alpha-orange cursor-pointer"
            >
              Manage Risk
              <ArrowRight aria-hidden="true" className="size-4" />
            </button>
          </div>
        </MetricCard>
      </div>

      {/* Verified Strategies Section */}
      <section id="strategies" className="flex flex-col gap-4">
        <div className="flex flex-col justify-between gap-2 sm:flex-row sm:items-center">
          <div>
            <h2 className="text-base font-semibold tracking-tight text-alpha-black">
              Verified Marketplace Strategies
            </h2>
            <p className="text-xs text-alpha-navy/70">
              Audited MT5 master traders available for automated copying
            </p>
          </div>
          <Link
            href="/browse-traders"
            className="inline-flex items-center gap-1 text-sm font-medium text-alpha-black transition-colors hover:text-alpha-orange"
          >
            Explore Marketplace
            <ArrowRight aria-hidden="true" className="size-4" />
          </Link>
        </div>

        {verifiedStrategies.length > 0 ? (
          <div className="grid grid-cols-1 gap-6 md:grid-cols-2 xl:grid-cols-3">
            {verifiedStrategies.slice(0, 6).map((strategy) => (
              <StrategyCard
                key={strategy.id}
                strategy={strategy}
                onView={(id) => router.push(`/dashboard/traders/${id}`)}
              />
            ))}
          </div>
        ) : (
          <div className="rounded-xl border border-alpha-border bg-alpha-white p-8 text-center">
            <p className="text-sm font-semibold text-alpha-black">
              No verified strategies published yet
            </p>
            <p className="mt-1 text-xs text-alpha-navy/70">
              Verified master traders will appear here as soon as they complete the 90-day MT5 audit.
            </p>
          </div>
        )}
      </section>

      {/* Open Positions Table */}
      <section
        id="positions"
        aria-labelledby="positions-title"
        className="mb-4 flex flex-col overflow-hidden rounded-xl border border-alpha-border bg-alpha-white"
      >
        <div className="flex items-center justify-between gap-3 border-b border-alpha-border px-4 py-4 sm:px-6">
          <div className="flex items-center gap-2">
            <h2 id="positions-title" className="text-base font-semibold text-alpha-black">
              Open Positions
            </h2>
            <span className="rounded-full bg-alpha-border px-2 py-0.5 text-[10px] font-semibold text-alpha-navy/70">
              {visiblePositions.length} Live
            </span>
          </div>
          <div className="flex items-center gap-3">
            <button
              type="button"
              aria-pressed={buyOnly}
              onClick={() => setBuyOnly((current) => !current)}
              className={`inline-flex items-center gap-1 text-xs transition-colors cursor-pointer ${
                buyOnly ? 'font-semibold text-alpha-navy' : 'text-alpha-navy/70 hover:text-alpha-navy'
              }`}
            >
              <SlidersHorizontal aria-hidden="true" className="size-4" />
              {buyOnly ? 'Show all' : 'Buy only'}
            </button>
            <button
              type="button"
              aria-label="Refresh open positions"
              onClick={async () => {
                await refreshPositions();
                setUpdatedAt(new Date().toLocaleTimeString());
              }}
              className="inline-flex items-center gap-1 text-xs text-alpha-navy/70 transition-colors hover:text-alpha-navy cursor-pointer"
              title={updatedAt ? `Refreshed at ${updatedAt}` : undefined}
            >
              <RefreshCw aria-hidden="true" className="size-4" />
              Refresh
            </button>
          </div>
        </div>

        {visiblePositions.length > 0 ? (
          <>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[750px] border-collapse text-left">
                <thead>
                  <tr className="border-b border-alpha-border bg-alpha-border/30">
                    {[
                      'Symbol',
                      'Strategy',
                      'Direction',
                      'Lots',
                      'Open Price',
                      'Current Price',
                      'Unrealized P/L',
                    ].map((heading, index) => (
                      <th
                        key={heading}
                        scope="col"
                        className={`px-5 py-3 text-[10px] font-semibold uppercase tracking-wider text-alpha-navy/70 ${
                          index > 2 ? 'text-right' : ''
                        }`}
                      >
                        {heading}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-alpha-border">
                  {visiblePositions.map((position) => (
                    <tr
                      key={position.id || position.ticket}
                      className="transition-colors hover:bg-alpha-border/20"
                    >
                      <td className="px-5 py-4">
                        <div className="flex items-center gap-2">
                          <span className="flex size-7 items-center justify-center rounded bg-alpha-border text-[10px] font-semibold text-alpha-navy">
                            {position.symbol.slice(0, 2).toUpperCase()}
                          </span>
                          <span className="text-sm font-semibold text-alpha-black">
                            {position.symbol}
                          </span>
                        </div>
                      </td>
                      <td className="px-5 py-4 text-sm text-alpha-black">
                        {position.traderName || 'Copied Strategy'}
                      </td>
                      <td className="px-5 py-4">
                        <span
                          className={`rounded px-2 py-0.5 text-[10px] font-bold ${
                            position.type === 'SELL'
                              ? 'bg-alpha-border text-alpha-navy'
                              : 'bg-alpha-orange/30 text-alpha-navy'
                          }`}
                        >
                          {position.type}
                        </span>
                      </td>
                      <td className="px-5 py-4 text-right text-sm text-alpha-black">
                        {position.lots}
                      </td>
                      <td className="px-5 py-4 text-right text-sm text-alpha-navy/70">
                        {position.openPrice}
                      </td>
                      <td className="px-5 py-4 text-right text-sm font-medium text-alpha-black">
                        {position.currentPrice}
                      </td>
                      <td className="px-5 py-4 text-right text-sm font-semibold text-alpha-navy">
                        {position.floatingProfit >= 0
                          ? `+$${position.floatingProfit.toFixed(2)}`
                          : `-$${Math.abs(position.floatingProfit).toFixed(2)}`}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div className="flex flex-col justify-between gap-1 border-t border-alpha-border bg-alpha-border/20 px-4 py-3 text-xs text-alpha-navy/70 sm:flex-row sm:px-6">
              <span>Execution mode: Direct STP/ECN mirror</span>
              <span>
                Aggregated Net Open P/L:{' '}
                <strong className="font-semibold text-alpha-navy">
                  {totalFloatingPnL >= 0
                    ? `+$${totalFloatingPnL.toFixed(2)}`
                    : `-$${Math.abs(totalFloatingPnL).toFixed(2)}`}
                </strong>
              </span>
            </div>
          </>
        ) : (
          <div className="p-8 text-center">
            <p className="text-sm font-semibold text-alpha-black">
              No open positions right now
            </p>
            <p className="mt-1 text-xs text-alpha-navy/70">
              Live trades will stream here automatically when your subscribed master traders open positions.
            </p>
          </div>
        )}
      </section>
    </div>
  );
}
