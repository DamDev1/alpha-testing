'use client';

import React, { useEffect, useState, useSyncExternalStore } from 'react';
import { createPortal } from 'react-dom';
import { AnimatePresence, motion } from 'framer-motion';
import {
  AlertCircle,
  CheckCircle2,
  Eye,
  EyeOff,
  KeyRound,
  Loader2,
  Lock,
  Server,
  ShieldCheck,
  Tag,
  UserCheck,
  X,
} from 'lucide-react';

const emptySubscribe = () => () => {};
const getClientSnapshot = () => true;
const getServerSnapshot = () => false;

const POPULAR_SERVERS = [
  'Exness-Real14',
  'Exness-MT5Trial9',
  'ICMarkets-Live02',
  'FTMO-Server01',
  'Deriv-Server',
] as const;

interface ConnectMt5ModalProps {
  isOpen: boolean;
  onClose: () => void;
  nextAccountNumber: number;
  maxAllowed: number;
  accountName: string;
  onAccountNameChange: (value: string) => void;
  server: string;
  onServerChange: (value: string) => void;
  login: string;
  onLoginChange: (value: string) => void;
  password: string;
  onPasswordChange: (value: string) => void;
  submitting: boolean;
  error: string;
  success: string;
  onSubmit: (e: React.FormEvent) => void;
}

