'use client';

import React, { useState, useEffect, useCallback, useRef, Suspense } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useTrading } from '@/context/TradingContext';
import { useAuth } from '@/context/AuthContext';
import { usePolling } from '@/lib/usePolling';
import DashboardSidebar from '@/components/dashboard/Sidebar';
import {
  Activity,
  ArrowUpRight,
  ArrowDownRight,
  X,
  AlertOctagon,
  TrendingUp,
  Clock,
  Shield,
  CheckCircle2,
  RefreshCw,
  Server,
  Zap,
  SlidersHorizontal,
  ChevronRight,
  ExternalLink,
  Layers,
  Sparkles,
} from 'lucide-react';

interface LivePosition {
  id: string;
  ticket: number;
  symbol: string;
  type: 'BUY' | 'SELL';
  lots: number;
  openPrice: number;
  currentPrice: number;
  floatingProfit: number;
  isAlphaSync: boolean;
  traderName: string;
  openTime: string;
}

export default function LiveTradesPage() {
  const router = useRouter();
  const { user } = useAuth();
  const { panicLiquidateAll, closePosition: contextClosePosition } = useTrading();

  const [positions, setPositions] = useState<LivePosition[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [filterScope, setFilterScope] = useState<'all' | 'alphasync' | 'manual'>('all');

  // Emergency Panic modal
  const [showPanicModal, setShowPanicModal] = useState(false);
  const [closingTicket, setClosingTicket] = useState<number | null>(null);
  const lastPosJson = useRef('');

  const fetchLiveTrades = useCallback(async (isManual = false) => {
    if (isManual) setRefreshing(true);
    try {
      const res = await fetch('/api/copier/trades');
      if (res.ok) {
        const data = await res.json();
        const nextList = data.positions || [];
        const json = JSON.stringify(nextList);
        if (json !== lastPosJson.current) {
          lastPosJson.current = json;
          setPositions(nextList);
        }
      }
    } catch (e) {
      console.error('Failed to fetch live trades', e);
    } finally {
      setLoading(false);
      if (isManual) setRefreshing(false);
    }
  }, []);

  usePolling(fetchLiveTrades, 4000);

  const [simulating, setSimulating] = useState(false);

  const handleCloseSingleTrade = async (ticket: number) => {
    setClosingTicket(ticket);
    try {
      await fetch('/api/copier/trades', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'CLOSE', ticket }),
      });
      contextClosePosition(String(ticket));
      await fetchLiveTrades(true);
    } catch (e) {
      console.error('Failed to close position', e);
    } finally {
      setClosingTicket(null);
    }
  };

  const handlePanicCloseAll = async () => {
    try {
      await fetch('/api/copier/trades', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'CLOSE_ALL' }),
      });
      panicLiquidateAll();
      setShowPanicModal(false);
      await fetchLiveTrades(true);
    } catch (e) {
      console.error('Failed panic close', e);
    }
  };

  const handleSimulateTrade = async () => {
    setSimulating(true);
    try {
      await fetch('/api/copier/trades', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'SIMULATE' }),
      });
      await fetchLiveTrades(true);
    } catch (e) {
      console.error('Failed to simulate trade', e);
    } finally {
      setSimulating(false);
    }
  };

  const alphaSyncPositions = positions.filter((p) => p.isAlphaSync !== false);
  const manualPositions = positions.filter((p) => p.isAlphaSync === false);

  const displayedPositions =
    filterScope === 'alphasync'
      ? alphaSyncPositions
      : filterScope === 'manual'
      ? manualPositions
      : positions;

  const totalFloating = displayedPositions.reduce((sum, p) => sum + (p.floatingProfit || 0), 0);
  const totalAlphaSyncFloating = alphaSyncPositions.reduce((sum, p) => sum + (p.floatingProfit || 0), 0);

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
            <span className="text-xs font-bold text-theme-primary">Live Trades</span>
          </div>

          <div className="flex items-center gap-2.5">
            <button
              onClick={() => fetchLiveTrades(true)}
              disabled={refreshing}
              className="px-3 py-1.5 rounded-xl surface-elevated text-xs font-bold text-theme-primary hover:text-profit border border-theme-subtle flex items-center gap-1.5 transition-colors cursor-pointer"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${refreshing ? 'animate-spin text-profit' : ''}`} />
              <span className="hidden sm:inline">{refreshing ? 'Updating...' : 'Live Refresh'}</span>
            </button>

            {positions.length > 0 && (
              <button
                onClick={() => setShowPanicModal(true)}
                className="px-3.5 py-1.5 rounded-xl surface-elevated text-xs font-bold text-loss hover:bg-loss/10 border border-loss/30 transition-colors flex items-center gap-1.5 cursor-pointer"
              >
                <AlertOctagon className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">Close All Positions</span>
              </button>
            )}
          </div>
        </header>

        <div className="flex-1 p-4 sm:p-6 lg:p-8 max-w-6xl w-full mx-auto space-y-6">
          {/* ── HERO BANNER & REAL-TIME FLOATING PNL ── */}
          <div className="surface-card rounded-2xl p-6 border border-theme-subtle flex flex-col md:flex-row md:items-center justify-between gap-6">
            <div className="space-y-1">
              <div className="flex items-center gap-2.5">
                <div className="w-10 h-10 rounded-xl bg-profit/15 text-profit flex items-center justify-center font-black">
                  <Activity className="w-5 h-5" />
                </div>
                <div>
                  <div className="flex items-center gap-2">
                    <h1 className="text-2xl font-black tracking-tight text-theme-primary">
                      Live Open Trades
                    </h1>
                    <span className="px-2 py-0.5 rounded-full text-[10px] font-extrabold uppercase tracking-wide bg-profit/15 text-profit border border-profit/30 flex items-center gap-1">
                      <span className="w-1.5 h-1.5 rounded-full bg-profit animate-pulse" />
                      Live Stream
                    </span>
                  </div>
                  <p className="text-xs text-theme-muted mt-0.5">
                    Real-time floating trades actively running on your MetaTrader 5 copier accounts.
                  </p>
                </div>
              </div>
            </div>

            {/* Live Metrics Cards */}
            <div className="flex flex-wrap items-center gap-3">
              <div className="surface-elevated px-4 py-2.5 rounded-xl border border-theme-subtle min-w-[140px]">
                <span className="text-[10px] uppercase font-bold text-theme-muted block">Net Floating PnL</span>
                <span
                  className={`text-xl font-black font-mono-nums block mt-0.5 ${
                    totalFloating >= 0 ? 'text-profit' : 'text-loss'
                  }`}
                >
                  {totalFloating >= 0 ? `+$${totalFloating.toFixed(2)}` : `-$${Math.abs(totalFloating).toFixed(2)}`}
                </span>
              </div>

              <div className="surface-elevated px-4 py-2.5 rounded-xl border border-theme-subtle min-w-[120px]">
                <span className="text-[10px] uppercase font-bold text-theme-muted block">Copied Floating</span>
                <span
                  className={`text-base font-bold font-mono-nums block mt-0.5 ${
                    totalAlphaSyncFloating >= 0 ? 'text-profit' : 'text-loss'
                  }`}
                >
                  {totalAlphaSyncFloating >= 0
                    ? `+$${totalAlphaSyncFloating.toFixed(2)}`
                    : `-$${Math.abs(totalAlphaSyncFloating).toFixed(2)}`}
                </span>
              </div>

              <div className="surface-elevated px-4 py-2.5 rounded-xl border border-theme-subtle">
                <span className="text-[10px] uppercase font-bold text-theme-muted block">Sync Engine</span>
                <span className="text-xs font-bold text-profit flex items-center gap-1.5 mt-1">
                  <span className="w-2 h-2 rounded-full bg-profit animate-pulse" />
                  14ms Latency
                </span>
              </div>
            </div>
          </div>

          {/* ── LIVE TRADES CARD WITH TOGGLE ── */}
          <div className="surface-card rounded-2xl p-5 border border-theme-subtle space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-3 border-b border-theme-subtle">
              <div>
                <h3 className="text-base font-bold text-theme-primary flex items-center gap-2">
                  <span>Open Positions</span>
                  <span className="px-2 py-0.5 rounded-full text-xs font-mono-nums font-bold badge-profit">
                    {displayedPositions.length}
                  </span>
                </h3>
                <p className="text-xs text-theme-muted mt-0.5">
                  Positions currently active in the market across all connected copier accounts.
                </p>
              </div>

              <div className="flex items-center gap-2.5 flex-wrap">
                <button
                  onClick={handleSimulateTrade}
                  disabled={simulating}
                  className="px-3.5 py-1.5 rounded-xl btn-cta text-xs font-bold inline-flex items-center gap-1.5 shadow-sm cursor-pointer"
                  title="Simulate master trader opening an order"
                >
                  <Zap className={`w-3.5 h-3.5 text-profit ${simulating ? 'animate-spin' : ''}`} />
                  <span>{simulating ? 'Replicating...' : '⚡ Simulate Master Trade'}</span>
                </button>

                {/* Scope Filter Pills */}
                <div className="inline-flex rounded-xl p-1 bg-[var(--bg-elevated)] border border-theme-subtle shrink-0">
                <button
                  onClick={() => setFilterScope('all')}
                  className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                    filterScope === 'all'
                      ? 'bg-[var(--profit)] text-black font-extrabold shadow-sm'
                      : 'text-theme-muted hover:text-theme-primary'
                  }`}
                >
                  All ({positions.length})
                </button>
                <button
                  onClick={() => setFilterScope('alphasync')}
                  className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                    filterScope === 'alphasync'
                      ? 'bg-[var(--profit)] text-black font-extrabold shadow-sm'
                      : 'text-theme-muted hover:text-theme-primary'
                  }`}
                >
                  AlphaSync ({alphaSyncPositions.length})
                </button>
                <button
                  onClick={() => setFilterScope('manual')}
                  className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                    filterScope === 'manual'
                      ? 'bg-[var(--profit)] text-black font-extrabold shadow-sm'
                      : 'text-theme-muted hover:text-theme-primary'
                  }`}
                >
                  Manual ({manualPositions.length})
                </button>
              </div>
            </div>
          </div>

            {loading ? (
              <div className="py-16 text-center text-xs text-theme-muted flex items-center justify-center gap-3">
                <RefreshCw className="w-5 h-5 animate-spin text-profit" />
                <span>Streaming live open positions from MT5...</span>
              </div>
            ) : displayedPositions.length > 0 ? (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs font-sans">
                  <thead>
                    <tr className="border-b border-theme-subtle text-theme-muted text-[10px] uppercase tracking-wider">
                      <th className="py-2.5 font-bold">Ticket</th>
                      <th className="py-2.5 font-bold">Source</th>
                      <th className="py-2.5 font-bold">Symbol</th>
                      <th className="py-2.5 font-bold">Type</th>
                      <th className="py-2.5 font-bold">Volume</th>
                      <th className="py-2.5 font-bold">Open Price</th>
                      <th className="py-2.5 font-bold">Current Price</th>
                      <th className="py-2.5 font-bold text-right">Floating PnL</th>
                      <th className="py-2.5 font-bold text-right">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-theme-subtle font-mono-nums">
                    {displayedPositions.map((pos) => {
                      const isProfit = pos.floatingProfit >= 0;
                      return (
                        <tr key={pos.id || pos.ticket} className="hover:bg-[var(--bg-elevated)] transition-colors">
                          <td className="py-3 text-theme-muted">#{pos.ticket}</td>
                          <td className="py-3 font-sans">
                            {pos.isAlphaSync ? (
                              <span className="inline-flex items-center gap-1.5 font-bold text-theme-primary">
                                <span className="w-1.5 h-1.5 rounded-full bg-profit" />
                                {pos.traderName || 'Master Copier'}
                              </span>
                            ) : (
                              <span className="inline-flex items-center gap-1.5 text-theme-muted font-medium">
                                <span className="w-1.5 h-1.5 rounded-full bg-theme-muted" />
                                Personal Manual
                              </span>
                            )}
                          </td>
                          <td className="py-3 font-extrabold text-theme-primary">{pos.symbol}</td>
                          <td className="py-3">
                            <span
                              className={`px-1.5 py-0.5 rounded text-[10px] font-bold ${
                                pos.type === 'BUY' ? 'badge-profit' : 'badge-loss'
                              }`}
                            >
                              {pos.type}
                            </span>
                          </td>
                          <td className="py-3 text-theme-primary">{pos.lots}</td>
                          <td className="py-3 text-theme-muted">{pos.openPrice}</td>
                          <td className="py-3 text-theme-primary font-bold">{pos.currentPrice}</td>
                          <td className={`py-3 text-right font-extrabold ${isProfit ? 'text-profit' : 'text-loss'}`}>
                            {isProfit
                              ? `+$${pos.floatingProfit.toFixed(2)}`
                              : `-$${Math.abs(pos.floatingProfit).toFixed(2)}`}
                          </td>
                          <td className="py-3 text-right">
                            <button
                              onClick={() => handleCloseSingleTrade(pos.ticket)}
                              disabled={closingTicket === pos.ticket}
                              className="px-2.5 py-1 rounded-lg surface-elevated text-[11px] font-bold text-loss hover:bg-loss/10 border border-loss/20 transition-colors cursor-pointer"
                            >
                              {closingTicket === pos.ticket ? 'Closing...' : 'Close'}
                            </button>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            ) : (
              <div className="text-center py-12 surface-elevated rounded-xl text-xs text-theme-muted space-y-2">
                <CheckCircle2 className="w-8 h-8 text-profit mx-auto mb-1" />
                <p className="font-bold text-sm text-theme-primary">No Open Positions</p>
                <p className="text-xs text-theme-muted max-w-sm mx-auto">
                  There are currently no active open trades matching this filter. As master traders execute orders, they will stream here instantly.
                </p>
                <div className="pt-3 flex flex-wrap items-center justify-center gap-3">
                  <button
                    onClick={handleSimulateTrade}
                    disabled={simulating}
                    className="btn-cta px-4 py-2 rounded-xl text-xs font-bold inline-flex items-center gap-1.5 shadow-md cursor-pointer"
                  >
                    <Zap className={`w-3.5 h-3.5 text-profit ${simulating ? 'animate-spin' : ''}`} />
                    <span>{simulating ? 'Replicating...' : '⚡ Simulate Master Trade'}</span>
                  </button>
                  <Link
                    href="/trade-history"
                    className="px-4 py-2 rounded-xl surface-elevated text-xs font-bold text-theme-primary hover:text-profit border border-theme-subtle inline-flex items-center gap-1"
                  >
                    <span>View Closed Trade History</span>
                    <ChevronRight className="w-3.5 h-3.5" />
                  </Link>
                </div>
              </div>
            )}
          </div>
        </div>
      </main>

      {/* ── PANIC CLOSE MODAL ── */}
      {showPanicModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm animate-fade-in">
          <div className="surface-card rounded-2xl border border-loss/40 w-full max-w-md p-6 space-y-4 shadow-2xl">
            <div className="flex items-center gap-3 text-loss">
              <AlertOctagon className="w-6 h-6 shrink-0" />
              <h3 className="text-base font-black">Emergency Panic Close All</h3>
            </div>
            <p className="text-xs text-theme-secondary leading-relaxed">
              Are you sure you want to market-close all <strong className="text-theme-primary">{positions.length} open positions</strong> right now? This will send immediate market exit orders to your MT5 terminal.
            </p>
            <div className="flex items-center justify-end gap-2.5 pt-2">
              <button
                onClick={() => setShowPanicModal(false)}
                className="px-4 py-2 rounded-xl surface-elevated text-xs font-bold text-theme-muted hover:text-theme-primary cursor-pointer"
              >
                Cancel
              </button>
              <button
                onClick={handlePanicCloseAll}
                className="px-4 py-2 rounded-xl bg-loss text-white text-xs font-bold hover:bg-loss/90 cursor-pointer shadow-lg"
              >
                Confirm Close All
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
