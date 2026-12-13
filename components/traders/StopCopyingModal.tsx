'use client';

import React, { useEffect, useMemo, useState, useSyncExternalStore } from 'react';
import { createPortal } from 'react-dom';
import { AnimatePresence, motion } from 'framer-motion';
import {
  AlertTriangle,
  Bot,
  CalendarClock,
  CheckCircle2,
  ShieldAlert,
  Square,
  X,
} from 'lucide-react';
import { OpenTradePosition, Subscription } from '@/types';

const emptySubscribe = () => () => {};
const getClientSnapshot = () => true;
const getServerSnapshot = () => false;

interface StopCopyingModalProps {
  isOpen: boolean;
  onClose: () => void;
  traderName: string;
  monthlyPrice: number;
  activeSubscriptions: Subscription[];
  openPositions: OpenTradePosition[];
  onConfirmStop: (
    subscriptionId: string,
    closeOpenPositions: boolean
  ) => Promise<void>;
}

function resolveExpiryDate(sub: Subscription): Date | null {
  if (sub.expiryDate) {
    const parsed = new Date(sub.expiryDate);
    if (!Number.isNaN(parsed.getTime())) return parsed;
  }
  const startRaw = sub.startDate || sub.subscribedAt;
  if (startRaw) {
    const start = new Date(startRaw);
    if (!Number.isNaN(start.getTime())) {
      return new Date(start.getTime() + 30 * 24 * 60 * 60 * 1000);
    }
  }
  return null;
}

function formatShortDate(date: Date): string {
  return date.toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
}

