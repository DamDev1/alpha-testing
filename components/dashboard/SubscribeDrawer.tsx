'use client';

import React, { useEffect, useMemo, useState, useSyncExternalStore } from 'react';
import { createPortal } from 'react-dom';
import Link from 'next/link';
import { AnimatePresence, motion } from 'framer-motion';
import {
  AlertCircle,
  AlertTriangle,
  ArrowRight,
  Bot,
  Check,
  CheckCircle2,
  ChevronLeft,
  Lock,
  Percent,
  ShieldCheck,
  Sliders,
  Wallet,
  X,
} from 'lucide-react';
import { useAuth } from '@/context/AuthContext';
import { useTrading } from '@/context/TradingContext';
import { LotSizingMode, TraderStrategy } from '@/types';
import { useCopierAccounts } from '@/lib/queries';
import { BuySyncAgentModal } from '@/components/copier/BuySyncAgentModal';

const emptySubscribe = () => () => {};
const getClientSnapshot = () => true;
const getServerSnapshot = () => false;

interface SubscribeDrawerProps {
  strategy: TraderStrategy | null;
  isOpen: boolean;
  onClose: () => void;
  onSuccess?: () => void;
}

const POPULAR_SERVERS = [
  'Exness-Real14',
  'ICMarkets-Live02',
  'FTMO-Server01',
];

function getInitials(name: string): string {
  const parts = (name || 'TR').trim().split(/\s+/).filter(Boolean);
  if (parts.length >= 2) return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
  return (parts[0] || 'TR').slice(0, 2).toUpperCase();
}

