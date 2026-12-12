'use client';

import React, { useEffect, useState, useSyncExternalStore } from 'react';
import { createPortal } from 'react-dom';
import { AnimatePresence, motion } from 'framer-motion';
import {
  AlertCircle,
  CheckCircle2,
  Lock,
  Percent,
  Server,
  ShieldCheck,
  Sliders,
  X,
} from 'lucide-react';
import { LotSizingMode } from '@/types';

const emptySubscribe = () => () => {};
const getClientSnapshot = () => true;
const getServerSnapshot = () => false;

export type EditAgentTab = 'risk' | 'mt5';

export interface EditAgentSavePayload {
  accountName: string;
  mt5Server: string;
  mt5Login: string;
  mt5MasterPassword?: string;
  lotSizingMode?: LotSizingMode;
  lotMultiplier?: number;
  lotSize?: number;
  emergencyStopEquity?: number;
  maxOpenTrades?: number;
}

interface EditAgentModalProps {
  isOpen: boolean;
  initialTab?: EditAgentTab;
  onClose: () => void;
  account: {
    login: string;
    server: string;
    accountName?: string;
    balance?: number;
    connectedTrader?: {
      traderName?: string;
      lotSizingMode?: string;
      lotMultiplier?: number;
      lotSize?: number;
      emergencyStopEquity?: number;
      maxOpenTrades?: number;
    } | null;
  };
  isSaving: boolean;
  errorMsg: string;
  successMsg: string;
  onSave: (payload: EditAgentSavePayload) => void;
}

const FIXED_LOT_PRESETS = [0.01, 0.05, 0.1, 0.25, 0.5];
const MULTIPLIER_PRESETS = [0.5, 1.0, 1.5, 2.0];

