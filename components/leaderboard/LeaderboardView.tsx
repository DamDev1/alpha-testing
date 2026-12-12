'use client';

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { AnimatePresence, MotionConfig, motion } from 'framer-motion';
import { ChevronDown, RefreshCw, Search, Trophy, X } from 'lucide-react';
import { useAuth } from '@/context/AuthContext';
import { useTrading } from '@/context/TradingContext';
import CopierTopNav from '@/components/copier/CopierTopNav';
import SubscribeDrawer from '@/components/dashboard/SubscribeDrawer';
import NotificationDrawer from '@/components/dashboard/NotificationDrawer';
import LeaderboardRowCard, {
  UnifiedLeaderboardItem,
} from '@/components/leaderboard/LeaderboardRowCard';
import {
  LeaderboardMetric,
  LeaderboardPeriod,
  LeaderboardResponse,
  LeaderboardTab,
  TraderStrategy,
} from '@/types';

const PERIOD_OPTIONS: { value: LeaderboardPeriod; label: string }[] = [
  { value: '30D', label: 'This month' },
  { value: '7D', label: 'This week' },
  { value: 'ALL_TIME', label: 'All time' },
];

const TAB_OPTIONS: { value: LeaderboardTab; label: string }[] = [
  { value: 'ALL', label: 'Everyone' },
  { value: 'TRADERS', label: 'Leaders' },
  { value: 'COPIERS', label: 'Copiers' },
];

