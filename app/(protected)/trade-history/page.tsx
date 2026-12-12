'use client';

import React, { useMemo, useState } from 'react';
import Link from 'next/link';
import { MotionConfig, motion } from 'framer-motion';
import {
  Activity,
  Clock,
  RefreshCw,
  Search,
  SlidersHorizontal,
  X,
} from 'lucide-react';
import { useTradeHistory } from '@/lib/queries';
import CopierTopNav from '@/components/copier/CopierTopNav';
import NotificationDrawer from '@/components/dashboard/NotificationDrawer';
import LiveReplicationToast from '@/components/dashboard/LiveReplicationToast';
import { Spinner } from '@/components/ui';

interface TradeHistoryItem {
  id: string;
  ticket: number;
  traderName: string;
  strategyTitle: string;
  symbol: string;
  type: 'BUY' | 'SELL';
  lots: number;
  openPrice: number;
  closePrice: number;
  profit: number;
  openTime: string;
  closeTime: string;
  isAlphaSync: boolean;
}

function formatSignedUsd(value: number): string {
  const abs = Math.abs(value).toLocaleString('en-US', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
  return value < 0 ? `-$${abs}` : `+$${abs}`;
}

function formatClosedDate(raw?: string): string {
  if (!raw) return 'Closed';
  const d = new Date(raw);
  if (!Number.isNaN(d.getTime())) {
    return d.toLocaleDateString('en-US', {
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  }
  return raw.slice(5, 16);
}

export default function TradeHistoryPage() {
  const {
    data: rawHistory = [],
    isLoading: loading,
    isFetching: refreshing,
    refetch,
  } = useTradeHistory();

  const history = useMemo(
    () => rawHistory as TradeHistoryItem[],
    [rawHistory]
  );

  const [searchQuery, setSearchQuery] = useState('');
  const [symbolFilter, setSymbolFilter] = useState('ALL');
  const [isNotificationOpen, setIsNotificationOpen] = useState(false);

  const uniqueSymbols = useMemo(
    () => ['ALL', ...Array.from(new Set(history.map((h) => h.symbol).filter(Boolean)))],
    [history]
  );

  const filtered = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return history.filter((item) => {
      if (q) {
        const matches =
          item.symbol.toLowerCase().includes(q) ||
          (item.traderName || '').toLowerCase().includes(q) ||
          String(item.ticket).includes(q);
        if (!matches) return false;
      }
      if (symbolFilter !== 'ALL' && item.symbol !== symbolFilter) return false;
      return true;
    });
  }, [history, searchQuery, symbolFilter]);

  const totalCopiedProfit = useMemo(
    () => history.reduce((sum, h) => sum + (h.profit || 0), 0),
    [history]
  );
  const winningTrades = useMemo(
    () => history.filter((h) => (h.profit || 0) > 0).length,
    [history]
  );
  const winRate =
    history.length > 0 ? Math.round((winningTrades / history.length) * 100) : 0;

  return (
    <MotionConfig reducedMotion="user">
      <div className="min-h-screen bg-[#FAF7F0] text-[#111614] antialiased selection:bg-[#FACC15]/40 selection:text-[#111614]">
        <CopierTopNav onOpenNotifications={() => setIsNotificationOpen(true)} />

        <main className="mx-auto w-full max-w-6xl px-4 pb-28 pt-6 sm:px-6 sm:pt-8 md:pb-16 lg:px-8">
          {/* Header Row */}
          <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
            <div>
              <h1 className="text-3xl font-extrabold tracking-tight text-[#111614] sm:text-4xl">
                Trade history
              </h1>
              <p className="mt-1 text-sm text-[#5F6862]">
                Closed trades mirrored across your connected MT5 accounts.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              {/* Live / History Switcher */}
              <div className="inline-flex rounded-full bg-[#EDE7D7] p-1 text-xs font-bold">
                <Link
                  href="/live-trades"
                  className="rounded-full px-3.5 py-1.5 text-[#3C4540] transition-colors hover:text-[#111614]"
                >
                  Live
                </Link>
                <span className="rounded-full bg-[#0B5B37] px-3.5 py-1.5 text-white">
                  History
                </span>
              </div>

              <motion.button
                type="button"
                whileTap={{ scale: 0.94 }}
                onClick={() => void refetch()}
                disabled={refreshing}
                aria-label="Refresh trade history"
                className="flex size-10 items-center justify-center rounded-full border border-[#E5DFD1] bg-white text-[#5F6862] shadow-xs transition-colors hover:border-[#0B5B37]/40 hover:text-[#0B5B37] disabled:opacity-50 cursor-pointer"
              >
                <RefreshCw
                  aria-hidden="true"
                  className={`size-4 ${refreshing ? 'animate-spin' : ''}`}
                />
              </motion.button>
            </div>
          </div>

          {/* 3-Card Summary Row */}
          <div className="mt-6 grid grid-cols-1 gap-3.5 sm:grid-cols-3">
            <div className="rounded-3xl bg-[#0B5B37] p-5 text-white shadow-xs">
              <span className="text-xs font-semibold text-white/80">
                Total copied profit
              </span>
              <p
                className={`mt-1.5 font-display font-mono-nums text-3xl font-extrabold ${
                  totalCopiedProfit >= 0 ? 'text-white' : 'text-[#FCA5A5]'
                }`}
              >
                {formatSignedUsd(totalCopiedProfit)}
              </p>
              <span className="mt-1 block text-[11px] text-white/75">
                Realized on your MT5
              </span>
            </div>

            <div className="rounded-3xl border border-[#E7E1D3] bg-white p-5 shadow-xs">
              <span className="text-xs font-semibold text-[#6B726D]">
                Win rate
              </span>
              <p className="mt-1.5 font-display font-mono-nums text-3xl font-extrabold text-[#111614]">
                {winRate}%
              </p>
              <span className="mt-1 block font-mono-nums text-[11px] text-[#7A827D]">
                {winningTrades} winning of {history.length}
              </span>
            </div>

            <div className="rounded-3xl border border-[#E7E1D3] bg-white p-5 shadow-xs">
              <span className="text-xs font-semibold text-[#6B726D]">
                Closed trades
              </span>
              <p className="mt-1.5 font-display font-mono-nums text-3xl font-extrabold text-[#111614]">
                {history.length}
              </p>
              <span className="mt-1 block text-[11px] text-[#7A827D]">
                Audited MT5 execution log
              </span>
            </div>
          </div>

          {/* Search & Symbol Filter */}
          <div className="mt-6 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="relative flex-1 sm:max-w-md">
              <Search
                aria-hidden="true"
                className="pointer-events-none absolute left-4 top-1/2 size-4 -translate-y-1/2 text-[#6B726D]"
              />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search by ticket, symbol, or leader..."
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

            <div className="flex items-center gap-2.5">
              <span className="hidden text-xs font-medium text-[#6B726D] sm:inline">
                Showing <strong className="font-mono-nums text-[#111614]">{filtered.length}</strong> of{' '}
                <strong className="font-mono-nums text-[#111614]">{history.length}</strong>
              </span>

              <div className="relative flex items-center">
                <SlidersHorizontal
                  aria-hidden="true"
                  className="pointer-events-none absolute left-3.5 size-3.5 text-[#5F6862]"
                />
                <select
                  aria-label="Filter by symbol"
                  value={symbolFilter}
                  onChange={(e) => setSymbolFilter(e.target.value)}
                  className="h-10 rounded-full border border-[#E5DFD1] bg-white pl-9 pr-8 text-xs font-bold text-[#111614] shadow-xs focus:border-[#0B5B37] focus:outline-none cursor-pointer"
                >
                  {uniqueSymbols.map((s) => (
                    <option key={s} value={s}>
                      {s === 'ALL' ? 'All symbols' : s}
                    </option>
                  ))}
                </select>
              </div>
            </div>
          </div>

          {/* History List / Table */}
          <div className="mt-4">
            {loading ? (
              <div className="flex items-center justify-center gap-3 rounded-3xl border border-[#E7E1D3] bg-white py-16 text-xs text-[#6B726D]">
                <Spinner size="md" />
                <span>Loading closed trades...</span>
              </div>
            ) : filtered.length > 0 ? (
              <>
                {/* Mobile Stacked Rows */}
                <div className="overflow-hidden rounded-3xl border border-[#E7E1D3] bg-white shadow-xs md:hidden">
                  <div className="divide-y divide-[#F1ECE1]">
                    {filtered.map((h) => {
                      const isProfit = (h.profit ?? 0) >= 0;
                      const displayTicket =
                        h.ticket && h.ticket > 0
                          ? `#${h.ticket}`
                          : `#${h.id ? h.id.slice(-6) : 'DEAL'}`;

                      return (
                        <div
                          key={h.id || h.ticket}
                          className="flex items-center justify-between gap-3 px-4 py-3.5"
                        >
                          <div className="min-w-0">
                            <div className="flex items-center gap-2">
                              <span
                                className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                                  h.type === 'BUY'
                                    ? 'bg-[#E5F4EC] text-[#0B5B37]'
                                    : 'bg-[#FDECEC] text-[#C93B2B]'
                                }`}
                              >
                                {h.type}
                              </span>
                              <span className="font-mono-nums text-sm font-extrabold text-[#111614]">
                                {h.symbol}
                              </span>
                              <span className="font-mono-nums text-xs font-semibold text-[#6B726D]">
                                {h.lots}
                              </span>
                            </div>
                            <p className="mt-1 truncate text-xs text-[#6B726D]">
                              {h.traderName || 'Leader'} · {formatClosedDate(h.closeTime)}
                            </p>
                            <p className="mt-0.5 font-mono-nums text-[11px] text-[#7A827D]">
                              {displayTicket} · {h.openPrice} → {h.closePrice}
                            </p>
                          </div>

                          <span
                            className={`shrink-0 font-mono-nums text-sm font-extrabold ${
                              isProfit ? 'text-[#0B5B37]' : 'text-[#C93B2B]'
                            }`}
                          >
                            {formatSignedUsd(h.profit ?? 0)}
                          </span>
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
                          <th className="py-3.5 pl-6 pr-3">Ticket</th>
                          <th className="py-3.5 px-3">Leader</th>
                          <th className="py-3.5 px-3">Symbol</th>
                          <th className="py-3.5 px-3">Side</th>
                          <th className="py-3.5 px-3">Lots</th>
                          <th className="py-3.5 px-3">Entry → Exit</th>
                          <th className="py-3.5 px-3 text-right">Profit</th>
                          <th className="py-3.5 pl-3 pr-6 text-right">Closed</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#F1ECE1] font-mono-nums">
                        {filtered.map((h) => {
                          const isProfit = (h.profit ?? 0) >= 0;
                          const displayTicket =
                            h.ticket && h.ticket > 0
                              ? `#${h.ticket}`
                              : `#${h.id ? h.id.slice(-6) : 'DEAL'}`;

                          return (
                            <tr
                              key={h.id || h.ticket}
                              className="transition-colors hover:bg-[#FAF7F0]/70"
                            >
                              <td className="py-3.5 pl-6 pr-3 text-[#6B726D]">
                                {displayTicket}
                              </td>
                              <td className="py-3.5 px-3 font-sans font-bold text-[#111614]">
                                {h.traderName || 'Leader'}
                              </td>
                              <td className="py-3.5 px-3 font-extrabold text-[#111614]">
                                {h.symbol}
                              </td>
                              <td className="py-3.5 px-3">
                                <span
                                  className={`rounded-full px-2.5 py-0.5 text-[10.5px] font-bold ${
                                    h.type === 'BUY'
                                      ? 'bg-[#E5F4EC] text-[#0B5B37]'
                                      : 'bg-[#FDECEC] text-[#C93B2B]'
                                  }`}
                                >
                                  {h.type}
                                </span>
                              </td>
                              <td className="py-3.5 px-3 font-semibold text-[#111614]">
                                {h.lots}
                              </td>
                              <td className="py-3.5 px-3 text-[#6B726D]">
                                {h.openPrice} →{' '}
                                <strong className="text-[#111614]">{h.closePrice}</strong>
                              </td>
                              <td
                                className={`py-3.5 px-3 text-right text-sm font-extrabold ${
                                  isProfit ? 'text-[#0B5B37]' : 'text-[#C93B2B]'
                                }`}
                              >
                                {formatSignedUsd(h.profit ?? 0)}
                              </td>
                              <td className="py-3.5 pl-3 pr-6 text-right font-sans text-[11px] text-[#6B726D]">
                                {formatClosedDate(h.closeTime)}
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                </div>
              </>
            ) : history.length === 0 ? (
              <div className="rounded-3xl border border-[#E7E1D3] bg-white px-6 py-16 text-center shadow-xs">
                <span className="mx-auto flex size-12 items-center justify-center rounded-full bg-[#FAF7F0] text-[#0B5B37]">
                  <Clock className="size-5" />
                </span>
                <p className="mt-3 text-sm font-extrabold text-[#111614]">
                  No closed trades yet
                </p>
                <p className="mx-auto mt-1 max-w-sm text-xs text-[#6B726D]">
                  Once copied positions hit take-profit, stop-loss, or close on your MT5, every audited result will show up here.
                </p>
                <div className="mt-5 flex flex-wrap items-center justify-center gap-2.5">
                  <Link
                    href="/live-trades"
                    className="inline-flex h-10 items-center gap-1.5 rounded-full bg-[#0B5B37] px-5 text-xs font-extrabold text-white transition-colors hover:bg-[#09472B]"
                  >
                    <Activity className="size-3.5" />
                    <span>View live trades</span>
                  </Link>
                  <Link
                    href="/browse-traders"
                    className="inline-flex h-10 items-center rounded-full border border-[#DDD7C8] bg-white px-5 text-xs font-bold text-[#111614] transition-colors hover:border-[#0B5B37]/45"
                  >
                    Browse leaders
                  </Link>
                </div>
              </div>
            ) : (
              <div className="rounded-3xl border border-[#E7E1D3] bg-white px-6 py-14 text-center shadow-xs">
                <Search className="mx-auto size-8 text-[#8A928C]" />
                <p className="mt-3 text-sm font-extrabold text-[#111614]">
                  No matching trades
                </p>
                <p className="mt-1 text-xs text-[#6B726D]">
                  Try clearing your search or selecting all symbols.
                </p>
                <button
                  type="button"
                  onClick={() => {
                    setSearchQuery('');
                    setSymbolFilter('ALL');
                  }}
                  className="mt-4 rounded-full bg-[#0B5B37] px-5 py-2 text-xs font-bold text-white hover:bg-[#09472B] cursor-pointer"
                >
                  Reset filters
                </button>
              </div>
            )}
          </div>
        </main>

        <NotificationDrawer
          isOpen={isNotificationOpen}
          onClose={() => setIsNotificationOpen(false)}
        />
        <LiveReplicationToast />
      </div>
    </MotionConfig>
  );
}
