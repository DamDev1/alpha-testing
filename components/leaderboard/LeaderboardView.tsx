'use client';

import React, { Suspense, useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useAuth } from '@/context/AuthContext';
import { useTrading } from '@/context/TradingContext';
import DashboardSidebar from '@/components/dashboard/Sidebar';
import SubscribeDrawer from '@/components/dashboard/SubscribeDrawer';
import { Badge, Button, Card, Spinner } from '@/components/ui';
import {
  CopierLeaderboardEntry,
  LeaderboardMetric,
  LeaderboardPeriod,
  LeaderboardResponse,
  LeaderboardTab,
  TraderLeaderboardEntry,
  TraderStrategy,
} from '@/types';
import {
  Award,
  Crown,
  DollarSign,
  ExternalLink,
  EyeOff,
  Flame,
  Medal,
  Percent,
  RefreshCw,
  Search,
  ShieldCheck,
  Sparkles,
  TrendingUp,
  Trophy,
  UserCheck,
  Users,
  Zap,
} from 'lucide-react';

interface RankedItem<T> {
  rank: number;
  entry: T;
}

const PERIOD_OPTIONS: Array<{ value: LeaderboardPeriod; label: string; shortLabel: string }> = [
  { value: 'ALL_TIME', label: 'All-Time', shortLabel: 'All' },
  { value: '30D', label: 'Last 30 Days', shortLabel: '30D' },
  { value: '7D', label: 'Last 7 Days', shortLabel: '7D' },
];

