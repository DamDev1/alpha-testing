'use client';

import React, { useState, useEffect } from 'react';
import { useAuth } from '@/context/AuthContext';
import { useTrading } from '@/context/TradingContext';
import { TraderStrategy, LotSizingMode } from '@/types';
import { useCopierAccounts } from '@/lib/queries';
import { Button, Input, Card, Badge } from '@/components/ui';
import {
  X,
  Lock,
  ArrowRight,
  Zap,
  CheckCircle2,
  DollarSign,
  Shield,
  Sliders,
  AlertTriangle,
  Server,
  CreditCard,
  Building,
  RefreshCw,
  ChevronLeft,
  AlertCircle,
  Wallet,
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

  // Wizard Step State: 1 = Payment Checkout, 2 = Drop MT5 Logins & Risk
  const [step, setStep] = useState<1 | 2>(1);

  // Payment State
  const [paying, setPaying] = useState(false);
  const [paymentTxId, setPaymentTxId] = useState('');
  const [paidViaWallet, setPaidViaWallet] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  // MT5 Credentials State (Copier's MT5 Account to receive trades)
  const [server, setServer] = useState('');
  const [login, setLogin] = useState('');
  const [password, setPassword] = useState('');

  // Risk & Lot Sizing Management State
  const [lotMode, setLotMode] = useState<LotSizingMode>('PROPORTIONAL');
  const [lotMultiplier, setLotMultiplier] = useState<number>(1.0);
  const [fixedLotSize, setFixedLotSize] = useState<number>(0.05);
  const [enableEquityStop, setEnableEquityStop] = useState<boolean>(true);
  const [emergencyEquityStop, setEmergencyEquityStop] = useState<number>(500);
  const [maxOpenTrades, setMaxOpenTrades] = useState<number>(3);

  const [linking, setLinking] = useState(false);
  const [success, setSuccess] = useState(false);

  // Auto-cached copier accounts via TanStack Query
  const { data: accountsData } = useCopierAccounts();
  const savedAccounts = accountsData?.accounts || [];
  const [selectedAccountId, setSelectedAccountId] = useState<string>('new');

  // Dynamic Flutterwave v3 checkout script injection
  useEffect(() => {
    if (typeof window !== 'undefined') {
      const scriptId = 'flutterwave-checkout-v3-script';
      if (!document.getElementById(scriptId)) {
        const script = document.createElement('script');
        script.id = scriptId;
        script.src = 'https://checkout.flutterwave.com/v3.js';
        script.async = true;
        document.body.appendChild(script);
      }
    }
  }, []);

  // Pre-fill copier MT5 accounts if available
  useEffect(() => {
    if (isOpen && savedAccounts.length > 0 && selectedAccountId === 'new') {
      setSelectedAccountId(savedAccounts[0].id);
      setServer(savedAccounts[0].server || '');
      setLogin(savedAccounts[0].login || '');
    }
  }, [isOpen, savedAccounts, selectedAccountId]);

  if (!isOpen || !strategy) return null;

  const isFullCapacity = (strategy.subscribersCount || 0) >= 5;
  const traderRevenue = (strategy.monthlyPrice * 0.9).toFixed(2);
  const platformRevenue = (strategy.monthlyPrice * 0.1).toFixed(2);
  const hasEnoughWalletBalance = walletBalance >= strategy.monthlyPrice;

  // Step 1A: Pay directly with Copy Trader Subscription Wallet Balance (including refunded credits!)
  const handleWalletCheckout = () => {
    if (isFullCapacity) {
      setErrorMsg('This strategy has reached its 5-copier maximum capacity.');
      return;
    }
    if (!hasEnoughWalletBalance) {
      setErrorMsg(
        `Insufficient Subscription Wallet balance ($${walletBalance.toFixed(2)} available; $${strategy.monthlyPrice} required).`
      );
      return;
    }
    setErrorMsg('');
    setPaidViaWallet(true);
    setPaymentTxId(`WALLET-ESCROW-${Date.now()}`);
    setStep(2);
  };

  // Step 1B: Trigger Flutterwave Checkout Modal
  const handleFlutterwaveCheckout = () => {
    if (isFullCapacity) {
      setErrorMsg('This strategy has reached its 5-copier maximum capacity.');
      return;
    }

    setErrorMsg('');
    setPaidViaWallet(false);
    setPaying(true);

    const publicKey = process.env.NEXT_PUBLIC_FLUTTERWAVE_PUBLIC_KEY;
    const txRef = `ALPHASYNC-${Date.now()}-${Math.floor(1000 + Math.random() * 9000)}`;

    if (
      typeof window !== 'undefined' &&
      typeof (window as any).FlutterwaveCheckout === 'function' &&
      publicKey &&
      publicKey.trim().length > 0
    ) {
      try {
        (window as any).FlutterwaveCheckout({
          public_key: publicKey.trim(),
          tx_ref: txRef,
          amount: strategy.monthlyPrice,
          currency: 'USD',
          payment_options: 'card, banktransfer, ussd',
          customer: {
            email: user?.email || 'copier@alphasync.io',
            name: user?.name || 'AlphaSync Copier',
          },
          customizations: {
            title: 'AlphaSync Copier Subscription',
            description: `30-day copy trading access to ${strategy.strategyTitle}`,
            logo: 'https://alphasync.io/favicon.ico',
          },
          callback: async function (response: any) {
            try {
              const verifyRes = await fetch('/api/payments/flutterwave-verify', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                  transaction_id: response.transaction_id,
                  tx_ref: response.tx_ref || txRef,
                  strategyId: strategy.id,
                }),
              });

              const verifyData = await verifyRes.json();
              if (verifyRes.ok && verifyData.verified) {
                setPaymentTxId(response.tx_ref || txRef);
                setPaying(false);
                setStep(2);
              } else {
                setPaying(false);
                setErrorMsg(verifyData.error || 'Payment verification failed at gateway.');
              }
            } catch {
              setPaying(false);
              setErrorMsg('Network error verifying payment with gateway.');
            }
          },
          onclose: function () {
            setPaying(false);
          },
        });
        return;
      } catch (err) {
        console.warn('Flutterwave modal failed, continuing to sandbox verification', err);
      }
    }

    // Sandbox / Test fallback if Flutterwave keys are not yet added to .env.local
    setTimeout(async () => {
      try {
        const verifyRes = await fetch('/api/payments/flutterwave-verify', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            tx_ref: txRef,
            strategyId: strategy.id,
          }),
        });

        const verifyData = await verifyRes.json();
        if (verifyRes.ok && verifyData.verified) {
          setPaymentTxId(txRef);
          setPaying(false);
          setStep(2);
        } else {
          setPaying(false);
          setErrorMsg(verifyData.error || 'Failed to authorize test payment.');
        }
      } catch {
        setPaymentTxId(txRef);
        setPaying(false);
        setStep(2);
      }
    }, 1200);
  };

  // Step 2: Finalize MT5 Linking & Activate Subscription
  const handleCompleteSubscription = async () => {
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
        flutterwaveRef: paymentTxId || `FLW-${Date.now()}`,
        payWithWallet: paidViaWallet,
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
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-[var(--bg-overlay)] backdrop-blur-md p-0 sm:p-4 animate-fade-in">
      <div className="w-full sm:max-w-lg surface-card rounded-t-3xl sm:rounded-3xl shadow-2xl overflow-hidden flex flex-col text-theme-primary border border-theme-subtle animate-fade-in-up max-h-[92vh]">

        {/* ── HEADER ── */}
        <div className="p-4 sm:p-5 border-b border-theme-subtle flex items-center justify-between bg-[var(--bg-elevated)]/40">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-[#00f576] to-[#00e5ff] flex items-center justify-center font-black text-sm text-black shrink-0 shadow-md">
              {strategy.traderName.slice(0, 2).toUpperCase()}
            </div>
            <div>
              <h2 className="text-sm sm:text-base font-bold text-theme-primary">
                Subscribe to {strategy.traderName}
              </h2>
              <p className="text-xs text-theme-muted">{strategy.strategyTitle}</p>
            </div>
          </div>
          <button
            onClick={handleCloseModal}
            className="p-1.5 rounded-xl surface-elevated text-theme-muted hover:text-theme-primary hover:bg-[var(--bg-elevated)] transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* ── 2-STEP PROGRESS STEPPER ── */}
        {!success && (
          <div className="px-5 py-3 border-b border-theme-subtle bg-[var(--bg-surface)] flex items-center justify-between text-xs font-semibold">
            <div className="flex items-center gap-2">
              <span
                className={`w-5 h-5 rounded-full flex items-center justify-center text-[10px] font-bold ${
                  step === 1 ? 'badge-profit font-black' : 'bg-profit/20 text-profit'
                }`}
              >
                {step > 1 ? <CheckCircle2 className="w-3.5 h-3.5" /> : '1'}
              </span>
              <span className={step === 1 ? 'text-theme-primary font-bold' : 'text-theme-muted'}>
                1. Flutterwave Checkout
              </span>
            </div>

            <div className="w-12 h-0.5 bg-theme-subtle" />

            <div className="flex items-center gap-2">
              <span
                className={`w-5 h-5 rounded-full flex items-center justify-center text-[10px] font-bold ${
                  step === 2 ? 'badge-profit font-black' : 'surface-elevated text-theme-muted'
                }`}
              >
                2
              </span>
              <span className={step === 2 ? 'text-theme-primary font-bold' : 'text-theme-muted'}>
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
              <h3 className="text-base font-black text-theme-primary">Payment & MT5 Sync Complete!</h3>
              <p className="text-xs text-theme-muted mt-1 max-w-sm mx-auto">
                Your account is now copying trades from <strong>{strategy.traderName}</strong>. The Cloud VPS will mirror all executions in real-time.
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
            {/* ── STEP 1: PAYMENT CHECKOUT ── */}
            {step === 1 && (
              <div className="p-4 sm:p-5 space-y-4 overflow-y-auto max-h-[70vh] text-xs animate-fade-in">
                
                {/* 5-Copier Guardrail Notification if Full */}
                {isFullCapacity && (
                  <div className="p-3.5 rounded-xl badge-loss flex items-center gap-2.5 text-xs font-semibold">
                    <AlertTriangle className="w-4 h-4 shrink-0 text-loss" />
                    <span>
                      <strong>Copier Limit Reached:</strong> This strategy is at max capacity (5/5 copiers) for Phase 1. New subscriptions are currently paused.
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
                    <span className="text-theme-muted">Strategy</span>
                    <span className="font-bold text-theme-primary">{strategy.strategyTitle}</span>
                  </div>

                  <div className="flex items-center justify-between pb-2 border-b border-theme-subtle">
                    <span className="text-theme-muted">Billing Cycle</span>
                    <span className="text-theme-secondary font-mono-nums">30 Days (Direct MT5 Cloud Mirroring)</span>
                  </div>

                  <div className="flex items-center justify-between pb-2 border-b border-theme-subtle">
                    <span className="text-theme-muted">Revenue Split Breakdown</span>
                    <span className="text-theme-muted font-mono-nums text-[11px]">
                      90% Trader (${traderRevenue}) • 10% Platform (${platformRevenue})
                    </span>
                  </div>

                  <div className="flex items-center justify-between pt-1">
                    <span className="text-xs uppercase font-bold text-theme-primary">Total Locked in 30D Escrow</span>
                    <span className="text-2xl font-black font-mono-nums text-profit">
                      ${strategy.monthlyPrice}.00
                    </span>
                  </div>
                </div>

                {/* Copy Trader Subscription Wallet Option */}
                <div className="p-4 rounded-2xl surface-elevated border border-profit/30 bg-gradient-to-r from-profit/10 to-transparent space-y-2.5">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <Wallet className="w-4 h-4 text-profit" />
                      <span className="text-xs font-bold text-theme-primary">
                        Your Subscription Wallet Balance
                      </span>
                    </div>
                    <span className="text-sm font-black font-mono-nums text-profit">
                      ${walletBalance.toFixed(2)}
                    </span>
                  </div>
                  <p className="text-[11px] text-theme-muted leading-relaxed">
                    <strong>1-Month Win-Guarantee:</strong> Your fee is held in 30-day escrow. If <strong>{strategy.traderName}</strong> does not win in the next 1 month, 100% of this fee is refunded to your Subscription Wallet so you can subscribe to another verified trader.
                  </p>
                  {hasEnoughWalletBalance && (
                    <Button
                      type="button"
                      variant="primary"
                      size="md"
                      onClick={handleWalletCheckout}
                      disabled={isFullCapacity}
                      icon={<Wallet className="w-4 h-4" />}
                      className="w-full mt-1"
                    >
                      Pay ${strategy.monthlyPrice} from Subscription Wallet
                    </Button>
                  )}
                </div>

                {/* Flutterwave Payment Badge */}
                <div className="p-4 rounded-2xl surface-elevated border border-[#f5a623]/30 bg-gradient-to-r from-[#f5a623]/10 to-transparent space-y-2">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <CreditCard className="w-5 h-5 text-[#f5a623]" />
                      <span className="text-sm font-bold text-theme-primary">
                        Flutterwave Payment Gateway
                      </span>
                    </div>
                    <span className="text-[10px] uppercase px-2 py-0.5 rounded-full bg-[#f5a623]/20 text-[#f5a623] font-black">
                      Verified
                    </span>
                  </div>
                  <p className="text-[11px] text-theme-muted leading-relaxed">
                    Supports <strong>Debit/Credit Cards (Visa, Mastercard, Verve)</strong>, <strong>Bank Transfers</strong>, <strong>Apple Pay / Google Pay</strong>, and <strong>USSD</strong>. Transactions are 256-bit encrypted.
                  </p>
                </div>

                <div className="p-3 rounded-xl surface-elevated text-[11px] text-theme-muted flex items-start gap-2">
                  <Shield className="w-4 h-4 text-profit shrink-0 mt-0.5" />
                  <span>
                    Zero installation needed. Immediately after completing payment, Step 2 allows you to connect your MT5 account logins to begin copying trades instantly.
                  </span>
                </div>

                {/* Flutterwave Payment Button */}
                <div className="pt-2">
                  <Button
                    type="button"
                    variant={hasEnoughWalletBalance ? 'secondary' : 'primary'}
                    size="lg"
                    onClick={handleFlutterwaveCheckout}
                    disabled={paying || isFullCapacity}
                    isLoading={paying}
                    icon={!paying ? <Lock className="w-4 h-4" /> : undefined}
                    className="w-full"
                  >
                    Pay ${strategy.monthlyPrice} with Flutterwave
                  </Button>
                </div>
              </div>
            )}

            {/* ── STEP 2: DROP MT5 LOGINS & RISK CONTROLS ── */}
            {step === 2 && (
              <div className="p-4 sm:p-5 space-y-4 overflow-y-auto max-h-[70vh] text-xs animate-fade-in">
                
                {/* Payment Confirmation Pill */}
                <div className="p-3 rounded-xl badge-profit flex items-center justify-between text-xs font-semibold">
                  <div className="flex items-center gap-2">
                    <CheckCircle2 className="w-4 h-4 text-profit" />
                    <span>Flutterwave Payment Confirmed (${strategy.monthlyPrice}/mo)</span>
                  </div>
                  <span className="font-mono-nums text-[10px] opacity-80">{paymentTxId}</span>
                </div>

                {errorMsg && (
                  <div className="p-3 rounded-xl badge-loss text-xs font-semibold flex items-center gap-2">
                    <AlertCircle className="w-4 h-4 shrink-0" />
                    <span>{errorMsg}</span>
                  </div>
                )}

                <div className="text-left">
                  <h3 className="text-sm font-bold text-theme-primary">
                    Drop Your MT5 Copier Account Logins
                  </h3>
                  <p className="text-xs text-theme-muted mt-0.5">
                    Trades from <strong>{strategy.traderName}</strong> will execute directly on this MT5 account.
                  </p>
                </div>

                {/* Account Selection from Multi-Account Slots */}
                {savedAccounts.length > 0 && (
                  <div className="surface-elevated rounded-2xl p-3.5 border border-theme-subtle space-y-2">
                    <label className="text-[10px] uppercase font-semibold text-theme-muted block">
                      Select Destination Account ({savedAccounts.length}/3 Connected)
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

                      {savedAccounts.length < 3 && (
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
                          <span className="text-[10px] text-theme-muted block">Slot {savedAccounts.length + 1} of 3</span>
                        </button>
                      )}
                    </div>
                  </div>
                )}

                {/* MT5 Account Fields */}
                <div className="surface-elevated rounded-2xl p-4 border border-theme-subtle space-y-3">
                  <div>
                    <div className="flex items-center justify-between mb-1">
                      <label className="text-[10px] uppercase font-semibold text-theme-muted">
                        MT5 Broker Server
                      </label>
                      <div className="flex gap-1">
                        {POPULAR_SERVERS.slice(0, 3).map((ps) => (
                          <button
                            key={ps}
                            type="button"
                            onClick={() => setServer(ps)}
                            className="text-[9px] px-1.5 py-0.5 rounded surface-card text-theme-muted hover:text-profit transition-colors font-mono-nums"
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
                      className="w-full px-3 py-2 rounded-xl border border-theme-subtle bg-[var(--bg-base)] text-xs font-mono-nums text-theme-primary focus:outline-none focus:border-[var(--border-focus)] transition-colors"
                    />
                  </div>

                  <div className="grid grid-cols-2 gap-3">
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
                        className="w-full px-3 py-2 rounded-xl border border-theme-subtle bg-[var(--bg-base)] text-xs font-mono-nums text-theme-primary focus:outline-none focus:border-[var(--border-focus)] transition-colors"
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
                        className="w-full px-3 py-2 rounded-xl border border-theme-subtle bg-[var(--bg-base)] text-xs text-theme-primary focus:outline-none focus:border-[var(--border-focus)] transition-colors"
                      />
                    </div>
                  </div>
                  <p className="text-[10px] text-theme-muted italic">
                    *Master Password is required so the trade copier worker can place buy/sell orders on your behalf.
                  </p>
                </div>

                {/* Risk & Lot Sizing Selector */}
                <div className="surface-elevated rounded-2xl p-4 border border-theme-subtle space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-theme-primary flex items-center gap-1.5">
                      <Sliders className="w-3.5 h-3.5 text-profit" />
                      Risk Sizing Mode
                    </span>
                    <span className="text-[10px] text-profit font-semibold">Protected</span>
                  </div>

                  <div className="grid grid-cols-2 gap-2">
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
                      <div className="grid grid-cols-4 gap-2">
                        {[0.5, 1.0, 1.5, 2.0].map((m) => (
                          <button
                            key={m}
                            type="button"
                            onClick={() => setLotMultiplier(m)}
                            className={`py-1 rounded-lg border font-mono-nums text-center cursor-pointer text-[10px] ${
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
                      <div className="grid grid-cols-4 gap-2">
                        {[0.01, 0.05, 0.10, 0.25].map((preset) => (
                          <button
                            key={preset}
                            type="button"
                            onClick={() => setFixedLotSize(preset)}
                            className={`py-1 rounded-lg border font-mono-nums text-center cursor-pointer text-[10px] ${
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
                  <div className="pt-2 border-t border-theme-subtle flex items-center justify-between">
                    <div>
                      <span className="font-bold text-theme-primary block">Emergency Equity Stop</span>
                      <span className="text-[10px] text-theme-muted">Liquidate if equity drops below</span>
                    </div>
                    <div className="relative w-24">
                      <span className="absolute left-2.5 top-1/2 -translate-y-1/2 text-theme-muted font-bold">$</span>
                      <input
                        type="number"
                        value={emergencyEquityStop}
                        onChange={(e) => setEmergencyEquityStop(Number(e.target.value))}
                        className="w-full pl-6 pr-2 py-1.5 rounded-lg border border-theme-subtle bg-[var(--bg-base)] text-xs font-mono-nums text-theme-primary font-bold focus:outline-none focus:border-[var(--border-focus)]"
                      />
                    </div>
                  </div>
                </div>

                {/* Step 2 Actions */}
                <div className="pt-2 flex items-center justify-between gap-3">
                  <Button
                    type="button"
                    variant="secondary"
                    size="sm"
                    onClick={() => {
                      setErrorMsg('');
                      setStep(1);
                    }}
                    icon={<ChevronLeft className="w-4 h-4" />}
                  >
                    Back
                  </Button>

                  <Button
                    type="button"
                    variant="primary"
                    size="md"
                    onClick={handleCompleteSubscription}
                    disabled={linking || !server.trim() || !login.trim() || !password.trim()}
                    isLoading={linking}
                    icon={!linking ? <Zap className="w-3.5 h-3.5" /> : undefined}
                    className="flex-1"
                  >
                    Complete Link & Start Copying
                  </Button>
                </div>

              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
}
