'use client';

import React, { useState, Suspense } from 'react';
import Link from 'next/link';
import { useTradeHistory } from '@/lib/queries';
import DashboardSidebar from '@/components/dashboard/Sidebar';
import { Button, Card, Badge, Spinner } from '@/components/ui';
import {
  Clock,
  RefreshCw,
  Search,
  Activity,
} from 'lucide-react';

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

export default function TradeHistoryPage() {
  // ⚡ Trade history via TanStack Query (auto-polls every 30s)
  const { data: rawHistory = [], isLoading: loading, isFetching: refreshing, refetch } = useTradeHistory();
  const history = rawHistory as TradeHistoryItem[];

  const [searchQuery, setSearchQuery] = useState('');
  const [symbolFilter, setSymbolFilter] = useState('ALL');

  const uniqueSymbols = ['ALL', ...Array.from(new Set(history.map((h) => h.symbol).filter(Boolean)))];

  const filtered = history.filter((item) => {
    const q = searchQuery.toLowerCase();
    const matchesSearch =
      item.symbol.toLowerCase().includes(q) ||
      item.traderName.toLowerCase().includes(q) ||
      String(item.ticket).includes(q);

    if (!matchesSearch) return false;
    if (symbolFilter !== 'ALL' && item.symbol !== symbolFilter) return false;
    return true;
  });

  const totalCopiedProfit = history.reduce((sum, h) => sum + (h.profit || 0), 0);
  const winningTrades = history.filter((h) => h.profit > 0).length;
  const winRate = history.length > 0 ? Math.round((winningTrades / history.length) * 100) : 0;

  return (
    <div className="min-h-screen surface-base text-theme-primary font-sans flex flex-col lg:flex-row">
      {/* ── SIDEBAR NAVIGATION ── */}
      <Suspense fallback={<div className="w-64 bg-[var(--bg-surface)] hidden lg:block" />}>
        <DashboardSidebar
          currentTab="trades"
          setCurrentTab={() => {}}
        />
      </Suspense>

      {/* ── MAIN CONTENT ── */}
      <main className="flex-1 min-w-0 overflow-x-clip lg:ml-64 pt-14 lg:pt-0 min-h-screen flex flex-col">
        {/* Top Header */}
        <header className="border-b border-theme-subtle bg-[var(--bg-surface)]/80 backdrop-blur-md px-4 sm:px-8 py-3 flex flex-wrap items-center justify-between gap-2 sticky top-14 lg:top-0 z-20">
          <div className="flex min-w-0 items-center gap-2">
            <Link
              href="/dashboard"
              className="text-xs text-theme-muted hover:text-theme-primary transition-colors flex items-center gap-1 font-semibold shrink-0"
            >
              Dashboard
            </Link>
            <span className="text-theme-muted text-xs shrink-0">/</span>
            <span className="text-xs font-bold text-theme-primary truncate">Trade History</span>
          </div>

          <div className="flex shrink-0 items-center gap-2">
            <Button
              variant="secondary"
              size="xs"
              onClick={() => refetch()}
              isLoading={refreshing}
              leftIcon={<RefreshCw className={`w-3.5 h-3.5 ${refreshing ? 'animate-spin' : ''}`} />}
            >
              <span className="hidden sm:inline">Refresh</span>
            </Button>
            <Link
              href="/live-trades"
              className="px-2.5 sm:px-3.5 py-1.5 rounded-xl surface-elevated text-xs font-bold text-profit border border-profit/30 flex items-center gap-1.5 transition-colors whitespace-nowrap"
            >
              <Activity className="w-3.5 h-3.5 shrink-0" />
              <span className="sm:hidden">Live Trades</span>
              <span className="hidden sm:inline">Live Open Trades</span>
            </Link>
          </div>
        </header>

        <div className="flex-1 p-4 sm:p-6 lg:p-8 max-w-6xl w-full mx-auto space-y-6">
          {/* ── HERO BANNER & TOTAL METRICS ── */}
          <Card className="flex flex-col md:flex-row md:items-center justify-between gap-4 sm:gap-6">
            <div className="space-y-1 min-w-0">
              <div className="flex items-start sm:items-center gap-2.5">
                <div className="w-10 h-10 shrink-0 rounded-xl bg-profit/15 text-profit flex items-center justify-center font-black">
                  <Clock className="w-5 h-5" />
                </div>
                <div className="min-w-0">
                  <h1 className="text-xl sm:text-2xl font-black tracking-tight text-theme-primary">
                    Copied Trade History
                  </h1>
                  <p className="text-xs text-theme-muted mt-0.5">
                    Verified completed and closed positions mirrored across all connected MT5 copier accounts.
                  </p>
                </div>
              </div>
            </div>

            {/* Metrics */}
            <div className="grid grid-cols-1 min-[420px]:grid-cols-3 gap-2.5 sm:gap-3 w-full md:w-auto shrink-0">
              <div className="surface-elevated px-3.5 py-2.5 rounded-xl border border-theme-subtle">
                <span className="text-[10px] uppercase font-bold text-theme-muted block">Total Copied Profit</span>
                <span
                  className={`text-xl font-black font-mono-nums block mt-0.5 ${
                    totalCopiedProfit >= 0 ? 'text-profit' : 'text-loss'
                  }`}
                >
                  {totalCopiedProfit >= 0
                    ? `+$${totalCopiedProfit.toFixed(2)}`
                    : `-$${Math.abs(totalCopiedProfit).toFixed(2)}`}
                </span>
              </div>

              <div className="surface-elevated px-4 py-2.5 rounded-xl border border-theme-subtle min-w-[110px]">
                <span className="text-[10px] uppercase font-bold text-theme-muted block">Win Rate</span>
                <span className="text-base font-black font-mono-nums text-profit block mt-0.5">
                  {winRate}%
                </span>
              </div>

              <div className="surface-elevated px-4 py-2.5 rounded-xl border border-theme-subtle min-w-[110px]">
                <span className="text-[10px] uppercase font-bold text-theme-muted block">Total Deals</span>
                <span className="text-base font-black font-mono-nums text-theme-primary block mt-0.5">
                  {history.length} Closed
                </span>
              </div>
            </div>
          </Card>

          {/* ── SEARCH & FILTER CONTROLS ── */}
          <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
            <div className="relative flex-1 sm:max-w-md min-w-0">
              <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-theme-muted" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search by ticket, pair, or trader name..."
                className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-theme-subtle bg-[var(--bg-elevated)] text-base sm:text-xs text-theme-primary placeholder:text-theme-muted focus:outline-none focus:border-[var(--profit)] transition-colors"
              />
            </div>

            <div className="flex items-center gap-2">
              <label className="text-xs text-theme-muted font-bold shrink-0">Symbol:</label>
              <select
                value={symbolFilter}
                onChange={(e) => setSymbolFilter(e.target.value)}
                className="flex-1 sm:flex-initial px-3 py-2 rounded-xl surface-elevated border border-theme-subtle text-xs font-bold text-theme-primary focus:outline-none focus:border-[var(--profit)] cursor-pointer"
              >
                {uniqueSymbols.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* ── HISTORY TABLE ── */}
          <Card className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-theme-subtle">
              <h3 className="text-base font-bold text-theme-primary flex items-center gap-2">
                <span>Completed Deals</span>
                <Badge variant="profit" size="xs">
                  {filtered.length}
                </Badge>
              </h3>
              <p className="text-xs text-theme-muted">
                Showing {filtered.length} of {history.length} total closed orders
              </p>
            </div>

            {loading ? (
              <div className="py-16 text-center text-xs text-theme-muted flex items-center justify-center gap-3">
                <Spinner variant="profit" size="md" />
                <span>Loading trade history...</span>
              </div>
            ) : filtered.length > 0 ? (
              <div className="overflow-x-auto -mx-4 px-4 sm:mx-0 sm:px-0">
                <table className="w-full min-w-[780px] text-left text-xs font-sans">
                  <thead>
                    <tr className="border-b border-theme-subtle text-theme-muted text-[10px] uppercase tracking-wider">
                      <th className="py-2.5 px-2.5 font-bold whitespace-nowrap">Ticket</th>
                      <th className="py-2.5 px-2.5 font-bold whitespace-nowrap">Trader</th>
                      <th className="py-2.5 px-2.5 font-bold whitespace-nowrap">Symbol</th>
                      <th className="py-2.5 px-2.5 font-bold whitespace-nowrap">Type</th>
                      <th className="py-2.5 px-2.5 font-bold whitespace-nowrap">Volume</th>
                      <th className="py-2.5 px-2.5 font-bold whitespace-nowrap">Open Price</th>
                      <th className="py-2.5 px-2.5 font-bold whitespace-nowrap">Close Price</th>
                      <th className="py-2.5 px-2.5 font-bold text-right whitespace-nowrap">Profit (USD)</th>
                      <th className="py-2.5 px-2.5 font-bold text-right whitespace-nowrap">Closed At</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-theme-subtle font-mono-nums">
                    {filtered.map((h) => {
                      const isProfit = (h.profit ?? 0) >= 0;
                      const displayTicket = h.ticket && h.ticket > 0 ? `#${h.ticket}` : `#${h.id ? h.id.slice(-6) : 'DEAL'}`;
                      let formattedCloseTime = 'Closed';
                      if (h.closeTime) {
                        try {
                          const d = new Date(h.closeTime);
                          formattedCloseTime = !isNaN(d.getTime())
                            ? d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' })
                            : h.closeTime.slice(5, 16);
                        } catch {
                          formattedCloseTime = h.closeTime.slice(5, 16);
                        }
                      }

                      return (
                        <tr key={h.id || h.ticket} className="hover:bg-[var(--bg-elevated)] transition-colors">
                          <td className="py-3 px-2.5 text-theme-muted font-mono whitespace-nowrap">{displayTicket}</td>
                          <td className="py-3 px-2.5 font-bold text-theme-primary font-sans whitespace-nowrap">{h.traderName || 'Master Trader'}</td>
                          <td className="py-3 px-2.5 font-extrabold text-theme-primary whitespace-nowrap">{h.symbol}</td>
                          <td className="py-3 px-2.5 whitespace-nowrap">
                            <Badge
                              variant={h.type === 'BUY' ? 'profit' : 'loss'}
                              size="xs"
                            >
                              {h.type}
                            </Badge>
                          </td>
                          <td className="py-3 px-2.5 text-theme-primary whitespace-nowrap">{h.lots}</td>
                          <td className="py-3 px-2.5 text-theme-muted whitespace-nowrap">{h.openPrice}</td>
                          <td className="py-3 px-2.5 text-theme-primary whitespace-nowrap">{h.closePrice}</td>
                          <td className={`py-3 px-2.5 text-right font-extrabold whitespace-nowrap ${isProfit ? 'text-profit' : 'text-loss'}`}>
                            {isProfit ? `+$${(h.profit ?? 0).toFixed(2)}` : `-$${Math.abs(h.profit ?? 0).toFixed(2)}`}
                          </td>
                          <td className="py-3 px-2.5 text-right text-theme-muted text-[11px] font-sans whitespace-nowrap">
                            {formattedCloseTime}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            ) : history.length === 0 ? (
              <Card className="text-center py-14 space-y-3">
                <Clock className="w-10 h-10 text-theme-muted mx-auto opacity-40" />
                <h4 className="font-bold text-sm text-theme-primary">No Completed Deals Yet</h4>
                <p className="text-xs text-theme-muted max-w-sm mx-auto leading-relaxed">
                  No completed trades recorded yet on your account. When copied positions hit Take Profit, Stop Loss, or are closed, their audited execution details and net P/L will appear here in real time.
                </p>
                <div className="pt-2 flex flex-wrap items-center justify-center gap-2">
                  <Link
                    href="/live-trades"
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl btn-cta text-xs font-bold"
                  >
                    <Activity className="w-3.5 h-3.5" />
                    <span>View Live Open Trades</span>
                  </Link>
                  <Link
                    href="/browse-traders"
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl surface-card border border-theme-subtle text-xs font-bold text-theme-primary hover:text-profit transition-colors"
                  >
                    <span>Browse Traders</span>
                  </Link>
                </div>
              </Card>
            ) : (
              <Card className="text-center py-12 space-y-2">
                <Search className="w-8 h-8 text-theme-muted mx-auto opacity-40" />
                <p className="font-bold text-sm text-theme-primary">No Matching History</p>
                <p className="text-xs text-theme-muted max-w-sm mx-auto">
                  No completed trades match your search query or symbol filter. Try clearing your filters.
                </p>
              </Card>
            )}
          </Card>
        </div>
      </main>
    </div>
  );
}
