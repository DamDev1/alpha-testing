'use client';

import React, { useMemo, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  ArrowDownRight,
  ArrowRight,
  ArrowUpRight,
  CandlestickChart,
  Check,
  Compass,
  Link2,
  RefreshCw,
  Search,
  Shield,
  ShieldCheck,
  SlidersHorizontal,
  Sparkles,
  Wallet,
} from 'lucide-react';
import { useAuth } from '@/context/AuthContext';
import { useTrading } from '@/context/TradingContext';
import { useCopierAccounts } from '@/lib/queries';
import { TraderStrategy } from '@/types';
import { Badge } from '@/components/ui';

interface CopierOverviewProps {
  onNavigate: (tab: 'browse' | 'subscriptions' | 'trades' | 'copier-mt5') => void;
}

const onboardingSteps = [
  {
    step: '01',
    title: 'Connect your MT5 account',
    description:
      'Link your broker trading terminal so copied trades execute directly in your account.',
    Icon: Link2,
    active: true,
    href: '/my-mt5-accounts',
  },
  {
    step: '02',
    title: 'Discover verified strategies',
    description:
      'Explore live-verified Real Traders by tracked return, drawdown, and win rate.',
    Icon: Compass,
    active: false,
    href: '/browse-traders',
  },
  {
    step: '03',
    title: 'Start copying with control',
    description:
      'Set custom lot sizing, emergency equity floor, and mirror trades with 30-Day Win-Guarantee protection.',
    Icon: ShieldCheck,
    active: false,
    href: '/wallet',
  },
];

function StrategyCard({
  strategy,
  onView,
}: {
  strategy: TraderStrategy;
  onView: (id: string) => void;
}) {
  const initials = strategy.traderName.slice(0, 2).toUpperCase();
  const isLowDd = (strategy.drawdownPercent || 0) <= 10;
  const gain = strategy.gainPercent || 0;

  return (
    <article className="flex flex-col rounded-2xl border border-alpha-border bg-alpha-white p-4 sm:p-5 shadow-xs transition-all hover:border-slate-400 dark:hover:border-slate-600">
      <div className="mb-4 flex items-start justify-between gap-2.5 sm:gap-3">
        <div className="flex min-w-0 items-center gap-3">
          <div className="size-10 sm:size-11 shrink-0 rounded-xl bg-alpha-navy text-alpha-white flex items-center justify-center font-bold text-sm shadow-xs">
            {initials}
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-1.5 flex-wrap">
              <h3 className="text-sm font-bold text-slate-900 dark:text-white truncate">
                {strategy.strategyTitle}
              </h3>
              <span
                aria-label="Verified strategy"
                className="inline-flex size-4 shrink-0 items-center justify-center rounded-full bg-emerald-500 text-white"
                title="Verified Live MT5 Trader"
              >
                <Check aria-hidden="true" className="size-2.5" strokeWidth={3} />
              </span>
            </div>
            <p className="text-xs text-slate-500 truncate">by {strategy.traderName}</p>
          </div>
        </div>

        <Badge variant={isLowDd ? 'profit' : 'warning'} size="xs" className="shrink-0">
          {isLowDd ? 'Conservative' : 'Active'}
        </Badge>
      </div>

      <div className="my-2 grid grid-cols-3 gap-1.5 sm:gap-2 rounded-xl border border-alpha-border bg-alpha-border/20 p-2.5 sm:p-3 font-mono-nums">
        <div className="min-w-0">
          <span className="block text-[10px] text-slate-500 uppercase font-sans font-semibold truncate">
            Live Return
          </span>
          <span className="text-sm font-bold text-emerald-600 dark:text-emerald-400">
            {gain >= 0 ? `+${gain.toFixed(1)}%` : `${gain.toFixed(1)}%`}
          </span>
        </div>
        <div className="min-w-0 border-x border-alpha-border px-1.5 sm:px-2">
          <span className="block text-[10px] text-slate-500 uppercase font-sans font-semibold truncate">
            Drawdown
          </span>
          <span className="text-sm font-bold text-slate-900 dark:text-white">
            {(strategy.drawdownPercent || 0).toFixed(1)}%
          </span>
        </div>
        <div className="min-w-0 pl-0.5 sm:pl-1">
          <span className="block text-[10px] text-slate-500 uppercase font-sans font-semibold truncate">
            Win Rate
          </span>
          <span className="text-sm font-bold text-slate-900 dark:text-white">
            {(strategy.winRatePercent || 0).toFixed(0)}%
          </span>
        </div>
      </div>

      <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-alpha-border pt-3">
        <span className="text-xs font-semibold text-slate-700 dark:text-slate-300 font-mono-nums">
          ${strategy.monthlyPrice}/mo &bull; {strategy.subscribersCount || 0} copiers
        </span>
        <button
          type="button"
          onClick={() => onView(strategy.id)}
          className="rounded-lg bg-alpha-navy px-3.5 py-1.5 text-xs font-bold text-alpha-white transition hover:bg-slate-800 cursor-pointer shadow-xs"
        >
          View Strategy
        </button>
      </div>
    </article>
  );
}