export function StopCopyingModal({
  isOpen,
  onClose,
  traderName,
  monthlyPrice,
  activeSubscriptions,
  openPositions,
  onConfirmStop,
}: StopCopyingModalProps) {
  const mounted = useSyncExternalStore(
    emptySubscribe,
    getClientSnapshot,
    getServerSnapshot
  );

  const [selectedSubId, setSelectedSubId] = useState<string>('');
  const [closeOpenPositions, setCloseOpenPositions] = useState<boolean>(false);
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);
  const [errorMsg, setErrorMsg] = useState<string>('');
  const [nowMs, setNowMs] = useState<number>(() => Date.now());

  const selectedSub = useMemo(() => {
    if (activeSubscriptions.length === 0) return null;
    return (
      activeSubscriptions.find((s) => s.id === selectedSubId) ||
      activeSubscriptions[0]
    );
  }, [activeSubscriptions, selectedSubId]);

  useEffect(() => {
    if (!isOpen) return;
    queueMicrotask(() => {
      setNowMs(Date.now());
      setCloseOpenPositions(false);
      setErrorMsg('');
      if (activeSubscriptions.length > 0) {
        setSelectedSubId((prev) =>
          activeSubscriptions.some((s) => s.id === prev)
            ? prev
            : activeSubscriptions[0].id
        );
      }
    });
  }, [isOpen, activeSubscriptions]);

  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !isSubmitting) {
        onClose();
      }
    };
    const originalOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      document.body.style.overflow = originalOverflow;
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [isOpen, isSubmitting, onClose]);

  const openPositionsForSub = useMemo(() => {
    if (!selectedSub) return [];
    return openPositions.filter((pos) => {
      if (pos.subscriptionId && pos.subscriptionId === selectedSub.id) {
        return true;
      }
      if (pos.strategyId && pos.strategyId === selectedSub.strategyId) {
        if (!pos.copierLogin || !selectedSub.mt5Login) return true;
        return String(pos.copierLogin) === String(selectedSub.mt5Login);
      }
      return false;
    });
  }, [openPositions, selectedSub]);

  if (!mounted || !selectedSub) return null;

  const expiryDate = resolveExpiryDate(selectedSub);
  const msRemaining = expiryDate ? expiryDate.getTime() - nowMs : 0;
  const isBeforeMonthEnd = msRemaining > 0;
  const daysRemaining = isBeforeMonthEnd
    ? Math.max(1, Math.ceil(msRemaining / (24 * 60 * 60 * 1000)))
    : 0;
  const feeAmount =
    typeof selectedSub.monthlyPrice === 'number' && selectedSub.monthlyPrice > 0
      ? selectedSub.monthlyPrice
      : monthlyPrice;

  const handleConfirm = async () => {
    if (isSubmitting) return;
    setErrorMsg('');
    setIsSubmitting(true);
    try {
      await onConfirmStop(selectedSub.id, closeOpenPositions);
      onClose();
    } catch (err: unknown) {
      setErrorMsg(
        err instanceof Error
          ? err.message
          : 'Failed to stop copying. Please try again.'
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  return createPortal(
    <AnimatePresence>
      {isOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="stop-copying-modal-title"
          className="fixed inset-0 z-50 flex items-end justify-center p-0 sm:items-center sm:p-6"
        >
          {/* Backdrop */}
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2 }}
            onClick={() => {
              if (!isSubmitting) onClose();
            }}
            className="fixed inset-0 bg-[#111614]/55 backdrop-blur-xs"
          />

          {/* Dialog Card */}
          <motion.div
            initial={{ opacity: 0, y: 24, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 16, scale: 0.96 }}
            transition={{ duration: 0.24, ease: [0.22, 1, 0.36, 1] }}
            className="relative z-10 flex max-h-[92dvh] w-full flex-col overflow-hidden rounded-t-[28px] border border-[#E7E1D3] bg-[#FAF7F0] pb-[env(safe-area-inset-bottom)] text-[#111614] shadow-2xl sm:max-w-md sm:rounded-[28px]"
          >
            {/* Header */}
            <div className="relative shrink-0 overflow-hidden bg-[#111614] px-5 pb-4 pt-5 text-white sm:px-6 sm:pt-6">
              <div
                aria-hidden="true"
                className="pointer-events-none absolute -right-10 -top-10 size-32 rounded-full bg-[#C93B2B]/20"
              />
              <div className="relative flex items-start justify-between gap-3">
                <div className="flex min-w-0 items-center gap-3">
                  <span className="flex size-10 shrink-0 items-center justify-center rounded-2xl bg-[#C93B2B] text-white shadow-xs">
                    <Square className="size-4 fill-current" />
                  </span>
                  <div className="min-w-0">
                    <h2
                      id="stop-copying-modal-title"
                      className="truncate font-display text-lg font-extrabold tracking-tight text-white sm:text-xl"
                    >
                      Stop copying {traderName}?
                    </h2>
                    <p className="truncate text-xs text-white/75">
                      MT5 #{selectedSub.mt5Login} · {selectedSub.mt5Server}
                    </p>
                  </div>
                </div>

                <button
                  type="button"
                  disabled={isSubmitting}
                  onClick={onClose}
                  aria-label="Close modal"
                  className="flex size-8 shrink-0 items-center justify-center rounded-full bg-white/15 text-white transition-colors hover:bg-white/25 disabled:opacity-50 cursor-pointer"
                >
                  <X className="size-4" />
                </button>
              </div>
            </div>

            {/* Body */}
            <div className="min-h-0 flex-1 space-y-4 overflow-y-auto p-5 text-xs sm:p-6">
              {/* Multiple accounts selector if copier has >1 active sub to same leader */}
              {activeSubscriptions.length > 1 && (
                <div className="space-y-2 rounded-2xl border border-[#E7E1D3] bg-white p-3.5">
                  <label className="block text-[11px] font-bold text-[#5F6862]">
                    Choose which MT5 account to disconnect
                  </label>
                  <div className="grid grid-cols-1 gap-2">
                    {activeSubscriptions.map((sub) => {
                      const active = sub.id === selectedSub.id;
                      return (
                        <button
                          key={sub.id}
                          type="button"
                          onClick={() => setSelectedSubId(sub.id)}
                          className={`flex items-center justify-between rounded-xl border px-3 py-2 text-left transition-colors cursor-pointer ${
                            active
                              ? 'border-[#C93B2B] bg-[#FDF1F1]'
                              : 'border-[#E7E1D3] bg-[#FAF7F0] hover:border-[#C93B2B]/40'
                          }`}
                        >
                          <span className="font-mono-nums font-extrabold text-[#111614]">
                            #{sub.mt5Login}
                          </span>
                          <span className="truncate font-mono-nums text-[11px] text-[#6B726D]">
                            {sub.mt5Server}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* Early-Stop Warning Banner (when billing month has not ended) */}
              {isBeforeMonthEnd && expiryDate && (
                <div className="space-y-2 rounded-2xl border border-[#F3D56A] bg-[#FEF9E3] p-4">
                  <div className="flex items-start gap-2.5">
                    <span className="flex size-7 shrink-0 items-center justify-center rounded-full bg-[#F7C948] text-[#111614]">
                      <AlertTriangle className="size-4" />
                    </span>
                    <div className="min-w-0">
                      <p className="font-extrabold text-[#111614]">
                        Your month hasn&apos;t ended yet ({daysRemaining}{' '}
                        {daysRemaining === 1 ? 'day' : 'days'} left)
                      </p>
                      <p className="mt-1 text-[11.5px] leading-relaxed text-[#5E521C]">
                        You&apos;re already paid through{' '}
                        <strong className="font-mono-nums text-[#111614]">
                          {formatShortDate(expiryDate)}
                        </strong>
                        . Stopping now cancels immediately with{' '}
                        <strong className="text-[#111614]">no refund</strong>,
                        and if you decide to copy {traderName} again later,
                        you&apos;ll need to pay{' '}
                        <strong className="font-mono-nums text-[#111614]">
                          ${feeAmount.toFixed(2)}/mo
                        </strong>{' '}
                        again.
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-1.5 border-t border-[#EFE0A2] pt-2 text-[11px] font-semibold text-[#6A5A1B]">
                    <CalendarClock className="size-3.5 shrink-0" />
                    <span>
                      Current cycle ends {formatShortDate(expiryDate)}
                    </span>
                  </div>
                </div>
              )}

              {/* Agent Slot Reassurance */}
              <div className="flex items-start gap-2.5 rounded-2xl border border-[#D8E9DF] bg-[#F1F8F4] p-3.5">
                <Bot className="mt-0.5 size-4 shrink-0 text-[#0B5B37]" />
                <p className="text-[11.5px] leading-relaxed text-[#2D503F]">
                  <strong className="text-[#0B5B37]">
                    Your Sync Agent stays active.
                  </strong>{' '}
                  Stopping {traderName} unlinks this leader and frees up your
                  agent slot so you can copy someone else anytime.
                </p>
              </div>

              {/* Open Positions Policy */}
              <div className="space-y-2 rounded-2xl border border-[#E7E1D3] bg-white p-4">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-extrabold text-[#111614]">
                    Open copied trades
                  </span>
                  <span className="rounded-full bg-[#FAF7F0] px-2.5 py-0.5 font-mono-nums text-[10.5px] font-bold text-[#5F6862]">
                    {openPositionsForSub.length} open
                  </span>
                </div>

                <div className="space-y-2 pt-1">
                  <button
                    type="button"
                    onClick={() => setCloseOpenPositions(false)}
                    className={`flex w-full items-start gap-2.5 rounded-2xl border p-3 text-left transition-all cursor-pointer ${
                      !closeOpenPositions
                        ? 'border-[#0B5B37] bg-[#EBF5EF]'
                        : 'border-[#E7E1D3] bg-[#FAF7F0] hover:border-[#0B5B37]/40'
                    }`}
                  >
                    <CheckCircle2
                      className={`mt-0.5 size-4 shrink-0 ${
                        !closeOpenPositions
                          ? 'text-[#0B5B37]'
                          : 'text-[#B5B0A3]'
                      }`}
                    />
                    <div>
                      <p className="font-bold text-[#111614]">
                        Keep open trades running
                      </p>
                      <p className="mt-0.5 text-[11px] text-[#5F6862]">
                        Stop copying new trades. You manage any open positions
                        yourself in MT5.
                      </p>
                    </div>
                  </button>

                  <button
                    type="button"
                    onClick={() => setCloseOpenPositions(true)}
                    className={`flex w-full items-start gap-2.5 rounded-2xl border p-3 text-left transition-all cursor-pointer ${
                      closeOpenPositions
                        ? 'border-[#C93B2B] bg-[#FDF1F1]'
                        : 'border-[#E7E1D3] bg-[#FAF7F0] hover:border-[#C93B2B]/40'
                    }`}
                  >
                    <ShieldAlert
                      className={`mt-0.5 size-4 shrink-0 ${
                        closeOpenPositions
                          ? 'text-[#C93B2B]'
                          : 'text-[#B5B0A3]'
                      }`}
                    />
                    <div>
                      <p className="font-bold text-[#111614]">
                        Close all open copied trades now
                      </p>
                      <p className="mt-0.5 text-[11px] text-[#5F6862]">
                        Market-close open positions from {traderName} right away
                        on your MT5.
                      </p>
                    </div>
                  </button>
                </div>
              </div>

              {errorMsg && (
                <div className="rounded-2xl border border-[#F5C6C2] bg-[#FDF1F1] p-3 font-semibold text-[#C93B2B]">
                  {errorMsg}
                </div>
              )}

              {/* Footer Actions */}
              <div className="flex flex-col-reverse gap-2.5 pt-1 sm:flex-row">
                <button
                  type="button"
                  disabled={isSubmitting}
                  onClick={onClose}
                  className="h-11 w-full rounded-full border border-[#DDD7C8] bg-white px-5 text-xs font-extrabold text-[#111614] transition-colors hover:bg-[#F4EFE4] disabled:opacity-50 sm:flex-1 cursor-pointer"
                >
                  Keep copying
                </button>
                <motion.button
                  type="button"
                  whileTap={!isSubmitting ? { scale: 0.98 } : undefined}
                  disabled={isSubmitting}
                  onClick={() => void handleConfirm()}
                  className="h-11 w-full rounded-full bg-[#C93B2B] px-5 text-xs font-extrabold text-white shadow-xs transition-colors hover:bg-[#A82D20] disabled:cursor-not-allowed disabled:bg-[#E0A7A0] sm:flex-1 cursor-pointer"
                >
                  {isSubmitting ? 'Stopping...' : 'Yes, stop copying'}
                </motion.button>
              </div>
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>,
    document.body
  );
}
