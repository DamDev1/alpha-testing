'use client';

import React, { useEffect, useSyncExternalStore } from 'react';
import { createPortal } from 'react-dom';
import { AnimatePresence, motion } from 'framer-motion';
import {
  AlertCircle,
  Building2,
  CreditCard,
  Globe,
  ShieldCheck,
  Wallet,
  X,
} from 'lucide-react';

const emptySubscribe = () => () => {};
const getClientSnapshot = () => true;
const getServerSnapshot = () => false;

interface FundWalletModalProps {
  isOpen: boolean;
  onClose: () => void;
  walletBalance: number;
  fundAmount: number;
  onFundAmountChange: (amount: number) => void;
  fundCurrency: 'USD' | 'NGN';
  onFundCurrencyChange: (currency: 'USD' | 'NGN') => void;
  usdToNgnRate: number;
  funding: boolean;
  fundError: string;
  onSubmit: (e?: React.FormEvent) => void;
}

const PRESETS = [10, 20, 50, 100];

export function FundWalletModal({
  isOpen,
  onClose,
  walletBalance,
  fundAmount,
  onFundAmountChange,
  fundCurrency,
  onFundCurrencyChange,
  usdToNgnRate,
  funding,
  fundError,
  onSubmit,
}: FundWalletModalProps) {
  const mounted = useSyncExternalStore(
    emptySubscribe,
    getClientSnapshot,
    getServerSnapshot
  );

  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !funding) onClose();
    };
    const originalOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      document.body.style.overflow = originalOverflow;
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [isOpen, funding, onClose]);

  if (!mounted) return null;

  return createPortal(
    <AnimatePresence>
      {isOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="fund-wallet-title"
          className="fixed inset-0 z-50 flex items-end justify-center p-3 sm:items-center sm:p-6"
        >
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2 }}
            onClick={() => !funding && onClose()}
            className="fixed inset-0 bg-[#111614]/55 backdrop-blur-xs"
          />

          <motion.div
            initial={{ opacity: 0, y: 20, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 12, scale: 0.96 }}
            transition={{ duration: 0.24, ease: [0.22, 1, 0.36, 1] }}
            className="relative z-10 flex max-h-[92dvh] w-full max-w-md flex-col overflow-hidden rounded-[28px] border border-[#E7E1D3] bg-[#FAF7F0] text-[#111614] shadow-2xl"
          >
            {/* Forest-Green Hero Header */}
            <div className="relative shrink-0 overflow-hidden bg-[#0B5B37] px-6 pb-5 pt-6 text-white">
              <div
                aria-hidden="true"
                className="pointer-events-none absolute -right-10 -top-10 size-32 rounded-full bg-white/8"
              />
              <button
                type="button"
                onClick={() => !funding && onClose()}
                aria-label="Close modal"
                className="absolute right-4 top-4 flex size-8 items-center justify-center rounded-full bg-white/15 text-white transition-colors hover:bg-white/25 cursor-pointer"
              >
                <X className="size-4" />
              </button>

              <div className="inline-flex items-center gap-1.5 rounded-full bg-[#F7C948] px-3 py-1 text-[11px] font-extrabold text-[#111614]">
                <Wallet className="size-3.5" />
                <span>Add money</span>
              </div>

              <h3
                id="fund-wallet-title"
                className="mt-3 font-display text-2xl font-extrabold tracking-tight text-white"
              >
                Top up your wallet
              </h3>
              <p className="mt-1 text-xs text-white/80">
                Current balance:{' '}
                <strong className="font-mono-nums font-extrabold text-white">
                  ${walletBalance.toFixed(2)}
                </strong>
              </p>
            </div>

            {/* Body Form */}
            <form onSubmit={onSubmit} className="space-y-4 overflow-y-auto p-6 text-xs">
              {fundError && (
                <div className="flex items-center gap-2 rounded-2xl border border-[#F5C6C2] bg-[#FDF1F1] p-3 font-semibold text-[#C93B2B]">
                  <AlertCircle className="size-4 shrink-0" />
                  <span>{fundError}</span>
                </div>
              )}

              {/* Payment Method */}
              <div className="space-y-2">
                <label className="block text-[11px] font-bold text-[#5F6862]">
                  Pay with
                </label>
                <div className="grid grid-cols-2 gap-2.5">
                  <button
                    type="button"
                    onClick={() => onFundCurrencyChange('USD')}
                    className={`rounded-2xl border p-3 text-left transition-all cursor-pointer ${
                      fundCurrency === 'USD'
                        ? 'border-[#0B5B37] bg-[#EBF5EF] shadow-xs'
                        : 'border-[#E7E1D3] bg-white hover:border-[#0B5B37]/40'
                    }`}
                  >
                    <div className="flex items-center gap-1.5 text-xs font-extrabold text-[#111614]">
                      <Globe
                        className={`size-4 shrink-0 ${
                          fundCurrency === 'USD' ? 'text-[#0B5B37]' : 'text-[#6B726D]'
                        }`}
                      />
                      <span>USD (Card)</span>
                    </div>
                    <p className="mt-1 text-[10.5px] text-[#6B726D]">
                      Cards, Apple &amp; Google Pay
                    </p>
                  </button>

                  <button
                    type="button"
                    onClick={() => onFundCurrencyChange('NGN')}
                    className={`rounded-2xl border p-3 text-left transition-all cursor-pointer ${
                      fundCurrency === 'NGN'
                        ? 'border-[#0B5B37] bg-[#EBF5EF] shadow-xs'
                        : 'border-[#E7E1D3] bg-white hover:border-[#0B5B37]/40'
                    }`}
                  >
                    <div className="flex items-center gap-1.5 text-xs font-extrabold text-[#111614]">
                      <Building2
                        className={`size-4 shrink-0 ${
                          fundCurrency === 'NGN' ? 'text-[#0B5B37]' : 'text-[#6B726D]'
                        }`}
                      />
                      <span>NGN (Nigeria)</span>
                    </div>
                    <p className="mt-1 text-[10.5px] text-[#6B726D]">
                      Bank transfer, USSD, Card
                    </p>
                  </button>
                </div>
              </div>

              {/* Quick Presets */}
              <div className="space-y-2">
                <label className="block text-[11px] font-bold text-[#5F6862]">
                  Quick amounts (USD)
                </label>
                <div className="grid grid-cols-4 gap-2 font-mono-nums">
                  {PRESETS.map((preset) => {
                    const active = fundAmount === preset;
                    return (
                      <button
                        key={preset}
                        type="button"
                        onClick={() => onFundAmountChange(preset)}
                        className={`h-10 rounded-full border text-xs font-extrabold transition-all cursor-pointer ${
                          active
                            ? 'border-[#0B5B37] bg-[#0B5B37] text-white'
                            : 'border-[#DDD7C8] bg-white text-[#111614] hover:border-[#0B5B37]/45'
                        }`}
                      >
                        +${preset}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Custom Amount Input */}
              <div className="space-y-1.5">
                <label className="block text-[11px] font-bold text-[#5F6862]">
                  Amount ($ USD)
                </label>
                <div className="relative">
                  <span className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 font-mono-nums text-sm font-extrabold text-[#6B726D]">
                    $
                  </span>
                  <input
                    type="number"
                    min="5"
                    step="1"
                    required
                    value={fundAmount || ''}
                    onChange={(e) =>
                      onFundAmountChange(Math.max(0, Number(e.target.value)))
                    }
                    placeholder="20"
                    className="h-12 w-full rounded-2xl border border-[#DDD7C8] bg-white pl-8 pr-4 font-mono-nums text-base font-extrabold text-[#111614] focus:border-[#0B5B37] focus:outline-none"
                  />
                </div>
              </div>

              {/* Summary Box */}
              <div className="space-y-2 rounded-2xl border border-[#E7E1D3] bg-white p-4">
                {fundCurrency === 'NGN' ? (
                  <>
                    <div className="flex items-center justify-between text-xs text-[#6B726D]">
                      <span>Exchange rate</span>
                      <span className="font-mono-nums font-bold text-[#111614]">
                        $1 = ₦{usdToNgnRate.toLocaleString()}
                      </span>
                    </div>
                    <div className="flex items-center justify-between text-xs text-[#6B726D]">
                      <span>You pay</span>
                      <span className="font-mono-nums font-bold text-[#111614]">
                        ₦{((fundAmount || 0) * usdToNgnRate).toLocaleString()} NGN
                      </span>
                    </div>
                  </>
                ) : (
                  <div className="flex items-center justify-between text-xs text-[#6B726D]">
                    <span>Charged via Flutterwave</span>
                    <span className="font-mono-nums font-bold text-[#111614]">
                      ${(fundAmount || 0).toFixed(2)} USD
                    </span>
                  </div>
                )}

                <div className="flex items-center justify-between border-t border-[#F1ECE1] pt-2">
                  <span className="font-extrabold text-[#111614]">Added to wallet</span>
                  <span className="font-mono-nums text-base font-extrabold text-[#0B5B37]">
                    +${(fundAmount || 0).toFixed(2)}
                  </span>
                </div>
              </div>

              <div className="flex items-center justify-center gap-1.5 text-[11px] text-[#7A827D]">
                <ShieldCheck className="size-3.5 text-[#0B5B37]" />
                <span>Encrypted checkout powered by Flutterwave</span>
              </div>

              {/* Actions */}
              <div className="space-y-2 pt-1">
                <motion.button
                  type="submit"
                  whileTap={{ scale: 0.98 }}
                  disabled={funding || !fundAmount || fundAmount < 5}
                  className="flex h-12 w-full items-center justify-center gap-2 rounded-full bg-[#F7C948] px-6 text-sm font-extrabold text-[#111614] shadow-xs transition-colors hover:bg-[#EFC03B] disabled:opacity-60 cursor-pointer"
                >
                  <CreditCard className="size-4" />
                  <span>
                    {funding
                      ? 'Opening checkout...'
                      : fundCurrency === 'NGN'
                        ? `Pay ₦${((fundAmount || 0) * usdToNgnRate).toLocaleString()}`
                        : `Add $${(fundAmount || 0).toFixed(2)}`}
                  </span>
                </motion.button>

                <button
                  type="button"
                  disabled={funding}
                  onClick={onClose}
                  className="h-10 w-full rounded-full text-xs font-bold text-[#6B726D] transition-colors hover:bg-[#EFEAE0] hover:text-[#111614] cursor-pointer"
                >
                  Cancel
                </button>
              </div>
            </form>
          </motion.div>
        </div>
      )}
    </AnimatePresence>,
    document.body
  );
}
