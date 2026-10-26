'use client';

import React, { useState, useEffect, useCallback, Suspense } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useAuth } from '@/context/AuthContext';
import DashboardSidebar from '@/components/dashboard/Sidebar';
import {
  Clock,
  TrendingUp,
  RefreshCw,
  Search,
  Filter,
  DollarSign,
  Activity,
  CheckCircle2,
  Calendar,
  Layers,
  ArrowUpRight,
  ArrowDownRight,
  ExternalLink,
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
  const router = useRouter();

  const [history, setHistory] = useState<TradeHistoryItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [symbolFilter, setSymbolFilter] = useState('ALL');

  const fetchHistory = useCallback(async (isManual = false) => {
    if (isManual) setRefreshing(true);
    try {
      const res = await fetch('/api/copier/trades');
      if (res.ok) {
        const data = await res.json();
        setHistory(data.history || []);
      }
    } catch (e) {
      console.error('Failed to load trade history', e);
    } finally {
      setLoading(false);
      if (isManual) setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    fetchHistory();
    const interval = setInterval(() => {
      fetchHistory();
    }, 10000);
    return () => clearInterval(interval);
  }, [fetchHistory]);

  // Unique symbols for filter dropdown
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
  const losingTrades = history.filter((h) => h.profit < 0).length;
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
      <main className="flex-1 lg:ml-64 pt-14 lg:pt-0 min-h-screen flex flex-col">
        {/* Top Header */}
        <header className="border-b border-theme-subtle bg-[var(--bg-surface)]/80 backdrop-blur-md px-4 sm:px-8 py-3.5 flex items-center justify-between sticky top-14 lg:top-0 z-20">
          <div className="flex items-center gap-2.5">
            <Link
              href="/dashboard"
              className="text-xs text-theme-muted hover:text-theme-primary transition-colors flex items-center gap-1 font-semibold"
            >
              Dashboard
            </Link>
            <span className="text-theme-muted text-xs">/</span>
            <span className="text-xs font-bold text-theme-primary">Trade History</span>
          </div>

          <div className="flex items-center gap-2.5">
            <button
              onClick={() => fetchHistory(true)}
              disabled={refreshing}
              className="px-3 py-1.5 rounded-xl surface-elevated text-xs font-bold text-theme-primary hover:text-profit border border-theme-subtle flex items-center gap-1.5 transition-colors cursor-pointer"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${refreshing ? 'animate-spin text-profit' : ''}`} />
              <span className="hidden sm:inline">{refreshing ? 'Syncing...' : 'Refresh'}</span>
            </button>
            <Link
              href="/live-trades"
              className="px-3.5 py-1.5 rounded-xl surface-elevated text-xs font-bold text-profit border border-profit/30 flex items-center gap-1.5 transition-colors"
            >
              <Activity className="w-3.5 h-3.5" />
              <span>Live Open Trades</span>
            </Link>
          </div>
        </header>

        <div className="flex-1 p-4 sm:p-6 lg:p-8 max-w-6xl w-full mx-auto space-y-6">
          {/* ── HERO BANNER & TOTAL METRICS ── */}
          <div className="surface-card rounded-2xl p-6 border border-theme-subtle flex flex-col md:flex-row md:items-center justify-between gap-6">
            <div className="space-y-1">
              <div className="flex items-center gap-2.5">
                <div className="w-10 h-10 rounded-xl bg-profit/15 text-profit flex items-center justify-center font-black">
                  <Clock className="w-5 h-5" />
                </div>
                <div>
                  <h1 className="text-2xl font-black tracking-tight text-theme-primary">
                    Copied Trade History
                  </h1>
                  <p className="text-xs text-theme-muted mt-0.5">
                    Verified completed and closed positions mirrored across all connected MT5 copier accounts.
                  </p>
                </div>
              </div>
            </div>

            {/* Metrics */}
            <div className="flex flex-wrap items-center gap-3">
              <div className="surface-elevated px-4 py-2.5 rounded-xl border border-theme-subtle min-w-[140px]">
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
          </div>

          {/* ── SEARCH & FILTER CONTROLS ── */}
          <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
            <div className="relative flex-1 max-w-md">
              <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-theme-muted" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search by ticket, pair, or trader name..."
                className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-theme-subtle bg-[var(--bg-elevated)] text-xs text-theme-primary placeholder:text-theme-muted focus:outline-none focus:border-[var(--profit)] transition-colors"
              />
            </div>

            <div className="flex items-center gap-2">
              <label className="text-xs text-theme-muted font-bold">Symbol:</label>
              <select
                value={symbolFilter}
                onChange={(e) => setSymbolFilter(e.target.value)}
                className="px-3 py-2 rounded-xl surface-elevated border border-theme-subtle text-xs font-bold text-theme-primary focus:outline-none focus:border-[var(--profit)] cursor-pointer"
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
          <div className="surface-card rounded-2xl p-5 border border-theme-subtle space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-theme-subtle">
              <h3 className="text-base font-bold text-theme-primary flex items-center gap-2">
                <span>Completed Deals</span>
                <span className="px-2 py-0.5 rounded-full text-xs font-mono-nums font-bold badge-profit">
                  {filtered.length}
                </span>
              </h3>
              <p className="text-xs text-theme-muted">
                Showing {filtered.length} of {history.length} total closed orders
              </p>
            </div>

            {loading ? (
              <div className="py-16 text-center text-xs text-theme-muted flex items-center justify-center gap-3">
                <RefreshCw className="w-5 h-5 animate-spin text-profit" />
                <span>Loading trade history...</span>
              </div>
            ) : filtered.length > 0 ? (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs font-sans">
                  <thead>
                    <tr className="border-b border-theme-subtle text-theme-muted text-[10px] uppercase tracking-wider">
                      <th className="py-2.5 font-bold">Ticket</th>
                      <th className="py-2.5 font-bold">Trader</th>
                      <th className="py-2.5 font-bold">Symbol</th>
                      <th className="py-2.5 font-bold">Type</th>
                      <th className="py-2.5 font-bold">Volume</th>
                      <th className="py-2.5 font-bold">Open Price</th>
                      <th className="py-2.5 font-bold">Close Price</th>
                      <th className="py-2.5 font-bold text-right">Profit (USD)</th>
                      <th className="py-2.5 font-bold text-right">Closed At</th>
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
                          <td className="py-3 text-theme-muted font-mono">{displayTicket}</td>
                          <td className="py-3 font-bold text-theme-primary font-sans">{h.traderName || 'Master Trader'}</td>
                          <td className="py-3 font-extrabold text-theme-primary">{h.symbol}</td>
                          <td className="py-3">
                            <span
                              className={`px-1.5 py-0.5 rounded text-[10px] font-bold ${
                                h.type === 'BUY' ? 'badge-profit' : 'badge-loss'
                              }`}
                            >
                              {h.type}
                            </span>
                          </td>
                          <td className="py-3 text-theme-primary">{h.lots}</td>
                          <td className="py-3 text-theme-muted">{h.openPrice}</td>
                          <td className="py-3 text-theme-primary">{h.closePrice}</td>
                          <td className={`py-3 text-right font-extrabold ${isProfit ? 'text-profit' : 'text-loss'}`}>
                            {isProfit ? `+$${(h.profit ?? 0).toFixed(2)}` : `-$${Math.abs(h.profit ?? 0).toFixed(2)}`}
                          </td>
                          <td className="py-3 text-right text-theme-muted text-[11px] font-sans">
                            {formattedCloseTime}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            ) : history.length === 0 ? (
              <div className="text-center py-14 surface-elevated rounded-2xl text-xs text-theme-muted space-y-3">
                <Clock className="w-10 h-10 text-theme-muted mx-auto opacity-40" />
                <h4 className="font-bold text-sm text-theme-primary">No Completed Deals Yet</h4>
                <p className="text-xs text-theme-muted max-w-sm mx-auto leading-relaxed">
                  No completed trades recorded yet on your account. When copied positions hit Take Profit, Stop Loss, or are closed, their audited execution details and net P/L will appear here in real time.
                </p>
                <div className="pt-2 flex items-center justify-center gap-2">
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
              </div>
            ) : (
              <div className="text-center py-12 surface-elevated rounded-xl text-xs text-theme-muted space-y-2">
                <Search className="w-8 h-8 text-theme-muted mx-auto opacity-40" />
                <p className="font-bold text-sm text-theme-primary">No Matching History</p>
                <p className="text-xs text-theme-muted max-w-sm mx-auto">
                  No completed trades match your search query or symbol filter. Try clearing your filters.
                </p>
              </div>
            )}
          </div>
        </div>
      </main>
    </div>
  );
}