export function ConnectMt5Modal({
  isOpen,
  onClose,
  nextAccountNumber,
  maxAllowed,
  accountName,
  onAccountNameChange,
  server,
  onServerChange,
  login,
  onLoginChange,
  password,
  onPasswordChange,
  submitting,
  error,
  success,
  onSubmit,
}: ConnectMt5ModalProps) {
  const mounted = useSyncExternalStore(
    emptySubscribe,
    getClientSnapshot,
    getServerSnapshot
  );

  const [showPassword, setShowPassword] = useState(false);

  const safeMax = Math.max(1, maxAllowed);
  const canSubmit =
    !submitting &&
    server.trim().length > 0 &&
    login.trim().length > 0 &&
    password.trim().length > 0;

  useEffect(() => {
    if (!isOpen) return;

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !submitting) {
        setShowPassword(false);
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
  }, [isOpen, submitting, onClose]);

  const handleClose = () => {
    if (submitting) return;
    setShowPassword(false);
    onClose();
  };

  if (!mounted) return null;

  return createPortal(
    <AnimatePresence>
      {isOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="connect-mt5-modal-title"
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
            className="relative z-10 flex max-h-[92dvh] w-full max-w-lg flex-col overflow-hidden rounded-[28px] border border-[#E7E1D3] bg-[#FAF7F0] text-[#111614] shadow-2xl"
          >
            {/* Forest-Green Hero Header */}
            <div className="relative shrink-0 overflow-hidden bg-[#0B5B37] px-6 pb-5 pt-6 text-white">
              {/* Ambient Accents */}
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
                disabled={submitting}
                aria-label="Close modal"
                className="absolute right-4 top-4 flex size-8 items-center justify-center rounded-full bg-white/15 text-white transition-colors hover:bg-white/25 disabled:opacity-50 cursor-pointer"
              >
                <X className="size-4" />
              </button>

              {/* Pill Badge */}
              <div className="relative inline-flex items-center gap-1.5 rounded-full bg-[#F7C948] px-3 py-1 text-[11px] font-extrabold text-[#111614]">
                <Server className="size-3.5" />
                <span className="font-mono-nums">
                  MT5 Account {nextAccountNumber} of {safeMax}
                </span>
              </div>

              <h3
                id="connect-mt5-modal-title"
                className="relative mt-3 font-display text-2xl font-extrabold tracking-tight text-white"
              >
                Connect MT5 account
              </h3>
              <p className="relative mt-1 text-xs leading-relaxed text-white/80">
                We verify your login directly with your broker, then store it encrypted so your agent can mirror trades.
              </p>

              {/* Trust / Steps Strip */}
              <div className="relative mt-4 grid grid-cols-3 gap-2 rounded-2xl bg-[#08462A] px-3.5 py-2.5 text-[11px] font-semibold text-white/90">
                <div className="flex items-center gap-1.5">
                  <UserCheck className="size-3.5 shrink-0 text-[#F7C948]" />
                  <span className="truncate">Live check</span>
                </div>
                <div className="flex items-center gap-1.5">
                  <Lock className="size-3.5 shrink-0 text-[#F7C948]" />
                  <span className="truncate">AES-256 lock</span>
                </div>
                <div className="flex items-center gap-1.5">
                  <ShieldCheck className="size-3.5 shrink-0 text-[#F7C948]" />
                  <span className="truncate">Your broker</span>
                </div>
              </div>
            </div>

            {/* Scrollable Form Body */}
            <form
              id="connect-mt5-form"
              onSubmit={onSubmit}
              className="flex min-h-0 flex-1 flex-col"
            >
              <div className="flex-1 space-y-4 overflow-y-auto px-6 py-5 text-xs">
                {/* Error Banner */}
                {error && (
                  <motion.div
                    initial={{ opacity: 0, y: -4 }}
                    animate={{ opacity: 1, y: 0 }}
                    className="flex items-start gap-2.5 rounded-2xl border border-[#F5C6C2] bg-[#FDF1F1] p-3.5 text-xs font-semibold text-[#C93B2B]"
                  >
                    <AlertCircle className="mt-0.5 size-4 shrink-0" />
                    <span className="leading-relaxed">{error}</span>
                  </motion.div>
                )}

                {/* Success Banner */}
                {success && (
                  <motion.div
                    initial={{ opacity: 0, y: -4 }}
                    animate={{ opacity: 1, y: 0 }}
                    className="flex items-start gap-2.5 rounded-2xl border border-[#BFE3CE] bg-[#E5F4EC] p-3.5 text-xs font-semibold text-[#0B5B37]"
                  >
                    <CheckCircle2 className="mt-0.5 size-4 shrink-0" />
                    <span className="leading-relaxed">{success}</span>
                  </motion.div>
                )}

                {/* MT5 Broker Server + Quick Chips */}
                <div>
                  <label
                    htmlFor="connect-mt5-server"
                    className="mb-1.5 flex items-center justify-between font-bold text-[#111614]"
                  >
                    <span>MT5 broker server</span>
                    <span className="text-[11px] font-medium text-[#7A827D]">
                      Required
                    </span>
                  </label>
                  <div className="relative">
                    <Server className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-[#7A827D]" />
                    <input
                      id="connect-mt5-server"
                      type="text"
                      required
                      disabled={submitting}
                      value={server}
                      onChange={(e) => onServerChange(e.target.value)}
                      placeholder="e.g. Exness-Real14 or ICMarkets-Live02"
                      className="h-11 w-full rounded-2xl border border-[#DDD7C8] bg-white pl-10 pr-4 text-sm text-[#111614] placeholder:text-[#8A928C] transition-colors focus:border-[#0B5B37] focus:outline-none disabled:opacity-60 sm:text-xs"
                    />
                  </div>

                  {/* Quick Server Suggestions */}
                  <div className="mt-2 flex flex-wrap gap-1.5">
                    {POPULAR_SERVERS.map((preset) => {
                      const isSelected =
                        server.trim().toLowerCase() === preset.toLowerCase();
                      return (
                        <button
                          key={preset}
                          type="button"
                          disabled={submitting}
                          onClick={() => onServerChange(preset)}
                          className={`rounded-full px-2.5 py-1 text-[11px] font-semibold transition-colors cursor-pointer disabled:opacity-50 ${
                            isSelected
                              ? 'bg-[#0B5B37] text-white'
                              : 'border border-[#E7E1D3] bg-white text-[#5F6862] hover:border-[#0B5B37]/40 hover:text-[#111614]'
                          }`}
                        >
                          {preset}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Login ID & Trading Password */}
                <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
                  <div>
                    <label
                      htmlFor="connect-mt5-login"
                      className="mb-1.5 block font-bold text-[#111614]"
                    >
                      Account login ID
                    </label>
                    <input
                      id="connect-mt5-login"
                      type="text"
                      inputMode="numeric"
                      autoComplete="username"
                      required
                      disabled={submitting}
                      value={login}
                      onChange={(e) => onLoginChange(e.target.value)}
                      placeholder="e.g. 477987786"
                      className="h-11 w-full rounded-2xl border border-[#DDD7C8] bg-white px-4 font-mono-nums text-sm text-[#111614] placeholder:text-[#8A928C] transition-colors focus:border-[#0B5B37] focus:outline-none disabled:opacity-60 sm:text-xs"
                    />
                  </div>

                  <div>
                    <label
                      htmlFor="connect-mt5-password"
                      className="mb-1.5 block font-bold text-[#111614]"
                    >
                      Trading password
                    </label>
                    <div className="relative">
                      <KeyRound className="pointer-events-none absolute left-3.5 top-1/2 size-3.5 -translate-y-1/2 text-[#7A827D]" />
                      <input
                        id="connect-mt5-password"
                        type={showPassword ? 'text' : 'password'}
                        autoComplete="new-password"
                        required
                        disabled={submitting}
                        value={password}
                        onChange={(e) => onPasswordChange(e.target.value)}
                        placeholder="••••••••••••"
                        className="h-11 w-full rounded-2xl border border-[#DDD7C8] bg-white pl-9 pr-10 text-sm text-[#111614] placeholder:text-[#8A928C] transition-colors focus:border-[#0B5B37] focus:outline-none disabled:opacity-60 sm:text-xs"
                      />
                      <button
                        type="button"
                        tabIndex={-1}
                        onClick={() => setShowPassword((prev) => !prev)}
                        aria-label={showPassword ? 'Hide password' : 'Show password'}
                        className="absolute right-2.5 top-1/2 flex size-7 -translate-y-1/2 items-center justify-center rounded-full text-[#7A827D] transition-colors hover:bg-[#FAF7F0] hover:text-[#111614] cursor-pointer"
                      >
                        {showPassword ? (
                          <EyeOff className="size-3.5" />
                        ) : (
                          <Eye className="size-3.5" />
                        )}
                      </button>
                    </div>
                  </div>
                </div>

                {/* Account Nickname (Optional) */}
                <div>
                  <label
                    htmlFor="connect-mt5-name"
                    className="mb-1.5 flex items-center justify-between font-bold text-[#111614]"
                  >
                    <span>Account nickname</span>
                    <span className="text-[11px] font-medium text-[#7A827D]">
                      Optional
                    </span>
                  </label>
                  <div className="relative">
                    <Tag className="pointer-events-none absolute left-3.5 top-1/2 size-3.5 -translate-y-1/2 text-[#7A827D]" />
                    <input
                      id="connect-mt5-name"
                      type="text"
                      disabled={submitting}
                      value={accountName}
                      onChange={(e) => onAccountNameChange(e.target.value)}
                      placeholder="e.g. Main Exness Account"
                      className="h-11 w-full rounded-2xl border border-[#DDD7C8] bg-white pl-9 pr-4 text-sm text-[#111614] placeholder:text-[#8A928C] transition-colors focus:border-[#0B5B37] focus:outline-none disabled:opacity-60 sm:text-xs"
                    />
                  </div>
                </div>

                {/* Security & Password Note Card */}
                <div className="rounded-2xl border border-[#E7E1D3] bg-white p-3.5">
                  <div className="flex items-start gap-2.5">
                    <div className="flex size-8 shrink-0 items-center justify-center rounded-xl bg-[#E5F4EC] text-[#0B5B37]">
                      <ShieldCheck className="size-4" />
                    </div>
                    <div className="space-y-1 text-[11.5px] leading-relaxed text-[#5F6862]">
                      <p className="font-bold text-[#111614]">
                        Use your MT5 trading password — not the investor password
                      </p>
                      <p>
                        Your password is encrypted with AES-256-GCM and used only to open and close mirrored trades. Your funds always stay with your broker, and you can disconnect anytime.
                      </p>
                    </div>
                  </div>
                </div>
              </div>

              {/* Sticky Footer Actions */}
              <div className="flex shrink-0 flex-col-reverse gap-2.5 border-t border-[#E7E1D3] bg-[#FAF7F0] px-6 py-4 sm:flex-row sm:items-center sm:justify-between">
                <button
                  type="button"
                  disabled={submitting}
                  onClick={handleClose}
                  className="h-11 w-full rounded-full border border-[#DDD7C8] bg-white px-5 text-xs font-bold text-[#111614] transition-colors hover:bg-[#F4EFE4] disabled:opacity-50 sm:w-auto cursor-pointer"
                >
                  Cancel
                </button>
                <motion.button
                  type="submit"
                  whileTap={canSubmit ? { scale: 0.98 } : undefined}
                  disabled={!canSubmit}
                  className="inline-flex h-11 w-full items-center justify-center gap-2 rounded-full bg-[#0B5B37] px-6 text-xs font-extrabold text-white shadow-xs transition-colors hover:bg-[#09472B] disabled:opacity-55 sm:w-auto cursor-pointer"
                >
                  {submitting ? (
                    <>
                      <Loader2 className="size-4 animate-spin" />
                      <span>Verifying with broker...</span>
                    </>
                  ) : (
                    <span>Verify &amp; connect MT5</span>
                  )}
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
