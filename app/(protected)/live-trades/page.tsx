'use client';

import React, { useState, Suspense } from 'react';
import Link from 'next/link';
import {
  useOpenPositions,
  useCloseTrade,
  useCloseAllTrades,
} from '@/lib/queries';
import DashboardSidebar from '@/components/dashboard/Sidebar';
import { Button, Card, Badge, Modal, ModalFooter, Spinner } from '@/components/ui';
import {
  Activity,
  X,
  AlertOctagon,
  CheckCircle2,
  RefreshCw,
  ChevronRight,
} from 'lucide-react';

interface LivePosition {
  id: string;
  ticket: number;
  copierLogin?: string;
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
  // ⚡ Live Positions via TanStack Query (updated in-memory via SSE; zero interval polling)
  const { data: rawPositions = [], isLoading: loading, refetch } = useOpenPositions();
  const [manualRefreshing, setManualRefreshing] = useState(false);
  const positions = rawPositions as LivePosition[];

  const handleManualRefresh = async () => {
    setManualRefreshing(true);
    try {
      await refetch();
    } finally {
      setManualRefreshing(false);
    }
  };

  const [filterScope, setFilterScope] = useState<'all' | 'alphasync' | 'manual'>('all');
  const [showPanicModal, setShowPanicModal] = useState(false);
  const [closingTicket, setClosingTicket] = useState<number | null>(null);
  const [closeError, setCloseError] = useState<string | null>(null);

  // Mutations with built-in optimistic updates and cache invalidation
  const closeTradeMutation = useCloseTrade();
  const closeAllMutation = useCloseAllTrades();

  const handleCloseSingleTrade = async (pos: LivePosition) => {
    setCloseError(null);
    setClosingTicket(pos.ticket);
    try {
      await closeTradeMutation.mutateAsync({
        ticket: pos.ticket,
        copierLogin: pos.copierLogin,
      });
    } catch (e: unknown) {
      setCloseError(e instanceof Error ? e.message : 'Failed to close position on MT5');
    } finally {
      setClosingTicket(null);
    }
  };

