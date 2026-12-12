'use client';

import React, { useEffect, useSyncExternalStore } from 'react';
import { createPortal } from 'react-dom';
import { AnimatePresence, motion } from 'framer-motion';
import { CheckCircle2, Percent, Sliders, X } from 'lucide-react';
import { LotSizingMode, Subscription } from '@/types';

const emptySubscribe = () => () => {};
const getClientSnapshot = () => true;
const getServerSnapshot = () => false;

interface RiskControlsModalProps {
  subscription: Subscription | null;
  onClose: () => void;
  editMode: LotSizingMode;
  onEditModeChange: (mode: LotSizingMode) => void;
  editMultiplier: number;
  onEditMultiplierChange: (val: number) => void;
  editFixedLot: number;
  onEditFixedLotChange: (val: number) => void;
  editEquityStop: number;
  onEditEquityStopChange: (val: number) => void;
  editMaxTrades: number;
  onEditMaxTradesChange: (val: number) => void;
  saveSuccess: boolean;
  onSave: () => void;
}

export function RiskControlsModal({
  subscription,
  onClose,
  editMode,
  onEditModeChange,
  editMultiplier,
  onEditMultiplierChange,
  editFixedLot,
  onEditFixedLotChange,
  editEquityStop,
  onEditEquityStopChange,
  editMaxTrades,
  onEditMaxTradesChange,
  saveSuccess,
  onSave,
}: RiskControlsModalProps) {
  const mounted = useSyncExternalStore(
    emptySubscribe,
    getClientSnapshot,
    getServerSnapshot
  );

  useEffect(() => {
    if (!subscription) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    const originalOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      document.body.style.overflow = originalOverflow;
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [subscription, onClose]);

  if (!mounted) return null;

  return createPortal(
    <AnimatePresence>
      {subscription && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="risk-controls-title"
          className="fixed inset-0 z-50 flex items-end justify-center p-3 sm:items-center sm:p-6"
        >
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2 }}
            onClick={onClose}
            className="fixed inset-0 bg-[#111614]/55 backdrop-blur-xs"
          />

          <motion.div
            initial={{ opacity: 0, y: 20, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 12, scale: 0.96 }}
            transition={{ duration: 0.24, ease: [0.22, 1, 0.36, 1] }}
            className="relative z-10 flex max-h-[92dvh] w-full max-w-md flex-col overflow-hidden rounded-[28px] border border-[#E7E1D3] bg-[#FAF7F0] text-[#111614] shadow-2xl"
          >
            {/* Header */}
            <div className="flex items-start justify-between gap-3 border-b border-[#EAE4D7] bg-white px-6 py-5 shrink-0">
              <div>
                <h3
                  id="risk-controls-title"
                  className="font-display text-lg font-extrabold text-[#111614]"
                >
                  Copy risk settings
                </h3>
                <p className="mt-0.5 text-xs text-[#6B726D]">
                  Copying {subscription.traderName}
                </p>
              </div>
              <button
                type="button"
                onClick={onClose}
                aria-label="Close modal"
                className="flex size-8 items-center justify-center rounded-full bg-[#FAF7F0] text-[#5F6862] hover:bg-[#EFEAE0] hover:text-[#111614] cursor-pointer"
              >
                <X className="size-4" />
              </button>
            </div>

            {/* Body */}
            <div className="space-y-4 overflow-y-auto p-6 text-xs">
              <div className="space-y-2">
                <label className="block text-[11px] font-bold text-[#5F6862]">
                  Lot sizing mode
                </label>
                <div className="grid grid-cols-2 gap-2.5">
                  <button
                    type="button"
                    onClick={() => onEditModeChange('PROPORTIONAL')}
                    className={`rounded-2xl border p-3 text-left transition-all cursor-pointer ${
                      editMode === 'PROPORTIONAL'
                        ? 'border-[#0B5B37] bg-[#EBF5EF]'
                        : 'border-[#E7E1D3] bg-white hover:border-[#0B5B37]/40'
                    }`}
                  >
                    <div className="flex items-center gap-1.5 font-extrabold text-[#0B5B37]">
                      <Percent className="size-3.5" />
                      <span>Proportional</span>
                    </div>
                    <p className="mt-1 text-[10.5px] leading-relaxed text-[#6B726D]">
                      Scales with your MT5 balance automatically.
                    </p>
                  </button>

                  <button
                    type="button"
                    onClick={() => onEditModeChange('FIXED')}
                    className={`rounded-2xl border p-3 text-left transition-all cursor-pointer ${
                      editMode === 'FIXED'
                        ? 'border-[#0B5B37] bg-[#EBF5EF]'
                        : 'border-[#E7E1D3] bg-white hover:border-[#0B5B37]/40'
                    }`}
                  >
                    <div className="flex items-center gap-1.5 font-extrabold text-[#111614]">
                      <Sliders className="size-3.5 text-[#0B5B37]" />
                      <span>Fixed lot</span>
                    </div>
                    <p className="mt-1 text-[10.5px] leading-relaxed text-[#6B726D]">
                      Always uses the exact lot size you choose.
                    </p>
                  </button>
                </div>
              </div>

              {editMode === 'PROPORTIONAL' ? (
                <div className="rounded-2xl border border-[#E7E1D3] bg-white p-4 space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="font-bold text-[#111614]">Lot multiplier</span>
                    <span className="font-mono-nums text-sm font-extrabold text-[#0B5B37]">
                      {editMultiplier}x
                    </span>
                  </div>
                  <input
                    type="range"
                    min="0.25"
                    max="3.0"
                    step="0.25"
                    value={editMultiplier}
                    onChange={(e) => onEditMultiplierChange(parseFloat(e.target.value))}
                    className="w-full accent-[#0B5B37]"
                  />
                  <div className="flex justify-between font-mono-nums text-[10.5px] text-[#7A827D]">
                    <span>0.25x safe</span>
                    <span>1.0x match</span>
                    <span>3.0x high</span>
                  </div>
                </div>
              ) : (
                <div className="space-y-1.5">
                  <label className="block font-bold text-[#111614]">
                    Fixed lot volume
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    min="0.01"
                    max="10.0"
                    value={editFixedLot}
                    onChange={(e) =>
                      onEditFixedLotChange(parseFloat(e.target.value) || 0.01)
                    }
                    className="h-11 w-full rounded-2xl border border-[#DDD7C8] bg-white px-4 font-mono-nums text-sm font-bold text-[#111614] focus:border-[#0B5B37] focus:outline-none"
                  />
                </div>
              )}

              <div className="space-y-1.5">
                <label className="block font-bold text-[#111614]">
                  Emergency equity stop ($ USD)
                </label>
                <input
                  type="number"
                  step="50"
                  min="0"
                  value={editEquityStop}
                  onChange={(e) =>
                    onEditEquityStopChange(parseFloat(e.target.value) || 0)
                  }
                  className="h-11 w-full rounded-2xl border border-[#DDD7C8] bg-white px-4 font-mono-nums text-sm font-bold text-[#111614] focus:border-[#0B5B37] focus:outline-none"
                />
                <p className="text-[11px] text-[#7A827D]">
                  Pauses new trades if your MT5 equity drops below this amount.
                </p>
              </div>

              <div className="space-y-1.5">
                <label className="block font-bold text-[#111614]">
                  Max open trades at once
                </label>
                <input
                  type="number"
                  min="1"
                  max="20"
                  value={editMaxTrades}
                  onChange={(e) =>
                    onEditMaxTradesChange(parseInt(e.target.value, 10) || 1)
                  }
                  className="h-11 w-full rounded-2xl border border-[#DDD7C8] bg-white px-4 font-mono-nums text-sm font-bold text-[#111614] focus:border-[#0B5B37] focus:outline-none"
                />
              </div>

              <div className="flex flex-col-reverse gap-2.5 pt-2 sm:flex-row sm:justify-end">
                <button
                  type="button"
                  onClick={onClose}
                  className="h-11 w-full rounded-full border border-[#DDD7C8] bg-white px-5 text-xs font-bold text-[#111614] hover:bg-[#F4EFE4] sm:w-auto cursor-pointer"
                >
                  Cancel
                </button>
                <motion.button
                  type="button"
                  whileTap={{ scale: 0.97 }}
                  onClick={onSave}
                  className="inline-flex h-11 w-full items-center justify-center gap-1.5 rounded-full bg-[#0B5B37] px-6 text-xs font-extrabold text-white hover:bg-[#09472B] sm:w-auto cursor-pointer"
                >
                  {saveSuccess && <CheckCircle2 className="size-3.5" />}
                  <span>{saveSuccess ? 'Saved!' : 'Save settings'}</span>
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
