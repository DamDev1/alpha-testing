'use client';

import React, { useState } from 'react';
import { useAuth } from '@/context/AuthContext';
import { useTrading } from '@/context/TradingContext';
import { TraderStrategy } from '@/types';
import { X, Lock, CreditCard, ArrowRight } from 'lucide-react';

interface CopyDrawerProps {
  strategy: TraderStrategy | null;
  isOpen: boolean;
  onClose: () => void;
  onSuccess: () => void;
}

export default function CopyDrawer({ strategy, isOpen, onClose, onSuccess }: CopyDrawerProps) {
  const { user } = useAuth();
  const { subscribeToStrategy } = useTrading();

  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [server, setServer] = useState('Exness-Real14');
  const [login, setLogin] = useState('');
  const [password, setPassword] = useState('');
  const [lotSize, setLotSize] = useState<number>(0.02);
  const [emergencyStop, setEmergencyStop] = useState<number>(500);
  const [loading, setLoading] = useState(false);

  if (!isOpen || !strategy) return null;

  const platformFee = Number((strategy.monthlyPrice * 0.2).toFixed(2));
  const traderPayout = Number((strategy.monthlyPrice * 0.8).toFixed(2));

  const handleSubscribe = () => {
    setLoading(true);
    setTimeout(() => {
      subscribeToStrategy({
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
      onClose();
      onSuccess();
    }, 1000);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-[var(--bg-overlay)] backdrop-blur-xs p-0 sm:p-4">
      <div className="w-full sm:max-w-lg surface-card rounded-t-2xl sm:rounded-2xl shadow-2xl overflow-hidden flex flex-col text-theme-primary">
        
        {/* Header */}
        <div className="p-4 border-b border-theme-subtle flex items-center justify-between">
          <div>
            <span className="text-[10px] font-mono-nums uppercase font-bold text-theme-muted">
              MT5 Strategy Subscription
            </span>
            <h2 className="text-sm font-bold text-theme-primary">
              {strategy.strategyTitle}
            </h2>
          </div>
          <button
            onClick={onClose}
            className="p-1 rounded-lg text-theme-muted hover:text-theme-primary hover:bg-[var(--bg-elevated)] transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Step Indicator */}
        <div className="px-5 py-2.5 surface-elevated border-b border-theme-subtle flex items-center justify-between text-[11px] font-semibold text-theme-muted">
          <span className={step >= 1 ? 'text-theme-primary' : ''}>1. MT5 Master Login</span>
          <span>•</span>
          <span className={step >= 2 ? 'text-theme-primary' : ''}>2. Lot Sizing</span>
          <span>•</span>
          <span className={step >= 3 ? 'text-theme-primary' : ''}>3. Flutterwave Checkout</span>
        </div>

        {/* Body Content */}
        <div className="p-5 space-y-4 max-h-[75vh] overflow-y-auto">
          
          {/* STEP 1: MT5 Master Credentials */}
          {step === 1 && (
            <div className="space-y-4">
              <div className="p-3 rounded-xl surface-elevated text-xs text-theme-secondary flex items-start gap-2">
                <Lock className="w-4 h-4 text-warning shrink-0 mt-0.5" />
                <span>
                  <strong>Master Password Required:</strong> To automatically open and close trades on your MT5 broker account, the copier engine requires trading authorization.
                </span>
              </div>

              <div>
                <label className="block text-[11px] uppercase font-semibold text-theme-muted mb-1">
                  MT5 Broker Server
                </label>
                <input
                  type="text"
                  required
                  value={server}
                  onChange={(e) => setServer(e.target.value)}
                  placeholder="e.g. Exness-Real14, ICMarkets-Live02"
                  className="w-full px-3 py-2 rounded-xl border border-theme-subtle bg-[var(--bg-elevated)] text-xs text-theme-primary focus:outline-none focus:border-[var(--border-focus)] font-mono-nums"
                />
              </div>

              <div>
                <label className="block text-[11px] uppercase font-semibold text-theme-muted mb-1">
                  MT5 Account Login Number
                </label>
                <input
                  type="text"
                  required
                  value={login}
                  onChange={(e) => setLogin(e.target.value)}
                  placeholder="e.g. 7729104"
                  className="w-full px-3 py-2 rounded-xl border border-theme-subtle bg-[var(--bg-elevated)] text-xs text-theme-primary focus:outline-none focus:border-[var(--border-focus)] font-mono-nums"
                />
              </div>

              <div>
                <label className="block text-[11px] uppercase font-semibold text-theme-muted mb-1">
                  MT5 Master Password
                </label>
                <input
                  type="password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Master trading password"
                  className="w-full px-3 py-2 rounded-xl border border-theme-subtle bg-[var(--bg-elevated)] text-xs text-theme-primary focus:outline-none focus:border-[var(--border-focus)]"
                />
              </div>
            </div>
          )}

          {/* STEP 2: Copier Custom Lot Sizing */}
          {step === 2 && (
            <div className="space-y-4">
              <div className="p-3.5 rounded-xl surface-elevated space-y-2">
                <label className="block text-xs font-bold text-theme-primary">
                  Your Fixed Lot Size (Per Trade)
                </label>
                <p className="text-[11px] text-theme-muted">
                  Every order executed by {strategy.traderName} will open with this exact volume on your MT5:
                </p>
                <div className="flex items-center gap-2 pt-1">
                  <input
                    type="number"
                    step="0.01"
                    min="0.01"
                    max="10.0"
                    value={lotSize}
                    onChange={(e) => setLotSize(parseFloat(e.target.value) || 0.01)}
                    className="w-28 px-3 py-1.5 text-base font-bold font-mono-nums rounded-lg border border-theme-subtle bg-[var(--bg-base)] text-theme-primary text-center focus:outline-none focus:border-[var(--border-focus)]"
                  />
                  <span className="text-xs font-semibold text-theme-muted">Lots</span>
                </div>
              </div>

              <div>
                <label className="block text-[11px] uppercase font-semibold text-theme-muted mb-1">
                  Emergency Equity Stop ($)
                </label>
                <input
                  type="number"
                  value={emergencyStop}
                  onChange={(e) => setEmergencyStop(parseInt(e.target.value) || 100)}
                  className="w-full px-3 py-2 rounded-xl border border-theme-subtle bg-[var(--bg-elevated)] text-xs font-mono-nums text-theme-primary focus:outline-none focus:border-[var(--border-focus)]"
                />
                <span className="text-[10px] text-theme-dim mt-1 block">
                  Automatic safety cut-off: Closes all copied trades if equity falls below this amount.
                </span>
              </div>
            </div>
          )}

          {/* STEP 3: Flutterwave Split Checkout */}
          {step === 3 && (
            <div className="space-y-4">
              <div className="p-4 rounded-xl surface-elevated space-y-2.5 text-xs">
                <div className="flex justify-between items-center pb-2 border-b border-theme-subtle">
                  <span className="text-theme-muted">Signal Provider:</span>
                  <span className="font-semibold text-theme-primary">{strategy.traderName}</span>
                </div>
                <div className="flex justify-between items-center text-theme-muted">
                  <span>Trader Payout (80%):</span>
                  <span className="font-mono-nums text-theme-primary">${traderPayout}</span>
                </div>
                <div className="flex justify-between items-center text-theme-muted">
                  <span>Platform Fee (20%):</span>
                  <span className="font-mono-nums text-theme-primary">${platformFee}</span>
                </div>
                <div className="pt-2 border-t border-theme-subtle flex justify-between items-center">
                  <span className="font-bold text-theme-primary">Monthly Subscription:</span>
                  <span className="text-base font-black font-mono-nums text-profit">
                    ${strategy.monthlyPrice} USD
                  </span>
                </div>
              </div>

              <div className="p-3 rounded-xl surface-elevated text-[11px] text-theme-secondary flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <CreditCard className="w-4 h-4 text-profit" />
                  <span>Secured by Flutterwave Recurring Billing</span>
                </div>
                <span className="px-1.5 py-0.5 rounded text-[9px] font-mono-nums badge-profit">
                  Sandbox Active
                </span>
              </div>

              <div className="p-2.5 rounded-lg surface-elevated text-[10px] text-theme-dim">
                <strong>Option A Terms:</strong> Upon subscription cancellation or expiry, all open copied positions will close immediately at market price.
              </div>
            </div>
          )}

        </div>

        {/* Footer Navigation */}
        <div className="p-4 border-t border-theme-subtle surface-elevated flex items-center justify-between gap-3">
          {step > 1 ? (
            <button
              onClick={() => setStep((step - 1) as 1 | 2)}
              className="py-2 px-3 rounded-xl border border-theme-subtle text-xs font-semibold text-theme-secondary hover:text-theme-primary hover:bg-[var(--bg-elevated)] cursor-pointer"
            >
              Back
            </button>
          ) : (
            <div />
          )}

          {step < 3 ? (
            <button
              onClick={() => setStep((step + 1) as 2 | 3)}
              className="py-2 px-4 rounded-xl btn-cta text-xs font-bold transition-all flex items-center gap-1.5 cursor-pointer"
            >
              Continue
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          ) : (
            <button
              onClick={handleSubscribe}
              disabled={loading}
              className="py-2.5 px-5 rounded-xl badge-profit text-xs font-bold transition-all shadow-md flex items-center gap-1.5 disabled:opacity-50 cursor-pointer"
            >
              {loading ? 'Processing via Flutterwave...' : `Authorize & Pay $${strategy.monthlyPrice}`}
            </button>
          )}
        </div>

      </div>
    </div>
  );
}