export default function CopierOverview({}: CopierOverviewProps) {
  const router = useRouter();
  const { user } = useAuth();
  const {
    strategies,
    subscriptions,
    openPositions,
    walletBalance,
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
  const [refreshing, setRefreshing] = useState(false);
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

  const handleRefreshTrades = async () => {
    setRefreshing(true);
    try {
      await refreshPositions();
      setUpdatedAt(new Date().toLocaleTimeString());
    } finally {
      setTimeout(() => setRefreshing(false), 400);
    }
  };

  if (!hasConnectedMT5) {
    return (
      <div className="flex flex-col gap-6 animate-fade-in font-sans">
        {/* Welcome & Onboarding Hero Card */}
        <section
          aria-labelledby="welcome-heading"
          className="rounded-2xl border border-alpha-border bg-alpha-white p-4 sm:p-7 shadow-xs"
        >
          <div className="flex flex-col gap-5 sm:gap-6 lg:flex-row lg:items-center lg:justify-between">
            <div className="max-w-2xl space-y-2">
              <div className="inline-flex items-center gap-2 rounded-full border border-alpha-border bg-alpha-border/30 px-3 py-1 text-xs">
                <span className="size-2 rounded-full bg-alpha-orange animate-pulse" />
                <span className="text-[11px] font-bold uppercase tracking-wider text-slate-800 dark:text-slate-200">
                  Copier Workspace Ready
                </span>
              </div>
              <h1
                id="welcome-heading"
                className="text-xl sm:text-3xl font-bold tracking-tight text-slate-900 dark:text-white"
              >
                Welcome back, {user?.name?.split(' ')[0] || 'Trader'}.
              </h1>
              <p className="text-xs sm:text-sm leading-relaxed text-slate-500">
                Your capital stays securely in your broker MT5 terminal. Connect your MT5 account, fund your subscription wallet, and mirror audited strategies with 30-Day Win-Guarantee protection.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2.5 sm:gap-3 shrink-0">
              <Link
                href="/my-mt5-accounts"
                className="inline-flex min-h-10 w-full min-[420px]:w-auto items-center justify-center gap-2 rounded-xl bg-alpha-orange px-5 py-2.5 text-xs font-bold text-alpha-navy hover:bg-alpha-orange/90 transition-colors shadow-xs"
              >
                <span>Connect MT5 Account</span>
                <ArrowRight aria-hidden="true" className="size-4" />
              </Link>
              <Link
                href="/wallet"
                className="inline-flex min-h-10 w-full min-[420px]:w-auto items-center justify-center gap-2 rounded-xl border border-alpha-border bg-alpha-white px-4 py-2.5 text-xs font-bold text-slate-800 dark:text-slate-200 hover:bg-alpha-border/30 transition-colors shadow-xs"
              >
                <Wallet className="size-3.5 text-amber-500" />
                <span className="font-mono-nums">Wallet: ${walletBalance.toFixed(2)}</span>
              </Link>
            </div>
          </div>

          {/* 3 Step Guidance Cards */}
          <div className="mt-6 grid grid-cols-1 gap-3 border-t border-alpha-border pt-6 md:grid-cols-3">
            {onboardingSteps.map(({ description, href, Icon, step, title }) => (
              <Link
                key={step}
                href={href}
                className="group rounded-xl border border-alpha-border bg-alpha-white p-4.5 transition-all hover:border-slate-400 shadow-xs"
              >
                <div className="mb-3 flex items-center justify-between gap-2">
                  <span className="flex size-9 items-center justify-center rounded-lg bg-alpha-border/40 text-alpha-navy dark:text-slate-200 group-hover:bg-alpha-navy group-hover:text-alpha-white transition-colors">
                    <Icon aria-hidden="true" className="size-4" />
                  </span>
                  <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
                    Step {step}
                  </span>
                </div>
                <h2 className="text-sm font-bold text-slate-900 dark:text-white">{title}</h2>
                <p className="mt-1 text-xs leading-relaxed text-slate-500">
                  {description}
                </p>
              </Link>
            ))}
          </div>
        </section>

        {/* 2 Quick KPI Metric Cards */}
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          <Link
            href="/wallet"
            className="rounded-xl border border-alpha-border bg-alpha-white p-5 shadow-xs hover:border-slate-400 transition-colors"
          >
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                Subscription Wallet
              </span>
              <div className="size-8 rounded-lg bg-amber-500/10 text-amber-500 flex items-center justify-center">
                <Wallet aria-hidden="true" className="size-4" />
              </div>
            </div>
            <p className="mt-2 text-3xl font-bold font-mono-nums text-slate-900 dark:text-white">
              ${walletBalance.toFixed(2)}
            </p>
            <p className="mt-1 text-xs text-slate-500">
              Full refund if your trader doesn&apos;t win in 30 days
            </p>
          </Link>

          <Link
            href="/browse-traders"
            className="rounded-xl border border-alpha-border bg-alpha-white p-5 shadow-xs hover:border-slate-400 transition-colors"
          >
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                Active Mirroring Strategies
              </span>
              <div className="size-8 rounded-lg bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 flex items-center justify-center">
                <Sparkles aria-hidden="true" className="size-4" />
              </div>
            </div>
            <p className="mt-2 text-3xl font-bold font-mono-nums text-slate-900 dark:text-white">
              {activeSubs.length} <span className="text-sm font-normal text-slate-500 font-sans">Active</span>
            </p>
            <p className="mt-1 text-xs text-slate-500">
              Explore live-verified Real Traders on the marketplace
            </p>
          </Link>
        </div>

        {/* Verified Strategies Marketplace Section */}
        <section id="strategies" className="flex flex-col gap-4">
          <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-end">
            <div>
              <h2 className="text-base font-bold tracking-tight text-slate-900 dark:text-white">
                Verified Strategies to Explore
              </h2>
              <p className="text-xs text-slate-500">
                Live-verified MT5 master traders ready for automated copying
              </p>
            </div>
            <div className="relative w-full sm:w-64">
              <Search
                aria-hidden="true"
                className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-slate-400"
              />
              <input
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search strategies..."
                aria-label="Search strategies"
                className="h-10 sm:h-9 w-full rounded-xl border border-alpha-border bg-alpha-white pl-9 pr-3 text-base sm:text-xs text-slate-900 dark:text-white placeholder:text-slate-400 focus:border-alpha-navy focus:outline-none"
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
            <div className="rounded-xl border border-alpha-border bg-alpha-white p-8 text-center shadow-xs">
              <p className="text-sm font-bold text-slate-900 dark:text-white">
                No verified strategies matching your query
              </p>
              <p className="mt-1 text-xs text-slate-500">
                Try clearing your search keyword.
              </p>
            </div>
          )}
        </section>

        {/* Empty Positions Callout */}
        <section
          id="positions"
          aria-labelledby="empty-positions-title"
          className="rounded-2xl border border-alpha-border bg-alpha-white p-6 sm:p-8 text-center shadow-xs"
        >
          <div className="mx-auto flex size-12 items-center justify-center rounded-xl bg-alpha-border/40 text-alpha-navy dark:text-slate-200">
            <CandlestickChart aria-hidden="true" className="size-5" />
          </div>
          <h2 id="empty-positions-title" className="mt-3 text-base font-bold text-slate-900 dark:text-white">
            No copied positions yet
          </h2>
          <p className="mx-auto mt-1 max-w-md text-xs leading-relaxed text-slate-500">
            Once your MT5 account is connected and you activate a strategy, live positions and floating P&amp;L stream directly into this dashboard.
          </p>
          <Link
            href="/my-mt5-accounts"
            className="mt-4 inline-flex min-h-9 items-center justify-center gap-1.5 rounded-lg bg-alpha-navy px-4 py-2 text-xs font-bold text-alpha-white hover:bg-slate-800 transition-colors shadow-xs"
          >
            <span>Connect MT5 Terminal</span>
            <ArrowRight aria-hidden="true" className="size-3.5" />
          </Link>
        </section>
      </div>
    );
  }

  // Active connected view
  return (
    <div className="flex flex-col gap-6 animate-fade-in font-sans">
      {/* ── TOP 3 UNIFIED METRIC CARDS ── */}
      <div className="grid grid-cols-1 gap-4 xl:grid-cols-12">
        {/* Card 1: Total Equity & Floating PnL */}
        <div className="xl:col-span-5 rounded-2xl border border-alpha-border bg-alpha-white p-5 sm:p-6 shadow-xs flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                Total MT5 Equity
              </span>
              <div className="size-8 rounded-lg bg-alpha-border/40 text-alpha-navy dark:text-slate-200 flex items-center justify-center">
                <Wallet aria-hidden="true" className="size-4" />
              </div>
            </div>
            <div className="mt-2 flex items-baseline gap-2 font-mono-nums">
              <span className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 dark:text-white">
                ${totalAccountEquity.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
              </span>
              <span className="text-xs font-sans text-slate-500">USD</span>
            </div>
          </div>

          <div className="mt-5 grid grid-cols-2 gap-3 sm:gap-4 border-t border-alpha-border pt-4 font-mono-nums">
            <div>
              <span className="text-xs text-slate-500 font-sans block">Floating Unrealized P&amp;L</span>
              <span
                className={`text-sm font-bold mt-0.5 block ${
                  totalFloatingPnL >= 0 ? 'text-emerald-600 dark:text-emerald-400' : 'text-rose-600'
                }`}
              >
                {totalFloatingPnL >= 0
                  ? `+$${totalFloatingPnL.toFixed(2)}`
                  : `-$${Math.abs(totalFloatingPnL).toFixed(2)}`}
              </span>
            </div>
            <div>
              <span className="text-xs text-slate-500 font-sans block">Subscription Wallet</span>
              <Link
                href="/wallet"
                className="text-sm font-bold text-slate-900 dark:text-white hover:underline mt-0.5 block"
              >
                ${walletBalance.toFixed(2)}
              </Link>
            </div>
          </div>
        </div>

        {/* Card 2: Portfolio Deployment */}
        <div className="xl:col-span-4 rounded-2xl border border-alpha-border bg-alpha-white p-5 sm:p-6 shadow-xs flex flex-col justify-between">
          <div className="flex flex-col gap-2">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                Portfolio Deployment
              </span>
              <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/10 border border-emerald-500/20 px-2 py-0.5 text-[10px] font-bold text-emerald-600 dark:text-emerald-400">
                <span className="size-1.5 rounded-full bg-emerald-500 animate-pulse" />
                Synchronized
              </span>
            </div>
            <div>
              <div className="text-xl font-bold text-slate-900 dark:text-white mt-1">
                {activeSubs.length} Active {activeSubs.length === 1 ? 'Strategy' : 'Strategies'}
              </div>
              <p className="mt-1 text-xs text-slate-500">
                Connected Terminals: <strong className="font-semibold text-slate-800 dark:text-slate-200">{accounts.length} MT5</strong>
              </p>
            </div>
          </div>

          <div className="mt-5 border-t border-alpha-border pt-4 flex items-center justify-between text-xs">
            <span className="text-slate-500">30-Day Win-Guarantee:</span>
            <span className="font-bold text-emerald-600 dark:text-emerald-400">Active Protection</span>
          </div>
        </div>

        {/* Card 3: Safety Shield */}
        <div className="xl:col-span-3 rounded-2xl border border-alpha-border bg-alpha-white p-5 sm:p-6 shadow-xs flex flex-col justify-between">
          <div className="flex flex-col gap-2">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                Safety Shield
              </span>
              <div className="size-8 rounded-lg bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 flex items-center justify-center">
                <Shield aria-hidden="true" className="size-4" />
              </div>
            </div>
            <div>
              <div className="text-base font-bold text-slate-900 dark:text-white mt-1">
                Drawdown Floor Active
              </div>
              <p className="text-xs text-slate-500 mt-0.5">Automated safety circuit breaker</p>
            </div>
          </div>

          <div className="mt-5 border-t border-alpha-border pt-4 flex flex-col gap-1.5 text-xs font-mono-nums">
            <div className="flex items-center justify-between">
              <span className="text-slate-500 font-sans">Emergency Floor:</span>
              <span className="font-bold text-slate-900 dark:text-white">
                ${activeSubs[0]?.emergencyStopEquity || 500}.00
              </span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-slate-500 font-sans">Open Positions:</span>
              <span className="font-bold text-slate-900 dark:text-white">
                {openPositions.length} Live
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* ── VERIFIED MARKETPLACE STRATEGIES ── */}
      <section id="strategies" className="flex flex-col gap-4">
        <div className="flex flex-col justify-between gap-2 sm:flex-row sm:items-center">
          <div>
            <h2 className="text-base font-bold tracking-tight text-slate-900 dark:text-white">
              Verified Marketplace Strategies
            </h2>
            <p className="text-xs text-slate-500">
              Audited MT5 master traders available for automated copying
            </p>
          </div>
          <Link
            href="/browse-traders"
            className="inline-flex items-center gap-1 text-xs font-bold text-slate-900 dark:text-white hover:text-alpha-orange transition-colors"
          >
            <span>Explore All Traders</span>
            <ArrowRight aria-hidden="true" className="size-3.5" />
          </Link>
        </div>

        {verifiedStrategies.length > 0 ? (
          <div className="grid grid-cols-1 gap-5 md:grid-cols-2 xl:grid-cols-3">
            {verifiedStrategies.slice(0, 6).map((strategy) => (
              <StrategyCard
                key={strategy.id}
                strategy={strategy}
                onView={(id) => router.push(`/dashboard/traders/${id}`)}
              />
            ))}
          </div>
        ) : (
          <div className="rounded-xl border border-alpha-border bg-alpha-white p-8 text-center shadow-xs">
            <p className="text-sm font-bold text-slate-900 dark:text-white">
              No verified strategies published yet
            </p>
            <p className="mt-1 text-xs text-slate-500">
              Verified master traders will appear here as soon as their live accounts complete verification.
            </p>
          </div>
        )}
      </section>

      {/* ── OPEN POSITIONS TABLE ── */}
      <section
        id="positions"
        aria-labelledby="positions-title"
        className="mb-4 flex flex-col overflow-hidden rounded-2xl border border-alpha-border bg-alpha-white shadow-xs"
      >
        <div className="flex flex-wrap items-center justify-between gap-2.5 border-b border-alpha-border px-4 sm:px-5 py-3.5 sm:py-4">
          <div className="flex min-w-0 items-center gap-2">
            <h2 id="positions-title" className="text-base font-bold text-slate-900 dark:text-white truncate">
              Open Mirrored Positions
            </h2>
            <span className="shrink-0 rounded-full bg-alpha-border/60 px-2 py-0.5 text-[10px] font-bold text-slate-700 dark:text-slate-300">
              {visiblePositions.length} Live
            </span>
          </div>

          <div className="flex shrink-0 items-center gap-3">
            <button
              type="button"
              aria-pressed={buyOnly}
              onClick={() => setBuyOnly((current) => !current)}
              className={`inline-flex items-center gap-1 text-xs font-semibold transition-colors cursor-pointer ${
                buyOnly ? 'text-alpha-navy dark:text-white' : 'text-slate-500 hover:text-slate-800'
              }`}
            >
              <SlidersHorizontal aria-hidden="true" className="size-3.5" />
              <span>{buyOnly ? 'Show All' : 'Buy Only'}</span>
            </button>

            <button
              type="button"
              aria-label="Refresh open positions"
              onClick={handleRefreshTrades}
              disabled={refreshing}
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-500 hover:text-slate-800 transition-colors cursor-pointer disabled:opacity-50"
              title={updatedAt ? `Refreshed at ${updatedAt}` : undefined}
            >
              <RefreshCw aria-hidden="true" className={`size-3.5 ${refreshing ? 'animate-spin text-slate-700' : ''}`} />
              <span>{refreshing ? 'Syncing...' : 'Refresh'}</span>
            </button>
          </div>
        </div>

        {visiblePositions.length > 0 ? (
          <>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[750px] border-collapse text-left text-xs font-mono-nums">
                <thead>
                  <tr className="border-b border-alpha-border bg-alpha-border/20 text-slate-500 text-[10px] uppercase font-sans tracking-wider">
                    <th scope="col" className="px-5 py-3">Symbol</th>
                    <th scope="col" className="px-5 py-3">Strategy</th>
                    <th scope="col" className="px-5 py-3">Side</th>
                    <th scope="col" className="px-5 py-3 text-right">Volume</th>
                    <th scope="col" className="px-5 py-3 text-right">Open Price</th>
                    <th scope="col" className="px-5 py-3 text-right">Current Price</th>
                    <th scope="col" className="px-5 py-3 text-right">Unrealized P/L</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-alpha-border">
                  {visiblePositions.map((position) => {
                    const isBuy = position.type === 'BUY';
                    const pnl = position.floatingProfit || 0;
                    return (
                      <tr
                        key={position.id || position.ticket}
                        className="transition-colors hover:bg-alpha-border/20"
                      >
                        <td className="px-5 py-3.5 font-sans">
                          <span className="font-bold text-slate-900 dark:text-white">
                            {position.symbol}
                          </span>
                        </td>
                        <td className="px-5 py-3.5 font-sans font-medium text-slate-800 dark:text-slate-200">
                          {position.traderName || 'Copied Strategy'}
                        </td>
                        <td className="px-5 py-3.5 font-sans">
                          <span
                            className={`inline-flex items-center gap-1 px-2 py-0.5 rounded text-[10px] font-bold ${
                              isBuy
                                ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                                : 'bg-rose-500/15 text-rose-700 dark:text-rose-300'
                            }`}
                          >
                            {isBuy ? <ArrowUpRight className="size-3" /> : <ArrowDownRight className="size-3" />}
                            {position.type}
                          </span>
                        </td>
                        <td className="px-5 py-3.5 text-right font-bold text-slate-800 dark:text-slate-200">
                          {position.lots} Lots
                        </td>
                        <td className="px-5 py-3.5 text-right text-slate-500">
                          {position.openPrice}
                        </td>
                        <td className="px-5 py-3.5 text-right font-bold text-slate-900 dark:text-white">
                          {position.currentPrice}
                        </td>
                        <td className="px-5 py-3.5 text-right font-bold text-sm">
                          <span
                            className={
                              pnl >= 0 ? 'text-emerald-600 dark:text-emerald-400' : 'text-rose-600'
                            }
                          >
                            {pnl >= 0 ? `+$${pnl.toFixed(2)}` : `-$${Math.abs(pnl).toFixed(2)}`}
                          </span>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            <div className="flex flex-col justify-between gap-1 border-t border-alpha-border bg-alpha-border/15 px-5 py-3 text-xs text-slate-500 sm:flex-row sm:items-center">
              <span>Trades copied to your MT5 account</span>
              <span className="font-mono-nums">
                Aggregated Net Open P/L:{' '}
                <strong
                  className={`font-bold ${
                    totalFloatingPnL >= 0
                      ? 'text-emerald-600 dark:text-emerald-400'
                      : 'text-rose-600'
                  }`}
                >
                  {totalFloatingPnL >= 0
                    ? `+$${totalFloatingPnL.toFixed(2)}`
                    : `-$${Math.abs(totalFloatingPnL).toFixed(2)}`}
                </strong>
              </span>
            </div>
          </>
        ) : (
          <div className="p-8 text-center text-xs text-slate-500">
            <p className="font-bold text-slate-900 dark:text-white">
              No open mirrored positions
            </p>
            <p className="mt-1">
              Live trades will appear here automatically when your subscribed master traders open positions.
            </p>
          </div>
        )}
      </section>
    </div>
  );
}
