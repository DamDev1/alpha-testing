'use client';

import React, { useState } from 'react';
import { useAuth } from '@/context/AuthContext';
import { useTrading } from '@/context/TradingContext';
import { TraderStrategy } from '@/types';
import { 
  X, 
  Lock, 
  CreditCard, 
  ArrowRight, 
  Zap, 
  ShieldCheck, 
  TrendingUp, 
  Sliders, 
  AlertTriangle,
  CheckCircle2
} from 'lucide-react';

interface CopyDrawerProps {
  strategy: TraderStrategy | null;
  isOpen: boolean;
  onClose: () => void;
  onSuccess: () => void;
}

export default function CopyDrawer({ strategy, isOpen, onClose, onSuccess }: CopyDrawerProps) {
  const { user } = useAuth();
  const { subscribeToStrategy } = useTrading();

  const [step, setStep] = useState<1 | 2>(1);
  const [server, setServer] = useState('Exness-Real14');
  const [login, setLogin] = useState('');
  const [password, setPassword] = useState('');
  const [lotSize, setLotSize] = useState<number>(0.05);
  const [emergencyStop, setEmergencyStop] = useState<number>(15); // 15% drawdown
  const [loading, setLoading] = useState(false);
  const [successMode, setSuccessMode] = useState(false);

  if (!isOpen || !strategy) return null;

  const platformFee = Number((strategy.monthlyPrice * 0.2).toFixed(2));
  const traderPayout = Number((strategy.monthlyPrice * 0.8).toFixed(2));

  // Dynamic live calculation based on lot size
  const estimatedDailyPips = 25;
  const estimatedDailyProfit = Number((lotSize * estimatedDailyPips * 10).toFixed(2));
  const estimatedMonthlyProfit = Number((estimatedDailyProfit * 22).toFixed(2));
  const estimatedMarginNeeded = Math.round(lotSize * 2500);

  const getRiskTier = (lots: number) => {
    if (lots <= 0.05) return { label: 'Conservative', color: 'text-profit', badge: 'badge-profit' };
    if (lots <= 0.15) return { label: 'Balanced', color: 'text-warning', badge: 'badge-warning' };
    return { label: 'Aggressive High Alpha', color: 'text-loss', badge: 'badge-loss' };
  };

  const riskTier = getRiskTier(lotSize);

  const handleSubscribe = async () => {
    setLoading(true);
    await subscribeToStrategy({
      copierUserId: user?.id || 'guest_user',
      copierEmail: user?.email || 'copier@domain.com',
      strategyId: strategy.id,
      mt5Server: server,
      mt5Login: login || '7729104',
      mt5MasterPassword: password || 'sample_pass',
      lotSize,
      emergencyStopEquity: emergencyStop,
    });
    setLoading(false);
    setSuccessMode(true);
    setTimeout(() => {
      setSuccessMode(false);
      onClose();
      onSuccess();
    }, 1500);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-[var(--bg-overlay)] backdrop-blur-sm p-0 sm:p-4">
      <div className="w-full sm:max-w-lg surface-card rounded-t-3xl sm:rounded-3xl shadow-2xl overflow-hidden flex flex-col text-theme-primary border border-theme-subtle">
        
        {/* Header */}
        <div className="p-4 sm:p-5 border-b border-theme-subtle flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl btn-cta flex items-center justify-center font-black text-sm shrink-0">
              {strategy.traderName.slice(0, 2).toUpperCase()}
            </div>
            <div>
              <div className="flex items-center gap-1.5">
                <span className="text-xs uppercase font-extrabold text-theme-muted tracking-wider">
                  Copy Alpha
                </span>
                <span className="px-1.5 py-0.2 rounded text-[9px] font-bold badge-profit">
                  +{strategy.gainPercent}% 30D
                </span>
              </div>
              <h2 className="text-base font-extrabold text-theme-primary">
                {strategy.strategyTitle}
              </h2>
            </div>
          </div>

          <button
            onClick={onClose}
            className="p-1.5 rounded-xl text-theme-muted hover:text-theme-primary hover:bg-[var(--bg-elevated)] transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Success Splash */}
        {successMode ? (
          <div className="p-8 text-center space-y-4">
            <div className="w-16 h-16 rounded-2xl badge-profit flex items-center justify-center mx-auto text-profit animate-bounce">
              <CheckCircle2 className="w-10 h-10" />
            </div>
            <div>
              <h3 className="text-lg font-black text-theme-primary">
                Copying Activated!
              </h3>
              <p className="text-xs text-theme-muted mt-1 max-w-sm mx-auto">
                Your MT5 account is linked to {strategy.traderName}. All trades will replicate at {lotSize} lots with Option A safety cut-off armed.
              </p>
            </div>
          </div>
        ) : (
          <>
            {/* Step Selector Tabs */}
            <div className="px-5 py-2.5 surface-elevated border-b border-theme-subtle flex items-center justify-between text-xs font-bold text-theme-muted">
              <button
                onClick={() => setStep(1)}
                className={`flex items-center gap-1.5 cursor-pointer ${
                  step === 1 ? 'text-theme-primary border-b-2 border-profit pb-0.5' : ''
                }`}
              >
                1. Sizing &amp; Risk Slider
              </button>
              <button
                onClick={() => setStep(2)}
                className={`flex items-center gap-1.5 cursor-pointer ${
                  step === 2 ? 'text-theme-primary border-b-2 border-profit pb-0.5' : ''
                }`}
              >
                2. MT5 Auth &amp; Billing
              </button>
            </div>

            {/* Modal Body */}
            <div className="p-5 space-y-5 max-h-[72vh] overflow-y-auto">
              
              {/* STEP 1: INTERACTIVE LOT SIZE SLIDER & RISK SIMULATOR */}
              {step === 1 && (
                <div className="space-y-4">
                  
                  {/* Interactive Slider Box */}
                  <div className="surface-elevated p-4 rounded-2xl border border-theme-subtle space-y-3">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-bold uppercase tracking-wider text-theme-muted">
                        Fixed Lot Size (Per Trade)
                      </span>
                      <span className={`px-2 py-0.5 rounded-md text-[10px] font-black uppercase ${riskTier.badge}`}>
                        {riskTier.label}
                      </span>
                    </div>

                    <div className="flex items-baseline justify-between pt-1">
                      <span className="text-3xl font-black font-mono-nums text-theme-primary">
                        {lotSize.toFixed(2)}{' '}
                        <span className="text-sm font-semibold text-theme-muted">Lots</span>
                      </span>
                      <span className="text-xs font-mono-nums text-theme-muted">
                        Min: 0.01 &bull; Max: 1.00
                      </span>
                    </div>

                    {/* The Range Slider */}
                    <input
                      type="range"
                      min="0.01"
                      max="1.00"
                      step="0.01"
                      value={lotSize}
                      onChange={(e) => setLotSize(parseFloat(e.target.value))}
                      className="w-full accent-[var(--profit)] cursor-pointer h-2 bg-[var(--bg-base)] rounded-lg"
                    />

                    {/* Quick Preset Buttons */}
                    <div className="grid grid-cols-4 gap-2 pt-1">
                      {[0.02, 0.05, 0.10, 0.25].map((preset) => (
                        <button
                          key={preset}
                          type="button"
                          onClick={() => setLotSize(preset)}
                          className={`py-1.5 rounded-lg text-xs font-mono-nums font-bold border transition-all cursor-pointer ${
                            lotSize === preset
                              ? 'badge-profit border-profit'
                              : 'surface-card border-theme-subtle text-theme-muted hover:text-theme-primary'
                          }`}
                        >
                          {preset} Lots
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Live Profit Simulation Grid */}
                  <div className="grid grid-cols-2 gap-3">
                    <div className="surface-elevated p-3.5 rounded-xl border border-theme-subtle">
                      <span className="text-[10px] uppercase font-bold text-theme-muted block">
                        Est. Daily Return
                      </span>
                      <div className="flex items-center gap-1 mt-0.5">
                        <TrendingUp className="w-3.5 h-3.5 text-profit" />
                        <span className="text-base font-black font-mono-nums text-profit">
                          +${estimatedDailyProfit}
                        </span>
                      </div>
                      <span className="text-[10px] text-theme-muted font-mono-nums">
                        Based on 25 daily pips
                      </span>
                    </div>

                    <div className="surface-elevated p-3.5 rounded-xl border border-theme-subtle">
                      <span className="text-[10px] uppercase font-bold text-theme-muted block">
                        Est. 30D Profit
                      </span>
                      <div className="flex items-center gap-1 mt-0.5">
                        <Zap className="w-3.5 h-3.5 text-profit" />
                        <span className="text-base font-black font-mono-nums text-profit">
                          +${estimatedMonthlyProfit}
                        </span>
                      </div>
                      <span className="text-[10px] text-theme-muted font-mono-nums">
                        Compounding potential
                      </span>
                    </div>
                  </div>

                  {/* Option A Emergency Stop */}
                  <div className="surface-elevated p-3.5 rounded-xl border border-theme-subtle space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-bold text-theme-primary flex items-center gap-1.5">
                        <ShieldCheck className="w-4 h-4 text-profit" />
                        Option A Emergency Stop
                      </span>
                      <span className="text-xs font-black font-mono-nums text-theme-primary">
                        {emergencyStop}% Max DD
                      </span>
                    </div>
                    <input
                      type="range"
                      min="5"
                      max="30"
                      step="5"
                      value={emergencyStop}
                      onChange={(e) => setEmergencyStop(parseInt(e.target.value))}
                      className="w-full accent-[var(--profit)] cursor-pointer h-1.5 bg-[var(--bg-base)] rounded-lg"
                    />
                    <p className="text-[10px] text-theme-muted leading-relaxed">
                      If account floating loss reaches {emergencyStop}%, all copied trades close immediately at market price and MT5 unlinks safely.
                    </p>
                  </div>

                </div>
              )}

              {/* STEP 2: MT5 CREDENTIALS & FLUTTERWAVE 80/20 BILLING */}
              {step === 2 && (
                <div className="space-y-4">
                  
                  {/* AES-256 Notice */}
                  <div className="p-3 rounded-xl surface-elevated text-xs text-theme-secondary flex items-start gap-2 border border-theme-subtle">
                    <Lock className="w-4 h-4 text-warning shrink-0 mt-0.5" />
                    <span>
                      <strong>AES-256 Encrypted:</strong> Your MT5 master credentials are encrypted at rest with hardware-grade GCM keys.
                    </span>
                  </div>

                  <div>
                    <label className="block text-[11px] uppercase font-bold text-theme-muted mb-1">
                      MT5 Broker Server
                    </label>
                    <input
                      type="text"
                      required
                      value={server}
                      onChange={(e) => setServer(e.target.value)}
                      placeholder="e.g. Exness-Real14, ICMarkets-Live02"
                      className="w-full px-3.5 py-2.5 rounded-xl border border-theme-subtle bg-[var(--bg-elevated)] text-xs font-mono-nums text-theme-primary focus:outline-none focus:border-[var(--border-focus)]"
                    />
                  </div>

                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="block text-[11px] uppercase font-bold text-theme-muted mb-1">
                        MT5 Login
                      </label>
                      <input
                        type="text"
                        required
                        value={login}
                        onChange={(e) => setLogin(e.target.value)}
                        placeholder="e.g. 7729104"
                        className="w-full px-3.5 py-2.5 rounded-xl border border-theme-subtle bg-[var(--bg-elevated)] text-xs font-mono-nums text-theme-primary focus:outline-none focus:border-[var(--border-focus)]"
                      />
                    </div>

                    <div>
                      <label className="block text-[11px] uppercase font-bold text-theme-muted mb-1">
                        Master Password
                      </label>
                      <input
                        type="password"
                        required
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        placeholder="••••••••••••"
                        className="w-full px-3.5 py-2.5 rounded-xl border border-theme-subtle bg-[var(--bg-elevated)] text-xs text-theme-primary focus:outline-none focus:border-[var(--border-focus)]"
                      />
                    </div>
                  </div>

                  {/* Flutterwave 80/20 Fee Split Box */}
                  <div className="surface-elevated p-4 rounded-xl border border-theme-subtle space-y-2 text-xs">
                    <div className="flex justify-between items-center text-theme-muted">
                      <span>Trader Payout (80%):</span>
                      <span className="font-mono-nums font-bold text-theme-primary">
                        ${traderPayout} USD
                      </span>
                    </div>
                    <div className="flex justify-between items-center text-theme-muted">
                      <span>Platform Infrastructure Fee (20%):</span>
                      <span className="font-mono-nums font-bold text-theme-primary">
                        ${platformFee} USD
                      </span>
                    </div>
                    <div className="pt-2 border-t border-theme-subtle flex justify-between items-center">
                      <span className="font-bold text-theme-primary">Total Monthly Subscription:</span>
                      <span className="text-base font-black font-mono-nums text-profit">
                        ${strategy.monthlyPrice} USD
                      </span>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 text-[11px] text-theme-muted">
                    <CreditCard className="w-3.5 h-3.5 text-profit" />
                    <span>Billed monthly via Flutterwave &bull; Cancel anytime</span>
                  </div>

                </div>
              )}

            </div>

            {/* Bottom Actions */}
            <div className="p-4 sm:p-5 border-t border-theme-subtle surface-elevated flex items-center justify-between gap-3">
              {step === 2 ? (
                <button
                  onClick={() => setStep(1)}
                  className="py-2.5 px-4 rounded-xl border border-theme-subtle text-xs font-bold text-theme-secondary hover:text-theme-primary cursor-pointer"
                >
                  Back
                </button>
              ) : (
                <div />
              )}

              {step === 1 ? (
                <button
                  onClick={() => setStep(2)}
                  className="py-2.5 px-5 rounded-xl btn-cta text-xs font-black transition-all flex items-center gap-1.5 cursor-pointer shadow-md"
                >
                  Continue with {lotSize} Lots
                  <ArrowRight className="w-4 h-4" />
                </button>
              ) : (
                <button
                  onClick={handleSubscribe}
                  disabled={loading}
                  className="py-3 px-6 rounded-xl badge-profit text-xs font-black transition-all shadow-xl flex items-center gap-2 cursor-pointer disabled:opacity-50"
                >
                  {loading ? (
                    'Connecting to MT5...'
                  ) : (
                    <>
                      <Zap className="w-4 h-4" />
                      Start Copying (${strategy.monthlyPrice}/mo)
                    </>
                  )}
                </button>
              )}
            </div>
          </>
        )}

      </div>
    </div>
  );
}
