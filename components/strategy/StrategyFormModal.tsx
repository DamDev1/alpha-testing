'use client';

import React, { useEffect, useSyncExternalStore } from 'react';
import { createPortal } from 'react-dom';
import { AnimatePresence, motion } from 'framer-motion';
import {
  AlertCircle,
  Lock,
  Save,
  Server,
  ShieldCheck,
  X,
} from 'lucide-react';
import { TraderStrategy } from '@/types';

const emptySubscribe = () => () => {};
const getClientSnapshot = () => true;
const getServerSnapshot = () => false;

interface StrategyFormModalProps {
  isOpen: boolean;
  onClose: () => void;
  editingStrategy: TraderStrategy | null;
  strategyTitle: string;
  onStrategyTitleChange: (value: string) => void;
  description: string;
  onDescriptionChange: (value: string) => void;
  monthlyPrice: number | '';
  onMonthlyPriceChange: (value: number) => void;
  mt5Server: string;
  onMt5ServerChange: (value: string) => void;
  mt5Login: string;
  onMt5LoginChange: (value: string) => void;
  password: string;
  onPasswordChange: (value: string) => void;
  formError: string | null;
  saving: boolean;
  onSubmit: (e: React.FormEvent) => void;
}

export function StrategyFormModal({
  isOpen,
  onClose,
  editingStrategy,
  strategyTitle,
  onStrategyTitleChange,
  description,
  onDescriptionChange,
  monthlyPrice,
  onMonthlyPriceChange,
  mt5Server,
  onMt5ServerChange,
  mt5Login,
  onMt5LoginChange,
  password,
  onPasswordChange,
  formError,
  saving,
  onSubmit,
}: StrategyFormModalProps) {
  const mounted = useSyncExternalStore(
    emptySubscribe,
    getClientSnapshot,
    getServerSnapshot
  );

  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !saving) onClose();
    };
    const originalOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      document.body.style.overflow = originalOverflow;
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [isOpen, saving, onClose]);

  if (!mounted) return null;

  const isLockedMt5 = editingStrategy?.verifiedStatus === 'VERIFIED';

  return createPortal(
    <AnimatePresence>
      {isOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="strategy-modal-title"
          className="fixed inset-0 z-50 flex items-end justify-center p-3 sm:items-center sm:p-6"
        >
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => !saving && onClose()}
            className="fixed inset-0 bg-[#111614]/55 backdrop-blur-xs"
          />

          <motion.div
            initial={{ opacity: 0, y: 20, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 12, scale: 0.96 }}
            transition={{ duration: 0.24, ease: [0.22, 1, 0.36, 1] }}
            className="relative z-10 flex max-h-[92dvh] w-full max-w-2xl flex-col overflow-hidden rounded-[28px] border border-[#E7E1D3] bg-[#FAF7F0] text-[#111614] shadow-2xl"
          >
            {/* Forest-Green Hero Header */}
            <div className="relative shrink-0 bg-[#0B5B37] px-6 pb-5 pt-6 text-white">
              <button
                type="button"
                onClick={() => !saving && onClose()}
                aria-label="Close modal"
                className="absolute right-4 top-4 flex size-8 items-center justify-center rounded-full bg-white/15 text-white hover:bg-white/25 cursor-pointer"
              >
                <X className="size-4" />
              </button>

              <span className="inline-flex items-center gap-1.5 rounded-full bg-[#F7C948] px-3 py-1 text-[11px] font-extrabold text-[#111614]">
                <Lock className="size-3" />
                <span>100% read-only investor login</span>
              </span>

              <h3
                id="strategy-modal-title"
                className="mt-3 font-display text-2xl font-extrabold text-white"
              >
                {editingStrategy ? 'Edit strategy settings' : 'Connect your MT5 strategy'}
              </h3>
              <p className="mt-1 text-xs text-white/80">
                {editingStrategy
                  ? 'Update your title, bio, monthly fee, or investor credentials.'
                  : 'Link your MT5 account with your read-only investor password to start verification.'}
              </p>
            </div>

            {/* Body Form */}
            <form
              onSubmit={onSubmit}
              className="space-y-5 overflow-y-auto p-6 text-xs"
            >
              {formError && (
                <div className="flex items-start gap-2 rounded-2xl border border-[#F5C6C2] bg-[#FDF1F1] p-3.5 font-bold text-[#C93B2B]">
                  <AlertCircle className="mt-0.5 size-4 shrink-0" />
                  <span>{formError}</span>
                </div>
              )}

              {/* Strategy Info */}
              <div className="space-y-4">
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <div className="space-y-1.5">
                    <label className="block font-bold text-[#111614]">
                      Strategy title
                    </label>
                    <input
                      type="text"
                      required
                      value={strategyTitle}
                      onChange={(e) => onStrategyTitleChange(e.target.value)}
                      placeholder="e.g. Gold Swing Pro"
                      className="h-11 w-full rounded-2xl border border-[#DDD7C8] bg-white px-4 text-sm text-[#111614] placeholder:text-[#8A928C] focus:border-[#0B5B37] focus:outline-none sm:text-xs"
                    />
                  </div>

                  <div className="space-y-1.5">
                    <label className="block font-bold text-[#111614]">
                      Monthly fee ($ USD)
                    </label>
                    <input
                      type="number"
                      min="0"
                      step="5"
                      required
                      value={monthlyPrice}
                      onChange={(e) =>
                        onMonthlyPriceChange(parseFloat(e.target.value) || 0)
                      }
                      className="h-11 w-full rounded-2xl border border-[#DDD7C8] bg-white px-4 font-mono-nums text-sm font-bold text-[#111614] focus:border-[#0B5B37] focus:outline-none sm:text-xs"
                    />
                  </div>
                </div>

                <div className="space-y-1.5">
                  <label className="block font-bold text-[#111614]">
                    Public bio &amp; trading style
                  </label>
                  <textarea
                    rows={3}
                    value={description}
                    onChange={(e) => onDescriptionChange(e.target.value)}
                    placeholder="Tell copiers what pairs you trade, how often you trade, and how you manage risk..."
                    className="w-full resize-none rounded-2xl border border-[#DDD7C8] bg-white p-3.5 text-sm text-[#111614] placeholder:text-[#8A928C] focus:border-[#0B5B37] focus:outline-none sm:text-xs"
                  />
                </div>
              </div>

              {/* MT5 Investor Credentials */}
              <div className="space-y-4 border-t border-[#E7E1D3] pt-5">
                <div className="flex items-center gap-2 font-extrabold text-[#111614]">
                  <Server className="size-4 text-[#0B5B37]" />
                  <span>MT5 account (view-only investor login)</span>
                </div>

                <div className="flex items-start gap-2.5 rounded-2xl border border-[#D8E9DF] bg-[#F1F8F4] p-3.5 text-[#3C4540]">
                  <ShieldCheck className="mt-0.5 size-4 shrink-0 text-[#0B5B37]" />
                  <span className="leading-relaxed">
                    {isLockedMt5 ? (
                      'Your approved MT5 server and login are locked. Leave the investor password blank unless you are updating it.'
                    ) : (
                      <>
                        <strong>We never ask for your master trading password.</strong>{' '}
                        Enter your read-only <strong>MT5 Investor Password</strong> so Phollo can verify your trades and mirror them to copiers.
                      </>
                    )}
                  </span>
                </div>

                <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-3">
                  <div className="space-y-1.5">
                    <label className="block font-bold text-[#111614]">
                      Broker server
                    </label>
                    <input
                      type="text"
                      required
                      disabled={isLockedMt5}
                      value={mt5Server}
                      onChange={(e) => onMt5ServerChange(e.target.value)}
                      placeholder="e.g. Exness-Real14"
                      className="h-11 w-full rounded-2xl border border-[#DDD7C8] bg-white px-3.5 text-sm text-[#111614] placeholder:text-[#8A928C] focus:border-[#0B5B37] focus:outline-none disabled:cursor-not-allowed disabled:bg-[#EFEAE0] disabled:text-[#6B726D] sm:text-xs"
                    />
                  </div>

                  <div className="space-y-1.5">
                    <label className="block font-bold text-[#111614]">
                      MT5 login ID
                    </label>
                    <input
                      type="text"
                      required
                      disabled={isLockedMt5}
                      value={mt5Login}
                      onChange={(e) => onMt5LoginChange(e.target.value)}
                      placeholder="e.g. 477987858"
                      className="h-11 w-full rounded-2xl border border-[#DDD7C8] bg-white px-3.5 font-mono-nums text-sm text-[#111614] placeholder:text-[#8A928C] focus:border-[#0B5B37] focus:outline-none disabled:cursor-not-allowed disabled:bg-[#EFEAE0] disabled:text-[#6B726D] sm:text-xs"
                    />
                  </div>

                  <div className="space-y-1.5">
                    <label className="block font-bold text-[#111614]">
                      Investor password
                    </label>
                    <input
                      type="password"
                      required={!editingStrategy}
                      value={password}
                      onChange={(e) => onPasswordChange(e.target.value)}
                      placeholder={
                        editingStrategy ? 'Leave blank to keep' : 'Read-only password'
                      }
                      className="h-11 w-full rounded-2xl border border-[#DDD7C8] bg-white px-3.5 text-sm text-[#111614] placeholder:text-[#8A928C] focus:border-[#0B5B37] focus:outline-none sm:text-xs"
                    />
                  </div>
                </div>
              </div>

              {/* Footer Actions */}
              <div className="flex flex-col-reverse gap-2.5 border-t border-[#E7E1D3] pt-4 sm:flex-row sm:justify-end">
                <button
                  type="button"
                  disabled={saving}
                  onClick={onClose}
                  className="h-11 w-full rounded-full border border-[#DDD7C8] bg-white px-5 text-xs font-bold text-[#111614] hover:bg-[#F4EFE4] sm:w-auto cursor-pointer"
                >
                  Cancel
                </button>
                <motion.button
                  type="submit"
                  whileTap={{ scale: 0.98 }}
                  disabled={saving}
                  className="inline-flex h-11 w-full items-center justify-center gap-1.5 rounded-full bg-[#0B5B37] px-6 text-xs font-extrabold text-white shadow-xs transition-colors hover:bg-[#09472B] disabled:opacity-60 sm:w-auto cursor-pointer"
                >
                  <Save className="size-3.5" />
                  <span>
                    {saving
                      ? 'Saving...'
                      : editingStrategy
                        ? 'Save changes'
                        : 'Submit strategy'}
                  </span>
                </motion.button>
              </div>
            </form>
          </motion.div>
        </div>
      )}
    </AnimatePresence>,
    document.body
  );
}
