'use client';

import React, { useEffect, useState, useSyncExternalStore } from 'react';
import { createPortal } from 'react-dom';
import Link from 'next/link';
import { AnimatePresence, motion } from 'framer-motion';
import { AlertCircle, ArrowRight, Bot, Check, Wallet, X } from 'lucide-react';
import { useBuySyncAgent } from '@/lib/queries';
import { useTrading } from '@/context/TradingContext';
import { SyncAgentItem } from '@/types';

const emptySubscribe = () => () => {};
const getClientSnapshot = () => true;
const getServerSnapshot = () => false;

interface BuySyncAgentModalProps {
  isOpen: boolean;
  onClose: () => void;
  agentPrice: number;
  renewTarget?: SyncAgentItem | null;
  onPurchased?: () => void;
}

export function BuySyncAgentModal({
  isOpen,
  onClose,
  agentPrice,
  renewTarget,
  onPurchased,
}: BuySyncAgentModalProps) {
  const mounted = useSyncExternalStore(
    emptySubscribe,
    getClientSnapshot,
    getServerSnapshot
  );
  const { walletBalance, refreshData } = useTrading();
  const buyMutation = useBuySyncAgent();
  const [errorMsg, setErrorMsg] = useState('');

  const isRenew = Boolean(renewTarget);
  const safeBalance = Number.isFinite(walletBalance) ? walletBalance : 0;
  const canAfford = safeBalance >= agentPrice;
  const shortfall = Math.max(0, agentPrice - safeBalance);

  useEffect(() => {
    if (!isOpen) return;

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !buyMutation.isPending) {
        setErrorMsg('');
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
  }, [isOpen, onClose, buyMutation.isPending]);

  const handleClose = () => {
    if (buyMutation.isPending) return;
    setErrorMsg('');
    onClose();
  };

  const handleConfirm = async () => {
    setErrorMsg('');
    try {
      await buyMutation.mutateAsync(
        renewTarget
          ? { action: 'RENEW', agentId: renewTarget.id }
          : { action: 'BUY' }
      );
      await refreshData();
      onClose();
      onPurchased?.();
    } catch (err: unknown) {
      setErrorMsg(
        err instanceof Error
          ? err.message
          : 'Unable to complete Sync Agent purchase.'
      );
    }
  };

  if (!mounted) return null;

  return createPortal(
    <AnimatePresence>
      {isOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="buy-agent-modal-title"
          className="fixed inset-0 z-50 flex items-end justify-center p-3 sm:items-center sm:p-6"
        >
          {/* Backdrop */}
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2 }}
            onClick={handleClose}
            className="fixed inset-0 bg-[#111614]/55 backdrop-blur-xs"
          />

          {/* Dialog Card */}
          <motion.div
            initial={{ opacity: 0, y: 20, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 12, scale: 0.96 }}
            transition={{ duration: 0.24, ease: [0.22, 1, 0.36, 1] }}
            className="relative z-10 w-full max-w-md overflow-hidden rounded-[28px] border border-[#E7E1D3] bg-[#FAF7F0] text-[#111614] shadow-2xl max-h-[92dvh] flex flex-col"
          >
            {/* Forest-Green Top Hero Section */}
            <div className="relative overflow-hidden bg-[#0B5B37] px-6 pb-6 pt-6 text-white shrink-0">
              {/* Soft Ambient Accents */}
              <div
                aria-hidden="true"
                className="pointer-events-none absolute -right-10 -top-10 size-36 rounded-full bg-white/8"
              />
              <div
                aria-hidden="true"
                className="pointer-events-none absolute -bottom-12 -left-10 size-32 rounded-full bg-[#F7C948]/15"
              />

              {/* Close Button */}
              <button
                type="button"
                onClick={handleClose}
                aria-label="Close modal"
                className="absolute right-4 top-4 flex size-8 items-center justify-center rounded-full bg-white/15 text-white transition-colors hover:bg-white/25 cursor-pointer"
              >
                <X className="size-4" />
              </button>

              {/* Pill Badge */}
              <div className="relative inline-flex items-center gap-1.5 rounded-full bg-[#F7C948] px-3 py-1 text-[11px] font-extrabold text-[#111614]">
                <Bot className="size-3.5" />
                <span>{isRenew ? '30-day renewal' : 'Sync Agent'}</span>
              </div>

              <h3
                id="buy-agent-modal-title"
                className="relative mt-3 font-display text-2xl font-extrabold tracking-tight text-white"
              >
                {isRenew ? `Renew ${renewTarget?.label}` : 'Get a Sync Agent'}
              </h3>
              <p className="relative mt-1 text-xs leading-relaxed text-white/80">
                {isRenew
                  ? 'Keep your agent running 24/7 for another 30 days.'
                  : 'One agent watches one leader and opens the same trades on your MT5 24/7.'}
              </p>

              {/* Price Strip */}
              <div className="relative mt-4 flex items-baseline justify-between gap-2 rounded-2xl bg-[#08462A] px-4 py-3">
                <div className="flex items-baseline gap-1.5">
                  <span className="font-display font-mono-nums text-3xl font-extrabold text-white">
                    ${agentPrice.toFixed(2)}
                  </span>
                  <span className="text-xs font-semibold text-white/75">/ 30 days</span>
                </div>
                <span className="rounded-full bg-white/12 px-2.5 py-1 text-[10.5px] font-bold text-[#F7C948]">
                  Instant setup
                </span>
              </div>
            </div>

            {/* Warm Cream Body */}
            <div className="space-y-4 overflow-y-auto p-6">
              {/* Included Features */}
              <div className="space-y-2.5 rounded-2xl border border-[#E7E1D3] bg-white p-4">
                {[
                  'Runs 24/7 — even when your phone is off',
                  'Pause or switch leaders anytime',
                  'Your own lot size and equity stop floor',
                ].map((perk) => (
                  <div
                    key={perk}
                    className="flex items-center gap-2.5 text-xs font-semibold text-[#111614]"
                  >
                    <span className="flex size-5 shrink-0 items-center justify-center rounded-full bg-[#E5F4EC] text-[#0B5B37]">
                      <Check className="size-3" strokeWidth={3} />
                    </span>
                    <span>{perk}</span>
                  </div>
                ))}
              </div>

              {/* Wallet Balance Strip */}
              <div
                className={`rounded-2xl border p-4 ${
                  canAfford
                    ? 'border-[#D8E9DF] bg-[#F1F8F4]'
                    : 'border-[#F3D56A] bg-[#FEF9E3]'
                }`}
              >
                <div className="flex items-center justify-between gap-3">
                  <div className="flex items-center gap-2 text-xs font-bold text-[#111614]">
                    <Wallet
                      className={`size-4 ${
                        canAfford ? 'text-[#0B5B37]' : 'text-[#9A6B16]'
                      }`}
                    />
                    <span>Wallet balance</span>
                  </div>
                  <span
                    className={`font-mono-nums text-sm font-extrabold ${
                      canAfford ? 'text-[#0B5B37]' : 'text-[#9A6B16]'
                    }`}
                  >
                    ${safeBalance.toFixed(2)}
                  </span>
                </div>

                {!canAfford && (
                  <p className="mt-1.5 text-[11px] font-medium text-[#6F5C16]">
                    Add at least{' '}
                    <strong className="font-mono-nums">
                      ${shortfall.toFixed(2)}
                    </strong>{' '}
                    to your wallet to activate this agent.
                  </p>
                )}
              </div>

              {/* Error Banner */}
              {errorMsg && (
                <div className="flex items-center gap-2 rounded-2xl border border-[#F5C6C2] bg-[#FDF1F1] p-3 text-xs font-semibold text-[#C93B2B]">
                  <AlertCircle className="size-4 shrink-0" />
                  <span>{errorMsg}</span>
                </div>
              )}

              {/* Actions */}
              <div className="space-y-2 pt-1">
                {canAfford ? (
                  <motion.button
                    type="button"
                    whileTap={{ scale: 0.98 }}
                    disabled={buyMutation.isPending}
                    onClick={handleConfirm}
                    className="flex h-12 w-full items-center justify-center gap-2 rounded-full bg-[#0B5B37] px-6 text-sm font-extrabold text-white shadow-xs transition-colors hover:bg-[#09472B] disabled:opacity-60 cursor-pointer"
                  >
                    <span>
                      {buyMutation.isPending
                        ? 'Activating agent...'
                        : isRenew
                          ? `Renew agent · $${agentPrice.toFixed(2)}`
                          : `Get agent · $${agentPrice.toFixed(2)}`}
                    </span>
                    {!buyMutation.isPending && <ArrowRight className="size-4" />}
                  </motion.button>
                ) : (
                  <Link
                    href="/wallet"
                    onClick={handleClose}
                    className="flex h-12 w-full items-center justify-center gap-2 rounded-full bg-[#F7C948] px-6 text-sm font-extrabold text-[#111614] shadow-xs transition-colors hover:bg-[#EFC03B]"
                  >
                    <Wallet className="size-4" />
                    <span>Fund wallet first</span>
                  </Link>
                )}

                <button
                  type="button"
                  disabled={buyMutation.isPending}
                  onClick={handleClose}
                  className="h-10 w-full rounded-full text-xs font-bold text-[#6B726D] transition-colors hover:bg-[#EFEAE0] hover:text-[#111614] cursor-pointer"
                >
                  Not now
                </button>
              </div>
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>,
    document.body
  );
}
