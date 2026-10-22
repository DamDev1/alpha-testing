'use client';

import React, { useState } from 'react';
import { useAuth } from '@/context/AuthContext';
import { useTrading } from '@/context/TradingContext';
import { TraderStrategy, LotSizingMode } from '@/types';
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
  Wallet,
  Building,
  RefreshCw,
  ChevronLeft,
} from 'lucide-react';

interface SubscribeDrawerProps {
  strategy: TraderStrategy | null;
  isOpen: boolean;
  onClose: () => void;
  onSuccess: () => void;
}

const POPULAR_SERVERS = [
  'Exness-Real14',
  'ICMarkets-Live02',
  'FTMO-Server01',
  'ForexTime-Live',
  'Deriv-Server',
];

type PaymentMethod = 'CARD' | 'CRYPTO' | 'BANK';

export default function SubscribeDrawer({ strategy, isOpen, onClose, onSuccess }: SubscribeDrawerProps) {
  const { user } = useAuth();
  const { subscribeToStrategy } = useTrading();

  // Wizard Step State: 1 = Payment Checkout, 2 = Drop MT5 Logins & Risk
  const [step, setStep] = useState<1 | 2>(1);

  // Payment Form State
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('CARD');
  const [cardNumber, setCardNumber] = useState('4242 •••• •••• 4242');
  const [cardExpiry, setCardExpiry] = useState('12/28');
  const [cardCvc, setCardCvc] = useState('888');
  const [paying, setPaying] = useState(false);
  const [paymentTxId, setPaymentTxId] = useState('');

  // MT5 Credentials State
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

  if (!isOpen || !strategy) return null;

  // Step 1: Simulate Payment Processing
  const handleProcessPayment = () => {
    setPaying(true);
    setTimeout(() => {
      setPaying(false);
      setPaymentTxId(`FLW-TX-${Math.floor(10000000 + Math.random() * 90000000)}`);
      setStep(2);
    }, 1200);
  };

  // Step 2: Finalize MT5 Linking & Activate Subscription
  const handleCompleteSubscription = async () => {
    if (!server.trim() || !login.trim() || !password.trim()) return;

    setLinking(true);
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
    });
    setLinking(false);
    setSuccess(true);

    setTimeout(() => {
      setSuccess(false);
      setStep(1);
      setServer('');
      setLogin('');
      setPassword('');
      onClose();
      onSuccess();
    }, 2200);
  };

  const handleCloseModal = () => {
    setStep(1);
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
                1. Monthly Payment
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
                2. Drop MT5 Logins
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
                Your account is now copying trades from <strong>{strategy.traderName}</strong>. All executions will mirror automatically within milliseconds.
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
                
                {/* Order Summary Card */}
                <div className="surface-elevated rounded-2xl p-4 border border-theme-subtle space-y-3">
                  <div className="flex items-center justify-between pb-2 border-b border-theme-subtle">
                    <span className="text-theme-muted">Strategy Subscription</span>
                    <span className="font-bold text-theme-primary">{strategy.strategyTitle}</span>
                  </div>

                  <div className="flex items-center justify-between pb-2 border-b border-theme-subtle">
                    <span className="text-theme-muted">Billing Cycle</span>
                    <span className="text-theme-secondary font-mono-nums">30 Days (Auto-renew)</span>
                  </div>

                  <div className="flex items-center justify-between pt-1">
                    <span className="text-xs uppercase font-bold text-theme-primary">Total Due Now</span>
                    <span className="text-2xl font-black font-mono-nums text-profit">
                      ${strategy.monthlyPrice}.00
                    </span>
                  </div>
                </div>

                {/* Payment Method Selector */}
                <div className="space-y-2">
                  <label className="text-[10px] uppercase font-bold tracking-wider text-theme-muted block">
                    Select Payment Method
                  </label>

                  <div className="grid grid-cols-3 gap-2">
                    <button
                      type="button"
                      onClick={() => setPaymentMethod('CARD')}
                      className={`p-3 rounded-xl border text-center transition-all cursor-pointer ${
                        paymentMethod === 'CARD'
                          ? 'border-profit badge-profit font-bold'
                          : 'surface-elevated border-theme-subtle text-theme-muted hover:text-theme-primary'
                      }`}
                    >
                      <CreditCard className="w-4 h-4 mx-auto mb-1 text-profit" />
                      <span className="block text-[11px]">Card</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => setPaymentMethod('CRYPTO')}
                      className={`p-3 rounded-xl border text-center transition-all cursor-pointer ${
                        paymentMethod === 'CRYPTO'
                          ? 'border-profit badge-profit font-bold'
                          : 'surface-elevated border-theme-subtle text-theme-muted hover:text-theme-primary'
                      }`}
                    >
                      <Wallet className="w-4 h-4 mx-auto mb-1 text-cyan" />
                      <span className="block text-[11px]">USDT (TRC20)</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => setPaymentMethod('BANK')}
                      className={`p-3 rounded-xl border text-center transition-all cursor-pointer ${
                        paymentMethod === 'BANK'
                          ? 'border-profit badge-profit font-bold'
                          : 'surface-elevated border-theme-subtle text-theme-muted hover:text-theme-primary'
                      }`}
                    >
                      <Building className="w-4 h-4 mx-auto mb-1 text-warning" />
                      <span className="block text-[11px]">Transfer</span>
                    </button>
                  </div>
                </div>

                {/* Payment Input Details */}
                {paymentMethod === 'CARD' && (
                  <div className="surface-elevated rounded-2xl p-4 border border-theme-subtle space-y-3">
                    <div>
                      <label className="text-[10px] uppercase font-semibold text-theme-muted mb-1 block">
                        Card Number
                      </label>
                      <input
                        type="text"
                        value={cardNumber}
                        onChange={(e) => setCardNumber(e.target.value)}
                        placeholder="4242 4242 4242 4242"
                        className="w-full px-3 py-2 rounded-xl border border-theme-subtle bg-[var(--bg-base)] text-xs font-mono-nums text-theme-primary focus:outline-none focus:border-[var(--border-focus)]"
                      />
                    </div>

                    <div className="grid grid-cols-2 gap-3">
                      <div>
                        <label className="text-[10px] uppercase font-semibold text-theme-muted mb-1 block">
                          Expiry
                        </label>
                        <input
                          type="text"
                          value={cardExpiry}
                          onChange={(e) => setCardExpiry(e.target.value)}
                          placeholder="MM/YY"
                          className="w-full px-3 py-2 rounded-xl border border-theme-subtle bg-[var(--bg-base)] text-xs font-mono-nums text-theme-primary focus:outline-none focus:border-[var(--border-focus)]"
                        />
                      </div>
                      <div>
                        <label className="text-[10px] uppercase font-semibold text-theme-muted mb-1 block">
                          CVC
                        </label>
                        <input
                          type="password"
                          value={cardCvc}
                          onChange={(e) => setCardCvc(e.target.value)}
                          placeholder="•••"
                          className="w-full px-3 py-2 rounded-xl border border-theme-subtle bg-[var(--bg-base)] text-xs font-mono-nums text-theme-primary focus:outline-none focus:border-[var(--border-focus)]"
                        />
                      </div>
                    </div>
                  </div>
                )}

                {paymentMethod === 'CRYPTO' && (
                  <div className="surface-elevated rounded-2xl p-4 border border-theme-subtle space-y-2">
                    <span className="text-[10px] text-theme-muted uppercase font-bold block">
                      Send Exactly ${strategy.monthlyPrice} USDT (TRC-20)
                    </span>
                    <div className="p-2.5 rounded-xl surface-card border border-theme-subtle font-mono-nums text-[11px] break-all text-theme-primary">
                      TX9yXz74AbC118zQqK8820MmnPkQv8104
                    </div>
                    <span className="text-[10px] text-profit font-semibold block">
                      ⚡ Instant auto-detection on blockchain network
                    </span>
                  </div>
                )}

                {paymentMethod === 'BANK' && (
                  <div className="surface-elevated rounded-2xl p-4 border border-theme-subtle space-y-2 text-[11px]">
                    <span className="text-[10px] text-theme-muted uppercase font-bold block">
                      Instant Bank Account Transfer
                    </span>
                    <p className="text-theme-secondary">
                      Bank: <strong>Zenith Bank / Flutterwave Virtual</strong><br />
                      Account: <strong className="font-mono-nums text-theme-primary">8820194821</strong>
                    </p>
                  </div>
                )}

                <div className="p-3 rounded-xl surface-elevated text-[11px] text-theme-muted flex items-start gap-2">
                  <Shield className="w-4 h-4 text-profit shrink-0 mt-0.5" />
                  <span>
                    Secured by 256-bit encryption. <strong>Step 2 allows you to drop your MT5 account logins</strong> to link auto-copying immediately after payment.
                  </span>
                </div>

                {/* CTA to Step 2 */}
                <div className="pt-2">
                  <button
                    type="button"
                    onClick={handleProcessPayment}
                    disabled={paying}
                    className="w-full py-3.5 rounded-xl btn-cta text-xs font-bold flex items-center justify-center gap-2 cursor-pointer shadow-lg hover:scale-[1.02] active:scale-[0.98] transition-transform disabled:opacity-50"
                  >
                    {paying ? (
                      <>
                        <RefreshCw className="w-4 h-4 animate-spin" />
                        Authorizing ${strategy.monthlyPrice} Payment...
                      </>
                    ) : (
                      <>
                        <Lock className="w-4 h-4" />
                        Pay ${strategy.monthlyPrice} & Drop MT5 Logins
                        <ArrowRight className="w-4 h-4" />
                      </>
                    )}
                  </button>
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
                    <span>Payment Confirmed (${strategy.monthlyPrice}/mo)</span>
                  </div>
                  <span className="font-mono-nums text-[10px] opacity-80">{paymentTxId}</span>
                </div>

                <div className="text-left">
                  <h3 className="text-sm font-bold text-theme-primary">
                    Now Drop Your MT5 Copier Account Logins
                  </h3>
                  <p className="text-xs text-theme-muted mt-0.5">
                    Trades placed by {strategy.traderName} will execute automatically on this MT5 account.
                  </p>
                </div>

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
                        MT5 Account Login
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
                  <button
                    type="button"
                    onClick={() => setStep(1)}
                    className="py-2.5 px-3 rounded-xl surface-elevated text-xs font-semibold text-theme-muted hover:text-theme-primary flex items-center gap-1 cursor-pointer"
                  >
                    <ChevronLeft className="w-4 h-4" />
                    Back
                  </button>

                  <button
                    type="button"
                    onClick={handleCompleteSubscription}
                    disabled={linking || !server.trim() || !login.trim() || !password.trim()}
                    className="flex-1 py-3 px-5 rounded-xl btn-cta text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer shadow-lg hover:scale-[1.02] active:scale-[0.98] transition-transform disabled:opacity-50 disabled:cursor-not-allowed"
                  >
                    {linking ? (
                      <>
                        <RefreshCw className="w-4 h-4 animate-spin" />
                        Verifying MT5 Execution...
                      </>
                    ) : (
                      <>
                        <Zap className="w-3.5 h-3.5" />
                        Complete Link & Start Copying
                      </>
                    )}
                  </button>
                </div>

              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
}