function formatBannerMoney(value: number): string {
  const abs = Math.abs(value).toLocaleString('en-US', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
  return value < 0 ? `-$${abs}` : `+$${abs}`;
}

export default function LeaderboardView() {
  const router = useRouter();
  const { user } = useAuth();
  const { strategies, subscriptions } = useTrading();

  const [activeTab, setActiveTab] = useState<LeaderboardTab>('ALL');
  const [metric, setMetric] = useState<LeaderboardMetric>('PROFIT');
  const [period, setPeriod] = useState<LeaderboardPeriod>('30D');
  const [periodMenuOpen, setPeriodMenuOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');

  const [data, setData] = useState<LeaderboardResponse | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  const [isNotificationOpen, setIsNotificationOpen] = useState(false);
  const [selectedStrategyForSubscribe, setSelectedStrategyForSubscribe] =
    useState<TraderStrategy | null>(null);
  const [isSubscribeDrawerOpen, setIsSubscribeDrawerOpen] = useState(false);

  const periodMenuRef = useRef<HTMLDivElement | null>(null);

  const canCopyStrategies = user?.role === 'COPIER';

  const activeCopiedStrategyIds = useMemo(() => {
    const set = new Set<string>();
    for (const sub of subscriptions) {
      if (sub.status === 'ACTIVE') {
        set.add(sub.strategyId);
      }
    }
    return set;
  }, [subscriptions]);

  useEffect(() => {
    if (!periodMenuOpen) return;
    function handleOutsideClick(e: MouseEvent) {
      if (periodMenuRef.current && !periodMenuRef.current.contains(e.target as Node)) {
        setPeriodMenuOpen(false);
      }
    }
    document.addEventListener('mousedown', handleOutsideClick);
    return () => document.removeEventListener('mousedown', handleOutsideClick);
  }, [periodMenuOpen]);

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
      setPeriodMenuOpen(false);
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

  const rankedItems: UnifiedLeaderboardItem[] = useMemo(() => {
    const raw: Omit<UnifiedLeaderboardItem, 'rank'>[] = [];

    if (activeTab === 'ALL' || activeTab === 'TRADERS') {
      for (const trader of data?.traders ?? []) {
        raw.push({
          kind: 'LEADER',
          id: `leader-${trader.strategyId}`,
          netProfitUsd: trader.netProfitUsd,
          roiPercent: trader.roiPercent,
          isCurrentUser: trader.isCurrentUser,
          entry: trader,
        });
      }
    }

    if (activeTab === 'ALL' || activeTab === 'COPIERS') {
      for (const copier of data?.copiers ?? []) {
        raw.push({
          kind: 'COPIER',
          id: `copier-${copier.copierUserId}`,
          netProfitUsd: copier.netProfitUsd,
          roiPercent: copier.roiPercent,
          isCurrentUser: copier.isCurrentUser,
          entry: copier,
        });
      }
    }

    raw.sort((a, b) => {
      if (metric === 'PROFIT') {
        return b.netProfitUsd - a.netProfitUsd || b.roiPercent - a.roiPercent;
      }
      return b.roiPercent - a.roiPercent || b.netProfitUsd - a.netProfitUsd;
    });

    return raw.map((item, idx) => ({
      ...item,
      rank: idx + 1,
    })) as UnifiedLeaderboardItem[];
  }, [activeTab, data?.traders, data?.copiers, metric]);

  const currentUserItem = useMemo(
    () => rankedItems.find((item) => item.isCurrentUser) ?? null,
    [rankedItems]
  );

  const normalizedQuery = searchQuery.trim().toLowerCase();

  const visibleItems = useMemo(() => {
    if (!normalizedQuery) return rankedItems;
    return rankedItems.filter((item) => {
      if (item.kind === 'LEADER') {
        return (
          item.entry.traderName.toLowerCase().includes(normalizedQuery) ||
          item.entry.strategyTitle.toLowerCase().includes(normalizedQuery)
        );
      }
      return (
        item.entry.maskedName.toLowerCase().includes(normalizedQuery) ||
        item.entry.handleTag.toLowerCase().includes(normalizedQuery) ||
        (item.entry.topStrategy?.traderName.toLowerCase().includes(normalizedQuery) ?? false)
      );
    });
  }, [rankedItems, normalizedQuery]);

  const strategyById = useMemo(() => {
    const map = new Map<string, TraderStrategy>();
    for (const s of strategies) {
      map.set(s.id, s);
    }
    return map;
  }, [strategies]);

  const handleOpenSubscribe = useCallback(
    (strategyId: string) => {
      if (!canCopyStrategies) return;
      const matched = strategyById.get(strategyId);
      if (matched) {
        setSelectedStrategyForSubscribe(matched);
        setIsSubscribeDrawerOpen(true);
        return;
      }
      router.push(`/dashboard/traders/${strategyId}`);
    },
    [canCopyStrategies, strategyById, router]
  );

  const activePeriodLabel =
    PERIOD_OPTIONS.find((opt) => opt.value === period)?.label ?? 'This month';

  return (
    <MotionConfig reducedMotion="user">
      <div className="min-h-screen bg-[#FAF7F0] text-[#111614] antialiased selection:bg-[#FACC15]/40 selection:text-[#111614]">
        <CopierTopNav onOpenNotifications={() => setIsNotificationOpen(true)} />

        <main className="mx-auto w-full max-w-4xl px-4 pb-28 pt-6 sm:px-6 sm:pt-8 md:pb-14 lg:px-8">
          {/* Header Row */}
          <div className="flex items-start justify-between gap-3">
            <div>
              <h1 className="text-3xl font-extrabold tracking-tight text-[#111614] sm:text-4xl">
                Leaderboard
              </h1>
              <p className="mt-1 text-sm text-[#5F6862]">
                Who is earning big.
              </p>
            </div>

            <div className="flex shrink-0 items-center gap-2 pt-1">
              {/* Timeframe Dropdown Pill */}
              <div ref={periodMenuRef} className="relative">
                <motion.button
                  type="button"
                  whileTap={{ scale: 0.97 }}
                  onClick={() => setPeriodMenuOpen((prev) => !prev)}
                  aria-expanded={periodMenuOpen}
                  aria-haspopup="listbox"
                  className="inline-flex h-10 items-center gap-2 rounded-full border border-[#E5DFD1] bg-white px-4 text-xs font-bold text-[#111614] shadow-xs transition-colors hover:border-[#0B5B37]/40 cursor-pointer"
                >
                  <span>{activePeriodLabel}</span>
                  <ChevronDown
                    aria-hidden="true"
                    className={`size-3.5 text-[#5F6862] transition-transform ${
                      periodMenuOpen ? 'rotate-180' : ''
                    }`}
                  />
                </motion.button>

                <AnimatePresence>
                  {periodMenuOpen && (
                    <motion.div
                      role="listbox"
                      initial={{ opacity: 0, y: 6, scale: 0.96 }}
                      animate={{ opacity: 1, y: 0, scale: 1 }}
                      exit={{ opacity: 0, y: 4, scale: 0.96 }}
                      transition={{ duration: 0.16, ease: [0.22, 1, 0.36, 1] }}
                      className="absolute right-0 mt-2 w-40 overflow-hidden rounded-2xl border border-[#E6E2D8] bg-white p-1.5 shadow-xl z-30"
                    >
                      {PERIOD_OPTIONS.map((opt) => {
                        const selected = opt.value === period;
                        return (
                          <button
                            key={opt.value}
                            type="button"
                            role="option"
                            aria-selected={selected}
                            onClick={() => handlePeriodChange(opt.value)}
                            className={`flex w-full items-center justify-between rounded-xl px-3 py-2 text-left text-xs font-bold transition-colors cursor-pointer ${
                              selected
                                ? 'bg-[#0B5B37] text-white'
                                : 'text-[#111614] hover:bg-[#FAF7F0]'
                            }`}
                          >
                            <span>{opt.label}</span>
                          </button>
                        );
                      })}
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>

              <motion.button
                type="button"
                whileTap={{ scale: 0.94 }}
                onClick={() => void handleManualRefresh()}
                disabled={isRefreshing || isLoading}
                aria-label="Refresh leaderboard"
                className="flex size-10 items-center justify-center rounded-full border border-[#E5DFD1] bg-white text-[#5F6862] shadow-xs transition-colors hover:border-[#0B5B37]/40 hover:text-[#0B5B37] disabled:opacity-50 cursor-pointer"
              >
                <RefreshCw
                  aria-hidden="true"
                  className={`size-4 ${isRefreshing ? 'animate-spin' : ''}`}
                />
              </motion.button>
            </div>
          </div>

          {/* 3-Tab Segmented Pill Switcher */}
          <div
            role="tablist"
            aria-label="Leaderboard categories"
            className="mt-6 grid grid-cols-3 rounded-full bg-[#EDE7D7] p-1"
          >
            {TAB_OPTIONS.map((tab) => {
              const active = activeTab === tab.value;
              return (
                <button
                  key={tab.value}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => setActiveTab(tab.value)}
                  className={`relative rounded-full py-2.5 text-xs font-extrabold transition-colors sm:text-sm cursor-pointer ${
                    active ? 'text-white' : 'text-[#2B332E] hover:text-[#111614]'
                  }`}
                >
                  {active && (
                    <motion.span
                      layoutId="leaderboard-segment-pill"
                      transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                      className="absolute inset-0 rounded-full bg-[#0B5B37] shadow-xs"
                    />
                  )}
                  <span className="relative z-10">{tab.label}</span>
                </button>
              );
            })}
          </div>

          {/* Highlight "Your Rank" Banner */}
          {!isLoading && currentUserItem && (
            <motion.div
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.25 }}
              className="mt-4 flex items-center justify-between gap-3 rounded-2xl bg-[#FBF1CC] px-5 py-3.5"
            >
              <div className="flex min-w-0 items-center gap-2">
                <span className="text-sm font-extrabold text-[#111614] font-mono-nums sm:text-base">
                  You are #{currentUserItem.rank}
                </span>
                <span className="hidden text-xs font-semibold text-[#6F6327] sm:inline">
                  · {activeTab === 'ALL' ? 'overall' : activeTab === 'TRADERS' ? 'among leaders' : 'among copiers'}
                </span>
              </div>
              <span
                className={`shrink-0 font-mono-nums text-base font-extrabold sm:text-lg ${
                  currentUserItem.netProfitUsd >= 0 ? 'text-[#0B5B37]' : 'text-[#C93B2B]'
                }`}
              >
                {metric === 'PROFIT'
                  ? formatBannerMoney(currentUserItem.netProfitUsd)
                  : `${currentUserItem.roiPercent >= 0 ? '+' : ''}${currentUserItem.roiPercent.toFixed(1)}%`}
              </span>
            </motion.div>
          )}

          {/* Subtle Search & Metric Controls */}
          <div className="mt-4 flex flex-col gap-2.5 sm:flex-row sm:items-center sm:justify-between">
            <div className="relative flex-1 sm:max-w-xs">
              <Search
                aria-hidden="true"
                className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-[#6B726D]"
              />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search name or leader..."
                className="h-10 w-full rounded-full border border-[#E5DFD1] bg-white pl-10 pr-9 text-xs font-medium text-[#111614] placeholder:text-[#8A928C] focus:border-[#0B5B37] focus:outline-none"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery('')}
                  aria-label="Clear search"
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-[#6B726D] hover:text-[#111614] cursor-pointer"
                >
                  <X className="size-3.5" />
                </button>
              )}
            </div>

            <div className="flex items-center justify-between gap-2 sm:justify-end">
              {user?.role === 'TRADER' && (
                <span className="rounded-full bg-[#EFEAD8] px-3 py-1.5 text-[11px] font-bold text-[#5E521C]">
                  Real Trader · View only
                </span>
              )}

              <div className="inline-flex rounded-full border border-[#E5DFD1] bg-white p-0.5">
                <button
                  type="button"
                  onClick={() => setMetric('PROFIT')}
                  className={`rounded-full px-3 py-1.5 text-[11px] font-bold transition-colors cursor-pointer ${
                    metric === 'PROFIT'
                      ? 'bg-[#111614] text-white'
                      : 'text-[#5F6862] hover:text-[#111614]'
                  }`}
                >
                  Profit ($)
                </button>
                <button
                  type="button"
                  onClick={() => setMetric('ROI')}
                  className={`rounded-full px-3 py-1.5 text-[11px] font-bold transition-colors cursor-pointer ${
                    metric === 'ROI'
                      ? 'bg-[#111614] text-white'
                      : 'text-[#5F6862] hover:text-[#111614]'
                  }`}
                >
                  Return (%)
                </button>
              </div>
            </div>
          </div>

          {/* Error Banner */}
          {errorMsg && (
            <div className="mt-4 flex items-center justify-between gap-3 rounded-2xl border border-[#F5C6C2] bg-[#FDF1F1] px-4 py-3 text-xs font-semibold text-[#C93B2B]">
              <span>{errorMsg}</span>
              <button
                type="button"
                onClick={() => void handleManualRefresh()}
                className="rounded-full bg-white px-3 py-1 text-xs font-bold text-[#C93B2B] shadow-xs cursor-pointer"
              >
                Retry
              </button>
            </div>
          )}

          {/* Ranked List */}
          <div className="mt-4 space-y-2.5">
            {isLoading ? (
              <div className="space-y-2.5">
                {Array.from({ length: 6 }).map((_, idx) => (
                  <div
                    key={idx}
                    className="h-[72px] animate-pulse rounded-2xl border border-[#E7E1D3] bg-white/80"
                  />
                ))}
              </div>
            ) : visibleItems.length > 0 ? (
              visibleItems.map((item, idx) => (
                <LeaderboardRowCard
                  key={item.id}
                  item={item}
                  metric={metric}
                  canCopyStrategies={canCopyStrategies}
                  isCopyingStrategy={
                    item.kind === 'LEADER' &&
                    activeCopiedStrategyIds.has(item.entry.strategyId)
                  }
                  onCopyStrategy={handleOpenSubscribe}
                  index={idx}
                />
              ))
            ) : (
              <div className="rounded-3xl border border-[#E7E1D3] bg-white px-6 py-14 text-center">
                <span className="mx-auto flex size-12 items-center justify-center rounded-full bg-[#FAF7F0] text-[#0B5B37]">
                  <Trophy className="size-5" />
                </span>
                <p className="mt-3 text-sm font-extrabold text-[#111614]">
                  {normalizedQuery
                    ? 'No matching rankings found'
                    : 'No ranked activity for this period yet'}
                </p>
                <p className="mt-1 text-xs text-[#6B726D]">
                  {normalizedQuery
                    ? 'Try another search term or switch tabs.'
                    : 'Verified leaders and active copiers will appear here as trades settle.'}
                </p>
              </div>
            )}
          </div>

          <p className="mt-8 text-center text-[11px] text-[#7A827D]">
            Rankings reflect audited MT5 performance. Past results do not promise future returns.
          </p>
        </main>

        {/* Subscribe Drawer (Strictly Copy Traders only) */}
        {canCopyStrategies && selectedStrategyForSubscribe && (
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

        <NotificationDrawer
          isOpen={isNotificationOpen}
          onClose={() => setIsNotificationOpen(false)}
        />
      </div>
    </MotionConfig>
  );
}
