'use client';

import React, { useState, useEffect, useMemo } from 'react';
import Link from 'next/link';
import { useAuth } from '@/context/AuthContext';
import { useTrading } from '@/context/TradingContext';
import { TraderStrategy, LotSizingMode } from '@/types';
import { useCopierAccounts } from '@/lib/queries';
import { BuySyncAgentModal } from '@/components/copier/BuySyncAgentModal';
import { Button } from '@/components/ui';
import {
  X,
  ArrowRight,
  Zap,
  CheckCircle2,
  Shield,
  Sliders,
  AlertTriangle,
  ChevronLeft,
  AlertCircle,
  Wallet,
  Lock,
  Bot,
} from 'lucide-react';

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
  'ForexTime-Live',
  'Deriv-Server',
];

export default function SubscribeDrawer({ strategy, isOpen, onClose, onSuccess }: SubscribeDrawerProps) {
  const { user } = useAuth();
  const { subscribeToStrategy, walletBalance } = useTrading();

  // Wizard Step State: 1 = Wallet Checkout, 2 = MT5 Logins & Risk Controls
  const [step, setStep] = useState<1 | 2>(1);

  // Payment State (All payments debit directly from Copy Trader Wallet)
  const [paymentTxId, setPaymentTxId] = useState('');
  const [errorMsg, setErrorMsg] = useState('');

  // MT5 Credentials State (Copier's MT5 Account to receive trades)
  const [server, setServer] = useState('');
  const [login, setLogin] = useState('');
  const [password, setPassword] = useState('');

  // Risk & Lot Sizing Management State
  const [lotMode, setLotMode] = useState<LotSizingMode>('PROPORTIONAL');
  const [lotMultiplier, setLotMultiplier] = useState<number>(1.0);
  const [fixedLotSize, setFixedLotSize] = useState<number>(0.05);
  const [enableEquityStop] = useState<boolean>(true);
  const [emergencyEquityStop, setEmergencyEquityStop] = useState<number>(500);
  const [maxOpenTrades] = useState<number>(3);

  const [linking, setLinking] = useState(false);
  const [success, setSuccess] = useState(false);
  const [isBuyAgentOpen, setIsBuyAgentOpen] = useState(false);

  // Auto-cached copier accounts via TanStack Query
  const { data: accountsData, isLoading: accountsLoading, refetch: refetchAccounts } = useCopierAccounts();
  const savedAccounts = useMemo(() => accountsData?.accounts || [], [accountsData?.accounts]);
  const maxAgents = typeof accountsData?.maxAllowed === 'number' ? accountsData.maxAllowed : 0;
  const agentPrice = accountsData?.agentPrice ?? 10;
  const missingActiveAgent = !accountsLoading && accountsData !== undefined && maxAgents === 0;
  const canAddNewAccount = savedAccounts.length < maxAgents;
  const [selectedAccountId, setSelectedAccountId] = useState<string>('new');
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
      .catch(() => {
        // fallback to default 5
      });
    return () => {
      active = false;
    };
  }, [isOpen]);

  // Pre-fill copier MT5 accounts if available
  useEffect(() => {
    if (isOpen && savedAccounts.length > 0 && selectedAccountId === 'new') {
      const first = savedAccounts[0];
      queueMicrotask(() => {
        setSelectedAccountId(first.id);
        setServer(first.server || '');
        setLogin(first.login || '');
      });
    }
  }, [isOpen, savedAccounts, selectedAccountId]);

  if (!isOpen || !strategy) return null;

  const isFullCapacity = (strategy.subscribersCount || 0) >= maxCopiersPerTrader;
  const hasEnoughWalletBalance = (walletBalance || 0) >= strategy.monthlyPrice;
  const deficit = Math.max(0, strategy.monthlyPrice - (walletBalance || 0));

  // Step 1: Proceed with Wallet Checkout (Strictly blocked if no Sync Agent or balance is insufficient)
  const handleProceedToMT5 = () => {
    if (accountsLoading) {
      setErrorMsg('Checking your Sync Agent status. Please wait a moment.');
      return;
    }
    if (maxAgents === 0) {
      setErrorMsg(
        `You need an active Sync Agent ($${agentPrice.toFixed(2)}/month) before copying any strategy.`
      );
      return;
    }
    if (isFullCapacity) {
      setErrorMsg(`This strategy has reached its ${maxCopiersPerTrader}-copier maximum capacity.`);
      return;
    }
    if (!hasEnoughWalletBalance) {
      setErrorMsg(
        `Insufficient Subscription Wallet balance ($${walletBalance.toFixed(2)} available; $${strategy.monthlyPrice} required). Please fund your wallet first.`
      );
      return;
    }
    setErrorMsg('');
    setPaymentTxId(`WALLET-ESCROW-${Date.now()}`);
    setStep(2);
  };

  // Step 2: Finalize MT5 Linking & Activate Subscription (Deducts from Wallet)
  const handleCompleteSubscription = async () => {
    if (accountsLoading || maxAgents === 0) {
      setErrorMsg(
        `You need an active Sync Agent ($${agentPrice.toFixed(2)}/month) before copying any strategy.`
      );
      return;
    }
    if (selectedAccountId === 'new' && !canAddNewAccount) {
      setErrorMsg(
        `All ${maxAgents} Sync Agent${maxAgents === 1 ? ' is' : 's are'} in use. Select one of your connected accounts or buy another Sync Agent.`
      );
      return;
    }
    if (!hasEnoughWalletBalance) {
      setErrorMsg(
        `Insufficient Subscription Wallet balance ($${walletBalance.toFixed(2)} available; $${strategy.monthlyPrice} required). Please fund your wallet first.`
      );
      return;
    }

    if (!server.trim() || !login.trim() || !password.trim()) {
      setErrorMsg('Please enter your MT5 Broker Server, Login ID, and Master Password.');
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
        lotMultiplier: lotMultiplier,
        emergencyStopEquity: enableEquityStop ? emergencyEquityStop : undefined,
        maxOpenTrades: maxOpenTrades,
        flutterwaveRef: paymentTxId || `WALLET-SUB-${Date.now()}`,
        payWithWallet: true,
      });

      setLinking(false);
      setSuccess(true);

      setTimeout(() => {
        setSuccess(false);
        setStep(1);
        setServer('');
        setLogin('');
        setPassword('');
        setErrorMsg('');
        onClose();
        onSuccess?.();
      }, 2400);
    } catch (err: unknown) {
      setLinking(false);
      const msg = err instanceof Error ? err.message : 'Subscription failed';
      setErrorMsg(msg);
    }
  };

  const handleCloseModal = () => {
    setStep(1);
    setErrorMsg('');
    onClose();
  };

  return (
    <>
      <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-[var(--bg-overlay)] backdrop-blur-md p-0 sm:p-4 animate-fade-in">
      <div className="w-full sm:max-w-lg surface-card rounded-t-3xl sm:rounded-3xl shadow-2xl overflow-hidden flex flex-col text-theme-primary border border-theme-subtle animate-fade-in-up max-h-[92dvh] pb-[env(safe-area-inset-bottom)]">

        {/* ── HEADER ── */}
        <div className="p-4 sm:p-5 border-b border-theme-subtle flex items-center justify-between gap-2 shrink-0 bg-[var(--bg-elevated)]/40">
          <div className="flex min-w-0 items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-[#00f576] to-[#00e5ff] flex items-center justify-center font-black text-sm text-black shrink-0 shadow-md">
              {strategy.traderName.slice(0, 2).toUpperCase()}
            </div>
            <div className="min-w-0">
              <h2 className="text-sm sm:text-base font-bold text-theme-primary truncate">
                Subscribe to {strategy.traderName}
              </h2>
              <p className="text-xs text-theme-muted truncate">{strategy.strategyTitle}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={handleCloseModal}
            aria-label="Close drawer"
            className="shrink-0 p-2 rounded-xl surface-elevated text-theme-muted hover:text-theme-primary hover:bg-[var(--bg-elevated)] transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* ── 2-STEP PROGRESS STEPPER ── */}
        {!success && (
          <div className="px-4 sm:px-5 py-2.5 border-b border-theme-subtle bg-[var(--bg-surface)] flex items-center justify-between gap-2 text-xs font-semibold shrink-0">
            <div className="flex min-w-0 items-center gap-1.5 sm:gap-2">
              <span
                className={`w-5 h-5 shrink-0 rounded-full flex items-center justify-center text-[10px] font-bold ${
                  step === 1 ? 'badge-profit font-black' : 'bg-profit/20 text-profit'
                }`}
              >
                {step > 1 ? <CheckCircle2 className="w-3.5 h-3.5" /> : '1'}
              </span>
              <span className={`truncate ${step === 1 ? 'text-theme-primary font-bold' : 'text-theme-muted'}`}>
                1. Wallet Checkout
              </span>
            </div>

            <div className="w-6 sm:w-12 h-0.5 bg-theme-subtle shrink-0" />

            <div className="flex min-w-0 items-center gap-1.5 sm:gap-2">
              <span
                className={`w-5 h-5 shrink-0 rounded-full flex items-center justify-center text-[10px] font-bold ${
                  step === 2 ? 'badge-profit font-black' : 'surface-elevated text-theme-muted'
                }`}
              >
                2
              </span>
              <span className={`truncate ${step === 2 ? 'text-theme-primary font-bold' : 'text-theme-muted'}`}>
                2. Connect Copier MT5
              </span>
            </div>
          </div>
        )}

        {/* ── SUCCESS STATE ── */}
        {success ? (
          <div className="p-8 text-center space-y-4 animate-fade-in">
            <div className="w-14 h-14 rounded-2xl badge-profit flex items-center justify-center mx-auto animate-pulse-glow">
              <CheckCircle2 className="w-8 h-8 text-profit" />
            </div>
            <div>
              <h3 className="text-base font-black text-theme-primary">Subscription Activated!</h3>
              <p className="text-xs text-theme-muted mt-1 max-w-sm mx-auto">
                Deducted <strong>${strategy.monthlyPrice}.00</strong> from your Subscription Wallet. Your account is now mirroring trades from <strong>{strategy.traderName}</strong>.
              </p>
              {paymentTxId && (
                <span className="inline-block mt-3 px-3 py-1 rounded-lg surface-elevated font-mono-nums text-[11px] text-theme-muted">
                  Ref: {paymentTxId}
                </span>
              )}
            </div>
          </div>
        ) : (
          <>
            {/* ── STEP 1: WALLET CHECKOUT ── */}
            {step === 1 && (
              <div className="flex-1 min-h-0 p-4 sm:p-5 space-y-4 overflow-y-auto text-xs animate-fade-in">
                
                {/* Sync Agent Guardrail if Copier has 0 active Sync Agents */}
                {missingActiveAgent && (
                  <div className="p-3.5 rounded-xl border border-amber-500/30 bg-amber-500/10 space-y-2.5 text-xs">
                    <div className="flex items-start gap-2.5">
                      <Bot className="w-4 h-4 shrink-0 text-amber-500 mt-0.5" />
                      <div className="space-y-1">
                        <p className="font-bold text-theme-primary">Active Sync Agent Required</p>
                        <p className="text-[11px] text-theme-muted leading-relaxed">
                          You must have an active monthly Sync Agent (<strong>${agentPrice.toFixed(2)}/30 days</strong>) before you can copy any trader strategy.
                        </p>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => setIsBuyAgentOpen(true)}
                      className="w-full flex items-center justify-center gap-2 px-4 py-2 rounded-xl bg-alpha-orange text-alpha-navy font-bold text-xs hover:bg-alpha-orange/90 transition-colors cursor-pointer shadow-xs"
                    >
                      <Bot className="w-4 h-4" />
                      <span>Buy Sync Agent (${agentPrice.toFixed(2)}/mo)</span>
                      <ArrowRight className="w-4 h-4" />
                    </button>
                  </div>
                )}

                {/* Copier Capacity Guardrail Notification if Full */}
                {isFullCapacity && (
                  <div className="p-3.5 rounded-xl badge-loss flex items-center gap-2.5 text-xs font-semibold">
                    <AlertTriangle className="w-4 h-4 shrink-0 text-loss" />
                    <span>
                      <strong>Trader Full:</strong> This trader has reached the maximum number of copiers. New subscriptions are paused for now.
                    </span>
                  </div>
                )}

                {errorMsg && (
                  <div className="p-3 rounded-xl badge-loss text-xs font-semibold flex items-center gap-2">
                    <AlertCircle className="w-4 h-4 shrink-0" />
                    <span>{errorMsg}</span>
                  </div>
                )}

                {/* Order Summary Card */}
                <div className="surface-elevated rounded-2xl p-4 border border-theme-subtle space-y-3">
                  <div className="flex items-center justify-between pb-2 border-b border-theme-subtle">
                    <span className="text-theme-muted">Selected Strategy</span>
                    <span className="font-bold text-theme-primary">{strategy.strategyTitle}</span>
                  </div>

                  <div className="flex items-center justify-between pb-2 border-b border-theme-subtle">
                    <span className="text-theme-muted">Trader</span>
                    <span className="text-theme-primary font-semibold">{strategy.traderName}</span>
                  </div>

                  <div className="flex items-center justify-between pb-2 border-b border-theme-subtle">
                    <span className="text-theme-muted">Billing Cycle</span>
                    <span className="text-theme-secondary font-mono-nums">30 days</span>
                  </div>

                  <div className="flex items-center justify-between pt-1">
                    <span className="text-xs uppercase font-bold text-theme-primary">Monthly Subscription Fee</span>
                    <span className="text-2xl font-black font-mono-nums text-profit">
                      ${strategy.monthlyPrice}.00
                    </span>
                  </div>
                </div>

                {/* Subscription Wallet Status Card */}
                <div
                  className={`p-4 rounded-2xl surface-elevated border space-y-3 ${
                    hasEnoughWalletBalance
                      ? 'border-profit/30 bg-gradient-to-r from-profit/10 to-transparent'
                      : 'border-loss/30 bg-gradient-to-r from-loss/10 to-transparent'
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <Wallet className={`w-4 h-4 ${hasEnoughWalletBalance ? 'text-profit' : 'text-loss'}`} />
                      <span className="text-xs font-bold text-theme-primary">
                        Your Subscription Wallet Balance
                      </span>
                    </div>
                    <span
                      className={`text-base font-black font-mono-nums ${
                        hasEnoughWalletBalance ? 'text-profit' : 'text-loss'
                      }`}
                    >
                      ${(walletBalance || 0).toFixed(2)}
                    </span>
                  </div>

                  {hasEnoughWalletBalance ? (
                    <div className="space-y-2 pt-1 border-t border-theme-subtle">
                      <div className="flex items-center justify-between text-[11px]">
                        <span className="text-theme-muted">Fee to Deduct from Wallet:</span>
                        <span className="font-mono-nums font-bold text-loss">-${strategy.monthlyPrice}.00</span>
                      </div>
                      <div className="flex items-center justify-between text-[11px]">
                        <span className="text-theme-muted">Wallet Balance After Payment:</span>
                        <span className="font-mono-nums font-bold text-profit">
                          ${((walletBalance || 0) - strategy.monthlyPrice).toFixed(2)}
                        </span>
                      </div>
                      <div className="p-2.5 rounded-xl surface-card text-[11px] text-theme-muted flex items-start gap-2 mt-2">
                        <Shield className="w-4 h-4 text-profit shrink-0 mt-0.5" />
                        <span>
                          <strong>30-Day Win Guarantee:</strong> If {strategy.traderName} does not win within 30 days, 100% of this fee is refunded to your wallet.
                        </span>
                      </div>
                    </div>
                  ) : (
                    <div className="space-y-3 pt-1 border-t border-theme-subtle">
                      <div className="p-3 rounded-xl badge-loss flex items-start gap-2.5 text-xs">
                        <AlertTriangle className="w-4 h-4 text-loss shrink-0 mt-0.5" />
                        <div className="space-y-1">
                          <p className="font-bold text-loss">Insufficient Wallet Balance</p>
                          <p className="text-[11px] text-theme-muted leading-relaxed">
                            You need <strong>${strategy.monthlyPrice}.00</strong> to subscribe, but your wallet only has <strong>${(walletBalance || 0).toFixed(2)}</strong> (Short by <strong>${deficit.toFixed(2)}</strong>). You cannot subscribe until your wallet is funded.
                          </p>
                        </div>
                      </div>

                      {/* Direct navigation to Wallet page */}
                      <Link
                        href="/wallet"
                        onClick={handleCloseModal}
                        className="w-full flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl badge-profit font-bold text-xs hover:opacity-90 transition-opacity"
                      >
                        <Wallet className="w-4 h-4" />
                        <span>Go to Wallet to Fund Account</span>
                        <ArrowRight className="w-4 h-4" />
                      </Link>
                    </div>
                  )}
                </div>

                {/* Action Button: Disabled if no Sync Agent, insufficient balance, or full capacity */}
                <div className="pt-2">
                  <Button
                    type="button"
                    variant="primary"
                    size="lg"
                    onClick={handleProceedToMT5}
                    disabled={accountsLoading || maxAgents === 0 || !hasEnoughWalletBalance || isFullCapacity}
                    icon={
                      !accountsLoading && maxAgents > 0 && hasEnoughWalletBalance ? (
                        <ArrowRight className="w-4 h-4" />
                      ) : (
                        <Lock className="w-4 h-4" />
                      )
                    }
                    className={`w-full ${
                      accountsLoading || maxAgents === 0 || !hasEnoughWalletBalance ? 'opacity-50 cursor-not-allowed' : ''
                    }`}
                  >
                    {accountsLoading
                      ? 'Checking Sync Agent...'
                      : maxAgents === 0
                        ? 'Sync Agent Required'
                        : hasEnoughWalletBalance
                          ? 'Proceed'
                          : 'Insufficient Balance'}
                  </Button>
                </div>
              </div>
            )}

            {/* ── STEP 2: DROP MT5 LOGINS & RISK CONTROLS ── */}
            {step === 2 && (
              <div className="flex-1 min-h-0 p-4 sm:p-5 space-y-4 overflow-y-auto text-xs animate-fade-in">
                
                {/* Wallet Payment Authorized Pill */}
                <div className="p-3 rounded-xl badge-profit flex flex-wrap items-center justify-between gap-1.5 text-xs font-semibold">
                  <div className="flex items-center gap-2">
                    <CheckCircle2 className="w-4 h-4 shrink-0 text-profit" />
                    <span>Wallet Payment Authorized: ${strategy.monthlyPrice}.00</span>
                  </div>
                  <span className="font-mono-nums text-[10px] opacity-80 break-all">{paymentTxId}</span>
                </div>

                {errorMsg && (
                  <div className="p-3 rounded-xl badge-loss text-xs font-semibold flex items-center gap-2">
                    <AlertCircle className="w-4 h-4 shrink-0" />
                    <span>{errorMsg}</span>
                  </div>
                )}

                <div className="text-left">
                  <h3 className="text-sm font-bold text-theme-primary">
                    Connect Copier MT5 Account
                  </h3>
                  <p className="text-xs text-theme-muted mt-0.5">
                    Trades from <strong>{strategy.traderName}</strong> will execute directly on this MT5 account.
                  </p>
                </div>

                {/* Account Selection from Sync Agents */}
                {savedAccounts.length > 0 && (
                  <div className="surface-elevated rounded-2xl p-3.5 border border-theme-subtle space-y-2">
                    <label className="text-[10px] uppercase font-semibold text-theme-muted block">
                      Select Destination Account ({savedAccounts.length}/{maxAgents} Sync Agents)
                    </label>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      {savedAccounts.map((acc) => (
                        <button
                          key={acc.id}
                          type="button"
                          onClick={() => {
                            setSelectedAccountId(acc.id);
                            setServer(acc.server);
                            setLogin(acc.login);
                          }}
                          className={`p-2.5 rounded-xl border text-left cursor-pointer transition-all ${
                            selectedAccountId === acc.id
                              ? 'badge-profit border-profit font-bold'
                              : 'surface-card border-theme-subtle text-theme-muted'
                          }`}
                        >
                          <div className="flex items-center justify-between">
                            <span className="font-bold text-theme-primary font-mono-nums text-xs">#{acc.login}</span>
                            <span className="text-[9px] text-profit font-mono-nums">${(acc.balance || 0).toFixed(2)}</span>
                          </div>
                          <span className="text-[10px] text-theme-muted block truncate font-mono-nums">{acc.server}</span>
                        </button>
                      ))}

                      {canAddNewAccount && (
                        <button
                          type="button"
                          onClick={() => {
                            setSelectedAccountId('new');
                            setServer('');
                            setLogin('');
                            setPassword('');
                          }}
                          className={`p-2.5 rounded-xl border text-left cursor-pointer transition-all ${
                            selectedAccountId === 'new'
                              ? 'badge-profit border-profit font-bold'
                              : 'surface-card border-theme-subtle text-theme-muted'
                          }`}
                        >
                          <span className="font-bold text-theme-primary text-xs">+ Connect New Account</span>
                          <span className="text-[10px] text-theme-muted block">
                            Sync Agent {savedAccounts.length + 1} of {maxAgents}
                          </span>
                        </button>
                      )}
                    </div>
                  </div>
                )}

                {selectedAccountId === 'new' && !canAddNewAccount && (
                  <div className="p-3.5 rounded-xl border border-warning/30 bg-warning/10 text-xs space-y-2">
                    <div className="font-bold text-warning">
                      Sync Agent Required (${agentPrice.toFixed(0)}/month)
                    </div>
                    <p className="text-theme-muted leading-relaxed">
                      You have 0 free Sync Agents available to connect a new MT5 account. Buy a Sync Agent first on your MT5 Accounts page.
                    </p>
                    <Link
                      href="/my-mt5-accounts"
                      onClick={onClose}
                      className="inline-flex items-center gap-1.5 font-bold text-cyan hover:underline"
                    >
                      Go to Buy Sync Agent (${agentPrice.toFixed(0)}/mo) →
                    </Link>
                  </div>
                )}

                {/* MT5 Account Fields */}
                <div className="surface-elevated rounded-2xl p-4 border border-theme-subtle space-y-3">
                  <div>
                    <div className="flex flex-wrap items-center justify-between gap-1.5 mb-1.5">
                      <label className="text-[10px] uppercase font-semibold text-theme-muted">
                        MT5 Broker Server
                      </label>
                      <div className="flex flex-wrap gap-1">
                        {POPULAR_SERVERS.slice(0, 3).map((ps) => (
                          <button
                            key={ps}
                            type="button"
                            onClick={() => setServer(ps)}
                            className="text-[10px] px-2 py-0.5 rounded surface-card text-theme-muted hover:text-profit transition-colors font-mono-nums cursor-pointer"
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
                      placeholder="e.g. Exness-Real14 or ICMarkets-Live02"
                      className="w-full px-3 py-2 rounded-xl border border-theme-subtle bg-[var(--bg-base)] text-base sm:text-xs font-mono-nums text-theme-primary focus:outline-none focus:border-[var(--border-focus)] transition-colors"
                    />
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-[10px] uppercase font-semibold text-theme-muted mb-1">
                        MT5 Account Login ID
                      </label>
                      <input
                        type="text"
                        required
                        value={login}
                        onChange={(e) => setLogin(e.target.value)}
                        placeholder="e.g. 7729104"
                        className="w-full px-3 py-2 rounded-xl border border-theme-subtle bg-[var(--bg-base)] text-base sm:text-xs font-mono-nums text-theme-primary focus:outline-none focus:border-[var(--border-focus)] transition-colors"
                      />
                    </div>

                    <div>
                      <label className="block text-[10px] uppercase font-semibold text-theme-muted mb-1">
                        MT5 Master Password
                      </label>
                      <input
                        type="password"
                        required
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        placeholder="••••••••••"
                        className="w-full px-3 py-2 rounded-xl border border-theme-subtle bg-[var(--bg-base)] text-base sm:text-xs text-theme-primary focus:outline-none focus:border-[var(--border-focus)] transition-colors"
                      />
                    </div>
                  </div>
                  <p className="text-[10px] text-theme-muted italic">
                    *We need your Master Password so trades can be placed on your account for you. It is stored encrypted.
                  </p>
                </div>

                {/* Risk & Lot Sizing Selector */}
                <div className="surface-elevated rounded-2xl p-4 border border-theme-subtle space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-bold text-theme-primary flex items-center gap-1.5">
                      <Sliders className="w-3.5 h-3.5 text-profit shrink-0" />
                      Risk Sizing Mode
                    </span>
                    <span className="text-[10px] text-profit font-semibold shrink-0">Protected</span>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => setLotMode('PROPORTIONAL')}
                      className={`p-2.5 rounded-xl border text-left cursor-pointer transition-all ${
                        lotMode === 'PROPORTIONAL'
                          ? 'badge-profit border-profit font-bold'
                          : 'surface-card border-theme-subtle text-theme-muted'
                      }`}
                    >
                      <span className="block font-bold text-theme-primary">Proportional Auto-Scale</span>
                      <span className="text-[10px] text-theme-muted">Scale by balance</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => setLotMode('FIXED')}
                      className={`p-2.5 rounded-xl border text-left cursor-pointer transition-all ${
                        lotMode === 'FIXED'
                          ? 'badge-profit border-profit font-bold'
                          : 'surface-card border-theme-subtle text-theme-muted'
                      }`}
                    >
                      <span className="block font-bold text-theme-primary">Fixed Lot</span>
                      <span className="text-[10px] text-theme-muted">Exact lots per trade</span>
                    </button>
                  </div>

                  {lotMode === 'PROPORTIONAL' ? (
                    <div className="space-y-1.5 pt-1">
                      <div className="flex justify-between text-[11px]">
                        <span className="text-theme-muted">Risk Multiplier:</span>
                        <span className="font-bold font-mono-nums text-theme-primary">{lotMultiplier}x</span>
                      </div>
                      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                        {[0.5, 1.0, 1.5, 2.0].map((m) => (
                          <button
                            key={m}
                            type="button"
                            onClick={() => setLotMultiplier(m)}
                            className={`py-2 rounded-lg border font-mono-nums text-center cursor-pointer text-[11px] ${
                              lotMultiplier === m
                                ? 'badge-profit border-profit font-bold'
                                : 'surface-card border-theme-subtle text-theme-muted'
                            }`}
                          >
                            {m}x
                          </button>
                        ))}
                      </div>
                    </div>
                  ) : (
                    <div className="space-y-1.5 pt-1">
                      <div className="flex justify-between text-[11px]">
                        <span className="text-theme-muted">Fixed Lot per Trade:</span>
                        <span className="font-bold font-mono-nums text-theme-primary">{fixedLotSize} Lots</span>
                      </div>
                      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                        {[0.01, 0.05, 0.10, 0.25].map((preset) => (
                          <button
                            key={preset}
                            type="button"
                            onClick={() => setFixedLotSize(preset)}
                            className={`py-2 rounded-lg border font-mono-nums text-center cursor-pointer text-[11px] ${
                              fixedLotSize === preset
                                ? 'badge-profit border-profit font-bold'
                                : 'surface-card border-theme-subtle text-theme-muted'
                            }`}
                          >
                            {preset}
                          </button>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* Equity Stop Floor */}
                  <div className="pt-2 border-t border-theme-subtle flex flex-wrap items-center justify-between gap-2">
                    <div className="min-w-0 flex-1">
                      <span className="font-bold text-theme-primary block">Emergency Equity Stop</span>
                      <span className="text-[10px] text-theme-muted">Liquidate if equity drops below</span>
                    </div>
                    <div className="relative w-28 shrink-0">
                      <span className="absolute left-2.5 top-1/2 -translate-y-1/2 text-theme-muted font-bold">$</span>
                      <input
                        type="number"
                        value={emergencyEquityStop}
                        onChange={(e) => setEmergencyEquityStop(Number(e.target.value))}
                        className="w-full pl-6 pr-2 py-1.5 rounded-lg border border-theme-subtle bg-[var(--bg-base)] text-base sm:text-xs font-mono-nums text-theme-primary font-bold focus:outline-none focus:border-[var(--border-focus)]"
                      />
                    </div>
                  </div>
                </div>

                {/* Step 2 Actions */}
                <div className="pt-2 flex flex-col-reverse sm:flex-row sm:items-center sm:justify-between gap-2.5">
                  <Button
                    type="button"
                    variant="secondary"
                    size="sm"
                    onClick={() => {
                      setErrorMsg('');
                      setStep(1);
                    }}
                    icon={<ChevronLeft className="w-4 h-4" />}
                    className="w-full sm:w-auto"
                  >
                    Back
                  </Button>

                  <Button
                    type="button"
                    variant="primary"
                    size="md"
                    onClick={handleCompleteSubscription}
                    disabled={
                      linking ||
                      accountsLoading ||
                      maxAgents === 0 ||
                      (selectedAccountId === 'new' && !canAddNewAccount) ||
                      !hasEnoughWalletBalance ||
                      !server.trim() ||
                      !login.trim() ||
                      !password.trim()
                    }
                    isLoading={linking}
                    icon={!linking ? <Zap className="w-3.5 h-3.5" /> : undefined}
                    className="w-full sm:flex-1"
                  >
                    Confirm & Start Copying (${strategy.monthlyPrice}.00 from Wallet)
                  </Button>
                </div>

              </div>
            )}
          </>
        )}
      </div>
    </div>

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