export function EditAgentModal({
  isOpen,
  initialTab = 'risk',
  onClose,
  account,
  isSaving,
  errorMsg,
  successMsg,
  onSave,
}: EditAgentModalProps) {
  const mounted = useSyncExternalStore(
    emptySubscribe,
    getClientSnapshot,
    getServerSnapshot
  );

  const hasConnectedLeader = Boolean(account.connectedTrader?.traderName);

  const [activeTab, setActiveTab] = useState<EditAgentTab>(
    hasConnectedLeader ? initialTab : 'mt5'
  );

  // MT5 fields
  const [accountName, setAccountName] = useState(account.accountName || '');
  const [mt5Server, setMt5Server] = useState(account.server || '');
  const [mt5Login, setMt5Login] = useState(account.login || '');
  const [mt5Password, setMt5Password] = useState('');

  // Risk & Lot Size fields
  const [lotSizingMode, setLotSizingMode] = useState<LotSizingMode>(
    account.connectedTrader?.lotSizingMode === 'FIXED' ? 'FIXED' : 'PROPORTIONAL'
  );
  const [lotMultiplier, setLotMultiplier] = useState<number>(
    account.connectedTrader?.lotMultiplier ?? 1.0
  );
  const [lotSize, setLotSize] = useState<number>(
    account.connectedTrader?.lotSize ?? 0.05
  );
  const [emergencyStopEquity, setEmergencyStopEquity] = useState<number>(
    account.connectedTrader?.emergencyStopEquity ?? 0
  );
  const [maxOpenTrades, setMaxOpenTrades] = useState<number>(
    account.connectedTrader?.maxOpenTrades ?? 3
  );

  // Sync form defaults whenever modal opens
  useEffect(() => {
    if (!isOpen) return;
    queueMicrotask(() => {
      setActiveTab(hasConnectedLeader ? initialTab : 'mt5');
      setAccountName(account.accountName || '');
      setMt5Server(account.server || '');
      setMt5Login(account.login || '');
      setMt5Password('');
      setLotSizingMode(
        account.connectedTrader?.lotSizingMode === 'FIXED'
          ? 'FIXED'
          : 'PROPORTIONAL'
      );
      setLotMultiplier(account.connectedTrader?.lotMultiplier ?? 1.0);
      setLotSize(account.connectedTrader?.lotSize ?? 0.05);
      setEmergencyStopEquity(account.connectedTrader?.emergencyStopEquity ?? 0);
      setMaxOpenTrades(account.connectedTrader?.maxOpenTrades ?? 3);
    });
  }, [isOpen, initialTab, hasConnectedLeader, account]);

  // Escape key & scroll lock
  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !isSaving) onClose();
    };
    const originalOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      document.body.style.overflow = originalOverflow;
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [isOpen, isSaving, onClose]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onSave({
      accountName: accountName.trim(),
      mt5Server: mt5Server.trim(),
      mt5Login: mt5Login.trim(),
      mt5MasterPassword: mt5Password.trim() || undefined,
      ...(hasConnectedLeader
        ? {
            lotSizingMode,
            lotMultiplier,
            lotSize,
            emergencyStopEquity,
            maxOpenTrades,
          }
        : {}),
    });
  };

  if (!mounted) return null;

  const balance = account.balance ?? 0;

  return createPortal(
    <AnimatePresence>
      {isOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="edit-agent-modal-title"
          className="fixed inset-0 z-50 flex items-end justify-center p-3 sm:items-center sm:p-6"
        >
          {/* Backdrop */}
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2 }}
            onClick={() => !isSaving && onClose()}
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
              <div
                aria-hidden="true"
                className="pointer-events-none absolute -right-10 -top-10 size-32 rounded-full bg-white/8"
              />
              <button
                type="button"
                onClick={() => !isSaving && onClose()}
                aria-label="Close modal"
                className="absolute right-4 top-4 flex size-8 items-center justify-center rounded-full bg-white/15 text-white transition-colors hover:bg-white/25 cursor-pointer"
              >
                <X className="size-4" />
              </button>

              <span className="inline-flex items-center gap-1.5 rounded-full bg-[#F7C948] px-3 py-1 text-[11px] font-extrabold text-[#111614]">
                <Sliders className="size-3" />
                <span>Agent settings</span>
              </span>

              <h3
                id="edit-agent-modal-title"
                className="mt-3 font-display text-2xl font-extrabold tracking-tight text-white"
              >
                Edit agent <span className="font-mono-nums">#{account.login}</span>
              </h3>
              <p className="mt-1 truncate text-xs text-white/80">
                {account.connectedTrader?.traderName
                  ? `Copying ${account.connectedTrader.traderName} · ${account.server}`
                  : account.server}
              </p>
            </div>

            {/* Tab Switcher (Only when copying a leader; otherwise straight to MT5) */}
            {hasConnectedLeader && (
              <div className="shrink-0 border-b border-[#EAE4D7] bg-[#FAF7F0] px-6 py-3">
                <div className="grid grid-cols-2 rounded-full bg-[#EDE7D7] p-1">
                  {(
                    [
                      { id: 'risk', label: 'Risk & lot size' },
                      { id: 'mt5', label: 'MT5 account' },
                    ] as const
                  ).map((tab) => {
                    const active = activeTab === tab.id;
                    return (
                      <button
                        key={tab.id}
                        type="button"
                        onClick={() => setActiveTab(tab.id)}
                        className={`relative rounded-full py-2 text-xs font-extrabold transition-colors cursor-pointer ${
                          active
                            ? 'text-white'
                            : 'text-[#3C4540] hover:text-[#111614]'
                        }`}
                      >
                        {active && (
                          <motion.span
                            layoutId="edit-agent-modal-tab"
                            transition={{
                              type: 'spring',
                              stiffness: 420,
                              damping: 32,
                            }}
                            className="absolute inset-0 rounded-full bg-[#0B5B37]"
                          />
                        )}
                        <span className="relative z-10">{tab.label}</span>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Form Body */}
            <form
              onSubmit={handleSubmit}
              className="space-y-4 overflow-y-auto p-6 text-xs"
            >
              {errorMsg && (
                <div className="flex items-center gap-2 rounded-2xl border border-[#F5C6C2] bg-[#FDF1F1] p-3.5 font-semibold text-[#C93B2B]">
                  <AlertCircle className="size-4 shrink-0" />
                  <span>{errorMsg}</span>
                </div>
              )}

              {successMsg && (
                <div className="flex items-center gap-2 rounded-2xl border border-[#BFE3CE] bg-[#E5F4EC] p-3.5 font-semibold text-[#0B5B37]">
                  <CheckCircle2 className="size-4 shrink-0" />
                  <span>{successMsg}</span>
                </div>
              )}

              {/* TAB 1: RISK & LOT SIZE */}
              {activeTab === 'risk' && hasConnectedLeader && (
                <div className="space-y-4">
                  {/* Lot Sizing Mode */}
                  <div className="space-y-2">
                    <label className="block font-bold text-[#111614]">
                      Lot sizing mode
                    </label>
                    <div className="grid grid-cols-2 gap-2.5">
                      <button
                        type="button"
                        onClick={() => setLotSizingMode('PROPORTIONAL')}
                        className={`rounded-2xl border p-3.5 text-left transition-all cursor-pointer ${
                          lotSizingMode === 'PROPORTIONAL'
                            ? 'border-[#0B5B37] bg-[#EBF5EF] shadow-xs'
                            : 'border-[#E7E1D3] bg-white hover:border-[#0B5B37]/40'
                        }`}
                      >
                        <div className="flex items-center gap-1.5 font-extrabold text-[#0B5B37]">
                          <Percent className="size-3.5" />
                          <span>Proportional</span>
                        </div>
                        <p className="mt-1 text-[11px] leading-relaxed text-[#5F6862]">
                          Auto-scales trades with your balance.
                        </p>
                      </button>

                      <button
                        type="button"
                        onClick={() => setLotSizingMode('FIXED')}
                        className={`rounded-2xl border p-3.5 text-left transition-all cursor-pointer ${
                          lotSizingMode === 'FIXED'
                            ? 'border-[#0B5B37] bg-[#EBF5EF] shadow-xs'
                            : 'border-[#E7E1D3] bg-white hover:border-[#0B5B37]/40'
                        }`}
                      >
                        <div className="flex items-center gap-1.5 font-extrabold text-[#111614]">
                          <Sliders className="size-3.5 text-[#0B5B37]" />
                          <span>Fixed lot</span>
                        </div>
                        <p className="mt-1 text-[11px] leading-relaxed text-[#5F6862]">
                          Opens every trade with one exact lot size.
                        </p>
                      </button>
                    </div>
                  </div>

                  {/* Proportional Multiplier OR Fixed Lot Size */}
                  {lotSizingMode === 'PROPORTIONAL' ? (
                    <div className="space-y-3 rounded-2xl border border-[#E7E1D3] bg-white p-4">
                      <div className="flex items-center justify-between">
                        <span className="font-bold text-[#111614]">
                          Lot multiplier
                        </span>
                        <span className="rounded-full bg-[#E5F4EC] px-2.5 py-0.5 font-mono-nums text-xs font-extrabold text-[#0B5B37]">
                          {lotMultiplier.toFixed(2)}x
                        </span>
                      </div>

                      <input
                        type="range"
                        min="0.25"
                        max="3.0"
                        step="0.05"
                        value={lotMultiplier}
                        onChange={(e) =>
                          setLotMultiplier(parseFloat(e.target.value))
                        }
                        className="w-full accent-[#0B5B37]"
                      />

                      <div className="grid grid-cols-4 gap-2 font-mono-nums">
                        {MULTIPLIER_PRESETS.map((preset) => (
                          <button
                            key={preset}
                            type="button"
                            onClick={() => setLotMultiplier(preset)}
                            className={`h-8 rounded-full border text-[11px] font-bold transition-colors cursor-pointer ${
                              Math.abs(lotMultiplier - preset) < 0.01
                                ? 'border-[#0B5B37] bg-[#0B5B37] text-white'
                                : 'border-[#DDD7C8] bg-[#FAF7F0] text-[#111614] hover:border-[#0B5B37]/40'
                            }`}
                          >
                            {preset}x
                          </button>
                        ))}
                      </div>
                    </div>
                  ) : (
                    <div className="space-y-3 rounded-2xl border border-[#E7E1D3] bg-white p-4">
                      <label className="block font-bold text-[#111614]">
                        Fixed lot size
                      </label>
                      <input
                        type="number"
                        step="0.01"
                        min="0.01"
                        max="50"
                        required
                        value={lotSize}
                        onChange={(e) =>
                          setLotSize(Math.max(0.01, parseFloat(e.target.value) || 0.01))
                        }
                        className="h-11 w-full rounded-2xl border border-[#DDD7C8] bg-[#FAF7F0] px-4 font-mono-nums text-sm font-extrabold text-[#111614] focus:border-[#0B5B37] focus:bg-white focus:outline-none"
                      />

                      <div className="grid grid-cols-5 gap-1.5 font-mono-nums">
                        {FIXED_LOT_PRESETS.map((preset) => (
                          <button
                            key={preset}
                            type="button"
                            onClick={() => setLotSize(preset)}
                            className={`h-8 rounded-full border text-[11px] font-bold transition-colors cursor-pointer ${
                              Math.abs(lotSize - preset) < 0.001
                                ? 'border-[#0B5B37] bg-[#0B5B37] text-white'
                                : 'border-[#DDD7C8] bg-[#FAF7F0] text-[#111614] hover:border-[#0B5B37]/40'
                            }`}
                          >
                            {preset}
                          </button>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* Equity Stop Floor */}
                  <div className="space-y-2.5 rounded-2xl border border-[#E7E1D3] bg-white p-4">
                    <div className="flex items-center justify-between gap-2">
                      <label className="flex items-center gap-1.5 font-bold text-[#111614]">
                        <ShieldCheck className="size-4 text-[#9A6B16]" />
                        <span>Equity stop floor ($ USD)</span>
                      </label>
                      {balance > 0 && (
                        <span className="font-mono-nums text-[11px] text-[#6B726D]">
                          Balance: ${balance.toFixed(2)}
                        </span>
                      )}
                    </div>

                    <div className="relative">
                      <span className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 font-mono-nums text-sm font-extrabold text-[#6B726D]">
                        $
                      </span>
                      <input
                        type="number"
                        step="1"
                        min="0"
                        required
                        value={emergencyStopEquity}
                        onChange={(e) =>
                          setEmergencyStopEquity(
                            Math.max(0, parseFloat(e.target.value) || 0)
                          )
                        }
                        className="h-11 w-full rounded-2xl border border-[#DDD7C8] bg-[#FAF7F0] pl-8 pr-4 font-mono-nums text-sm font-extrabold text-[#111614] focus:border-[#0B5B37] focus:bg-white focus:outline-none"
                      />
                    </div>

                    {balance > 0 && (
                      <div className="grid grid-cols-4 gap-1.5 font-mono-nums">
                        {[
                          { label: 'Off ($0)', val: 0 },
                          { label: '50%', val: Math.round(balance * 0.5) },
                          { label: '75%', val: Math.round(balance * 0.75) },
                          { label: '90%', val: Math.round(balance * 0.9) },
                        ].map((opt) => (
                          <button
                            key={opt.label}
                            type="button"
                            onClick={() => setEmergencyStopEquity(opt.val)}
                            className={`h-8 rounded-full border text-[11px] font-bold transition-colors cursor-pointer ${
                              emergencyStopEquity === opt.val
                                ? 'border-[#0B5B37] bg-[#0B5B37] text-white'
                                : 'border-[#DDD7C8] bg-[#FAF7F0] text-[#111614] hover:border-[#0B5B37]/40'
                            }`}
                          >
                            {opt.label}
                          </button>
                        ))}
                      </div>
                    )}

                    <p className="text-[11px] leading-relaxed text-[#6B726D]">
                      Stops copying new trades automatically if your MT5 equity falls below this dollar amount. Set to $0 to disable.
                    </p>
                  </div>

                  {/* Max Open Trades */}
                  <div className="flex items-center justify-between gap-4 rounded-2xl border border-[#E7E1D3] bg-white p-4">
                    <div>
                      <span className="block font-bold text-[#111614]">
                        Max open trades
                      </span>
                      <span className="text-[11px] text-[#6B726D]">
                        Limit concurrent copied positions
                      </span>
                    </div>
                    <input
                      type="number"
                      min="1"
                      max="50"
                      required
                      value={maxOpenTrades}
                      onChange={(e) =>
                        setMaxOpenTrades(
                          Math.min(50, Math.max(1, parseInt(e.target.value, 10) || 1))
                        )
                      }
                      className="h-10 w-20 rounded-2xl border border-[#DDD7C8] bg-[#FAF7F0] px-3 text-center font-mono-nums text-sm font-extrabold text-[#111614] focus:border-[#0B5B37] focus:bg-white focus:outline-none"
                    />
                  </div>
                </div>
              )}

              {/* TAB 2: MT5 ACCOUNT CREDENTIALS */}
              {activeTab === 'mt5' && (
                <div className="space-y-4">
                  <div>
                    <label className="mb-1.5 block font-bold text-[#111614]">
                      Account nickname
                    </label>
                    <input
                      type="text"
                      value={accountName}
                      onChange={(e) => setAccountName(e.target.value)}
                      placeholder="e.g. Main Exness Account"
                      className="h-11 w-full rounded-2xl border border-[#DDD7C8] bg-white px-4 text-sm text-[#111614] focus:border-[#0B5B37] focus:outline-none sm:text-xs"
                    />
                  </div>

                  <div>
                    <label className="mb-1.5 block font-bold text-[#111614]">
                      MT5 broker server
                    </label>
                    <div className="relative">
                      <Server className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-[#8A928C]" />
                      <input
                        type="text"
                        required
                        value={mt5Server}
                        onChange={(e) => setMt5Server(e.target.value)}
                        className="h-11 w-full rounded-2xl border border-[#DDD7C8] bg-white pl-10 pr-4 text-sm text-[#111614] focus:border-[#0B5B37] focus:outline-none sm:text-xs"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
                    <div>
                      <label className="mb-1.5 block font-bold text-[#111614]">
                        Account login ID
                      </label>
                      <input
                        type="text"
                        required
                        value={mt5Login}
                        onChange={(e) => setMt5Login(e.target.value)}
                        className="h-11 w-full rounded-2xl border border-[#DDD7C8] bg-white px-4 font-mono-nums text-sm text-[#111614] focus:border-[#0B5B37] focus:outline-none sm:text-xs"
                      />
                    </div>

                    <div>
                      <label className="mb-1.5 block font-bold text-[#111614]">
                        Trading password (optional)
                      </label>
                      <input
                        type="password"
                        value={mt5Password}
                        onChange={(e) => setMt5Password(e.target.value)}
                        placeholder="Leave blank to keep existing"
                        className="h-11 w-full rounded-2xl border border-[#DDD7C8] bg-white px-4 text-sm text-[#111614] placeholder:text-[#8A928C] focus:border-[#0B5B37] focus:outline-none sm:text-xs"
                      />
                    </div>
                  </div>

                  <div className="flex items-start gap-2.5 rounded-2xl border border-[#E7E1D3] bg-white p-3.5 text-[#5F6862]">
                    <Lock className="mt-0.5 size-4 shrink-0 text-[#0B5B37]" />
                    <span>
                      Your credentials are encrypted with AES-256-GCM. Only enter a password if you are switching accounts or updating it.
                    </span>
                  </div>
                </div>
              )}

              {/* Footer Actions */}
              <div className="flex flex-col-reverse gap-2.5 border-t border-[#E7E1D3] pt-4 sm:flex-row sm:justify-end">
                <button
                  type="button"
                  disabled={isSaving}
                  onClick={onClose}
                  className="h-11 w-full rounded-full border border-[#DDD7C8] bg-white px-5 text-xs font-bold text-[#111614] hover:bg-[#F4EFE4] sm:w-auto cursor-pointer"
                >
                  Cancel
                </button>
                <motion.button
                  type="submit"
                  whileTap={{ scale: 0.98 }}
                  disabled={isSaving}
                  className="h-11 w-full rounded-full bg-[#0B5B37] px-6 text-xs font-extrabold text-white shadow-xs transition-colors hover:bg-[#09472B] disabled:opacity-60 sm:w-auto cursor-pointer"
                >
                  {isSaving ? 'Saving...' : 'Save changes'}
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