function formatSignedUsd(amount: number): string {
  const abs = Math.abs(amount).toLocaleString(undefined, {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
  if (amount > 0) return `+$${abs}`;
  if (amount < 0) return `-$${abs}`;
  return `$${abs}`;
}

function formatSignedPercent(value: number): string {
  const fixed = Math.abs(value).toFixed(2);
  if (value > 0) return `+${fixed}%`;
  if (value < 0) return `-${fixed}%`;
  return `${fixed}%`;
}

function getRankVisual(rank: number): {
  badgeClass: string;
  cardBorderClass: string;
  label: string;
} {
  if (rank === 1) {
    return {
      badgeClass:
        'bg-amber-500/20 text-amber-600 dark:text-amber-300 border border-amber-500/40',
      cardBorderClass: 'border-amber-500/40 shadow-amber-500/5',
      label: '#1 Gold',
    };
  }
  if (rank === 2) {
    return {
      badgeClass:
        'bg-slate-400/20 text-slate-600 dark:text-slate-300 border border-slate-400/40',
      cardBorderClass: 'border-slate-400/40',
      label: '#2 Silver',
    };
  }
  if (rank === 3) {
    return {
      badgeClass:
        'bg-orange-500/20 text-orange-600 dark:text-orange-300 border border-orange-500/40',
      cardBorderClass: 'border-orange-500/40',
      label: '#3 Bronze',
    };
  }
  return {
    badgeClass: 'surface-elevated text-theme-muted border border-theme-subtle',
    cardBorderClass: 'border-theme-subtle',
    label: `#${rank}`,
  };
}

function RankBadge({ rank }: { rank: number }) {
  const visual = getRankVisual(rank);
  const Icon = rank === 1 ? Crown : rank <= 3 ? Medal : null;

  return (
    <span
      className={`inline-flex items-center gap-1 rounded-lg px-2 py-1 text-xs font-black font-mono-nums ${visual.badgeClass}`}
    >
      {Icon && <Icon className="w-3.5 h-3.5 shrink-0" />}
      <span>#{rank}</span>
    </span>
  );
}

export default function LeaderboardView() {
  const router = useRouter();
  const { user } = useAuth();
  const { strategies } = useTrading();

  const [activeTab, setActiveTab] = useState<LeaderboardTab>('TRADERS');
  const [metric, setMetric] = useState<LeaderboardMetric>('ROI');
  const [period, setPeriod] = useState<LeaderboardPeriod>('ALL_TIME');
  const [searchQuery, setSearchQuery] = useState('');

  const [data, setData] = useState<LeaderboardResponse | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  const [selectedStrategyForSubscribe, setSelectedStrategyForSubscribe] =
    useState<TraderStrategy | null>(null);
  const [isSubscribeDrawerOpen, setIsSubscribeDrawerOpen] = useState(false);

  const fetchLeaderboard = useCallback(
    async (targetPeriod: LeaderboardPeriod, signal?: AbortSignal): Promise<LeaderboardResponse> => {
      const res = await fetch(`/api/leaderboard?period=${targetPeriod}`, {
        credentials: 'include',
        cache: 'no-store',
        signal,
      });
      const json = (await res.json()) as LeaderboardResponse & { error?: string };
      if (!res.ok) {
        throw new Error(json.error || 'Failed to load leaderboard');
      }
      return json;
    },
    []
  );

  const handleManualRefresh = useCallback(async () => {
    setIsRefreshing(true);
    setErrorMsg('');
    try {
      const json = await fetchLeaderboard(period);
      setData(json);
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to load leaderboard data');
    } finally {
      setIsRefreshing(false);
    }
  }, [fetchLeaderboard, period]);

  const handlePeriodChange = useCallback(
    (nextPeriod: LeaderboardPeriod) => {
      if (nextPeriod === period) return;
      setIsLoading(true);
      setErrorMsg('');
      setPeriod(nextPeriod);
    },
    [period]
  );

  useEffect(() => {
    const controller = new AbortController();
    let active = true;

    fetchLeaderboard(period, controller.signal)
      .then((json) => {
        if (!active) return;
        setData(json);
        setErrorMsg('');
      })
      .catch((err: unknown) => {
        if (!active) return;
        if (err instanceof DOMException && err.name === 'AbortError') return;
        setErrorMsg(err instanceof Error ? err.message : 'Unable to load leaderboard data');
      })
      .finally(() => {
        if (active) setIsLoading(false);
      });

    return () => {
      active = false;
      controller.abort();
    };
  }, [period, fetchLeaderboard]);

  const sortBySelectedMetric = useCallback(
    <T extends { roiPercent: number; netProfitUsd: number }>(items: T[]): RankedItem<T>[] => {
      const sorted = [...items].sort((a, b) => {
        if (metric === 'PROFIT') {
          return b.netProfitUsd - a.netProfitUsd || b.roiPercent - a.roiPercent;
        }
        return b.roiPercent - a.roiPercent || b.netProfitUsd - a.netProfitUsd;
      });
      return sorted.map((entry, idx) => ({ rank: idx + 1, entry }));
    },
    [metric]
  );

  const rankedTraders: RankedItem<TraderLeaderboardEntry>[] = useMemo(
    () => sortBySelectedMetric(data?.traders ?? []),
    [data?.traders, sortBySelectedMetric]
  );

  const rankedCopiers: RankedItem<CopierLeaderboardEntry>[] = useMemo(
    () => sortBySelectedMetric(data?.copiers ?? []),
    [data?.copiers, sortBySelectedMetric]
  );

  const normalizedQuery = searchQuery.trim().toLowerCase();

  const filteredTraders = useMemo(() => {
    if (!normalizedQuery) return rankedTraders;
    return rankedTraders.filter(({ entry }) => {
      return (
        entry.traderName.toLowerCase().includes(normalizedQuery) ||
        entry.strategyTitle.toLowerCase().includes(normalizedQuery)
      );
    });
  }, [rankedTraders, normalizedQuery]);

  const filteredCopiers = useMemo(() => {
    if (!normalizedQuery) return rankedCopiers;
    return rankedCopiers.filter(({ entry }) => {
      return (
        entry.maskedName.toLowerCase().includes(normalizedQuery) ||
        entry.handleTag.toLowerCase().includes(normalizedQuery) ||
        (entry.topStrategy?.strategyTitle.toLowerCase().includes(normalizedQuery) ?? false) ||
        (entry.topStrategy?.traderName.toLowerCase().includes(normalizedQuery) ?? false)
      );
    });
  }, [rankedCopiers, normalizedQuery]);

  const currentUserRankedTrader = useMemo(
    () => rankedTraders.find((item) => item.entry.isCurrentUser) ?? null,
    [rankedTraders]
  );

  const currentUserRankedCopier = useMemo(
    () => rankedCopiers.find((item) => item.entry.isCurrentUser) ?? null,
    [rankedCopiers]
  );

  const strategyById = useMemo(() => {
    const map = new Map<string, TraderStrategy>();
    for (const s of strategies) {
      map.set(s.id, s);
    }
    return map;
  }, [strategies]);

  const handleOpenSubscribe = useCallback(
    (strategyId: string) => {
      const matched = strategyById.get(strategyId);
      if (matched) {
        setSelectedStrategyForSubscribe(matched);
        setIsSubscribeDrawerOpen(true);
        return;
      }
      router.push(`/dashboard/traders/${strategyId}`);
    },
    [strategyById, router]
  );

  const canCopyStrategies = user?.role === 'COPIER';
  const currentPeriodLabel =
    PERIOD_OPTIONS.find((p) => p.value === period)?.label ?? 'All-Time';

  const summary = data?.summary;

  return (
    <div className="min-h-screen surface-base text-theme-primary font-sans flex flex-col lg:flex-row">
      {/* Sidebar */}
      <Suspense fallback={<div className="w-64 bg-[var(--bg-surface)] hidden lg:block" />}>
        <DashboardSidebar currentTab="leaderboard" setCurrentTab={() => {}} />
      </Suspense>

      {/* Main Content */}
      <main className="flex-1 min-w-0 overflow-x-clip lg:ml-64 pt-14 pb-20 lg:pt-0 lg:pb-0 min-h-screen flex flex-col">
        {/* Top Sticky Header */}
        <header className="border-b border-theme-subtle bg-[var(--bg-surface)]/80 backdrop-blur-md px-4 sm:px-8 py-3 flex flex-wrap items-center justify-between gap-2 sticky top-14 lg:top-0 z-20">
          <div className="flex min-w-0 items-center gap-2">
            <Link
              href={user?.role === 'ADMIN' ? '/admin' : '/dashboard'}
              className="text-xs text-theme-muted hover:text-theme-primary transition-colors font-semibold shrink-0"
            >
              Dashboard
            </Link>
            <span className="text-theme-muted text-xs shrink-0">/</span>
            <span className="text-xs font-bold text-theme-primary truncate">
              Leaderboard
            </span>
          </div>

          <div className="flex shrink-0 items-center gap-2">
            <button
              type="button"
              onClick={() => void handleManualRefresh()}
              disabled={isRefreshing || isLoading}
              className="px-3 py-1.5 rounded-xl surface-elevated text-xs font-bold text-theme-primary hover:text-profit border border-theme-subtle flex items-center gap-1.5 transition-colors cursor-pointer disabled:opacity-50"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${isRefreshing ? 'animate-spin' : ''}`} />
              <span className="hidden sm:inline">Refresh</span>
            </button>

            {user?.role === 'TRADER' ? (
              <Link
                href="/my-strategy"
                className="px-3 py-1.5 rounded-xl surface-elevated text-xs font-bold text-theme-primary hover:text-profit border border-theme-subtle flex items-center gap-1.5 transition-colors whitespace-nowrap"
              >
                <TrendingUp className="w-3.5 h-3.5 text-profit shrink-0" />
                <span>My Strategy</span>
              </Link>
            ) : user?.role === 'ADMIN' ? (
              <Link
                href="/admin"
                className="px-3 py-1.5 rounded-xl surface-elevated text-xs font-bold text-theme-primary hover:text-profit border border-theme-subtle flex items-center gap-1.5 transition-colors whitespace-nowrap"
              >
                <ShieldCheck className="w-3.5 h-3.5 text-profit shrink-0" />
                <span>Admin Console</span>
              </Link>
            ) : (
              <Link
                href="/browse-traders"
                className="px-3 py-1.5 rounded-xl surface-elevated text-xs font-bold text-theme-primary hover:text-profit border border-theme-subtle flex items-center gap-1.5 transition-colors whitespace-nowrap"
              >
                <Users className="w-3.5 h-3.5 text-profit shrink-0" />
                <span>Marketplace</span>
              </Link>
            )}
          </div>
        </header>

        <div className="flex-1 p-4 sm:p-6 lg:p-8 max-w-6xl w-full mx-auto space-y-6">
          {/* Hero Banner + Summary Metrics */}
          <Card className="flex flex-col lg:flex-row lg:items-center justify-between gap-5">
            <div className="space-y-1.5 min-w-0">
              <div className="flex items-start sm:items-center gap-3">
                <div className="w-11 h-11 shrink-0 rounded-xl bg-amber-500/15 text-amber-600 dark:text-amber-300 border border-amber-500/30 flex items-center justify-center">
                  <Trophy className="w-5 h-5" />
                </div>
                <div className="min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <h1 className="text-xl sm:text-2xl font-black tracking-tight text-theme-primary">
                      AlphaSync Performance Leaderboard
                    </h1>
                    <Badge variant="profit" size="xs">
                      {currentPeriodLabel}
                    </Badge>
                  </div>
                  <p className="text-xs text-theme-muted mt-0.5 leading-relaxed">
                    Compare verified Master Traders and privacy-protected Copy Traders by ROI % or Net Profit ($).
                  </p>
                </div>
              </div>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-2 xl:grid-cols-4 gap-2.5 shrink-0 font-mono-nums">
              <div className="surface-elevated px-3.5 py-2.5 rounded-xl border border-theme-subtle">
                <span className="text-[10px] uppercase font-bold text-theme-muted block">
                  Master Traders
                </span>
                <span className="text-base font-black text-theme-primary block mt-0.5">
                  {summary?.totalVerifiedTraders ?? 0}
                </span>
              </div>
              <div className="surface-elevated px-3.5 py-2.5 rounded-xl border border-theme-subtle">
                <span className="text-[10px] uppercase font-bold text-theme-muted block">
                  Copy Traders
                </span>
                <span className="text-base font-black text-theme-primary block mt-0.5">
                  {summary?.totalActiveCopiers ?? 0}
                </span>
              </div>
              <div className="surface-elevated px-3.5 py-2.5 rounded-xl border border-theme-subtle">
                <span className="text-[10px] uppercase font-bold text-theme-muted block">
                  Top Master ROI
                </span>
                <span
                  className={`text-base font-black block mt-0.5 ${
                    (summary?.bestTraderRoiPercent ?? 0) >= 0 ? 'text-profit' : 'text-loss'
                  }`}
                >
                  {formatSignedPercent(summary?.bestTraderRoiPercent ?? 0)}
                </span>
              </div>
              <div className="surface-elevated px-3.5 py-2.5 rounded-xl border border-theme-subtle">
                <span className="text-[10px] uppercase font-bold text-theme-muted block">
                  Copier Profits
                </span>
                <span
                  className={`text-base font-black block mt-0.5 ${
                    (summary?.totalCopiedProfitUsd ?? 0) >= 0 ? 'text-profit' : 'text-loss'
                  }`}
                >
                  {formatSignedUsd(summary?.totalCopiedProfitUsd ?? 0)}
                </span>
              </div>
            </div>
          </Card>

          {/* Personal Rank Callout Banner (when current user appears in active tab) */}
          {!isLoading && activeTab === 'TRADERS' && currentUserRankedTrader && (
            <Card
              padding="sm"
              className="border-profit/40 bg-gradient-to-r from-[var(--profit-tint)] to-transparent flex flex-wrap items-center justify-between gap-3"
            >
              <div className="flex items-center gap-3 min-w-0">
                <RankBadge rank={currentUserRankedTrader.rank} />
                <div className="min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="text-xs font-extrabold text-theme-primary">
                      Your Master Strategy Rank
                    </span>
                    <Badge variant="profit" size="xs">
                      YOU
                    </Badge>
                  </div>
                  <p className="text-xs text-theme-muted truncate">
                    {currentUserRankedTrader.entry.strategyTitle} •{' '}
                    {currentUserRankedTrader.entry.activeCopiers} active copiers
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-4 font-mono-nums shrink-0">
                <div className="text-right">
                  <span className="text-[10px] uppercase font-bold text-theme-muted block">ROI</span>
                  <span
                    className={`text-sm font-black ${
                      currentUserRankedTrader.entry.roiPercent >= 0 ? 'text-profit' : 'text-loss'
                    }`}
                  >
                    {formatSignedPercent(currentUserRankedTrader.entry.roiPercent)}
                  </span>
                </div>
                <div className="text-right">
                  <span className="text-[10px] uppercase font-bold text-theme-muted block">
                    Net Profit
                  </span>
                  <span
                    className={`text-sm font-black ${
                      currentUserRankedTrader.entry.netProfitUsd >= 0 ? 'text-profit' : 'text-loss'
                    }`}
                  >
                    {formatSignedUsd(currentUserRankedTrader.entry.netProfitUsd)}
                  </span>
                </div>
              </div>
            </Card>
          )}

          {!isLoading && activeTab === 'COPIERS' && currentUserRankedCopier && (
            <Card
              padding="sm"
              className="border-cyan-500/40 bg-gradient-to-r from-[var(--cyan-tint)] to-transparent flex flex-wrap items-center justify-between gap-3"
            >
              <div className="flex items-center gap-3 min-w-0">
                <RankBadge rank={currentUserRankedCopier.rank} />
                <div className="min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="text-xs font-extrabold text-theme-primary">
                      Your Copy Trader Rank
                    </span>
                    <Badge variant="cyan" size="xs">
                      YOU
                    </Badge>
                    <span className="text-[11px] font-mono-nums font-bold text-theme-muted">
                      Shown publicly as {currentUserRankedCopier.entry.maskedName}
                    </span>
                  </div>
                  <p className="text-xs text-theme-muted truncate">
                    Your real name, email, and MT5 account login stay hidden from all other users.
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-4 font-mono-nums shrink-0">
                <div className="text-right">
                  <span className="text-[10px] uppercase font-bold text-theme-muted block">ROI</span>
                  <span
                    className={`text-sm font-black ${
                      currentUserRankedCopier.entry.roiPercent >= 0 ? 'text-profit' : 'text-loss'
                    }`}
                  >
                    {formatSignedPercent(currentUserRankedCopier.entry.roiPercent)}
                  </span>
                </div>
                <div className="text-right">
                  <span className="text-[10px] uppercase font-bold text-theme-muted block">
                    Copied Profit
                  </span>
                  <span
                    className={`text-sm font-black ${
                      currentUserRankedCopier.entry.netProfitUsd >= 0 ? 'text-profit' : 'text-loss'
                    }`}
                  >
                    {formatSignedUsd(currentUserRankedCopier.entry.netProfitUsd)}
                  </span>
                </div>
              </div>
            </Card>
          )}

          {/* Controls Bar: Dual Tabs, Metric Toggle, Period Filter, Search */}
          <div className="space-y-3">
            <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
              {/* Dual Leaderboard Tabs */}
              <div className="inline-flex rounded-2xl p-1 bg-[var(--bg-elevated)] border border-theme-subtle self-start">
                <button
                  type="button"
                  onClick={() => setActiveTab('TRADERS')}
                  className={`flex items-center gap-2 px-3.5 sm:px-4 py-2 rounded-xl text-xs font-extrabold transition-all cursor-pointer ${
                    activeTab === 'TRADERS'
                      ? 'bg-[var(--profit)] text-black shadow-sm'
                      : 'text-theme-muted hover:text-theme-primary'
                  }`}
                >
                  <Award className="w-4 h-4 shrink-0" />
                  <span>Master Traders</span>
                  <span
                    className={`px-1.5 py-0.5 rounded-md text-[10px] font-mono-nums ${
                      activeTab === 'TRADERS'
                        ? 'bg-black/15 text-black'
                        : 'bg-[var(--bg-surface)] text-theme-muted'
                    }`}
                  >
                    {rankedTraders.length}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => setActiveTab('COPIERS')}
                  className={`flex items-center gap-2 px-3.5 sm:px-4 py-2 rounded-xl text-xs font-extrabold transition-all cursor-pointer ${
                    activeTab === 'COPIERS'
                      ? 'bg-[var(--cyan)] text-black shadow-sm'
                      : 'text-theme-muted hover:text-theme-primary'
                  }`}
                >
                  <EyeOff className="w-4 h-4 shrink-0" />
                  <span>Copy Traders</span>
                  <span
                    className={`px-1.5 py-0.5 rounded-md text-[10px] font-mono-nums ${
                      activeTab === 'COPIERS'
                        ? 'bg-black/15 text-black'
                        : 'bg-[var(--bg-surface)] text-theme-muted'
                    }`}
                  >
                    {rankedCopiers.length}
                  </span>
                </button>
              </div>

              {/* Metric Toggle (ROI % vs Profit $) & Timeframe Filter */}
              <div className="flex flex-wrap items-center gap-2">
                <div
                  role="group"
                  aria-label="Rank metric toggle"
                  className="inline-flex rounded-xl p-1 bg-[var(--bg-elevated)] border border-theme-subtle"
                >
                  <button
                    type="button"
                    onClick={() => setMetric('ROI')}
                    className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                      metric === 'ROI'
                        ? 'bg-[var(--bg-surface)] text-theme-primary shadow-sm border border-theme-subtle'
                        : 'text-theme-muted hover:text-theme-primary'
                    }`}
                  >
                    <Percent className="w-3.5 h-3.5 text-profit" />
                    <span>Rank by ROI %</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setMetric('PROFIT')}
                    className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                      metric === 'PROFIT'
                        ? 'bg-[var(--bg-surface)] text-theme-primary shadow-sm border border-theme-subtle'
                        : 'text-theme-muted hover:text-theme-primary'
                    }`}
                  >
                    <DollarSign className="w-3.5 h-3.5 text-profit" />
                    <span>Rank by Profit $</span>
                  </button>
                </div>

                <div
                  role="group"
                  aria-label="Timeframe filter"
                  className="inline-flex rounded-xl p-1 bg-[var(--bg-elevated)] border border-theme-subtle"
                >
                  {PERIOD_OPTIONS.map((opt) => (
                    <button
                      key={opt.value}
                      type="button"
                      onClick={() => handlePeriodChange(opt.value)}
                      className={`px-2.5 sm:px-3 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                        period === opt.value
                          ? 'bg-[var(--cta-bg)] text-[var(--cta-text)] font-extrabold shadow-sm'
                          : 'text-theme-muted hover:text-theme-primary'
                      }`}
                    >
                      <span className="sm:hidden">{opt.shortLabel}</span>
                      <span className="hidden sm:inline">{opt.label}</span>
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {/* Search Input + Privacy Note */}
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-2.5">
              <div className="relative flex-1 md:max-w-md min-w-0">
                <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-theme-muted" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder={
                    activeTab === 'TRADERS'
                      ? 'Search Master Trader or strategy name...'
                      : 'Search masked handle (#4821) or Top Strategy...'
                  }
                  className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-theme-subtle bg-[var(--bg-elevated)] text-base sm:text-xs text-theme-primary placeholder:text-theme-muted focus:outline-none focus:border-[var(--profit)] transition-colors"
                />
              </div>

              {activeTab === 'COPIERS' && (
                <div className="inline-flex items-center gap-1.5 text-[11px] font-medium text-theme-muted bg-[var(--bg-elevated)] border border-theme-subtle rounded-xl px-3 py-2">
                  <EyeOff className="w-3.5 h-3.5 text-[var(--cyan)] shrink-0" />
                  <span>
                    Privacy Protected: Copy trader names are masked as{' '}
                    <strong className="text-theme-primary">S***l D. (#4821)</strong>
                  </span>
                </div>
              )}
            </div>
          </div>

          {/* Error Banner */}
          {errorMsg && (
            <Card className="border-[var(--loss-border)] bg-[var(--loss-tint)] text-loss text-xs font-semibold flex items-center justify-between gap-3">
              <span>{errorMsg}</span>
              <Button size="xs" variant="outline" onClick={() => void handleManualRefresh()}>
                Retry
              </Button>
            </Card>
          )}

          {/* Loading State */}
          {isLoading ? (
            <Card className="py-20 flex flex-col items-center justify-center gap-3">
              <Spinner size="lg" variant="profit" />
              <p className="text-xs font-semibold text-theme-muted">
                Calculating live leaderboard rankings...
              </p>
            </Card>
          ) : activeTab === 'TRADERS' ? (
            /* =============================================================== */
            /* TAB 1: MASTER TRADERS LEADERBOARD (Public Names)                */
            /* =============================================================== */
            <>
              {/* Top 3 Master Traders Podium */}
              {!normalizedQuery && rankedTraders.length > 0 && (
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  {rankedTraders.slice(0, 3).map(({ rank, entry }) => {
                    const visual = getRankVisual(rank);
                    const primaryMetricValue =
                      metric === 'ROI'
                        ? formatSignedPercent(entry.roiPercent)
                        : formatSignedUsd(entry.netProfitUsd);
                    const isPrimaryPositive =
                      metric === 'ROI' ? entry.roiPercent >= 0 : entry.netProfitUsd >= 0;

                    return (
                      <Card
                        key={entry.strategyId}
                        padding="md"
                        className={`flex flex-col justify-between gap-4 border ${visual.cardBorderClass}`}
                      >
                        <div className="space-y-3">
                          <div className="flex items-center justify-between gap-2">
                            <RankBadge rank={rank} />
                            <div className="flex items-center gap-1.5">
                              {entry.isCurrentUser && (
                                <Badge variant="profit" size="xs">
                                  YOU
                                </Badge>
                              )}
                              {entry.isFeatured && (
                                <Badge variant="warning" size="xs">
                                  Featured
                                </Badge>
                              )}
                            </div>
                          </div>

                          <div className="flex items-center gap-3 min-w-0">
                            <div className="w-11 h-11 rounded-xl bg-gradient-to-br from-[#00f576] to-[#00e5ff] flex items-center justify-center font-black text-sm text-black shrink-0">
                              {entry.traderName.slice(0, 2).toUpperCase()}
                            </div>
                            <div className="min-w-0">
                              <div className="flex items-center gap-1.5">
                                <h3 className="font-extrabold text-sm text-theme-primary truncate">
                                  {entry.traderName}
                                </h3>
                                <ShieldCheck className="w-3.5 h-3.5 text-profit shrink-0" />
                              </div>
                              <p className="text-xs text-theme-muted truncate">
                                {entry.strategyTitle}
                              </p>
                            </div>
                          </div>

                          <div className="surface-elevated rounded-xl p-3 border border-theme-subtle flex items-center justify-between font-mono-nums">
                            <div>
                              <span className="text-[10px] uppercase font-bold text-theme-muted block">
                                {metric === 'ROI' ? 'Net ROI %' : 'Net Profit'}
                              </span>
                              <span
                                className={`text-lg font-black ${
                                  isPrimaryPositive ? 'text-profit' : 'text-loss'
                                }`}
                              >
                                {primaryMetricValue}
                              </span>
                            </div>
                            <div className="text-right">
                              <span className="text-[10px] uppercase font-bold text-theme-muted block">
                                {metric === 'ROI' ? 'Net Profit' : 'Net ROI %'}
                              </span>
                              <span className="text-xs font-extrabold text-theme-primary">
                                {metric === 'ROI'
                                  ? formatSignedUsd(entry.netProfitUsd)
                                  : formatSignedPercent(entry.roiPercent)}
                              </span>
                            </div>
                          </div>

                          <div className="grid grid-cols-3 gap-2 text-center font-mono-nums text-xs">
                            <div className="surface-elevated py-1.5 px-2 rounded-lg">
                              <span className="text-[9px] uppercase font-bold text-theme-muted block">
                                Win Rate
                              </span>
                              <span className="font-bold text-theme-primary">
                                {entry.winRatePercent}%
                              </span>
                            </div>
                            <div className="surface-elevated py-1.5 px-2 rounded-lg">
                              <span className="text-[9px] uppercase font-bold text-theme-muted block">
                                Max DD
                              </span>
                              <span className="font-bold text-loss">
                                {entry.maxDrawdownPercent}%
                              </span>
                            </div>
                            <div className="surface-elevated py-1.5 px-2 rounded-lg">
                              <span className="text-[9px] uppercase font-bold text-theme-muted block">
                                Copiers
                              </span>
                              <span className="font-bold text-theme-primary">
                                {entry.activeCopiers}
                              </span>
                            </div>
                          </div>
                        </div>

                        <div className="flex items-center gap-2 pt-1">
                          <Link
                            href={`/dashboard/traders/${entry.strategyId}`}
                            className="flex-1 text-center px-3 py-2 rounded-xl surface-elevated text-xs font-bold text-theme-primary hover:text-profit border border-theme-subtle transition-colors"
                          >
                            View Stats
                          </Link>
                          {canCopyStrategies && (
                            <Button
                              size="sm"
                              onClick={() => handleOpenSubscribe(entry.strategyId)}
                              leftIcon={<Zap className="w-3.5 h-3.5" />}
                            >
                              Copy
                            </Button>
                          )}
                        </div>
                      </Card>
                    );
                  })}
                </div>
              )}

              {/* Full Master Traders Rankings Table / Mobile List */}
              {filteredTraders.length > 0 ? (
                <Card padding="none" className="overflow-hidden">
                  <div className="px-4 sm:px-6 py-4 border-b border-theme-subtle flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <h2 className="text-sm sm:text-base font-extrabold text-theme-primary">
                        Master Trader Rankings
                      </h2>
                      <Badge variant="profit" size="xs">
                        {filteredTraders.length}
                      </Badge>
                    </div>
                    <span className="text-[11px] font-semibold text-theme-muted">
                      Sorted by {metric === 'ROI' ? 'ROI %' : 'Net Profit ($)'}
                    </span>
                  </div>

                  {/* Desktop Table */}
                  <div className="hidden md:block overflow-x-auto">
                    <table className="w-full text-left border-collapse">
                      <thead>
                        <tr className="border-b border-theme-subtle text-[10px] uppercase tracking-wider font-bold text-theme-muted bg-[var(--bg-elevated)]/60">
                          <th className="py-3 px-4">Rank</th>
                          <th className="py-3 px-4">Trader &amp; Strategy</th>
                          <th className="py-3 px-4 text-right">
                            ROI % {metric === 'ROI' ? '▼' : ''}
                          </th>
                          <th className="py-3 px-4 text-right">
                            Net Profit {metric === 'PROFIT' ? '▼' : ''}
                          </th>
                          <th className="py-3 px-4 text-right">Win Rate / Trades</th>
                          <th className="py-3 px-4 text-right">Max DD</th>
                          <th className="py-3 px-4 text-right">Copiers</th>
                          <th className="py-3 px-4 text-right">Action</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[var(--border-subtle)] text-xs">
                        {filteredTraders.map(({ rank, entry }) => (
                          <tr
                            key={entry.strategyId}
                            className={`transition-colors hover:bg-[var(--bg-elevated)]/60 ${
                              entry.isCurrentUser ? 'bg-[var(--profit-tint)]' : ''
                            }`}
                          >
                            <td className="py-3.5 px-4 whitespace-nowrap">
                              <RankBadge rank={rank} />
                            </td>
                            <td className="py-3.5 px-4">
                              <div className="flex items-center gap-3 min-w-0">
                                <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-[#00f576] to-[#00e5ff] flex items-center justify-center font-black text-xs text-black shrink-0">
                                  {entry.traderName.slice(0, 2).toUpperCase()}
                                </div>
                                <div className="min-w-0">
                                  <div className="flex items-center gap-1.5 flex-wrap">
                                    <span className="font-extrabold text-theme-primary">
                                      {entry.traderName}
                                    </span>
                                    <ShieldCheck className="w-3.5 h-3.5 text-profit shrink-0" />
                                    {entry.isCurrentUser && (
                                      <Badge variant="profit" size="xs">
                                        YOU
                                      </Badge>
                                    )}
                                  </div>
                                  <span className="text-[11px] text-theme-muted block truncate max-w-[240px]">
                                    {entry.strategyTitle}
                                  </span>
                                </div>
                              </div>
                            </td>
                            <td
                              className={`py-3.5 px-4 text-right font-mono-nums font-extrabold whitespace-nowrap ${
                                entry.roiPercent >= 0 ? 'text-profit' : 'text-loss'
                              } ${metric === 'ROI' ? 'text-sm' : ''}`}
                            >
                              {formatSignedPercent(entry.roiPercent)}
                            </td>
                            <td
                              className={`py-3.5 px-4 text-right font-mono-nums font-extrabold whitespace-nowrap ${
                                entry.netProfitUsd >= 0 ? 'text-profit' : 'text-loss'
                              } ${metric === 'PROFIT' ? 'text-sm' : ''}`}
                            >
                              {formatSignedUsd(entry.netProfitUsd)}
                            </td>
                            <td className="py-3.5 px-4 text-right font-mono-nums whitespace-nowrap">
                              <span className="font-bold text-theme-primary">
                                {entry.winRatePercent}%
                              </span>
                              <span className="text-[11px] text-theme-muted block">
                                {entry.totalTrades} trades
                              </span>
                            </td>
                            <td className="py-3.5 px-4 text-right font-mono-nums font-bold text-loss whitespace-nowrap">
                              {entry.maxDrawdownPercent}%
                            </td>
                            <td className="py-3.5 px-4 text-right font-mono-nums font-bold text-theme-primary whitespace-nowrap">
                              {entry.activeCopiers}
                            </td>
                            <td className="py-3.5 px-4 text-right whitespace-nowrap">
                              <div className="inline-flex items-center gap-1.5">
                                <Link
                                  href={`/dashboard/traders/${entry.strategyId}`}
                                  className="px-2.5 py-1.5 rounded-lg surface-elevated text-[11px] font-bold text-theme-primary hover:text-profit border border-theme-subtle inline-flex items-center gap-1 transition-colors"
                                >
                                  <span>View</span>
                                  <ExternalLink className="w-3 h-3" />
                                </Link>
                                {canCopyStrategies && (
                                  <Button
                                    size="xs"
                                    onClick={() => handleOpenSubscribe(entry.strategyId)}
                                    leftIcon={<Zap className="w-3 h-3" />}
                                  >
                                    Copy
                                  </Button>
                                )}
                              </div>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>

                  {/* Mobile Cards */}
                  <div className="md:hidden divide-y divide-[var(--border-subtle)]">
                    {filteredTraders.map(({ rank, entry }) => (
                      <div
                        key={entry.strategyId}
                        className={`p-4 space-y-3 ${
                          entry.isCurrentUser ? 'bg-[var(--profit-tint)]' : ''
                        }`}
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div className="flex items-center gap-2.5 min-w-0">
                            <RankBadge rank={rank} />
                            <div className="min-w-0">
                              <div className="flex items-center gap-1.5 flex-wrap">
                                <span className="font-extrabold text-sm text-theme-primary truncate">
                                  {entry.traderName}
                                </span>
                                {entry.isCurrentUser && (
                                  <Badge variant="profit" size="xs">
                                    YOU
                                  </Badge>
                                )}
                              </div>
                              <span className="text-xs text-theme-muted block truncate">
                                {entry.strategyTitle}
                              </span>
                            </div>
                          </div>
                          <div className="text-right font-mono-nums shrink-0">
                            <span
                              className={`text-sm font-black block ${
                                (metric === 'ROI' ? entry.roiPercent : entry.netProfitUsd) >= 0
                                  ? 'text-profit'
                                  : 'text-loss'
                              }`}
                            >
                              {metric === 'ROI'
                                ? formatSignedPercent(entry.roiPercent)
                                : formatSignedUsd(entry.netProfitUsd)}
                            </span>
                            <span className="text-[11px] text-theme-muted">
                              {metric === 'ROI'
                                ? formatSignedUsd(entry.netProfitUsd)
                                : formatSignedPercent(entry.roiPercent)}
                            </span>
                          </div>
                        </div>

                        <div className="flex items-center justify-between gap-2 text-[11px] font-mono-nums text-theme-muted">
                          <span>Win: {entry.winRatePercent}%</span>
                          <span>DD: {entry.maxDrawdownPercent}%</span>
                          <span>{entry.activeCopiers} copiers</span>
                        </div>

                        <div className="flex items-center gap-2">
                          <Link
                            href={`/dashboard/traders/${entry.strategyId}`}
                            className="flex-1 text-center px-3 py-1.5 rounded-lg surface-elevated text-xs font-bold text-theme-primary border border-theme-subtle"
                          >
                            View Analytics
                          </Link>
                          {canCopyStrategies && (
                            <Button
                              size="xs"
                              onClick={() => handleOpenSubscribe(entry.strategyId)}
                              leftIcon={<Zap className="w-3 h-3" />}
                            >
                              Copy Strategy
                            </Button>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                </Card>
              ) : (
                <Card className="text-center py-16 space-y-2">
                  <Trophy className="w-10 h-10 text-theme-muted mx-auto mb-2" />
                  <p className="text-sm font-bold text-theme-primary">
                    No Master Traders ranked yet
                  </p>
                  <p className="text-xs text-theme-muted">
                    {normalizedQuery
                      ? 'No strategies match your search filter.'
                      : 'Verified Master Traders will appear here as soon as their track records go live.'}
                  </p>
                </Card>
              )}
            </>
          ) : (
            /* =============================================================== */
            /* TAB 2: COPY TRADERS LEADERBOARD (Anonymized + Top Strategy)     */
            /* =============================================================== */
            <>
              {/* Top 3 Copy Traders Podium */}
              {!normalizedQuery && rankedCopiers.length > 0 && (
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  {rankedCopiers.slice(0, 3).map(({ rank, entry }) => {
                    const visual = getRankVisual(rank);
                    const primaryMetricValue =
                      metric === 'ROI'
                        ? formatSignedPercent(entry.roiPercent)
                        : formatSignedUsd(entry.netProfitUsd);
                    const isPrimaryPositive =
                      metric === 'ROI' ? entry.roiPercent >= 0 : entry.netProfitUsd >= 0;
                    const isMySubscriber = Boolean(
                      user?.id &&
                        entry.topStrategy?.traderUserId &&
                        entry.topStrategy.traderUserId === user.id
                    );

                    return (
                      <Card
                        key={entry.copierUserId}
                        padding="md"
                        className={`flex flex-col justify-between gap-4 border ${visual.cardBorderClass}`}
                      >
                        <div className="space-y-3">
                          <div className="flex items-center justify-between gap-2">
                            <RankBadge rank={rank} />
                            <div className="flex items-center gap-1.5">
                              {entry.isCurrentUser && (
                                <Badge variant="cyan" size="xs">
                                  YOU
                                </Badge>
                              )}
                              {isMySubscriber && (
                                <Badge variant="profit" size="xs">
                                  Your Copier
                                </Badge>
                              )}
                            </div>
                          </div>

                          <div className="flex items-center gap-3 min-w-0">
                            <div className="w-11 h-11 rounded-xl bg-gradient-to-br from-sky-400 to-indigo-500 flex items-center justify-center font-black text-xs text-white shrink-0">
                              <EyeOff className="w-5 h-5" />
                            </div>
                            <div className="min-w-0">
                              <h3 className="font-extrabold text-sm text-theme-primary font-mono-nums truncate">
                                {entry.maskedName}
                              </h3>
                              <p className="text-[11px] text-theme-muted truncate">
                                Following {entry.activeStrategiesCount}{' '}
                                {entry.activeStrategiesCount === 1 ? 'strategy' : 'strategies'}
                              </p>
                            </div>
                          </div>

                          <div className="surface-elevated rounded-xl p-3 border border-theme-subtle flex items-center justify-between font-mono-nums">
                            <div>
                              <span className="text-[10px] uppercase font-bold text-theme-muted block">
                                {metric === 'ROI' ? 'Copier ROI %' : 'Copied Profit'}
                              </span>
                              <span
                                className={`text-lg font-black ${
                                  isPrimaryPositive ? 'text-profit' : 'text-loss'
                                }`}
                              >
                                {primaryMetricValue}
                              </span>
                            </div>
                            <div className="text-right">
                              <span className="text-[10px] uppercase font-bold text-theme-muted block">
                                {metric === 'ROI' ? 'Copied Profit' : 'Copier ROI %'}
                              </span>
                              <span className="text-xs font-extrabold text-theme-primary">
                                {metric === 'ROI'
                                  ? formatSignedUsd(entry.netProfitUsd)
                                  : formatSignedPercent(entry.roiPercent)}
                              </span>
                            </div>
                          </div>

                          {entry.topStrategy ? (
                            <Link
                              href={`/dashboard/traders/${entry.topStrategy.strategyId}`}
                              className="block rounded-xl border border-theme-subtle bg-[var(--bg-elevated)]/70 hover:border-[var(--profit)] px-3 py-2 transition-colors"
                            >
                              <div className="flex items-center justify-between gap-2">
                                <span className="text-[10px] uppercase font-bold text-theme-muted flex items-center gap-1">
                                  <Flame className="w-3 h-3 text-amber-500" />
                                  Top Strategy
                                </span>
                                <span
                                  className={`text-[11px] font-black font-mono-nums ${
                                    entry.topStrategy.profitUsd >= 0 ? 'text-profit' : 'text-loss'
                                  }`}
                                >
                                  {formatSignedUsd(entry.topStrategy.profitUsd)}
                                </span>
                              </div>
                              <p className="text-xs font-extrabold text-theme-primary truncate mt-0.5">
                                {entry.topStrategy.strategyTitle}
                              </p>
                              <p className="text-[11px] text-theme-muted truncate">
                                by {entry.topStrategy.traderName}
                              </p>
                            </Link>
                          ) : (
                            <div className="rounded-xl border border-theme-subtle bg-[var(--bg-elevated)]/40 px-3 py-2 text-[11px] text-theme-muted">
                              No strategy attribution in this timeframe yet
                            </div>
                          )}
                        </div>

                        <div className="flex items-center justify-between gap-2 text-[11px] font-mono-nums text-theme-muted pt-1 border-t border-theme-subtle">
                          <span>Win Rate: {entry.winRatePercent}%</span>
                          <span>{entry.totalCopiedTrades} copied trades</span>
                        </div>
                      </Card>
                    );
                  })}
                </div>
              )}

              {/* Full Copy Traders Rankings Table / Mobile List */}
              {filteredCopiers.length > 0 ? (
                <Card padding="none" className="overflow-hidden">
                  <div className="px-4 sm:px-6 py-4 border-b border-theme-subtle flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <h2 className="text-sm sm:text-base font-extrabold text-theme-primary">
                        Anonymized Copy Trader Rankings
                      </h2>
                      <Badge variant="cyan" size="xs">
                        {filteredCopiers.length}
                      </Badge>
                    </div>
                    <span className="text-[11px] font-semibold text-theme-muted">
                      Sorted by {metric === 'ROI' ? 'ROI %' : 'Copied Profit ($)'}
                    </span>
                  </div>

                  {/* Desktop Table */}
                  <div className="hidden md:block overflow-x-auto">
                    <table className="w-full text-left border-collapse">
                      <thead>
                        <tr className="border-b border-theme-subtle text-[10px] uppercase tracking-wider font-bold text-theme-muted bg-[var(--bg-elevated)]/60">
                          <th className="py-3 px-4">Rank</th>
                          <th className="py-3 px-4">Copy Trader (Masked)</th>
                          <th className="py-3 px-4 text-right">
                            ROI % {metric === 'ROI' ? '▼' : ''}
                          </th>
                          <th className="py-3 px-4 text-right">
                            Copied Profit {metric === 'PROFIT' ? '▼' : ''}
                          </th>
                          <th className="py-3 px-4 text-right">Win Rate / Trades</th>
                          <th className="py-3 px-4">Top Earning Strategy</th>
                          <th className="py-3 px-4 text-right">Action</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[var(--border-subtle)] text-xs">
                        {filteredCopiers.map(({ rank, entry }) => {
                          const isMySubscriber = Boolean(
                            user?.id &&
                              entry.topStrategy?.traderUserId &&
                              entry.topStrategy.traderUserId === user.id
                          );
                          const topStrategyVerified = entry.topStrategy
                            ? strategyById.get(entry.topStrategy.strategyId)?.verifiedStatus ===
                              'VERIFIED'
                            : false;

                          return (
                            <tr
                              key={entry.copierUserId}
                              className={`transition-colors hover:bg-[var(--bg-elevated)]/60 ${
                                entry.isCurrentUser ? 'bg-[var(--cyan-tint)]' : ''
                              }`}
                            >
                              <td className="py-3.5 px-4 whitespace-nowrap">
                                <RankBadge rank={rank} />
                              </td>
                              <td className="py-3.5 px-4">
                                <div className="flex items-center gap-3 min-w-0">
                                  <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-sky-400 to-indigo-500 flex items-center justify-center text-white shrink-0">
                                    <EyeOff className="w-4 h-4" />
                                  </div>
                                  <div className="min-w-0">
                                    <div className="flex items-center gap-1.5 flex-wrap">
                                      <span className="font-extrabold font-mono-nums text-theme-primary">
                                        {entry.maskedName}
                                      </span>
                                      {entry.isCurrentUser && (
                                        <Badge variant="cyan" size="xs">
                                          YOU
                                        </Badge>
                                      )}
                                      {isMySubscriber && (
                                        <Badge
                                          variant="profit"
                                          size="xs"
                                          icon={<UserCheck className="w-3 h-3" />}
                                        >
                                          Your Copier
                                        </Badge>
                                      )}
                                    </div>
                                    <span className="text-[11px] text-theme-muted block">
                                      Following {entry.activeStrategiesCount}{' '}
                                      {entry.activeStrategiesCount === 1
                                        ? 'strategy'
                                        : 'strategies'}
                                    </span>
                                  </div>
                                </div>
                              </td>
                              <td
                                className={`py-3.5 px-4 text-right font-mono-nums font-extrabold whitespace-nowrap ${
                                  entry.roiPercent >= 0 ? 'text-profit' : 'text-loss'
                                } ${metric === 'ROI' ? 'text-sm' : ''}`}
                              >
                                {formatSignedPercent(entry.roiPercent)}
                              </td>
                              <td
                                className={`py-3.5 px-4 text-right font-mono-nums font-extrabold whitespace-nowrap ${
                                  entry.netProfitUsd >= 0 ? 'text-profit' : 'text-loss'
                                } ${metric === 'PROFIT' ? 'text-sm' : ''}`}
                              >
                                {formatSignedUsd(entry.netProfitUsd)}
                              </td>
                              <td className="py-3.5 px-4 text-right font-mono-nums whitespace-nowrap">
                                <span className="font-bold text-theme-primary">
                                  {entry.winRatePercent}%
                                </span>
                                <span className="text-[11px] text-theme-muted block">
                                  {entry.totalCopiedTrades} trades
                                </span>
                              </td>
                              <td className="py-3.5 px-4">
                                {entry.topStrategy ? (
                                  <Link
                                    href={`/dashboard/traders/${entry.topStrategy.strategyId}`}
                                    className="inline-flex flex-col rounded-lg px-2.5 py-1.5 bg-[var(--bg-elevated)] border border-theme-subtle hover:border-[var(--profit)] transition-colors max-w-[230px]"
                                  >
                                    <div className="flex items-center justify-between gap-2">
                                      <span className="text-[11px] font-extrabold text-theme-primary truncate">
                                        {entry.topStrategy.strategyTitle}
                                      </span>
                                      <span
                                        className={`text-[10px] font-mono-nums font-black shrink-0 ${
                                          entry.topStrategy.profitUsd >= 0
                                            ? 'text-profit'
                                            : 'text-loss'
                                        }`}
                                      >
                                        {formatSignedUsd(entry.topStrategy.profitUsd)}
                                      </span>
                                    </div>
                                    <span className="text-[10px] text-theme-muted truncate">
                                      Master: {entry.topStrategy.traderName}
                                    </span>
                                  </Link>
                                ) : (
                                  <span className="text-[11px] text-theme-muted">—</span>
                                )}
                              </td>
                              <td className="py-3.5 px-4 text-right whitespace-nowrap">
                                {entry.topStrategy ? (
                                  <div className="inline-flex items-center gap-1.5">
                                    <Link
                                      href={`/dashboard/traders/${entry.topStrategy.strategyId}`}
                                      className="px-2.5 py-1.5 rounded-lg surface-elevated text-[11px] font-bold text-theme-primary hover:text-profit border border-theme-subtle inline-flex items-center gap-1 transition-colors"
                                    >
                                      <span>Strategy</span>
                                      <ExternalLink className="w-3 h-3" />
                                    </Link>
                                    {canCopyStrategies && topStrategyVerified && (
                                      <Button
                                        size="xs"
                                        onClick={() =>
                                          handleOpenSubscribe(entry.topStrategy!.strategyId)
                                        }
                                        leftIcon={<Zap className="w-3 h-3" />}
                                      >
                                        Copy
                                      </Button>
                                    )}
                                  </div>
                                ) : (
                                  <span className="text-[11px] text-theme-muted">—</span>
                                )}
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>

                  {/* Mobile Cards */}
                  <div className="md:hidden divide-y divide-[var(--border-subtle)]">
                    {filteredCopiers.map(({ rank, entry }) => {
                      const isMySubscriber = Boolean(
                        user?.id &&
                          entry.topStrategy?.traderUserId &&
                          entry.topStrategy.traderUserId === user.id
                      );
                      const topStrategyVerified = entry.topStrategy
                        ? strategyById.get(entry.topStrategy.strategyId)?.verifiedStatus ===
                          'VERIFIED'
                        : false;

                      return (
                        <div
                          key={entry.copierUserId}
                          className={`p-4 space-y-3 ${
                            entry.isCurrentUser ? 'bg-[var(--cyan-tint)]' : ''
                          }`}
                        >
                          <div className="flex items-start justify-between gap-2">
                            <div className="flex items-center gap-2.5 min-w-0">
                              <RankBadge rank={rank} />
                              <div className="min-w-0">
                                <div className="flex items-center gap-1.5 flex-wrap">
                                  <span className="font-extrabold font-mono-nums text-sm text-theme-primary truncate">
                                    {entry.maskedName}
                                  </span>
                                  {entry.isCurrentUser && (
                                    <Badge variant="cyan" size="xs">
                                      YOU
                                    </Badge>
                                  )}
                                  {isMySubscriber && (
                                    <Badge variant="profit" size="xs">
                                      Your Copier
                                    </Badge>
                                  )}
                                </div>
                                <span className="text-[11px] text-theme-muted">
                                  Win Rate: {entry.winRatePercent}% • {entry.totalCopiedTrades}{' '}
                                  trades
                                </span>
                              </div>
                            </div>
                            <div className="text-right font-mono-nums shrink-0">
                              <span
                                className={`text-sm font-black block ${
                                  (metric === 'ROI' ? entry.roiPercent : entry.netProfitUsd) >= 0
                                    ? 'text-profit'
                                    : 'text-loss'
                                }`}
                              >
                                {metric === 'ROI'
                                  ? formatSignedPercent(entry.roiPercent)
                                  : formatSignedUsd(entry.netProfitUsd)}
                              </span>
                              <span className="text-[11px] text-theme-muted">
                                {metric === 'ROI'
                                  ? formatSignedUsd(entry.netProfitUsd)
                                  : formatSignedPercent(entry.roiPercent)}
                              </span>
                            </div>
                          </div>

                          {entry.topStrategy && (
                            <div className="rounded-xl border border-theme-subtle bg-[var(--bg-elevated)]/70 p-2.5 flex items-center justify-between gap-2">
                              <div className="min-w-0">
                                <span className="text-[10px] uppercase font-bold text-theme-muted block">
                                  Top Strategy • {entry.topStrategy.traderName}
                                </span>
                                <Link
                                  href={`/dashboard/traders/${entry.topStrategy.strategyId}`}
                                  className="text-xs font-extrabold text-theme-primary hover:text-profit truncate block"
                                >
                                  {entry.topStrategy.strategyTitle}
                                </Link>
                              </div>
                              {canCopyStrategies && topStrategyVerified && (
                                <Button
                                  size="xs"
                                  onClick={() =>
                                    handleOpenSubscribe(entry.topStrategy!.strategyId)
                                  }
                                  leftIcon={<Zap className="w-3 h-3" />}
                                >
                                  Copy
                                </Button>
                              )}
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </Card>
              ) : (
                <Card className="text-center py-16 space-y-2">
                  <Sparkles className="w-10 h-10 text-theme-muted mx-auto mb-2" />
                  <p className="text-sm font-bold text-theme-primary">
                    No Copy Traders ranked yet
                  </p>
                  <p className="text-xs text-theme-muted">
                    {normalizedQuery
                      ? 'No anonymized handles or strategies match your search.'
                      : 'Active Copy Traders with connected accounts or copied trades will appear here.'}
                  </p>
                </Card>
              )}
            </>
          )}
        </div>
      </main>

      {/* Subscribe Drawer Modal (Copy directly from Master or Copy Trader Top Strategy) */}
      {selectedStrategyForSubscribe && (
        <SubscribeDrawer
          strategy={selectedStrategyForSubscribe}
          isOpen={isSubscribeDrawerOpen}
          onClose={() => {
            setIsSubscribeDrawerOpen(false);
            setSelectedStrategyForSubscribe(null);
          }}
          onSuccess={() => {
            router.push('/wallet');
          }}
        />
      )}
    </div>
  );
}