  const handlePanicCloseAll = async () => {
    setCloseError(null);
    try {
      await closeAllMutation.mutateAsync();
      setShowPanicModal(false);
    } catch (e: unknown) {
      setShowPanicModal(false);
      setCloseError(e instanceof Error ? e.message : 'Failed to close open positions on MT5');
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
            <span className="text-xs font-bold text-theme-primary truncate">Live Trades</span>
          </div>

          <div className="flex shrink-0 items-center gap-2">
            <Button
              variant="secondary"
              size="xs"
              onClick={handleManualRefresh}
              isLoading={manualRefreshing}
              leftIcon={<RefreshCw className={`w-3.5 h-3.5 ${manualRefreshing ? 'animate-spin' : ''}`} />}
            >
              <span className="hidden sm:inline">Live Refresh</span>
            </Button>

            {positions.length > 0 && (
              <Button
                variant="danger"
                size="xs"
                onClick={() => setShowPanicModal(true)}
                leftIcon={<AlertOctagon className="w-3.5 h-3.5" />}
              >
                <span className="sm:hidden">Close All</span>
                <span className="hidden sm:inline">Close All Positions</span>
              </Button>
            )}
          </div>
        </header>

        <div className="flex-1 p-4 sm:p-6 lg:p-8 max-w-6xl w-full mx-auto space-y-6">
          {closeError && (
            <div className="p-3.5 rounded-xl badge-loss flex items-center justify-between gap-3 text-xs font-semibold">
              <div className="flex min-w-0 items-center gap-2">
                <AlertOctagon className="w-4 h-4 shrink-0" />
                <span className="min-w-0 break-words">{closeError}</span>
              </div>
              <button
                type="button"
                onClick={() => setCloseError(null)}
                className="shrink-0 p-1 rounded hover:bg-black/10 cursor-pointer"
                aria-label="Dismiss error"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          )}

          {/* ── HERO BANNER & REAL-TIME FLOATING PNL ── */}
          <Card className="flex flex-col md:flex-row md:items-center justify-between gap-4 sm:gap-6">
            <div className="space-y-1 min-w-0">
              <div className="flex items-start sm:items-center gap-2.5">
                <div className="w-10 h-10 shrink-0 rounded-xl bg-profit/15 text-profit flex items-center justify-center font-black">
                  <Activity className="w-5 h-5" />
                </div>
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <h1 className="text-xl sm:text-2xl font-black tracking-tight text-theme-primary">
                      Live Open Trades
                    </h1>
                    <Badge variant="profit" pulse size="xs">
                      Live Stream
                    </Badge>
                  </div>
                  <p className="text-xs text-theme-muted mt-0.5">
                    Real-time floating trades actively running on your MetaTrader 5 copier accounts.
                  </p>
                </div>
              </div>
            </div>

            {/* Live Metrics Cards */}
            <div className="flex flex-wrap items-center gap-2.5 sm:gap-3">
              <div className="surface-elevated px-3.5 sm:px-4 py-2.5 rounded-xl border border-theme-subtle flex-1 sm:flex-initial min-w-[130px]">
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
            </div>
          </Card>

          {/* ── LIVE TRADES CARD WITH TOGGLE ── */}
          <Card className="space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-3 border-b border-theme-subtle">
              <div>
                <h3 className="text-base font-bold text-theme-primary flex items-center gap-2">
                  <span>Open Positions</span>
                  <Badge variant="profit" size="xs">
                    {displayedPositions.length}
                  </Badge>
                </h3>
                <p className="text-xs text-theme-muted mt-0.5">
                  Positions currently active in the market across all connected copier accounts.
                </p>
              </div>

              <div className="flex items-center gap-2.5 flex-wrap w-full sm:w-auto">
                {/* Scope Filter Pills */}
                <div className="inline-flex flex-wrap sm:flex-nowrap w-full sm:w-auto rounded-xl p-1 bg-[var(--bg-elevated)] border border-theme-subtle">
                <button
                  onClick={() => setFilterScope('all')}
                  className={`flex-1 sm:flex-initial px-2.5 sm:px-3 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer whitespace-nowrap ${
                    filterScope === 'all'
                      ? 'bg-[var(--profit)] text-black font-extrabold shadow-sm'
                      : 'text-theme-muted hover:text-theme-primary'
                  }`}
                >
                  All ({positions.length})
                </button>
                <button
                  onClick={() => setFilterScope('alphasync')}
                  className={`flex-1 sm:flex-initial px-2.5 sm:px-3 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer whitespace-nowrap ${
                    filterScope === 'alphasync'
                      ? 'bg-[var(--profit)] text-black font-extrabold shadow-sm'
                      : 'text-theme-muted hover:text-theme-primary'
                  }`}
                >
                  AlphaSync ({alphaSyncPositions.length})
                </button>
                <button
                  onClick={() => setFilterScope('manual')}
                  className={`flex-1 sm:flex-initial px-2.5 sm:px-3 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer whitespace-nowrap ${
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
                <Spinner variant="profit" size="md" />
                <span>Streaming live open positions from MT5...</span>
              </div>
            ) : displayedPositions.length > 0 ? (
              <div className="overflow-x-auto -mx-4 px-4 sm:mx-0 sm:px-0">
                <table className="w-full min-w-[780px] text-left text-xs font-sans">
                  <thead>
                    <tr className="border-b border-theme-subtle text-theme-muted text-[10px] uppercase tracking-wider">
                      <th className="py-2.5 px-2.5 font-bold whitespace-nowrap">Ticket</th>
                      <th className="py-2.5 px-2.5 font-bold whitespace-nowrap">Source</th>
                      <th className="py-2.5 px-2.5 font-bold whitespace-nowrap">Symbol</th>
                      <th className="py-2.5 px-2.5 font-bold whitespace-nowrap">Type</th>
                      <th className="py-2.5 px-2.5 font-bold whitespace-nowrap">Volume</th>
                      <th className="py-2.5 px-2.5 font-bold whitespace-nowrap">Open Price</th>
                      <th className="py-2.5 px-2.5 font-bold whitespace-nowrap">Current Price</th>
                      <th className="py-2.5 px-2.5 font-bold text-right whitespace-nowrap">Floating PnL</th>
                      <th className="py-2.5 px-2.5 font-bold text-right whitespace-nowrap">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-theme-subtle font-mono-nums">
                    {displayedPositions.map((pos) => {
                      const isProfit = pos.floatingProfit >= 0;
                      return (
                        <tr key={pos.id || pos.ticket} className="hover:bg-[var(--bg-elevated)] transition-colors">
                          <td className="py-3 px-2.5 text-theme-muted whitespace-nowrap">#{pos.ticket}</td>
                          <td className="py-3 px-2.5 font-sans whitespace-nowrap">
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
                          <td className="py-3 px-2.5 font-extrabold text-theme-primary whitespace-nowrap">{pos.symbol}</td>
                          <td className="py-3 px-2.5 whitespace-nowrap">
                            <Badge
                              variant={pos.type === 'BUY' ? 'profit' : 'loss'}
                              size="xs"
                            >
                              {pos.type}
                            </Badge>
                          </td>
                          <td className="py-3 px-2.5 text-theme-primary whitespace-nowrap">{pos.lots}</td>
                          <td className="py-3 px-2.5 text-theme-muted whitespace-nowrap">{pos.openPrice}</td>
                          <td className="py-3 px-2.5 text-theme-primary font-bold whitespace-nowrap">{pos.currentPrice}</td>
                          <td className={`py-3 px-2.5 text-right font-extrabold whitespace-nowrap ${isProfit ? 'text-profit' : 'text-loss'}`}>
                            {isProfit
                              ? `+$${pos.floatingProfit.toFixed(2)}`
                              : `-$${Math.abs(pos.floatingProfit).toFixed(2)}`}
                          </td>
                          <td className="py-3 px-2.5 text-right whitespace-nowrap">
                            <Button
                              variant="danger"
                              size="xs"
                              onClick={() => handleCloseSingleTrade(pos)}
                              isLoading={closingTicket === pos.ticket}
                            >
                              Close
                            </Button>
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
          </Card>
        </div>
      </main>

      {/* ── PANIC CLOSE MODAL ── */}
      <Modal
        isOpen={showPanicModal}
        onClose={() => setShowPanicModal(false)}
        title="Emergency Panic Close All"
        description={`Are you sure you want to market-close all ${positions.length} open positions right now? This will send immediate market exit orders to your MT5 terminal.`}
      >
        <div className="flex items-center gap-3 text-loss py-2">
          <AlertOctagon className="w-5 h-5 shrink-0" />
          <span className="text-xs">
            This will immediately close <strong>{positions.length} active positions</strong>.
          </span>
        </div>
        <ModalFooter>
          <Button
            variant="secondary"
            size="sm"
            className="w-full sm:w-auto"
            onClick={() => setShowPanicModal(false)}
          >
            Cancel
          </Button>
          <Button
            variant="danger"
            size="sm"
            className="w-full sm:w-auto"
            onClick={handlePanicCloseAll}
            isLoading={closeAllMutation.isPending}
          >
            Confirm Close All
          </Button>
        </ModalFooter>
      </Modal>
    </div>
  );
}