export default function SubscribeDrawer({
  strategy,
  isOpen,
  onClose,
  onSuccess,
}: SubscribeDrawerProps) {
  const mounted = useSyncExternalStore(
    emptySubscribe,
    getClientSnapshot,
    getServerSnapshot
  );

  const { user } = useAuth();
  const { subscribeToStrategy, walletBalance, subscriptions } = useTrading();

  // Wizard Step State: 1 = Wallet Checkout, 2 = MT5 Logins & Risk Controls
  const [step, setStep] = useState<1 | 2>(1);

  // Payment State
  const [paymentTxId, setPaymentTxId] = useState('');
  const [errorMsg, setErrorMsg] = useState('');

  // MT5 Credentials State
  const [server, setServer] = useState('');
  const [login, setLogin] = useState('');
  const [password, setPassword] = useState('');

  // Risk & Lot Sizing State
  const [lotMode, setLotMode] = useState<LotSizingMode>('PROPORTIONAL');
  const [lotMultiplierInput, setLotMultiplierInput] = useState<string>('1.0');
  const [fixedLotSizeInput, setFixedLotSizeInput] = useState<string>('0.05');
  const [enableEquityStop] = useState<boolean>(true);
  const [emergencyEquityStop, setEmergencyEquityStop] = useState<number>(500);
  const [maxOpenTrades] = useState<number>(3);

  const parsedLotMultiplier = Number(lotMultiplierInput);
  const lotMultiplier =
    Number.isFinite(parsedLotMultiplier) && parsedLotMultiplier > 0
      ? Math.min(10, Math.max(0.1, parsedLotMultiplier))
      : 1.0;

  const parsedFixedLotSize = Number(fixedLotSizeInput);
  const fixedLotSize =
    Number.isFinite(parsedFixedLotSize) && parsedFixedLotSize > 0
      ? Math.min(100, Math.max(0.01, parsedFixedLotSize))
      : 0.05;

  const [linking, setLinking] = useState(false);
  const [success, setSuccess] = useState(false);
  const [isBuyAgentOpen, setIsBuyAgentOpen] = useState(false);

  const {
    data: accountsData,
    isLoading: accountsLoading,
    refetch: refetchAccounts,
  } = useCopierAccounts();
  const savedAccounts = useMemo(
    () => accountsData?.accounts || [],
    [accountsData?.accounts]
  );
  const maxAgents =
    typeof accountsData?.maxAllowed === 'number' ? accountsData.maxAllowed : 0;
  const activeSubsList = useMemo(
    () => subscriptions.filter((s) => s.status === 'ACTIVE'),
    [subscriptions]
  );
  const activeSubsCount = Math.max(
    activeSubsList.length,
    accountsData?.activeSubsCount ?? 0
  );
  const openAgentSlots = Math.max(0, maxAgents - activeSubsCount);
  const agentPrice = accountsData?.agentPrice ?? 10;
  const missingActiveAgent =
    !accountsLoading &&
    accountsData !== undefined &&
    (maxAgents === 0 || openAgentSlots <= 0);
  const canAddNewAccount = openAgentSlots > 0;
  const [selectedAccountId, setSelectedAccountId] = useState<string>('');
  const [maxCopiersPerTrader, setMaxCopiersPerTrader] = useState<number>(5);

  useEffect(() => {
    if (!isOpen) return;
    let active = true;
    fetch('/api/platform-settings')
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (active && data?.settings?.maxCopiersPerTrader) {
          setMaxCopiersPerTrader(Number(data.settings.maxCopiersPerTrader));
        }
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [isOpen]);

  useEffect(() => {
    if (!isOpen) return;
    if (selectedAccountId !== '') return;
    if (savedAccounts.length > 0) {
      const first = savedAccounts[0];
      queueMicrotask(() => {
        setSelectedAccountId(first.id);
        setServer(first.server || '');
        setLogin(first.login || '');
      });
    } else if (!accountsLoading) {
      queueMicrotask(() => {
        setSelectedAccountId('new');
      });
    }
  }, [isOpen, savedAccounts, selectedAccountId, accountsLoading]);

  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !linking && !isBuyAgentOpen) {
        setStep(1);
        setSelectedAccountId('');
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
  }, [isOpen, linking, isBuyAgentOpen, onClose]);

  if (!mounted || !strategy) return null;

  const safeBalance = Number.isFinite(walletBalance) ? walletBalance : 0;
  const isFullCapacity = (strategy.subscribersCount || 0) >= maxCopiersPerTrader;
  const hasEnoughWalletBalance = safeBalance >= strategy.monthlyPrice;
  const deficit = Math.max(0, strategy.monthlyPrice - safeBalance);
  const isSameStrategyOnSelectedMt5 = Boolean(
    login.trim() &&
      server.trim() &&
      activeSubsList.some(
        (s) =>
          s.strategyId === strategy.id &&
          s.mt5Login === login.trim() &&
          s.mt5Server.toLowerCase() === server.trim().toLowerCase()
      )
  );

  const handleCloseModal = () => {
    if (linking) return;
    setStep(1);
    setSelectedAccountId('');
    setErrorMsg('');
    onClose();
  };

  // Step 1: Proceed to MT5 Setup
  const handleProceedToMT5 = () => {
    if (accountsLoading) {
      setErrorMsg('Checking your Sync Agent status. Please wait a moment.');
      return;
    }
    if (maxAgents === 0 || openAgentSlots <= 0) {
      setErrorMsg(
        maxAgents === 0
          ? `You need an active Sync Agent ($${agentPrice.toFixed(2)}/month) before copying any leader.`
          : `All ${maxAgents} Sync ${maxAgents === 1 ? 'Agent is' : 'Agents are'} currently copying a leader. Get another Sync Agent ($${agentPrice.toFixed(2)}/month) to copy more leaders.`
      );
      return;
    }
    if (isFullCapacity) {
      setErrorMsg(
        `This leader has reached the ${maxCopiersPerTrader}-copier limit.`
      );
      return;
    }
    if (!hasEnoughWalletBalance) {
      setErrorMsg(
        `Insufficient wallet balance ($${safeBalance.toFixed(2)} available; $${strategy.monthlyPrice} required).`
      );
      return;
    }
    setErrorMsg('');
    setPaymentTxId(`WALLET-SUB-${Date.now()}`);
    setStep(2);
  };

  // Step 2: Finalize MT5 Linking & Activate Subscription
  const handleCompleteSubscription = async () => {
    if (accountsLoading || maxAgents === 0 || openAgentSlots <= 0) {
      setErrorMsg(
        maxAgents === 0
          ? `You need an active Sync Agent ($${agentPrice.toFixed(2)}/month) before copying any leader.`
          : `All ${maxAgents} Sync ${maxAgents === 1 ? 'Agent is' : 'Agents are'} currently copying a leader. Get another Sync Agent ($${agentPrice.toFixed(2)}/month) first.`
      );
      return;
    }
    if (isSameStrategyOnSelectedMt5) {
      setErrorMsg(
        `MT5 #${login.trim()} is already copying ${strategy.traderName}. Choose a different MT5 account or add a new one.`
      );
      return;
    }
    if (!hasEnoughWalletBalance) {
      setErrorMsg(
        `Insufficient wallet balance ($${safeBalance.toFixed(2)} available; $${strategy.monthlyPrice} required).`
      );
      return;
    }
    if (!server.trim() || !login.trim() || !password.trim()) {
      setErrorMsg(
        'Please enter your MT5 broker server, login ID, and master password.'
      );
      return;
    }

    setErrorMsg('');
    setLinking(true);

    try {
      await subscribeToStrategy({
        copierUserId: user?.id || 'guest_user',
        copierEmail: user?.email || 'copier@domain.com',
        strategyId: strategy.id,
        mt5Server: server.trim(),
        mt5Login: login.trim(),
        mt5MasterPassword: password.trim(),
        lotSizingMode: lotMode,
        lotSize: lotMode === 'FIXED' ? fixedLotSize : 0.05,
        lotMultiplier,
        emergencyStopEquity: enableEquityStop ? emergencyEquityStop : undefined,
        maxOpenTrades,
        flutterwaveRef: paymentTxId || `WALLET-SUB-${Date.now()}`,
        payWithWallet: true,
      });

      setLinking(false);
      setSuccess(true);

      setTimeout(() => {
        setSuccess(false);
        setStep(1);
        setSelectedAccountId('');
        setServer('');
        setLogin('');
        setPassword('');
        setErrorMsg('');
        onClose();
        onSuccess?.();
      }, 2200);
    } catch (err: unknown) {
      setLinking(false);
      setErrorMsg(err instanceof Error ? err.message : 'Subscription failed');
    }
  };

  return (
    <>
      {createPortal(
        <AnimatePresence>
          {isOpen && (
            <div
              role="dialog"
              aria-modal="true"
              aria-labelledby="subscribe-drawer-title"
              className="fixed inset-0 z-50 flex items-end justify-center p-0 sm:items-center sm:p-6"
            >
              {/* Backdrop */}
              <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.2 }}
                onClick={handleCloseModal}
                className="fixed inset-0 bg-[#111614]/55 backdrop-blur-xs"
              />

              {/* Dialog Card */}
              <motion.div
                initial={{ opacity: 0, y: 24, scale: 0.96 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, y: 16, scale: 0.96 }}
                transition={{ duration: 0.24, ease: [0.22, 1, 0.36, 1] }}
                className="relative z-10 flex max-h-[92dvh] w-full flex-col overflow-hidden rounded-t-[28px] border border-[#E7E1D3] bg-[#FAF7F0] pb-[env(safe-area-inset-bottom)] text-[#111614] shadow-2xl sm:max-w-lg sm:rounded-[28px]"
              >
                {/* Forest-Green Hero Header */}
                <div className="relative shrink-0 overflow-hidden bg-[#0B5B37] px-5 pb-4 pt-5 text-white sm:px-6 sm:pt-6">
                  <div
                    aria-hidden="true"
                    className="pointer-events-none absolute -right-10 -top-10 size-32 rounded-full bg-white/8"
                  />

                  <div className="relative flex items-start justify-between gap-3">
                    <div className="flex min-w-0 items-center gap-3">
                      <span className="flex size-11 shrink-0 items-center justify-center rounded-full bg-[#F7C948] font-display text-sm font-extrabold text-[#111614] shadow-xs">
                        {getInitials(strategy.traderName)}
                      </span>
                      <div className="min-w-0">
                        <h2
                          id="subscribe-drawer-title"
                          className="truncate font-display text-xl font-extrabold tracking-tight text-white"
                        >
                          Copy {strategy.traderName}
                        </h2>
                        <p className="truncate text-xs text-white/80">
                          {strategy.strategyTitle}
                        </p>
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={handleCloseModal}
                      aria-label="Close modal"
                      className="flex size-8 shrink-0 items-center justify-center rounded-full bg-white/15 text-white transition-colors hover:bg-white/25 cursor-pointer"
                    >
                      <X className="size-4" />
                    </button>
                  </div>

                  {/* 2-Step Indicator */}
                  {!success && (
                    <div className="relative mt-4 grid grid-cols-2 gap-2 rounded-full bg-[#08462A] p-1 text-[11px] font-bold">
                      <div
                        className={`flex items-center justify-center gap-1.5 rounded-full py-1.5 transition-colors ${
                          step === 1
                            ? 'bg-[#FAF7F0] text-[#111614]'
                            : 'text-white/80'
                        }`}
                      >
                        <span
                          className={`flex size-4 items-center justify-center rounded-full text-[10px] font-extrabold ${
                            step > 1
                              ? 'bg-[#F7C948] text-[#111614]'
                              : step === 1
                                ? 'bg-[#0B5B37] text-white'
                                : 'bg-white/15 text-white'
                          }`}
                        >
                          {step > 1 ? <Check className="size-2.5" strokeWidth={3} /> : '1'}
                        </span>
                        <span>Wallet checkout</span>
                      </div>

                      <div
                        className={`flex items-center justify-center gap-1.5 rounded-full py-1.5 transition-colors ${
                          step === 2
                            ? 'bg-[#FAF7F0] text-[#111614]'
                            : 'text-white/75'
                        }`}
                      >
                        <span
                          className={`flex size-4 items-center justify-center rounded-full text-[10px] font-extrabold ${
                            step === 2
                              ? 'bg-[#0B5B37] text-white'
                              : 'bg-white/15 text-white'
                          }`}
                        >
                          2
                        </span>
                        <span>MT5 &amp; risk</span>
                      </div>
                    </div>
                  )}
                </div>

                {/* SUCCESS STATE */}
                {success ? (
                  <div className="space-y-4 p-8 text-center">
                    <span className="mx-auto flex size-14 items-center justify-center rounded-full bg-[#E5F4EC] text-[#0B5B37]">
                      <CheckCircle2 className="size-8" />
                    </span>
                    <div>
                      <h3 className="font-display text-xl font-extrabold text-[#111614]">
                        You&apos;re now copying {strategy.traderName}!
                      </h3>
                      <p className="mx-auto mt-1.5 max-w-sm text-xs leading-relaxed text-[#5F6862]">
                        Deducted{' '}
                        <strong className="font-mono-nums text-[#111614]">
                          ${strategy.monthlyPrice.toFixed(2)}
                        </strong>{' '}
                        from your wallet. Your agent is now watching and mirroring trades on your MT5.
                      </p>
                      {paymentTxId && (
                        <span className="mt-3 inline-block rounded-full border border-[#E7E1D3] bg-white px-3.5 py-1 font-mono-nums text-[11px] font-semibold text-[#6B726D]">
                          Ref: {paymentTxId}
                        </span>
                      )}
                    </div>
                  </div>
                ) : (
                  <>
                    {/* STEP 1: WALLET CHECKOUT */}
                    {step === 1 && (
                      <div className="min-h-0 flex-1 space-y-4 overflow-y-auto p-5 text-xs sm:p-6">
                        {/* Sync Agent Guardrail */}
                        {missingActiveAgent && (
                          <div className="space-y-3 rounded-2xl border border-[#F3D56A] bg-[#FEF9E3] p-4">
                            <div className="flex items-start gap-2.5">
                              <span className="flex size-7 shrink-0 items-center justify-center rounded-full bg-[#F7C948] text-[#111614]">
                                <Bot className="size-4" />
                              </span>
                              <div>
                                <p className="font-extrabold text-[#111614]">
                                  {maxAgents === 0
                                    ? 'Sync Agent required'
                                    : 'All Sync Agents are busy'}
                                </p>
                                <p className="mt-0.5 text-[11.5px] leading-relaxed text-[#5E521C]">
                                  {maxAgents === 0 ? (
                                    <>
                                      You need an active monthly Sync Agent (
                                      <strong className="font-mono-nums">
                                        ${agentPrice.toFixed(2)}/30 days
                                      </strong>
                                      ) before copying any leader.
                                    </>
                                  ) : (
                                    <>
                                      All{' '}
                                      <strong className="font-mono-nums">
                                        {maxAgents}
                                      </strong>{' '}
                                      of your Sync{' '}
                                      {maxAgents === 1 ? 'Agent is' : 'Agents are'}{' '}
                                      already copying a leader. Get another Sync
                                      Agent (
                                      <strong className="font-mono-nums">
                                        ${agentPrice.toFixed(2)}/30 days
                                      </strong>
                                      ) — it can share your existing MT5 account
                                      or use a new one.
                                    </>
                                  )}
                                </p>
                              </div>
                            </div>
                            <motion.button
                              type="button"
                              whileTap={{ scale: 0.98 }}
                              onClick={() => setIsBuyAgentOpen(true)}
                              className="flex h-10 w-full items-center justify-center gap-2 rounded-full bg-[#F7C948] px-4 text-xs font-extrabold text-[#111614] shadow-xs transition-colors hover:bg-[#EFC03B] cursor-pointer"
                            >
                              <Bot className="size-4" />
                              <span>Get Sync Agent (${agentPrice.toFixed(2)}/mo)</span>
                              <ArrowRight className="size-3.5" />
                            </motion.button>
                          </div>
                        )}

                        {/* Capacity Guardrail */}
                        {isFullCapacity && (
                          <div className="flex items-start gap-2.5 rounded-2xl border border-[#F5C6C2] bg-[#FDF1F1] p-3.5 font-semibold text-[#C93B2B]">
                            <AlertTriangle className="mt-0.5 size-4 shrink-0" />
                            <span>
                              <strong>Leader full:</strong> This leader has reached the maximum number of copiers right now.
                            </span>
                          </div>
                        )}

                        {errorMsg && (
                          <div className="flex items-center gap-2 rounded-2xl border border-[#F5C6C2] bg-[#FDF1F1] p-3.5 font-semibold text-[#C93B2B]">
                            <AlertCircle className="size-4 shrink-0" />
                            <span>{errorMsg}</span>
                          </div>
                        )}

                        {/* Order Summary Card */}
                        <div className="space-y-3 rounded-2xl border border-[#E7E1D3] bg-white p-4">
                          <div className="flex items-center justify-between border-b border-[#F1ECE1] pb-2.5">
                            <span className="text-[#6B726D]">Leader</span>
                            <span className="font-extrabold text-[#111614]">
                              {strategy.traderName}
                            </span>
                          </div>

                          <div className="flex items-center justify-between border-b border-[#F1ECE1] pb-2.5">
                            <span className="text-[#6B726D]">Strategy</span>
                            <span className="font-bold text-[#111614]">
                              {strategy.strategyTitle}
                            </span>
                          </div>

                          <div className="flex items-center justify-between border-b border-[#F1ECE1] pb-2.5">
                            <span className="text-[#6B726D]">Billing cycle</span>
                            <span className="font-mono-nums font-semibold text-[#111614]">
                              30 days
                            </span>
                          </div>

                          <div className="flex items-center justify-between pt-0.5">
                            <span className="font-extrabold text-[#111614]">
                              Monthly fee
                            </span>
                            <span className="font-display font-mono-nums text-2xl font-extrabold text-[#0B5B37]">
                              ${strategy.monthlyPrice.toFixed(2)}
                            </span>
                          </div>
                        </div>

                        {/* Wallet Balance Card */}
                        <div
                          className={`space-y-3 rounded-2xl border p-4 ${
                            hasEnoughWalletBalance
                              ? 'border-[#D8E9DF] bg-[#F1F8F4]'
                              : 'border-[#F5C6C2] bg-[#FDF1F1]'
                          }`}
                        >
                          <div className="flex items-center justify-between">
                            <div className="flex items-center gap-2 font-bold text-[#111614]">
                              <Wallet
                                className={`size-4 ${
                                  hasEnoughWalletBalance
                                    ? 'text-[#0B5B37]'
                                    : 'text-[#C93B2B]'
                                }`}
                              />
                              <span>Wallet balance</span>
                            </div>
                            <span
                              className={`font-mono-nums text-base font-extrabold ${
                                hasEnoughWalletBalance
                                  ? 'text-[#0B5B37]'
                                  : 'text-[#C93B2B]'
                              }`}
                            >
                              ${safeBalance.toFixed(2)}
                            </span>
                          </div>

                          {hasEnoughWalletBalance ? (
                            <div className="space-y-1.5 border-t border-[#D8E9DF] pt-2.5 text-[11.5px]">
                              <div className="flex items-center justify-between text-[#5F6862]">
                                <span>Deducted now</span>
                                <span className="font-mono-nums font-bold text-[#111614]">
                                  -${strategy.monthlyPrice.toFixed(2)}
                                </span>
                              </div>
                              <div className="flex items-center justify-between text-[#5F6862]">
                                <span>Remaining balance</span>
                                <span className="font-mono-nums font-extrabold text-[#0B5B37]">
                                  ${(safeBalance - strategy.monthlyPrice).toFixed(2)}
                                </span>
                              </div>
                            </div>
                          ) : (
                            <div className="space-y-3 border-t border-[#F5C6C2] pt-2.5">
                              <p className="text-[11.5px] leading-relaxed text-[#7F231A]">
                                You need{' '}
                                <strong className="font-mono-nums">
                                  ${strategy.monthlyPrice.toFixed(2)}
                                </strong>{' '}
                                to subscribe (short by{' '}
                                <strong className="font-mono-nums">
                                  ${deficit.toFixed(2)}
                                </strong>
                                ). Add money to your wallet first.
                              </p>

                              <Link
                                href="/wallet"
                                onClick={handleCloseModal}
                                className="flex h-10 w-full items-center justify-center gap-2 rounded-full bg-[#F7C948] px-4 text-xs font-extrabold text-[#111614] shadow-xs transition-colors hover:bg-[#EFC03B]"
                              >
                                <Wallet className="size-4" />
                                <span>Add money to wallet</span>
                                <ArrowRight className="size-3.5" />
                              </Link>
                            </div>
                          )}
                        </div>

                        {/* Step 1 Action */}
                        <div className="pt-1">
                          <motion.button
                            type="button"
                            whileTap={
                              !accountsLoading &&
                              openAgentSlots > 0 &&
                              hasEnoughWalletBalance &&
                              !isFullCapacity
                                ? { scale: 0.98 }
                                : undefined
                            }
                            onClick={handleProceedToMT5}
                            disabled={
                              accountsLoading ||
                              openAgentSlots <= 0 ||
                              !hasEnoughWalletBalance ||
                              isFullCapacity
                            }
                            className="flex h-12 w-full items-center justify-center gap-2 rounded-full bg-[#0B5B37] px-6 text-sm font-extrabold text-white shadow-xs transition-colors hover:bg-[#09472B] disabled:cursor-not-allowed disabled:bg-[#C6D1CA] cursor-pointer"
                          >
                            {!accountsLoading &&
                            openAgentSlots > 0 &&
                            hasEnoughWalletBalance &&
                            !isFullCapacity ? (
                              <>
                                <span>Continue to MT5 setup</span>
                                <ArrowRight className="size-4" />
                              </>
                            ) : (
                              <>
                                <Lock className="size-4" />
                                <span>
                                  {accountsLoading
                                    ? 'Checking agent...'
                                    : maxAgents === 0
                                      ? 'Sync Agent required'
                                      : openAgentSlots <= 0
                                        ? 'All Sync Agents busy'
                                        : isFullCapacity
                                          ? 'Leader at capacity'
                                          : 'Insufficient balance'}
                                </span>
                              </>
                            )}
                          </motion.button>
                        </div>
                      </div>
                    )}

                    {/* STEP 2: CONNECT MT5 & RISK CONTROLS */}
                    {step === 2 && (
                      <div className="min-h-0 flex-1 space-y-4 overflow-y-auto p-5 text-xs sm:p-6">
                        {/* Payment Ready Strip */}
                        <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-[#D8E9DF] bg-[#E5F4EC] px-4 py-3 font-bold text-[#0B5B37]">
                          <div className="flex items-center gap-2">
                            <CheckCircle2 className="size-4 shrink-0" />
                            <span>
                              Wallet ready: ${strategy.monthlyPrice.toFixed(2)}
                            </span>
                          </div>
                          <span className="font-mono-nums text-[10.5px] opacity-80">
                            30 days
                          </span>
                        </div>

                        {errorMsg && (
                          <div className="flex items-center gap-2 rounded-2xl border border-[#F5C6C2] bg-[#FDF1F1] p-3.5 font-semibold text-[#C93B2B]">
                            <AlertCircle className="size-4 shrink-0" />
                            <span>{errorMsg}</span>
                          </div>
                        )}

                        {/* Saved Accounts Selector */}
                        {savedAccounts.length > 0 && (
                          <div className="space-y-2 rounded-2xl border border-[#E7E1D3] bg-white p-4">
                            <label className="block text-[11px] font-bold text-[#5F6862]">
                              Choose MT5 account ({openAgentSlots} open{' '}
                              {openAgentSlots === 1 ? 'agent slot' : 'agent slots'} — you can share 1 MT5 across multiple leaders)
                            </label>
                            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                              {savedAccounts.map((acc) => {
                                const selected = selectedAccountId === acc.id;
                                const activeOnThisMt5 = activeSubsList.filter(
                                  (s) =>
                                    s.mt5Login === acc.login &&
                                    s.mt5Server.toLowerCase() === acc.server.toLowerCase()
                                ).length;
                                return (
                                  <button
                                    key={acc.id}
                                    type="button"
                                    onClick={() => {
                                      setSelectedAccountId(acc.id);
                                      setServer(acc.server);
                                      setLogin(acc.login);
                                    }}
                                    className={`rounded-2xl border p-3 text-left transition-all cursor-pointer ${
                                      selected
                                        ? 'border-[#0B5B37] bg-[#EBF5EF]'
                                        : 'border-[#E7E1D3] bg-[#FAF7F0] hover:border-[#0B5B37]/40'
                                    }`}
                                  >
                                    <div className="flex items-center justify-between gap-2">
                                      <span className="font-mono-nums text-xs font-extrabold text-[#111614]">
                                        #{acc.login}
                                      </span>
                                      <span className="font-mono-nums text-[11px] font-bold text-[#0B5B37]">
                                        ${(acc.balance || 0).toFixed(2)}
                                      </span>
                                    </div>
                                    <span className="mt-0.5 block truncate font-mono-nums text-[10.5px] text-[#6B726D]">
                                      {acc.server}
                                      {activeOnThisMt5 > 0
                                        ? ` · Copying ${activeOnThisMt5} ${activeOnThisMt5 === 1 ? 'leader' : 'leaders'}`
                                        : ''}
                                    </span>
                                  </button>
                                );
                              })}

                              {canAddNewAccount && (
                                <button
                                  type="button"
                                  onClick={() => {
                                    setSelectedAccountId('new');
                                    setServer('');
                                    setLogin('');
                                    setPassword('');
                                  }}
                                  className={`rounded-2xl border p-3 text-left transition-all cursor-pointer ${
                                    selectedAccountId === 'new'
                                      ? 'border-[#0B5B37] bg-[#EBF5EF]'
                                      : 'border-dashed border-[#D6CEBC] bg-[#FAF7F0] hover:border-[#0B5B37]/40'
                                  }`}
                                >
                                  <span className="block text-xs font-extrabold text-[#111614]">
                                    + New MT5 account
                                  </span>
                                  <span className="mt-0.5 block text-[10.5px] text-[#6B726D]">
                                    Uses 1 of {openAgentSlots} open{' '}
                                    {openAgentSlots === 1 ? 'slot' : 'slots'}
                                  </span>
                                </button>
                              )}
                            </div>
                          </div>
                        )}

                        {(selectedAccountId === 'new' || selectedAccountId === '') && !canAddNewAccount && (
                          <div className="space-y-2 rounded-2xl border border-[#F3D56A] bg-[#FEF9E3] p-4">
                            <p className="font-extrabold text-[#111614]">
                              All Sync Agents in use
                            </p>
                            <p className="text-[11.5px] leading-relaxed text-[#5E521C]">
                              Select one of your existing MT5 accounts above or get another agent (${agentPrice.toFixed(0)}/mo).
                            </p>
                            <button
                              type="button"
                              onClick={() => setIsBuyAgentOpen(true)}
                              className="font-extrabold text-[#0B5B37] underline cursor-pointer"
                            >
                              Get another agent →
                            </button>
                          </div>
                        )}

                        {/* MT5 Credentials Inputs */}
                        <div className="space-y-3 rounded-2xl border border-[#E7E1D3] bg-white p-4">
                          <div>
                            <div className="mb-1.5 flex flex-wrap items-center justify-between gap-1.5">
                              <label className="font-bold text-[#111614]">
                                MT5 broker server
                              </label>
                              <div className="flex flex-wrap gap-1">
                                {POPULAR_SERVERS.map((ps) => (
                                  <button
                                    key={ps}
                                    type="button"
                                    onClick={() => setServer(ps)}
                                    className="rounded-full bg-[#FAF7F0] px-2.5 py-0.5 font-mono-nums text-[10px] font-bold text-[#5F6862] hover:bg-[#E5F4EC] hover:text-[#0B5B37] cursor-pointer"
                                  >
                                    {ps.split('-')[0]}
                                  </button>
                                ))}
                              </div>
                            </div>
                            <input
                              type="text"
                              required
                              value={server}
                              onChange={(e) => setServer(e.target.value)}
                              placeholder="e.g. Exness-Real14"
                              className="h-11 w-full rounded-2xl border border-[#DDD7C8] bg-[#FAF7F0] px-3.5 font-mono-nums text-sm text-[#111614] focus:border-[#0B5B37] focus:bg-white focus:outline-none sm:text-xs"
                            />
                          </div>

                          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                            <div>
                              <label className="mb-1.5 block font-bold text-[#111614]">
                                MT5 login ID
                              </label>
                              <input
                                type="text"
                                required
                                value={login}
                                onChange={(e) => setLogin(e.target.value)}
                                placeholder="e.g. 477987786"
                                className="h-11 w-full rounded-2xl border border-[#DDD7C8] bg-[#FAF7F0] px-3.5 font-mono-nums text-sm text-[#111614] focus:border-[#0B5B37] focus:bg-white focus:outline-none sm:text-xs"
                              />
                            </div>

                            <div>
                              <label className="mb-1.5 block font-bold text-[#111614]">
                                MT5 master password
                              </label>
                              <input
                                type="password"
                                required
                                value={password}
                                onChange={(e) => setPassword(e.target.value)}
                                placeholder="••••••••••"
                                className="h-11 w-full rounded-2xl border border-[#DDD7C8] bg-[#FAF7F0] px-3.5 text-sm text-[#111614] focus:border-[#0B5B37] focus:bg-white focus:outline-none sm:text-xs"
                              />
                            </div>
                          </div>

                          <p className="flex items-center gap-1.5 text-[11px] text-[#6B726D]">
                            <Lock className="size-3 shrink-0 text-[#0B5B37]" />
                            <span>
                              Encrypted with AES-256-GCM so your agent can place copied trades for you.
                            </span>
                          </p>
                        </div>

                        {/* Risk & Lot Sizing Controls */}
                        <div className="space-y-3 rounded-2xl border border-[#E7E1D3] bg-white p-4">
                          <div className="flex items-center justify-between gap-2">
                            <span className="flex items-center gap-1.5 font-extrabold text-[#111614]">
                              <Sliders className="size-3.5 text-[#0B5B37]" />
                              <span>Lot sizing &amp; safety</span>
                            </span>
                            <span className="rounded-full bg-[#E5F4EC] px-2.5 py-0.5 text-[10px] font-bold text-[#0B5B37]">
                              Protected
                            </span>
                          </div>

                          <div className="grid grid-cols-2 gap-2">
                            <button
                              type="button"
                              onClick={() => setLotMode('PROPORTIONAL')}
                              className={`rounded-2xl border p-3 text-left transition-all cursor-pointer ${
                                lotMode === 'PROPORTIONAL'
                                  ? 'border-[#0B5B37] bg-[#EBF5EF]'
                                  : 'border-[#E7E1D3] bg-[#FAF7F0]'
                              }`}
                            >
                              <div className="flex items-center gap-1.5 font-extrabold text-[#0B5B37]">
                                <Percent className="size-3.5" />
                                <span>Proportional</span>
                              </div>
                              <span className="mt-0.5 block text-[10.5px] text-[#6B726D]">
                                Scales by balance
                              </span>
                            </button>

                            <button
                              type="button"
                              onClick={() => setLotMode('FIXED')}
                              className={`rounded-2xl border p-3 text-left transition-all cursor-pointer ${
                                lotMode === 'FIXED'
                                  ? 'border-[#0B5B37] bg-[#EBF5EF]'
                                  : 'border-[#E7E1D3] bg-[#FAF7F0]'
                              }`}
                            >
                              <div className="flex items-center gap-1.5 font-extrabold text-[#111614]">
                                <Sliders className="size-3.5 text-[#0B5B37]" />
                                <span>Fixed lot</span>
                              </div>
                              <span className="mt-0.5 block text-[10.5px] text-[#6B726D]">
                                Exact lots per trade
                              </span>
                            </button>
                          </div>

                          {lotMode === 'PROPORTIONAL' ? (
                            <div className="space-y-2 pt-1">
                              <div className="flex items-center justify-between gap-2 text-[11px]">
                                <span className="text-[#6B726D]">Lot multiplier</span>
                                <div className="relative w-24">
                                  <input
                                    type="number"
                                    min="0.1"
                                    max="10"
                                    step="0.1"
                                    value={lotMultiplierInput}
                                    onChange={(e) => setLotMultiplierInput(e.target.value)}
                                    onBlur={() => setLotMultiplierInput(String(lotMultiplier))}
                                    className="h-8 w-full rounded-xl border border-[#DDD7C8] bg-[#FAF7F0] pl-2.5 pr-6 font-mono-nums text-xs font-extrabold text-[#0B5B37] focus:border-[#0B5B37] focus:bg-white focus:outline-none"
                                  />
                                  <span className="pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 font-mono-nums text-[11px] font-bold text-[#6B726D]">
                                    x
                                  </span>
                                </div>
                              </div>
                              <div className="grid grid-cols-4 gap-2 font-mono-nums">
                                {[0.5, 1.0, 1.5, 2.0].map((m) => (
                                  <button
                                    key={m}
                                    type="button"
                                    onClick={() => setLotMultiplierInput(String(m))}
                                    className={`h-9 rounded-full border text-xs font-bold transition-colors cursor-pointer ${
                                      lotMultiplier === m
                                        ? 'border-[#0B5B37] bg-[#0B5B37] text-white'
                                        : 'border-[#DDD7C8] bg-[#FAF7F0] text-[#111614] hover:border-[#0B5B37]/40'
                                    }`}
                                  >
                                    {m}x
                                  </button>
                                ))}
                              </div>
                            </div>
                          ) : (
                            <div className="space-y-2 pt-1">
                              <div className="flex items-center justify-between gap-2 text-[11px]">
                                <span className="text-[#6B726D]">Fixed lot per trade</span>
                                <div className="relative w-28">
                                  <input
                                    type="number"
                                    min="0.01"
                                    max="100"
                                    step="0.01"
                                    value={fixedLotSizeInput}
                                    onChange={(e) => setFixedLotSizeInput(e.target.value)}
                                    onBlur={() => setFixedLotSizeInput(String(fixedLotSize))}
                                    className="h-8 w-full rounded-xl border border-[#DDD7C8] bg-[#FAF7F0] pl-2.5 pr-9 font-mono-nums text-xs font-extrabold text-[#0B5B37] focus:border-[#0B5B37] focus:bg-white focus:outline-none"
                                  />
                                  <span className="pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 text-[10px] font-bold text-[#6B726D]">
                                    lots
                                  </span>
                                </div>
                              </div>
                              <div className="grid grid-cols-4 gap-2 font-mono-nums">
                                {[0.01, 0.05, 0.1, 0.25].map((preset) => (
                                  <button
                                    key={preset}
                                    type="button"
                                    onClick={() => setFixedLotSizeInput(String(preset))}
                                    className={`h-9 rounded-full border text-xs font-bold transition-colors cursor-pointer ${
                                      fixedLotSize === preset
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
                          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#F1ECE1] pt-3">
                            <div className="min-w-0 flex-1">
                              <span className="flex items-center gap-1.5 font-bold text-[#111614]">
                                <ShieldCheck className="size-3.5 text-[#9A6B16]" />
                                <span>Equity stop floor</span>
                              </span>
                              <span className="text-[10.5px] text-[#6B726D]">
                                Stops copying if equity drops below ($0 = off)
                              </span>
                            </div>
                            <div className="relative w-28 shrink-0">
                              <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 font-mono-nums font-bold text-[#6B726D]">
                                $
                              </span>
                              <input
                                type="number"
                                min="0"
                                value={emergencyEquityStop}
                                onChange={(e) =>
                                  setEmergencyEquityStop(
                                    Math.max(0, Number(e.target.value) || 0)
                                  )
                                }
                                className="h-10 w-full rounded-2xl border border-[#DDD7C8] bg-[#FAF7F0] pl-7 pr-3 font-mono-nums text-sm font-extrabold text-[#111614] focus:border-[#0B5B37] focus:bg-white focus:outline-none sm:text-xs"
                              />
                            </div>
                          </div>
                        </div>

                        {/* Step 2 Actions */}
                        <div className="flex flex-col-reverse gap-2.5 pt-1 sm:flex-row sm:items-center">
                          <button
                            type="button"
                            disabled={linking}
                            onClick={() => {
                              setErrorMsg('');
                              setStep(1);
                            }}
                            className="inline-flex h-11 w-full items-center justify-center gap-1 rounded-full border border-[#DDD7C8] bg-white px-5 text-xs font-bold text-[#111614] hover:bg-[#F4EFE4] sm:w-auto cursor-pointer"
                          >
                            <ChevronLeft className="size-4" />
                            <span>Back</span>
                          </button>

                          <motion.button
                            type="button"
                            whileTap={{ scale: 0.98 }}
                            onClick={() => void handleCompleteSubscription()}
                            disabled={
                              linking ||
                              accountsLoading ||
                              openAgentSlots <= 0 ||
                              isSameStrategyOnSelectedMt5 ||
                              !hasEnoughWalletBalance ||
                              !server.trim() ||
                              !login.trim() ||
                              !password.trim()
                            }
                            className="flex h-11 w-full flex-1 items-center justify-center gap-2 rounded-full bg-[#0B5B37] px-5 text-xs font-extrabold text-white shadow-xs transition-colors hover:bg-[#09472B] disabled:cursor-not-allowed disabled:bg-[#C6D1CA] cursor-pointer"
                          >
                            <span>
                              {linking
                                ? 'Connecting MT5...'
                                : `Confirm & start copying ($${strategy.monthlyPrice.toFixed(2)})`}
                            </span>
                          </motion.button>
                        </div>
                      </div>
                    )}
                  </>
                )}
              </motion.div>
            </div>
          )}
        </AnimatePresence>,
        document.body
      )}

      <BuySyncAgentModal
        isOpen={isBuyAgentOpen}
        onClose={() => setIsBuyAgentOpen(false)}
        agentPrice={agentPrice}
        onPurchased={() => {
          setErrorMsg('');
          refetchAccounts();
        }}
      />
    </>
  );
}
