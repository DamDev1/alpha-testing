'use client';

import React, { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { MotionConfig, motion } from 'framer-motion';
import { RefreshCw, Search, Users, X } from 'lucide-react';
import { useTrading } from '@/context/TradingContext';
import { useAuth } from '@/context/AuthContext';
import CopierTopNav from '@/components/copier/CopierTopNav';
import NotificationDrawer from '@/components/dashboard/NotificationDrawer';
import { Subscription } from '@/types';

type CopierStatusFilter = 'ALL' | 'ACTIVE' | 'PAUSED';

function formatMoney(value: number): string {
  return Math.abs(value).toLocaleString('en-US', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
}

function formatShortDate(iso?: string): string {
  if (!iso) return 'Recently';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return 'Recently';
  return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
}

function getCopierDisplayName(sub: Subscription): string {
  const prefix = sub.copierEmail?.split('@')[0]?.trim();
  if (prefix) return prefix;
  return `Copier #${sub.copierUserId?.slice(-6) || '0000'}`;
}

function getInitials(label: string): string {
  const parts = label.split(/[\s._-]+/).filter(Boolean);
  if (parts.length >= 2) return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
  return (parts[0] || 'CP').slice(0, 2).toUpperCase();
}

export default function MySubscribersPage() {
  const router = useRouter();
  const { user } = useAuth();
  const { subscriptions, refreshData } = useTrading();

  const [statusFilter, setStatusFilter] = useState<CopierStatusFilter>('ALL');
  const [searchQuery, setSearchQuery] = useState('');
  const [refreshing, setRefreshing] = useState(false);
  const [isNotificationOpen, setIsNotificationOpen] = useState(false);

  useEffect(() => {
    if (user && user.role !== 'TRADER') {
      router.replace('/dashboard');
    }
  }, [user, router]);

  const activeSubs = useMemo(
    () => subscriptions.filter((s) => s.status === 'ACTIVE'),
    [subscriptions]
  );
  const pausedSubs = useMemo(
    () => subscriptions.filter((s) => s.status !== 'ACTIVE'),
    [subscriptions]
  );

  const monthlyLeaderEarnings = useMemo(
    () =>
      activeSubs.reduce(
        (sum, s) => sum + (s.traderPayout ?? Number(((s.monthlyPrice || 0) * 0.9).toFixed(2))),
        0
      ),
    [activeSubs]
  );

  const totalCopiedCapital = useMemo(
    () =>
      activeSubs.reduce(
        (sum, s) => sum + (s.currentEquity ?? s.currentBalance ?? s.initialBalance ?? 0),
        0
      ),
    [activeSubs]
  );

  const filteredSubs = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return subscriptions.filter((sub) => {
      if (statusFilter === 'ACTIVE' && sub.status !== 'ACTIVE') return false;
      if (statusFilter === 'PAUSED' && sub.status === 'ACTIVE') return false;
      if (q) {
        const display = getCopierDisplayName(sub).toLowerCase();
        const matches =
          display.includes(q) ||
          (sub.mt5Server || '').toLowerCase().includes(q) ||
          (sub.strategyTitle || '').toLowerCase().includes(q);
        if (!matches) return false;
      }
      return true;
    });
  }, [subscriptions, statusFilter, searchQuery]);

  const handleRefresh = async () => {
    setRefreshing(true);
    try {
      await refreshData();
    } finally {
      setTimeout(() => setRefreshing(false), 350);
    }
  };

  const filterOptions: { value: CopierStatusFilter; label: string; count: number }[] = [
    { value: 'ALL', label: 'All', count: subscriptions.length },
    { value: 'ACTIVE', label: 'Copying', count: activeSubs.length },
    { value: 'PAUSED', label: 'Paused', count: pausedSubs.length },
  ];

  return (
    <MotionConfig reducedMotion="user">
      <div className="min-h-screen bg-[#FAF7F0] text-[#111614] antialiased selection:bg-[#FACC15]/40 selection:text-[#111614]">
        <CopierTopNav onOpenNotifications={() => setIsNotificationOpen(true)} />

        <main className="mx-auto w-full max-w-6xl px-4 pb-28 pt-6 sm:px-6 sm:pt-8 md:pb-16 lg:px-8">
          {/* Header Row */}
          <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
            <div>
              <h1 className="text-3xl font-extrabold tracking-tight text-[#111614] sm:text-4xl">
                My copiers
              </h1>
              <p className="mt-1 text-sm text-[#5F6862]">
                People copying your live MT5 trades automatically.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              <motion.button
                type="button"
                whileTap={{ scale: 0.94 }}
                onClick={() => void handleRefresh()}
                disabled={refreshing}
                aria-label="Refresh copiers"
                className="flex size-10 items-center justify-center rounded-full border border-[#E5DFD1] bg-white text-[#5F6862] shadow-xs transition-colors hover:border-[#0B5B37]/40 hover:text-[#0B5B37] disabled:opacity-50 cursor-pointer"
              >
                <RefreshCw
                  aria-hidden="true"
                  className={`size-4 ${refreshing ? 'animate-spin' : ''}`}
                />
              </motion.button>

              <Link
                href="/earnings"
                className="inline-flex h-10 items-center rounded-full bg-[#F7C948] px-5 text-xs font-extrabold text-[#111614] shadow-xs transition-colors hover:bg-[#EFC03B]"
              >
                View earnings
              </Link>
            </div>
          </div>

          {/* 3 Summary Cards */}
          <div className="mt-6 grid grid-cols-1 gap-3.5 sm:grid-cols-3">
            <div className="rounded-3xl bg-[#0B5B37] p-5 text-white shadow-xs">
              <span className="text-xs font-semibold text-white/80">
                Monthly payout
              </span>
              <p className="mt-1.5 font-display font-mono-nums text-3xl font-extrabold text-white">
                ${formatMoney(monthlyLeaderEarnings)}
              </p>
              <span className="mt-1 block text-[11px] text-white/75">
                90% share from {activeSubs.length} active{' '}
                {activeSubs.length === 1 ? 'copier' : 'copiers'}
              </span>
            </div>

            <div className="rounded-3xl border border-[#E7E1D3] bg-white p-5 shadow-xs">
              <span className="text-xs font-semibold text-[#6B726D]">
                Active copiers
              </span>
              <p className="mt-1.5 font-display font-mono-nums text-3xl font-extrabold text-[#111614]">
                {activeSubs.length}
              </p>
              <span className="mt-1 block font-mono-nums text-[11px] text-[#7A827D]">
                {pausedSubs.length} paused or ended
              </span>
            </div>

            <div className="rounded-3xl border border-[#E7E1D3] bg-white p-5 shadow-xs">
              <span className="text-xs font-semibold text-[#6B726D]">
                Capital copying you
              </span>
              <p className="mt-1.5 font-display font-mono-nums text-3xl font-extrabold text-[#111614]">
                ${formatMoney(totalCopiedCapital)}
              </p>
              <span className="mt-1 block text-[11px] text-[#7A827D]">
                Combined active copier equity
              </span>
            </div>
          </div>

          {/* Filter Pills & Search */}
          <div className="mt-6 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="inline-flex rounded-full bg-[#EDE7D7] p-1">
              {filterOptions.map((opt) => {
                const active = statusFilter === opt.value;
                return (
                  <button
                    key={opt.value}
                    type="button"
                    onClick={() => setStatusFilter(opt.value)}
                    className={`relative rounded-full px-4 py-1.5 text-xs font-extrabold transition-colors cursor-pointer ${
                      active ? 'text-white' : 'text-[#3C4540] hover:text-[#111614]'
                    }`}
                  >
                    {active && (
                      <motion.span
                        layoutId="copiers-status-pill"
                        transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                        className="absolute inset-0 rounded-full bg-[#0B5B37]"
                      />
                    )}
                    <span className="relative z-10 font-mono-nums">
                      {opt.label} ({opt.count})
                    </span>
                  </button>
                );
              })}
            </div>

            <div className="relative flex-1 sm:max-w-xs">
              <Search
                aria-hidden="true"
                className="pointer-events-none absolute left-4 top-1/2 size-4 -translate-y-1/2 text-[#6B726D]"
              />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search copier or broker..."
                className="h-10 w-full rounded-full border border-[#E5DFD1] bg-white pl-10 pr-9 text-xs font-medium text-[#111614] placeholder:text-[#8A928C] shadow-xs focus:border-[#0B5B37] focus:outline-none"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery('')}
                  aria-label="Clear search"
                  className="absolute right-3.5 top-1/2 -translate-y-1/2 text-[#6B726D] hover:text-[#111614] cursor-pointer"
                >
                  <X className="size-3.5" />
                </button>
              )}
            </div>
          </div>

          {/* Copiers List */}
          <div className="mt-4">
            {filteredSubs.length > 0 ? (
              <>
                {/* Mobile Stacked Cards */}
                <div className="overflow-hidden rounded-3xl border border-[#E7E1D3] bg-white shadow-xs md:hidden">
                  <div className="divide-y divide-[#F1ECE1]">
                    {filteredSubs.map((sub) => {
                      const isActive = sub.status === 'ACTIVE';
                      const name = getCopierDisplayName(sub);
                      const payout =
                        sub.traderPayout ??
                        Number(((sub.monthlyPrice || 0) * 0.9).toFixed(2));
                      const currCap =
                        sub.currentEquity ?? sub.currentBalance ?? sub.initialBalance ?? 0;

                      return (
                        <div key={sub.id} className="space-y-3 px-4 py-4">
                          <div className="flex items-center justify-between gap-3">
                            <div className="flex min-w-0 items-center gap-3">
                              <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-[#F7C948] text-xs font-extrabold text-[#111614]">
                                {getInitials(name)}
                              </span>
                              <div className="min-w-0">
                                <p className="truncate text-sm font-extrabold text-[#111614]">
                                  {name}
                                </p>
                                <p className="text-xs text-[#6B726D]">
                                  Joined {formatShortDate(sub.startDate || sub.subscribedAt)}
                                </p>
                              </div>
                            </div>

                            <span
                              className={`shrink-0 font-mono-nums text-sm font-extrabold ${
                                isActive ? 'text-[#0B5B37]' : 'text-[#7A827D]'
                              }`}
                            >
                              {isActive ? `+$${formatMoney(payout)}` : '$0.00'}
                            </span>
                          </div>

                          <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                            <span className="font-mono-nums text-[#5F6862]">
                              Equity <strong className="text-[#111614]">${formatMoney(currCap)}</strong> ·{' '}
                              {sub.lotSizingMode === 'FIXED'
                                ? `${sub.lotSize} lots`
                                : `${sub.lotMultiplier || 1}x`}
                            </span>

                            <span
                              className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-[11px] font-bold ${
                                isActive
                                  ? 'bg-[#E5F4EC] text-[#0B5B37]'
                                  : 'bg-[#EFEAD8] text-[#6B726D]'
                              }`}
                            >
                              <span
                                className={`size-1.5 rounded-full ${
                                  isActive ? 'bg-[#16A34A]' : 'bg-[#A19A8C]'
                                }`}
                              />
                              {isActive ? 'Copying' : sub.status.toLowerCase()}
                            </span>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>

                {/* Desktop Table */}
                <div className="hidden overflow-hidden rounded-3xl border border-[#E7E1D3] bg-white shadow-xs md:block">
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-xs">
                      <thead>
                        <tr className="border-b border-[#EFEAE0] bg-[#FAF7F0]/60 text-[11px] font-bold text-[#6B726D]">
                          <th className="py-3.5 pl-6 pr-3">Copier</th>
                          <th className="py-3.5 px-3">MT5 broker</th>
                          <th className="py-3.5 px-3">Current equity</th>
                          <th className="py-3.5 px-3">Lot sizing</th>
                          <th className="py-3.5 px-3">Status</th>
                          <th className="py-3.5 pl-3 pr-6 text-right">Your payout</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#F1ECE1]">
                        {filteredSubs.map((sub) => {
                          const isActive = sub.status === 'ACTIVE';
                          const name = getCopierDisplayName(sub);
                          const initCap = sub.initialBalance || 0;
                          const currCap =
                            sub.currentEquity ?? sub.currentBalance ?? initCap;
                          const diff = Number((currCap - initCap).toFixed(2));
                          const payout =
                            sub.traderPayout ??
                            Number(((sub.monthlyPrice || 0) * 0.9).toFixed(2));

                          return (
                            <tr
                              key={sub.id}
                              className="transition-colors hover:bg-[#FAF7F0]/70"
                            >
                              <td className="py-3.5 pl-6 pr-3">
                                <div className="flex items-center gap-3">
                                  <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-[#F7C948] text-xs font-extrabold text-[#111614]">
                                    {getInitials(name)}
                                  </span>
                                  <div>
                                    <p className="font-extrabold text-[#111614]">{name}</p>
                                    <p className="text-[11px] text-[#6B726D]">
                                      Joined {formatShortDate(sub.startDate || sub.subscribedAt)}
                                    </p>
                                  </div>
                                </div>
                              </td>

                              <td className="py-3.5 px-3 font-mono-nums text-[#5F6862]">
                                {sub.mt5Server}
                              </td>

                              <td className="py-3.5 px-3 font-mono-nums">
                                <span className="block font-extrabold text-[#111614]">
                                  ${formatMoney(currCap)}
                                </span>
                                {initCap > 0 && (
                                  <span
                                    className={`text-[11px] font-semibold ${
                                      diff >= 0 ? 'text-[#0B5B37]' : 'text-[#C93B2B]'
                                    }`}
                                  >
                                    {diff >= 0
                                      ? `+$${formatMoney(diff)}`
                                      : `-$${formatMoney(diff)}`}
                                  </span>
                                )}
                              </td>

                              <td className="py-3.5 px-3 font-mono-nums font-bold text-[#111614]">
                                {sub.lotSizingMode === 'FIXED'
                                  ? `Fixed ${sub.lotSize} lots`
                                  : `Proportional (${sub.lotMultiplier || 1}x)`}
                              </td>

                              <td className="py-3.5 px-3">
                                <span
                                  className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-[11px] font-bold ${
                                    isActive
                                      ? 'bg-[#E5F4EC] text-[#0B5B37]'
                                      : 'bg-[#EFEAD8] text-[#6B726D]'
                                  }`}
                                >
                                  <span
                                    className={`size-1.5 rounded-full ${
                                      isActive ? 'bg-[#16A34A]' : 'bg-[#A19A8C]'
                                    }`}
                                  />
                                  {isActive ? 'Copying' : 'Paused'}
                                </span>
                              </td>

                              <td
                                className={`py-3.5 pl-3 pr-6 text-right font-mono-nums text-sm font-extrabold ${
                                  isActive ? 'text-[#0B5B37]' : 'text-[#7A827D]'
                                }`}
                              >
                                {isActive ? `+$${formatMoney(payout)}` : '$0.00'}
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                </div>
              </>
            ) : (
              <div className="rounded-3xl border border-[#E7E1D3] bg-white px-6 py-16 text-center shadow-xs">
                <span className="mx-auto flex size-12 items-center justify-center rounded-full bg-[#FAF7F0] text-[#0B5B37]">
                  <Users className="size-5" />
                </span>
                <p className="mt-3 text-sm font-extrabold text-[#111614]">
                  {subscriptions.length === 0
                    ? 'No copiers yet'
                    : 'No matching copiers'}
                </p>
                <p className="mx-auto mt-1 max-w-sm text-xs text-[#6B726D]">
                  {subscriptions.length === 0
                    ? 'Once your MT5 strategy is verified and listed in the marketplace, copiers subscribing to you will appear here.'
                    : 'Try clearing your search or switching the status filter.'}
                </p>
                <div className="mt-5 flex flex-wrap items-center justify-center gap-2.5">
                  {subscriptions.length === 0 ? (
                    <Link
                      href="/my-strategy"
                      className="inline-flex h-10 items-center rounded-full bg-[#0B5B37] px-5 text-xs font-extrabold text-white transition-colors hover:bg-[#09472B]"
                    >
                      Manage my strategy
                    </Link>
                  ) : (
                    <button
                      type="button"
                      onClick={() => {
                        setSearchQuery('');
                        setStatusFilter('ALL');
                      }}
                      className="inline-flex h-10 items-center rounded-full bg-[#0B5B37] px-5 text-xs font-extrabold text-white transition-colors hover:bg-[#09472B] cursor-pointer"
                    >
                      Reset filters
                    </button>
                  )}
                </div>
              </div>
            )}
          </div>

          <p className="mt-6 text-xs text-[#6B726D]">
            You keep 90% of every active copier&apos;s monthly subscription. Paused or expired copiers pay nothing until they renew.
          </p>
        </main>

        <NotificationDrawer
          isOpen={isNotificationOpen}
          onClose={() => setIsNotificationOpen(false)}
        />
      </div>
    </MotionConfig>
  );
}
