'use client';

import React, { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { motion } from 'framer-motion';
import {
  ArrowRight,
  BadgeCheck,
  Check,
  ChevronRight,
  RefreshCw,
  RotateCcw,
  Search,
  Server,
  SlidersHorizontal,
  Store,
  Users,
  X,
} from 'lucide-react';
import { useTrading } from '@/context/TradingContext';
import AdminShell from '@/components/admin/AdminShell';
import { TraderStrategy } from '@/types';

type StatusTab = 'VERIFIED' | 'PENDING_REVIEW' | 'PAUSED_REJECTED' | 'ALL';
type RiskFilter = 'all' | 'low' | 'medium' | 'high';
type SortOption = 'gain' | 'drawdown' | 'winrate' | 'copiers';

const AVATAR_STYLES = [
  'bg-[#0B5B37] text-white',
  'bg-[#F7C948] text-[#111614]',
  'bg-[#DCF0E4] text-[#0B5B37]',
  'bg-[#F3EAD8] text-[#111614]',
];

const RISK_OPTIONS: { value: RiskFilter; label: string }[] = [
  { value: 'all', label: 'All risk' },
  { value: 'low', label: 'Low risk' },
  { value: 'medium', label: 'Medium risk' },
  { value: 'high', label: 'High risk' },
];

function getRiskProfile(strategy: TraderStrategy): {
  level: 'low' | 'medium' | 'high';
  label: string;
  badgeClass: string;
} {
  const dd = strategy.drawdownPercent ?? 0;
  if (dd <= 8) {
    return {
      level: 'low',
      label: 'Low risk',
      badgeClass: 'bg-[#E5F4EC] text-[#0B5B37]',
    };
  }
  if (dd <= 15) {
    return {
      level: 'medium',
      label: 'Medium risk',
      badgeClass: 'bg-[#FEF3C7] text-[#92610B]',
    };
  }
  return {
    level: 'high',
    label: 'High risk',
    badgeClass: 'bg-[#FDECEC] text-[#B91C1C]',
  };
}

function getInitials(name: string): string {
  const parts = (name || 'TR').trim().split(/\s+/).filter(Boolean);
  if (parts.length >= 2) {
    return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
  }
  return (parts[0] || 'TR').slice(0, 2).toUpperCase();
}

function buildMiniSparkline(strategy: TraderStrategy): string {
  const trades = strategy.recentTrades ?? [];
  const points: number[] = [];

  if (trades.length >= 2) {
    let running = 0;
    const chronological = [...trades].reverse().slice(-12);
    points.push(0);
    for (const t of chronological) {
      running += Number(t.profit ?? 0);
      points.push(running);
    }
  } else {
    const gain = strategy.gainPercent ?? 0;
    points.push(
      0,
      gain * 0.2,
      gain * 0.15,
      gain * 0.5,
      gain * 0.45,
      gain * 0.8,
      gain
    );
  }

  const min = Math.min(...points);
  const max = Math.max(...points);
  const span = max - min;
  const w = 120;
  const h = 32;
  const pad = 4;

  return points
    .map((val, idx) => {
      const x = (idx / Math.max(1, points.length - 1)) * w;
      const norm = span > 0.001 ? (val - min) / span : 0.5;
      const y = pad + (1 - norm) * (h - pad * 2);
      return `${idx === 0 ? 'M' : 'L'} ${x.toFixed(1)} ${y.toFixed(1)}`;
    })
    .join(' ');
}

export default function AdminMarketplacePage() {
  const { strategies, approveStrategy, refreshData } = useTrading();

  const [statusTab, setStatusTab] = useState<StatusTab>('VERIFIED');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedRisk, setSelectedRisk] = useState<RiskFilter>('all');
  const [sortBy, setSortBy] = useState<SortOption>('gain');
  const [refreshing, setRefreshing] = useState(false);

  useEffect(() => {
    void refreshData();
  }, [refreshData]);

  const handleRefresh = async () => {
    setRefreshing(true);
    try {
      await refreshData();
    } finally {
      setRefreshing(false);
    }
  };

  const counts = useMemo(() => {
    const live = strategies.filter((s) => s.verifiedStatus === 'VERIFIED').length;
    const pending = strategies.filter(
      (s) => s.verifiedStatus === 'PENDING_REVIEW'
    ).length;
    const pausedRejected = strategies.filter(
      (s) => s.verifiedStatus === 'PAUSED' || s.verifiedStatus === 'REJECTED'
    ).length;
    return {
      live,
      pending,
      pausedRejected,
      all: strategies.length,
    };
  }, [strategies]);

  const filteredStrategies = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();

    return strategies
      .filter((strat) => {
        if (statusTab === 'VERIFIED' && strat.verifiedStatus !== 'VERIFIED') {
          return false;
        }
        if (
          statusTab === 'PENDING_REVIEW' &&
          strat.verifiedStatus !== 'PENDING_REVIEW'
        ) {
          return false;
        }
        if (
          statusTab === 'PAUSED_REJECTED' &&
          strat.verifiedStatus !== 'PAUSED' &&
          strat.verifiedStatus !== 'REJECTED'
        ) {
          return false;
        }
        if (selectedRisk !== 'all') {
          const risk = getRiskProfile(strat).level;
          if (risk !== selectedRisk) return false;
        }
        if (q) {
          const hay = [
            strat.traderName,
            strat.strategyTitle,
            strat.description,
            strat.mt5Server,
            strat.mt5Login,
          ]
            .filter(Boolean)
            .join(' ')
            .toLowerCase();
          if (!hay.includes(q)) return false;
        }
        return true;
      })
      .sort((a, b) => {
        if (sortBy === 'drawdown') {
          return (a.drawdownPercent ?? 0) - (b.drawdownPercent ?? 0);
        }
        if (sortBy === 'winrate') {
          return (b.winRatePercent ?? 0) - (a.winRatePercent ?? 0);
        }
        if (sortBy === 'copiers') {
          return (b.subscribersCount ?? 0) - (a.subscribersCount ?? 0);
        }
        return (b.gainPercent ?? 0) - (a.gainPercent ?? 0);
      });
  }, [strategies, statusTab, selectedRisk, searchQuery, sortBy]);

  const STATUS_TABS: { id: StatusTab; label: string; count: number }[] = [
    { id: 'VERIFIED', label: 'Live on Market', count: counts.live },
    { id: 'PENDING_REVIEW', label: 'Pending', count: counts.pending },
    {
      id: 'PAUSED_REJECTED',
      label: 'Paused & Declined',
      count: counts.pausedRejected,
    },
    { id: 'ALL', label: 'All Leaders', count: counts.all },
  ];

  return (
    <AdminShell>
      <div className="space-y-6">
        {/* Header */}
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
          <div>
            <nav
              aria-label="Breadcrumb"
              className="flex items-center gap-1.5 text-xs font-semibold text-[#6B726D]"
            >
              <Link href="/admin" className="hover:text-[#0B5B37]">
                Admin
              </Link>
              <ChevronRight className="size-3.5" />
              <span className="font-bold text-[#111614]">Marketplace</span>
            </nav>

            <h1 className="mt-2 font-display text-2xl font-extrabold tracking-tight text-[#111614] sm:text-3xl">
              Admin Marketplace
            </h1>
            <p className="mt-1 text-xs text-[#5F6862] sm:text-sm">
              Preview live Marketplace listings, inspect performance cards, and
              manage visibility across all Leaders.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => void handleRefresh()}
              disabled={refreshing}
              className="inline-flex h-10 items-center gap-1.5 rounded-full border border-[#DDD7C8] bg-white px-4 text-xs font-bold text-[#111614] transition-colors hover:border-[#0B5B37]/40 hover:text-[#0B5B37] disabled:opacity-50 cursor-pointer"
            >
              <RefreshCw
                className={`size-3.5 ${refreshing ? 'animate-spin' : ''}`}
              />
              <span>{refreshing ? 'Refreshing...' : 'Refresh'}</span>
            </button>

            <Link
              href="/admin/traders"
              className="inline-flex h-10 items-center gap-1.5 rounded-full bg-[#0B5B37] px-4 text-xs font-bold text-white shadow-xs transition-colors hover:bg-[#09472B]"
            >
              <span>Review queue ({counts.pending})</span>
              <ArrowRight className="size-3.5" />
            </Link>
          </div>
        </div>

        {/* Status Tabs */}
        <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
          <div className="inline-flex rounded-full bg-[#EDE7D7] p-1">
            {STATUS_TABS.map((tab) => {
              const active = statusTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setStatusTab(tab.id)}
                  className={`inline-flex items-center gap-1.5 rounded-full px-4 py-1.5 text-xs font-bold whitespace-nowrap transition-colors cursor-pointer ${
                    active
                      ? 'bg-[#0B5B37] text-white shadow-xs'
                      : 'text-[#4B554F] hover:text-[#111614]'
                  }`}
                >
                  <span>{tab.label}</span>
                  <span
                    className={`rounded-full px-1.5 py-0.5 font-mono-nums text-[10px] font-extrabold ${
                      active
                        ? 'bg-white/20 text-white'
                        : 'bg-white/80 text-[#5F6862]'
                    }`}
                  >
                    {tab.count}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Search, Risk Filter & Sort Bar */}
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <div className="relative flex-1 lg:max-w-md">
            <Search
              aria-hidden="true"
              className="pointer-events-none absolute left-4 top-1/2 size-4 -translate-y-1/2 text-[#6B726D]"
            />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search leader, strategy, server, or MT5 login..."
              className="h-11 w-full rounded-full border border-[#E5DFD1] bg-white pl-11 pr-10 text-sm text-[#111614] placeholder:text-[#8A928C] shadow-xs focus:border-[#0B5B37] focus:outline-none sm:text-xs"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                aria-label="Clear search"
                className="absolute right-3.5 top-1/2 -translate-y-1/2 text-[#6B726D] hover:text-[#111614] cursor-pointer"
              >
                <X className="size-4" />
              </button>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <div className="inline-flex max-w-full overflow-x-auto rounded-full bg-[#EDE7D7] p-1">
              {RISK_OPTIONS.map((opt) => {
                const active = selectedRisk === opt.value;
                return (
                  <button
                    key={opt.value}
                    type="button"
                    onClick={() => setSelectedRisk(opt.value)}
                    className={`rounded-full px-3.5 py-1.5 text-xs font-bold whitespace-nowrap transition-colors cursor-pointer ${
                      active
                        ? 'bg-[#0B5B37] text-white shadow-xs'
                        : 'text-[#3C4540] hover:text-[#111614]'
                    }`}
                  >
                    {opt.label}
                  </button>
                );
              })}
            </div>

            <div className="relative inline-flex items-center">
              <SlidersHorizontal className="pointer-events-none absolute left-3.5 size-3.5 text-[#5F6862]" />
              <select
                aria-label="Sort leaders"
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value as SortOption)}
                className="h-10 appearance-none rounded-full border border-[#E5DFD1] bg-white pl-9 pr-8 text-xs font-bold text-[#111614] shadow-xs focus:border-[#0B5B37] focus:outline-none cursor-pointer"
              >
                <option value="gain">Highest return</option>
                <option value="drawdown">Lowest drawdown</option>
                <option value="winrate">Highest win rate</option>
                <option value="copiers">Most copiers</option>
              </select>
            </div>
          </div>
        </div>

        {/* Leader Cards Grid */}
        {filteredStrategies.length > 0 ? (
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            {filteredStrategies.map((strat, index) => {
              const risk = getRiskProfile(strat);
              const gain = strat.gainPercent ?? 0;
              const positive = gain >= 0;
              const sparkPath = buildMiniSparkline(strat);
              const avatarStyle = AVATAR_STYLES[index % AVATAR_STYLES.length];

              return (
                <motion.article
                  key={strat.id}
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.22, delay: Math.min(index * 0.03, 0.18) }}
                  className="flex flex-col justify-between rounded-3xl border border-[#E7E1D3] bg-white p-5 shadow-xs transition-all hover:border-[#0B5B37]/40"
                >
                  <div>
                    {/* Top Row: Identity + Sparkline */}
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex min-w-0 items-center gap-3">
                        <span
                          className={`flex size-12 shrink-0 items-center justify-center rounded-2xl font-display text-sm font-extrabold shadow-xs ${avatarStyle}`}
                        >
                          {getInitials(strat.traderName)}
                        </span>
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <Link
                              href={`/admin/traders/${strat.id}`}
                              className="truncate font-display text-base font-extrabold text-[#111614] hover:text-[#0B5B37] hover:underline"
                            >
                              {strat.traderName}
                            </Link>
                            {strat.verifiedStatus === 'VERIFIED' && (
                              <BadgeCheck
                                aria-label="Verified leader"
                                className="size-4 shrink-0 fill-[#0B5B37] text-white"
                              />
                            )}
                          </div>
                          <p className="truncate text-xs font-medium text-[#5F6862]">
                            {strat.strategyTitle}
                          </p>
                        </div>
                      </div>

                      <svg
                        viewBox="0 0 120 32"
                        className="h-8 w-24 shrink-0 overflow-visible"
                        aria-hidden="true"
                      >
                        <path
                          d={sparkPath}
                          fill="none"
                          stroke={positive ? '#0B5B37' : '#C93B2B'}
                          strokeWidth="2.2"
                          strokeLinecap="round"
                          strokeLinejoin="round"
                        />
                      </svg>
                    </div>

                    {/* Pills Row */}
                    <div className="mt-3 flex flex-wrap items-center gap-1.5">
                      <span
                        className={`rounded-full px-2.5 py-0.5 text-[10.5px] font-bold ${
                          strat.verifiedStatus === 'VERIFIED'
                            ? 'bg-[#E5F4EC] text-[#0B5B37]'
                            : strat.verifiedStatus === 'PENDING_REVIEW'
                              ? 'bg-[#FEF3C7] text-[#92610B]'
                              : 'bg-[#FDF1F1] text-[#C93B2B]'
                        }`}
                      >
                        {strat.verifiedStatus === 'VERIFIED'
                          ? 'Live on Market'
                          : strat.verifiedStatus === 'PENDING_REVIEW'
                            ? 'Pending Review'
                            : strat.verifiedStatus === 'PAUSED'
                              ? 'Auto-Paused'
                              : 'Declined'}
                      </span>

                      <span
                        className={`rounded-full px-2.5 py-0.5 text-[10.5px] font-bold ${risk.badgeClass}`}
                      >
                        {risk.label}
                      </span>

                      <span className="inline-flex items-center gap-1 rounded-full bg-[#FAF7F0] px-2.5 py-0.5 font-mono-nums text-[10.5px] font-semibold text-[#5F6862]">
                        <Server className="size-3 text-[#0B5B37]" />
                        <span>
                          {strat.mt5Server} (#{strat.mt5Login})
                        </span>
                      </span>
                    </div>

                    {/* 4 Metrics */}
                    <div className="mt-4 grid grid-cols-4 gap-2 rounded-2xl bg-[#FAF7F0] p-3 font-mono-nums">
                      <div>
                        <span className="block font-sans text-[10px] font-semibold text-[#6B726D]">
                          Return
                        </span>
                        <span
                          className={`mt-0.5 block text-sm font-extrabold ${
                            positive ? 'text-[#0B5B37]' : 'text-[#C93B2B]'
                          }`}
                        >
                          {positive
                            ? `+${gain.toFixed(1)}%`
                            : `${gain.toFixed(1)}%`}
                        </span>
                      </div>

                      <div>
                        <span className="block font-sans text-[10px] font-semibold text-[#6B726D]">
                          Drawdown
                        </span>
                        <span className="mt-0.5 block text-sm font-extrabold text-[#111614]">
                          {(strat.drawdownPercent ?? 0).toFixed(1)}%
                        </span>
                      </div>

                      <div>
                        <span className="block font-sans text-[10px] font-semibold text-[#6B726D]">
                          Win rate
                        </span>
                        <span className="mt-0.5 block text-sm font-extrabold text-[#111614]">
                          {(strat.winRatePercent ?? 0).toFixed(0)}%
                        </span>
                      </div>

                      <div>
                        <span className="block font-sans text-[10px] font-semibold text-[#6B726D]">
                          Copiers
                        </span>
                        <span className="mt-0.5 block text-sm font-extrabold text-[#111614]">
                          {strat.subscribersCount ?? 0}
                        </span>
                      </div>
                    </div>
                  </div>

                  {/* Card Footer */}
                  <div className="mt-4 flex flex-wrap items-center justify-between gap-2.5 border-t border-[#F1ECE1] pt-3.5">
                    <div>
                      <span className="font-display font-mono-nums text-base font-extrabold text-[#111614]">
                        ${strat.monthlyPrice}
                      </span>
                      <span className="text-[11px] font-semibold text-[#6B726D]">
                        /mo
                      </span>
                      <span className="ml-2 text-[11px] text-[#7A827D]">
                        · Equity ${(strat.equity ?? strat.balance ?? 0).toLocaleString()}
                      </span>
                    </div>

                    <div className="flex items-center gap-2">
                      {strat.verifiedStatus === 'PENDING_REVIEW' && (
                        <button
                          type="button"
                          onClick={() => approveStrategy(strat.id)}
                          className="inline-flex h-9 items-center gap-1 rounded-full bg-[#F7C948] px-3.5 text-xs font-extrabold text-[#111614] transition-colors hover:bg-[#EFC03B] cursor-pointer"
                        >
                          <Check className="size-3.5" />
                          <span>Approve</span>
                        </button>
                      )}

                      {(strat.verifiedStatus === 'PAUSED' ||
                        strat.verifiedStatus === 'REJECTED') && (
                        <button
                          type="button"
                          onClick={() => approveStrategy(strat.id)}
                          className="inline-flex h-9 items-center gap-1 rounded-full border border-[#0B5B37]/30 bg-[#E5F4EC] px-3.5 text-xs font-bold text-[#0B5B37] transition-colors hover:bg-[#D5ECDF] cursor-pointer"
                        >
                          <RotateCcw className="size-3.5" />
                          <span>Publish</span>
                        </button>
                      )}

                      <Link
                        href={`/admin/traders/${strat.id}`}
                        className="inline-flex h-9 items-center gap-1.5 rounded-full bg-[#0B5B37] px-4 text-xs font-bold text-white transition-colors hover:bg-[#09472B]"
                      >
                        <span>Inspect</span>
                        <ArrowRight className="size-3.5" />
                      </Link>
                    </div>
                  </div>
                </motion.article>
              );
            })}
          </div>
        ) : (
          <div className="rounded-3xl border border-[#E7E1D3] bg-white px-6 py-16 text-center shadow-xs">
            <span className="mx-auto flex size-12 items-center justify-center rounded-full bg-[#FAF7F0] text-[#0B5B37]">
              {statusTab === 'VERIFIED' ? (
                <Store className="size-5" />
              ) : (
                <Users className="size-5" />
              )}
            </span>
            <p className="mt-3 font-display text-base font-extrabold text-[#111614]">
              No leaders match these filters
            </p>
            <p className="mt-1 text-xs text-[#6B726D]">
              Try switching status tabs, clearing your search, or resetting risk
              filters.
            </p>
            {(searchQuery || selectedRisk !== 'all' || statusTab !== 'ALL') && (
              <button
                type="button"
                onClick={() => {
                  setSearchQuery('');
                  setSelectedRisk('all');
                  setStatusTab('ALL');
                }}
                className="mt-4 rounded-full bg-[#0B5B37] px-5 py-2 text-xs font-bold text-white transition-colors hover:bg-[#09472B] cursor-pointer"
              >
                Show all leaders
              </button>
            )}
          </div>
        )}
      </div>
    </AdminShell>
  );
}
