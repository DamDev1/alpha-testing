'use client';

import React, { Suspense, useCallback, useEffect, useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import { useAuth } from '@/context/AuthContext';
import { useTrading } from '@/context/TradingContext';
import DashboardSidebar from '@/components/dashboard/Sidebar';
import SubscribeDrawer from '@/components/dashboard/SubscribeDrawer';
import { Button, Card, Spinner } from '@/components/ui';
import {
  CopierLeaderboardEntry,
  LeaderboardMetric,
  LeaderboardPeriod,
  LeaderboardResponse,
  LeaderboardTab,
  TraderLeaderboardEntry,
  TraderStrategy,
} from '@/types';
import { RankedItem } from './leaderboardUtils';
import { LeaderboardHeader, LeaderboardTopBar } from './LeaderboardHeader';
import { LeaderboardControls } from './LeaderboardControls';
import { MasterTradersTab } from './MasterTradersTab';
import { CopyTradersTab } from './CopyTradersTab';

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
    return rankedTraders.filter(
      ({ entry }) =>
        entry.traderName.toLowerCase().includes(normalizedQuery) ||
        entry.strategyTitle.toLowerCase().includes(normalizedQuery)
    );
  }, [rankedTraders, normalizedQuery]);

  const filteredCopiers = useMemo(() => {
    if (!normalizedQuery) return rankedCopiers;
    return rankedCopiers.filter(
      ({ entry }) =>
        entry.maskedName.toLowerCase().includes(normalizedQuery) ||
        entry.handleTag.toLowerCase().includes(normalizedQuery) ||
        (entry.topStrategy?.strategyTitle.toLowerCase().includes(normalizedQuery) ?? false) ||
        (entry.topStrategy?.traderName.toLowerCase().includes(normalizedQuery) ?? false)
    );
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

  return (
    <div className="min-h-screen surface-base text-theme-primary font-sans flex flex-col lg:flex-row">
      <Suspense fallback={<div className="w-64 bg-[var(--bg-surface)] hidden lg:block" />}>
        <DashboardSidebar currentTab="leaderboard" setCurrentTab={() => {}} />
      </Suspense>

      <main className="flex-1 min-w-0 overflow-x-clip lg:ml-64 pt-14 pb-20 lg:pt-0 lg:pb-0 min-h-screen flex flex-col">
        <LeaderboardTopBar
          role={user?.role}
          isRefreshing={isRefreshing}
          isLoading={isLoading}
          onRefresh={() => void handleManualRefresh()}
        />

        <div className="flex-1 p-4 sm:p-6 lg:p-8 max-w-6xl w-full mx-auto space-y-6">
          <LeaderboardHeader
            period={period}
            activeTab={activeTab}
            isLoading={isLoading}
            summary={data?.summary}
            currentUserRankedTrader={currentUserRankedTrader}
            currentUserRankedCopier={currentUserRankedCopier}
          />

          <LeaderboardControls
            activeTab={activeTab}
            onTabChange={setActiveTab}
            tradersCount={rankedTraders.length}
            copiersCount={rankedCopiers.length}
            metric={metric}
            onMetricChange={setMetric}
            period={period}
            onPeriodChange={handlePeriodChange}
            searchQuery={searchQuery}
            onSearchChange={setSearchQuery}
          />

          {errorMsg && (
            <Card className="border-[var(--loss-border)] bg-[var(--loss-tint)] text-loss text-xs font-semibold flex items-center justify-between gap-3">
              <span>{errorMsg}</span>
              <Button size="xs" variant="outline" onClick={() => void handleManualRefresh()}>
                Retry
              </Button>
            </Card>
          )}

          {isLoading ? (
            <Card className="py-20 flex flex-col items-center justify-center gap-3">
              <Spinner size="lg" variant="profit" />
              <p className="text-xs font-semibold text-theme-muted">
                Calculating live leaderboard rankings...
              </p>
            </Card>
          ) : activeTab === 'TRADERS' ? (
            <MasterTradersTab
              rankedTraders={rankedTraders}
              filteredTraders={filteredTraders}
              normalizedQuery={normalizedQuery}
              metric={metric}
              canCopyStrategies={canCopyStrategies}
              onCopyStrategy={handleOpenSubscribe}
            />
          ) : (
            <CopyTradersTab
              rankedCopiers={rankedCopiers}
              filteredCopiers={filteredCopiers}
              normalizedQuery={normalizedQuery}
              metric={metric}
              currentUserId={user?.id}
              canCopyStrategies={canCopyStrategies}
              strategyById={strategyById}
              onCopyStrategy={handleOpenSubscribe}
            />
          )}
        </div>
      </main>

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
