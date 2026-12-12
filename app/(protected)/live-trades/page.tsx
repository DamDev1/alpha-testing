'use client';

import React, { useEffect, useState, useSyncExternalStore } from 'react';
import { createPortal } from 'react-dom';
import Link from 'next/link';
import { AnimatePresence, MotionConfig, motion } from 'framer-motion';
import {
  Activity,
  AlertOctagon,
  ArrowDownRight,
  ArrowUpRight,
  CheckCircle2,
  ChevronRight,
  RefreshCw,
  X,
} from 'lucide-react';
import {
  useCloseAllTrades,
  useCloseTrade,
  useOpenPositions,
} from '@/lib/queries';
import CopierTopNav from '@/components/copier/CopierTopNav';
import NotificationDrawer from '@/components/dashboard/NotificationDrawer';
import LiveReplicationToast from '@/components/dashboard/LiveReplicationToast';
import { Spinner } from '@/components/ui';

const emptySubscribe = () => () => {};
const getClientSnapshot = () => true;
const getServerSnapshot = () => false;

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

type FilterScope = 'all' | 'alphasync' | 'manual';

function formatSignedUsd(value: number): string {
  const abs = Math.abs(value).toLocaleString('en-US', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
  return value < 0 ? `-$${abs}` : `+$${abs}`;
}

export default function LiveTradesPage() {
  const mounted = useSyncExternalStore(
    emptySubscribe,
    getClientSnapshot,
    getServerSnapshot
  );

  const { data: rawPositions = [], isLoading: loading, refetch } = useOpenPositions();
  const positions = rawPositions as LivePosition[];

  const [manualRefreshing, setManualRefreshing] = useState(false);
  const [filterScope, setFilterScope] = useState<FilterScope>('all');
  const [showPanicModal, setShowPanicModal] = useState(false);
  const [closingTicket, setClosingTicket] = useState<number | null>(null);
  const [closeError, setCloseError] = useState<string | null>(null);
  const [isNotificationOpen, setIsNotificationOpen] = useState(false);

  const closeTradeMutation = useCloseTrade();
  const closeAllMutation = useCloseAllTrades();

  useEffect(() => {
    if (!showPanicModal) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !closeAllMutation.isPending) {
        setShowPanicModal(false);
      }
    };
    const originalOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      document.body.style.overflow = originalOverflow;
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [showPanicModal, closeAllMutation.isPending]);

  const handleManualRefresh = async () => {
    setManualRefreshing(true);
    try {
      await refetch();
    } finally {
      setManualRefreshing(false);
    }
  };

  const handleCloseSingleTrade = async (pos: LivePosition) => {
    setCloseError(null);
    setClosingTicket(pos.ticket);
    try {
      await closeTradeMutation.mutateAsync({
        ticket: pos.ticket,
        copierLogin: pos.copierLogin,
      });
    } catch (e: unknown) {
      setCloseError(
        e instanceof Error ? e.message : 'Failed to close position on MT5'
      );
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
      setCloseError(
        e instanceof Error ? e.message : 'Failed to close open positions on MT5'
      );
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

  const totalFloating = displayedPositions.reduce(
    (sum, p) => sum + (p.floatingProfit || 0),
    0
  );
  const totalAlphaSyncFloating = alphaSyncPositions.reduce(
    (sum, p) => sum + (p.floatingProfit || 0),
    0
  );

  const scopeOptions: { value: FilterScope; label: string; count: number }[] = [
    { value: 'all', label: 'All', count: positions.length },
    { value: 'alphasync', label: 'Copied', count: alphaSyncPositions.length },
    { value: 'manual', label: 'Manual', count: manualPositions.length },
  ];

  return (
    <MotionConfig reducedMotion="user">
      <div className="min-h-screen bg-[#FAF7F0] text-[#111614] antialiased selection:bg-[#FACC15]/40 selection:text-[#111614]">
        <CopierTopNav onOpenNotifications={() => setIsNotificationOpen(true)} />

        <main className="mx-auto w-full max-w-6xl px-4 pb-28 pt-6 sm:px-6 sm:pt-8 md:pb-16 lg:px-8">
          {/* Header Row */}
          <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
            <div>
              <div className="flex items-center gap-2.5">
                <h1 className="text-3xl font-extrabold tracking-tight text-[#111614] sm:text-4xl">
                  Live trades
                </h1>
                <span className="inline-flex items-center gap-1.5 rounded-full bg-[#E5F4EC] px-3 py-1 text-[11px] font-bold text-[#0B5B37]">
                  <span className="size-2 animate-pulse rounded-full bg-[#16A34A]" />
                  Live
                </span>
              </div>
              <p className="mt-1 text-sm text-[#5F6862]">
                Open positions currently running on your MT5 accounts.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              {/* Live / History Switcher */}
              <div className="inline-flex rounded-full bg-[#EDE7D7] p-1 text-xs font-bold">
                <span className="rounded-full bg-[#0B5B37] px-3.5 py-1.5 text-white">
                  Live
                </span>
                <Link
                  href="/trade-history"
                  className="rounded-full px-3.5 py-1.5 text-[#3C4540] transition-colors hover:text-[#111614]"
                >
                  History
                </Link>
              </div>

              <motion.button
                type="button"
                whileTap={{ scale: 0.94 }}
                onClick={() => void handleManualRefresh()}
                disabled={manualRefreshing}
                aria-label="Refresh live trades"
                className="flex size-10 items-center justify-center rounded-full border border-[#E5DFD1] bg-white text-[#5F6862] shadow-xs transition-colors hover:border-[#0B5B37]/40 hover:text-[#0B5B37] disabled:opacity-50 cursor-pointer"
              >
                <RefreshCw
                  aria-hidden="true"
                  className={`size-4 ${manualRefreshing ? 'animate-spin' : ''}`}
                />
              </motion.button>

              {positions.length > 0 && (
                <motion.button
                  type="button"
                  whileTap={{ scale: 0.97 }}
                  onClick={() => setShowPanicModal(true)}
                  className="inline-flex h-10 items-center gap-1.5 rounded-full bg-[#FDF1F1] border border-[#F5C6C2] px-4 text-xs font-extrabold text-[#C93B2B] transition-colors hover:bg-[#FBE2E2] cursor-pointer"
                >
                  <AlertOctagon className="size-3.5" />
                  <span>Close all</span>
                </motion.button>
              )}
            </div>
          </div>

          {/* Error Banner */}
          <AnimatePresence initial={false}>
            {closeError && (
              <motion.div
                initial={{ opacity: 0, y: -6 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -6 }}
                className="mt-5 flex items-center justify-between gap-3 rounded-2xl border border-[#F5C6C2] bg-[#FDF1F1] px-4 py-3 text-xs font-semibold text-[#C93B2B]"
              >
                <div className="flex min-w-0 items-center gap-2">
                  <AlertOctagon className="size-4 shrink-0" />
                  <span className="min-w-0 break-words">{closeError}</span>
                </div>
                <button
                  type="button"
                  onClick={() => setCloseError(null)}
                  aria-label="Dismiss error"
                  className="shrink-0 rounded-full p-1 hover:bg-black/5 cursor-pointer"
                >
                  <X className="size-3.5" />
                </button>
              </motion.div>
            )}
          </AnimatePresence>

          {/* 3-Card Summary Row */}
          <div className="mt-6 grid grid-cols-1 gap-3.5 sm:grid-cols-3">
            {/* Forest-Green Floating PnL Hero */}
            <div className="rounded-3xl bg-[#0B5B37] p-5 text-white shadow-xs">
              <span className="text-xs font-semibold text-white/80">
                Net floating P&amp;L
              </span>
              <p
                className={`mt-1.5 font-display font-mono-nums text-3xl font-extrabold ${
                  totalFloating >= 0 ? 'text-white' : 'text-[#FCA5A5]'
                }`}
              >
                {formatSignedUsd(totalFloating)}
              </p>
              <span className="mt-1 block text-[11px] text-white/75">
                Across {displayedPositions.length} shown{' '}
                {displayedPositions.length === 1 ? 'position' : 'positions'}
              </span>
            </div>

            <div className="rounded-3xl border border-[#E7E1D3] bg-white p-5 shadow-xs">
              <span className="text-xs font-semibold text-[#6B726D]">
                Copied floating P&amp;L
              </span>
              <p
                className={`mt-1.5 font-display font-mono-nums text-3xl font-extrabold ${
                  totalAlphaSyncFloating >= 0 ? 'text-[#0B5B37]' : 'text-[#C93B2B]'
                }`}
              >
                {formatSignedUsd(totalAlphaSyncFloating)}
              </p>
              <span className="mt-1 block text-[11px] text-[#7A827D]">
                {alphaSyncPositions.length} copied by your agents
              </span>
            </div>

            <div className="rounded-3xl border border-[#E7E1D3] bg-white p-5 shadow-xs">
              <span className="text-xs font-semibold text-[#6B726D]">
                Open positions
              </span>
              <p className="mt-1.5 font-display font-mono-nums text-3xl font-extrabold text-[#111614]">
                {positions.length}
              </p>
              <span className="mt-1 block text-[11px] text-[#7A827D]">
                {manualPositions.length} manual · {alphaSyncPositions.length} AlphaSync
              </span>
            </div>
          </div>

          {/* Scope Filter Bar */}
          <div className="mt-6 flex flex-wrap items-center justify-between gap-3">
            <div className="inline-flex rounded-full bg-[#EDE7D7] p-1">
              {scopeOptions.map((opt) => {
                const active = filterScope === opt.value;
                return (
                  <button
                    key={opt.value}
                    type="button"
                    onClick={() => setFilterScope(opt.value)}
                    className={`relative rounded-full px-4 py-1.5 text-xs font-extrabold transition-colors cursor-pointer ${
                      active ? 'text-white' : 'text-[#3C4540] hover:text-[#111614]'
                    }`}
                  >
                    {active && (
                      <motion.span
                        layoutId="live-trades-scope-pill"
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

            <Link
              href="/trade-history"
              className="inline-flex items-center gap-1 text-xs font-bold text-[#0B5B37] hover:underline"
            >
              <span>View closed history</span>
              <ChevronRight className="size-3.5" />
            </Link>
          </div>

          {/* Positions List / Table */}
          <div className="mt-4">
            {loading ? (
              <div className="flex items-center justify-center gap-3 rounded-3xl border border-[#E7E1D3] bg-white py-16 text-xs text-[#6B726D]">
                <Spinner size="md" />
                <span>Streaming live positions from MT5...</span>
              </div>
            ) : displayedPositions.length > 0 ? (
              <>
                {/* Mobile Cards */}
                <div className="space-y-3 md:hidden">
                  {displayedPositions.map((pos) => {
                    const isProfit = pos.floatingProfit >= 0;
                    const isClosing = closingTicket === pos.ticket;

                    return (
                      <div
                        key={pos.id || pos.ticket}
                        className="rounded-3xl border border-[#E7E1D3] bg-white p-4 shadow-xs"
                      >
                        <div className="flex items-start justify-between gap-3">
                          <div className="flex items-center gap-3">
                            <span
                              className={`flex size-10 shrink-0 items-center justify-center rounded-2xl ${
                                pos.type === 'BUY'
                                  ? 'bg-[#E5F4EC] text-[#0B5B37]'
                                  : 'bg-[#FDECEC] text-[#C93B2B]'
                              }`}
                            >
                              {pos.type === 'BUY' ? (
                                <ArrowUpRight className="size-5" />
                              ) : (
                                <ArrowDownRight className="size-5" />
                              )}
                            </span>
                            <div>
                              <div className="flex items-center gap-2">
                                <span className="font-mono-nums text-sm font-extrabold text-[#111614]">
                                  {pos.type} {pos.symbol}
                                </span>
                                <span className="font-mono-nums text-xs font-bold text-[#6B726D]">
                                  {pos.lots}
                                </span>
                              </div>
                              <p className="mt-0.5 text-xs text-[#6B726D]">
                                {pos.isAlphaSync
                                  ? pos.traderName || 'AlphaSync'
                                  : 'Manual trade'}{' '}
                                · #{pos.ticket}
                              </p>
                            </div>
                          </div>

                          <span
                            className={`font-mono-nums text-base font-extrabold ${
                              isProfit ? 'text-[#0B5B37]' : 'text-[#C93B2B]'
                            }`}
                          >
                            {formatSignedUsd(pos.floatingProfit)}
                          </span>
                        </div>

                        <div className="mt-3.5 flex items-center justify-between border-t border-[#F1ECE1] pt-3">
                          <span className="font-mono-nums text-xs text-[#6B726D]">
                            {pos.openPrice} →{' '}
                            <strong className="text-[#111614]">{pos.currentPrice}</strong>
                          </span>

                          <button
                            type="button"
                            disabled={isClosing}
                            onClick={() => void handleCloseSingleTrade(pos)}
                            className="rounded-full border border-[#F5C6C2] bg-[#FDF1F1] px-4 py-1.5 text-xs font-extrabold text-[#C93B2B] transition-colors hover:bg-[#FBE2E2] disabled:opacity-60 cursor-pointer"
                          >
                            {isClosing ? 'Closing...' : 'Close'}
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>

                {/* Desktop Table */}
                <div className="hidden overflow-hidden rounded-3xl border border-[#E7E1D3] bg-white shadow-xs md:block">
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-xs">
                      <thead>
                        <tr className="border-b border-[#EFEAE0] bg-[#FAF7F0]/60 text-[11px] font-bold text-[#6B726D]">
                          <th className="py-3.5 pl-6 pr-3">Ticket</th>
                          <th className="py-3.5 px-3">Source</th>
                          <th className="py-3.5 px-3">Symbol</th>
                          <th className="py-3.5 px-3">Side</th>
                          <th className="py-3.5 px-3">Lots</th>
                          <th className="py-3.5 px-3">Entry → Current</th>
                          <th className="py-3.5 px-3 text-right">Floating P&amp;L</th>
                          <th className="py-3.5 pl-3 pr-6 text-right">Action</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#F1ECE1] font-mono-nums">
                        {displayedPositions.map((pos) => {
                          const isProfit = pos.floatingProfit >= 0;
                          const isClosing = closingTicket === pos.ticket;

                          return (
                            <tr
                              key={pos.id || pos.ticket}
                              className="transition-colors hover:bg-[#FAF7F0]/70"
                            >
                              <td className="py-3.5 pl-6 pr-3 text-[#6B726D]">
                                #{pos.ticket}
                              </td>
                              <td className="py-3.5 px-3 font-sans">
                                {pos.isAlphaSync ? (
                                  <span className="inline-flex items-center gap-1.5 font-bold text-[#111614]">
                                    <span className="size-2 rounded-full bg-[#0B5B37]" />
                                    {pos.traderName || 'AlphaSync'}
                                  </span>
                                ) : (
                                  <span className="inline-flex items-center gap-1.5 font-medium text-[#6B726D]">
                                    <span className="size-2 rounded-full bg-[#C9C2B3]" />
                                    Manual
                                  </span>
                                )}
                              </td>
                              <td className="py-3.5 px-3 font-extrabold text-[#111614]">
                                {pos.symbol}
                              </td>
                              <td className="py-3.5 px-3">
                                <span
                                  className={`rounded-full px-2.5 py-0.5 text-[10.5px] font-bold ${
                                    pos.type === 'BUY'
                                      ? 'bg-[#E5F4EC] text-[#0B5B37]'
                                      : 'bg-[#FDECEC] text-[#C93B2B]'
                                  }`}
                                >
                                  {pos.type}
                                </span>
                              </td>
                              <td className="py-3.5 px-3 font-semibold text-[#111614]">
                                {pos.lots}
                              </td>
                              <td className="py-3.5 px-3 text-[#6B726D]">
                                {pos.openPrice} →{' '}
                                <strong className="text-[#111614]">{pos.currentPrice}</strong>
                              </td>
                              <td
                                className={`py-3.5 px-3 text-right text-sm font-extrabold ${
                                  isProfit ? 'text-[#0B5B37]' : 'text-[#C93B2B]'
                                }`}
                              >
                                {formatSignedUsd(pos.floatingProfit)}
                              </td>
                              <td className="py-3.5 pl-3 pr-6 text-right">
                                <button
                                  type="button"
                                  disabled={isClosing}
                                  onClick={() => void handleCloseSingleTrade(pos)}
                                  className="rounded-full border border-[#F5C6C2] bg-[#FDF1F1] px-3.5 py-1.5 font-sans text-xs font-extrabold text-[#C93B2B] transition-colors hover:bg-[#FBE2E2] disabled:opacity-60 cursor-pointer"
                                >
                                  {isClosing ? 'Closing...' : 'Close'}
                                </button>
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
                <span className="mx-auto flex size-12 items-center justify-center rounded-full bg-[#E5F4EC] text-[#0B5B37]">
                  <CheckCircle2 className="size-5" />
                </span>
                <p className="mt-3 text-sm font-extrabold text-[#111614]">
                  No open positions right now
                </p>
                <p className="mx-auto mt-1 max-w-sm text-xs text-[#6B726D]">
                  When your leader opens a trade, your agent mirrors it on your MT5 and streams it here live.
                </p>
                <div className="mt-5 flex flex-wrap items-center justify-center gap-2.5">
                  <Link
                    href="/trade-history"
                    className="inline-flex h-10 items-center gap-1.5 rounded-full bg-[#0B5B37] px-5 text-xs font-extrabold text-white transition-colors hover:bg-[#09472B]"
                  >
                    <Activity className="size-3.5" />
                    <span>View trade history</span>
                  </Link>
                  <Link
                    href="/browse-traders"
                    className="inline-flex h-10 items-center rounded-full border border-[#DDD7C8] bg-white px-5 text-xs font-bold text-[#111614] transition-colors hover:border-[#0B5B37]/45"
                  >
                    Browse leaders
                  </Link>
                </div>
              </div>
            )}
          </div>
        </main>

        {/* Emergency Close All Modal */}
        {mounted &&
          createPortal(
            <AnimatePresence>
              {showPanicModal && (
                <div
                  role="dialog"
                  aria-modal="true"
                  className="fixed inset-0 z-50 flex items-end justify-center p-3 sm:items-center sm:p-6"
                >
                  <motion.div
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    exit={{ opacity: 0 }}
                    onClick={() => !closeAllMutation.isPending && setShowPanicModal(false)}
                    className="fixed inset-0 bg-[#111614]/55 backdrop-blur-xs"
                  />
                  <motion.div
                    initial={{ opacity: 0, y: 20, scale: 0.96 }}
                    animate={{ opacity: 1, y: 0, scale: 1 }}
                    exit={{ opacity: 0, y: 12, scale: 0.96 }}
                    transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
                    className="relative z-10 w-full max-w-md overflow-hidden rounded-[28px] border border-[#E7E1D3] bg-[#FAF7F0] p-6 text-[#111614] shadow-2xl"
                  >
                    <div className="flex items-start gap-3">
                      <span className="flex size-10 shrink-0 items-center justify-center rounded-2xl bg-[#FDF1F1] text-[#C93B2B]">
                        <AlertOctagon className="size-5" />
                      </span>
                      <div>
                        <h3 className="font-display text-lg font-extrabold text-[#111614]">
                          Close all {positions.length} open trades?
                        </h3>
                        <p className="mt-1 text-xs leading-relaxed text-[#5F6862]">
                          This sends immediate market-close orders to your MT5 terminal for every open position.
                        </p>
                      </div>
                    </div>

                    <div className="mt-6 flex flex-col-reverse gap-2.5 sm:flex-row sm:justify-end">
                      <button
                        type="button"
                        disabled={closeAllMutation.isPending}
                        onClick={() => setShowPanicModal(false)}
                        className="h-11 w-full rounded-full border border-[#DDD7C8] bg-white px-5 text-xs font-bold text-[#111614] hover:bg-[#F4EFE4] sm:w-auto cursor-pointer"
                      >
                        Cancel
                      </button>
                      <button
                        type="button"
                        disabled={closeAllMutation.isPending}
                        onClick={() => void handlePanicCloseAll()}
                        className="h-11 w-full rounded-full bg-[#C93B2B] px-6 text-xs font-extrabold text-white hover:bg-[#B03122] disabled:opacity-60 sm:w-auto cursor-pointer"
                      >
                        {closeAllMutation.isPending ? 'Closing...' : 'Confirm close all'}
                      </button>
                    </div>
                  </motion.div>
                </div>
              )}
            </AnimatePresence>,
            document.body
          )}

        <NotificationDrawer
          isOpen={isNotificationOpen}
          onClose={() => setIsNotificationOpen(false)}
        />
        <LiveReplicationToast />
      </div>
    </MotionConfig>
  );
}
