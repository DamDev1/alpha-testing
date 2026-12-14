'use client';

import React, { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { AnimatePresence, MotionConfig, motion } from 'framer-motion';
import {
  ArrowRight,
  BadgeCheck,
  Bot,
  Search,
  SlidersHorizontal,
  Sparkles,
  Users,
  X,
} from 'lucide-react';
import { useAuth } from '@/context/AuthContext';
import { useTrading } from '@/context/TradingContext';
import { useCopierAccounts } from '@/lib/queries';
import CopierTopNav from '@/components/copier/CopierTopNav';
import SubscribeDrawer from '@/components/dashboard/SubscribeDrawer';
import NotificationDrawer from '@/components/dashboard/NotificationDrawer';
import { BuySyncAgentModal } from '@/components/copier/BuySyncAgentModal';
import { TraderStrategy } from '@/types';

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
    points.push(0, gain * 0.2, gain * 0.15, gain * 0.5, gain * 0.45, gain * 0.8, gain);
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

export default function MarketplaceView() {
  const router = useRouter();
  const { user } = useAuth();
  const { strategies, subscriptions } = useTrading();
  const isCopier = user?.role === 'COPIER';

  const {
    data: accountsData,
    isLoading: accountsLoading,
    refetch: refetchAccounts,
  } = useCopierAccounts();

  const maxAgents = typeof accountsData?.maxAllowed === 'number' ? accountsData.maxAllowed : 0;
  const openSlots =
    typeof accountsData?.openAgentSlots === 'number'
      ? accountsData.openAgentSlots
      : Math.max(0, maxAgents - subscriptions.filter((s) => s.status === 'ACTIVE').length);
  const agentPrice = accountsData?.agentPrice ?? 10;

  const [searchQuery, setSearchQuery] = useState('');
  const [selectedRisk, setSelectedRisk] = useState<RiskFilter>('all');
  const [sortBy, setSortBy] = useState<SortOption>('gain');
  const [isNotificationOpen, setIsNotificationOpen] = useState(false);
  const [isAgentModalOpen, setIsAgentModalOpen] = useState(false);

  const [selectedStrategyForSubscribe, setSelectedStrategyForSubscribe] =
    useState<TraderStrategy | null>(null);
  const [isSubscribeDrawerOpen, setIsSubscribeDrawerOpen] = useState(false);

  useEffect(() => {
    if (user?.role === 'ADMIN') {
      router.replace('/admin/marketplace');
    }
  }, [user?.role, router]);

  const activeCopiedIds = useMemo(() => {
    const set = new Set<string>();
    for (const sub of subscriptions) {
      if (sub.status === 'ACTIVE') {
        set.add(sub.strategyId);
      }
    }
    return set;
  }, [subscriptions]);

  const verifiedStrategies = useMemo(
    () => strategies.filter((s) => s.verifiedStatus === 'VERIFIED'),
    [strategies]
  );

  const filteredStrategies = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();

    const matched = verifiedStrategies.filter((s) => {
      if (q) {
        const hitsText =
          s.traderName.toLowerCase().includes(q) ||
          s.strategyTitle.toLowerCase().includes(q) ||
          (s.description && s.description.toLowerCase().includes(q)) ||
          (s.mt5Server && s.mt5Server.toLowerCase().includes(q));
        if (!hitsText) return false;
      }

      if (selectedRisk === 'all') return true;
      return getRiskProfile(s).level === selectedRisk;
    });

    return [...matched].sort((a, b) => {
      if (a.isFeatured && !b.isFeatured) return -1;
      if (!a.isFeatured && b.isFeatured) return 1;
      if (sortBy === 'drawdown') return (a.drawdownPercent ?? 0) - (b.drawdownPercent ?? 0);
      if (sortBy === 'winrate') return (b.winRatePercent ?? 0) - (a.winRatePercent ?? 0);
      if (sortBy === 'copiers') return (b.subscribersCount ?? 0) - (a.subscribersCount ?? 0);
      return (b.gainPercent ?? 0) - (a.gainPercent ?? 0);
    });
  }, [verifiedStrategies, searchQuery, selectedRisk, sortBy]);

  const handleOpenSubscribe = (strat: TraderStrategy) => {
    if (!isCopier) return;
    setSelectedStrategyForSubscribe(strat);
    setIsSubscribeDrawerOpen(true);
  };

  return (
    <MotionConfig reducedMotion="user">
      <div className="min-h-screen bg-[#FAF7F0] text-[#111614] antialiased selection:bg-[#FACC15]/40 selection:text-[#111614]">
        <CopierTopNav onOpenNotifications={() => setIsNotificationOpen(true)} />

        <main className="mx-auto w-full max-w-6xl px-4 pb-28 pt-6 sm:px-6 sm:pt-8 md:pb-14 lg:px-8">
          {/* Header Row */}
          <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
            <div>
              <h1 className="text-3xl font-extrabold tracking-tight text-[#111614] sm:text-4xl">
                Marketplace
              </h1>
              <p className="mt-1 text-sm text-[#5F6862]">
                Verified MT5 leaders you can copy automatically.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              <span className="inline-flex items-center gap-2 rounded-full border border-[#E5DFD1] bg-white px-4 py-2 text-xs font-bold text-[#111614] shadow-xs">
                <span className="size-2 rounded-full bg-[#16A34A]" />
                <span className="font-mono-nums">{verifiedStrategies.length}</span>
                <span className="font-medium text-[#5F6862]">verified leaders</span>
              </span>

              {isCopier && !accountsLoading && accountsData !== undefined && (
                maxAgents > 0 ? (
                  <Link
                    href="/my-mt5-accounts"
                    className="inline-flex items-center gap-2 rounded-full border border-[#E5DFD1] bg-white px-4 py-2 text-xs font-bold text-[#111614] shadow-xs transition-colors hover:border-[#0B5B37]/40"
                  >
                    <Bot className="size-3.5 text-[#0B5B37]" />
                    <span className="font-mono-nums">
                      {openSlots} open {openSlots === 1 ? 'agent slot' : 'agent slots'}
                    </span>
                  </Link>
                ) : (
                  <motion.button
                    type="button"
                    whileTap={{ scale: 0.97 }}
                    onClick={() => setIsAgentModalOpen(true)}
                    className="inline-flex items-center gap-2 rounded-full bg-[#F7C948] px-4 py-2 text-xs font-extrabold text-[#111614] shadow-xs transition-colors hover:bg-[#EFC03B] cursor-pointer"
                  >
                    <Bot className="size-3.5" />
                    <span>Get an agent (${agentPrice.toFixed(0)}/mo)</span>
                  </motion.button>
                )
              )}

              {user?.role === 'TRADER' && (
                <span className="rounded-full bg-[#EFEAD8] px-3.5 py-2 text-xs font-bold text-[#5E521C]">
                  Real Trader · View only
                </span>
              )}
            </div>
          </div>

          {/* Sync Agent Notice Banner (Copiers with 0 agents) */}
          <AnimatePresence initial={false}>
            {isCopier && !accountsLoading && accountsData !== undefined && maxAgents === 0 && (
              <motion.div
                key="market-agent-banner"
                initial={{ opacity: 0, y: -6 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -6 }}
                className="mt-5 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#F3D56A] bg-[#FEF9E3] px-4 py-3 text-xs text-[#111614]"
              >
                <div className="flex min-w-0 items-center gap-2.5">
                  <span className="flex size-7 shrink-0 items-center justify-center rounded-full bg-[#F7C948] text-[#111614]">
                    <Bot className="size-4" />
                  </span>
                  <span className="min-w-0 font-medium">
                    <strong>Need a Sync Agent?</strong> Get an agent (${agentPrice.toFixed(2)}/mo) to copy any leader onto your MT5 account.
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => setIsAgentModalOpen(true)}
                  className="shrink-0 rounded-full bg-[#0B5B37] px-4 py-1.5 text-xs font-bold text-white transition-colors hover:bg-[#09472B] cursor-pointer"
                >
                  Get an agent
                </button>
              </motion.div>
            )}
          </AnimatePresence>

          {/* Search, Risk Filter Pills & Sort Controls */}
          <div className="mt-6 flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
            <div className="relative flex-1 lg:max-w-md">
              <Search
                aria-hidden="true"
                className="pointer-events-none absolute left-4 top-1/2 size-4 -translate-y-1/2 text-[#6B726D]"
              />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search by leader, strategy, or style..."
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
              {/* Risk Filter Pills */}
              <div className="inline-flex max-w-full overflow-x-auto rounded-full bg-[#EDE7D7] p-1">
                {RISK_OPTIONS.map((opt) => {
                  const active = selectedRisk === opt.value;
                  return (
                    <button
                      key={opt.value}
                      type="button"
                      onClick={() => setSelectedRisk(opt.value)}
                      className={`relative rounded-full px-3.5 py-1.5 text-xs font-bold whitespace-nowrap transition-colors cursor-pointer ${
                        active ? 'text-white' : 'text-[#3C4540] hover:text-[#111614]'
                      }`}
                    >
                      {active && (
                        <motion.span
                          layoutId="market-risk-pill"
                          transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                          className="absolute inset-0 rounded-full bg-[#0B5B37]"
                        />
                      )}
                      <span className="relative z-10">{opt.label}</span>
                    </button>
                  );
                })}
              </div>

              {/* Sort Selector */}
              <div className="relative flex items-center">
                <SlidersHorizontal
                  aria-hidden="true"
                  className="pointer-events-none absolute left-3.5 size-3.5 text-[#5F6862]"
                />
                <select
                  aria-label="Sort leaders"
                  value={sortBy}
                  onChange={(e) => setSortBy(e.target.value as SortOption)}
                  className="h-10 rounded-full border border-[#E5DFD1] bg-white pl-9 pr-8 text-xs font-bold text-[#111614] shadow-xs focus:border-[#0B5B37] focus:outline-none cursor-pointer"
                >
                  <option value="gain">Highest return</option>
                  <option value="drawdown">Lowest drawdown</option>
                  <option value="winrate">Highest win rate</option>
                  <option value="copiers">Most copiers</option>
                </select>
              </div>
            </div>
          </div>

          {/* Leaders Grid */}
          {filteredStrategies.length > 0 ? (
            <div className="mt-6 grid grid-cols-1 gap-5 md:grid-cols-2">
              {filteredStrategies.map((strat, idx) => {
                const risk = getRiskProfile(strat);
                const gain = strat.gainPercent ?? 0;
                const isCopying = activeCopiedIds.has(strat.id);
                const sparkPath = buildMiniSparkline(strat);
                const avatarClass = AVATAR_STYLES[idx % AVATAR_STYLES.length];

                return (
                  <motion.article
                    key={strat.id}
                    initial={{ opacity: 0, y: 12 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{
                      duration: 0.3,
                      delay: Math.min(idx * 0.04, 0.25),
                      ease: [0.22, 1, 0.36, 1],
                    }}
                    className="group flex flex-col justify-between rounded-3xl border border-[#E7E1D3] bg-white p-5 shadow-xs transition-all hover:border-[#0B5B37]/45 hover:shadow-md sm:p-6"
                  >
                    <div>
                      {/* Card Top: Avatar, Name, Badges & Sparkline */}
                      <div className="flex items-start justify-between gap-3">
                        <div className="flex min-w-0 items-center gap-3.5">
                          <Link
                            href={`/dashboard/traders/${strat.id}`}
                            className={`flex size-12 shrink-0 items-center justify-center rounded-full text-sm font-extrabold shadow-xs transition-transform group-hover:scale-105 ${avatarClass}`}
                          >
                            {getInitials(strat.traderName)}
                          </Link>

                          <div className="min-w-0">
                            <div className="flex flex-wrap items-center gap-1.5">
                              <Link
                                href={`/dashboard/traders/${strat.id}`}
                                className="truncate text-base font-extrabold text-[#111614] transition-colors hover:text-[#0B5B37]"
                              >
                                {strat.traderName}
                              </Link>
                              <BadgeCheck
                                aria-label="Verified MT5 leader"
                                className="size-4 shrink-0 fill-[#0B5B37] text-white"
                              />
                              <span
                                className={`rounded-full px-2.5 py-0.5 text-[10.5px] font-bold ${risk.badgeClass}`}
                              >
                                {risk.label}
                              </span>
                              {strat.isFeatured && (
                                <span className="inline-flex items-center gap-1 rounded-full bg-[#FBF1CC] px-2 py-0.5 text-[10.5px] font-bold text-[#6F5C16]">
                                  <Sparkles className="size-2.5" />
                                  Featured
                                </span>
                              )}
                            </div>
                            <p className="mt-0.5 truncate text-xs font-medium text-[#5F6862]">
                              {strat.strategyTitle}
                            </p>
                          </div>
                        </div>

                        {/* Mini Growth Sparkline */}
                        <div className="hidden shrink-0 flex-col items-end sm:flex">
                          <svg
                            width="96"
                            height="28"
                            viewBox="0 0 120 32"
                            fill="none"
                            aria-hidden="true"
                            className="overflow-visible"
                          >
                            <path
                              d={sparkPath}
                              stroke={gain >= 0 ? '#0B5B37' : '#C93B2B'}
                              strokeWidth="2.5"
                              strokeLinecap="round"
                              strokeLinejoin="round"
                            />
                          </svg>
                          <span className="mt-0.5 text-[10px] font-medium text-[#7A827D]">
                            MT5 audited
                          </span>
                        </div>
                      </div>

                      {/* Strategy Description */}
                      <p className="mt-3.5 line-clamp-2 text-xs leading-relaxed text-[#525B56]">
                        {strat.description ||
                          'Verified MT5 trading strategy with automatic trade copying and transparent live history.'}
                      </p>

                      {/* 4 Key Metrics */}
                      <div className="mt-4 grid grid-cols-4 gap-2">
                        <div className="rounded-2xl bg-[#FAF7F0] px-2.5 py-2.5 text-center">
                          <span className="block truncate text-[10px] font-semibold text-[#6B726D]">
                            Return
                          </span>
                          <span
                            className={`mt-0.5 block font-mono-nums text-sm font-extrabold ${
                              gain >= 0 ? 'text-[#0B5B37]' : 'text-[#C93B2B]'
                            }`}
                          >
                            {gain >= 0 ? `+${gain.toFixed(1)}%` : `${gain.toFixed(1)}%`}
                          </span>
                        </div>

                        <div className="rounded-2xl bg-[#FAF7F0] px-2.5 py-2.5 text-center">
                          <span className="block truncate text-[10px] font-semibold text-[#6B726D]">
                            Drawdown
                          </span>
                          <span className="mt-0.5 block font-mono-nums text-sm font-extrabold text-[#111614]">
                            {(strat.drawdownPercent ?? 0).toFixed(1)}%
                          </span>
                        </div>

                        <div className="rounded-2xl bg-[#FAF7F0] px-2.5 py-2.5 text-center">
                          <span className="block truncate text-[10px] font-semibold text-[#6B726D]">
                            Win rate
                          </span>
                          <span className="mt-0.5 block font-mono-nums text-sm font-extrabold text-[#111614]">
                            {(strat.winRatePercent ?? 0).toFixed(0)}%
                          </span>
                        </div>

                        <div className="rounded-2xl bg-[#FAF7F0] px-2.5 py-2.5 text-center">
                          <span className="block truncate text-[10px] font-semibold text-[#6B726D]">
                            Copiers
                          </span>
                          <span className="mt-0.5 block font-mono-nums text-sm font-extrabold text-[#111614]">
                            {strat.subscribersCount ?? 0}
                          </span>
                        </div>
                      </div>
                    </div>

                    {/* Card Footer */}
                    <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-[#EFEAE0] pt-4">
                      <div>
                        <span className="font-mono-nums text-base font-extrabold text-[#111614]">
                          ${(strat.monthlyPrice || 0).toFixed(0)}
                        </span>
                        <span className="text-xs font-medium text-[#6B726D]">/mo</span>
                        <span className="ml-2 text-[11px] text-[#7A827D]">
                          · Uses 1 agent
                        </span>
                      </div>

                      <div className="flex items-center gap-2">
                        <Link
                          href={`/dashboard/traders/${strat.id}`}
                          className="inline-flex h-9 items-center gap-1.5 rounded-full border border-[#DDD7C8] bg-white px-4 text-xs font-bold text-[#111614] transition-colors hover:border-[#0B5B37]/50 hover:text-[#0B5B37]"
                        >
                          <span>View profile</span>
                          <ArrowRight className="size-3.5" />
                        </Link>

                        {isCopier &&
                          (isCopying ? (
                            <span className="inline-flex h-9 items-center rounded-full bg-[#E8F5EE] px-4 text-xs font-bold text-[#0B5B37]">
                              Copying
                            </span>
                          ) : (
                            <motion.button
                              type="button"
                              whileTap={{ scale: 0.96 }}
                              onClick={() => handleOpenSubscribe(strat)}
                              className="inline-flex h-9 items-center rounded-full bg-[#0B5B37] px-5 text-xs font-bold text-white transition-colors hover:bg-[#09472B] cursor-pointer"
                            >
                              Copy
                            </motion.button>
                          ))}
                      </div>
                    </div>
                  </motion.article>
                );
              })}
            </div>
          ) : (
            <div className="mt-6 rounded-3xl border border-[#E7E1D3] bg-white px-6 py-16 text-center">
              <span className="mx-auto flex size-12 items-center justify-center rounded-full bg-[#FAF7F0] text-[#0B5B37]">
                <Users className="size-5" />
              </span>
              <p className="mt-3 text-sm font-extrabold text-[#111614]">
                No leaders match your filters
              </p>
              <p className="mt-1 text-xs text-[#6B726D]">
                Try clearing your search or choosing a different risk filter.
              </p>
              {(searchQuery || selectedRisk !== 'all') && (
                <button
                  type="button"
                  onClick={() => {
                    setSearchQuery('');
                    setSelectedRisk('all');
                  }}
                  className="mt-4 rounded-full bg-[#0B5B37] px-5 py-2 text-xs font-bold text-white transition-colors hover:bg-[#09472B] cursor-pointer"
                >
                  Reset filters
                </button>
              )}
            </div>
          )}

          <p className="mt-8 text-center text-[11px] text-[#7A827D]">
            Past results do not promise future results. Trading has risk. You can lose money.
          </p>
        </main>

        {/* Subscribe Drawer (Copy Traders only) */}
        {isCopier && selectedStrategyForSubscribe && (
          <SubscribeDrawer
            strategy={selectedStrategyForSubscribe}
            isOpen={isSubscribeDrawerOpen}
            onClose={() => {
              setIsSubscribeDrawerOpen(false);
              setSelectedStrategyForSubscribe(null);
            }}
            onSuccess={() => {
              refetchAccounts();
              router.push('/wallet');
            }}
          />
        )}

        {/* Buy Sync Agent Modal (Copy Traders only) */}
        {isCopier && (
          <BuySyncAgentModal
            isOpen={isAgentModalOpen}
            onClose={() => setIsAgentModalOpen(false)}
            agentPrice={agentPrice}
            onPurchased={() => {
              refetchAccounts();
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
