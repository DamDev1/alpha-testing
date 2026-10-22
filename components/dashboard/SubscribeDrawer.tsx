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
  Percent,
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

export default function SubscribeDrawer({ strategy, isOpen, onClose, onSuccess }: SubscribeDrawerProps) {
  const { user } = useAuth();
  const { subscribeToStrategy } = useTrading();

  // MT5 Credentials
  const [server, setServer] = useState('');
  const [login, setLogin] = useState('');
  const [password, setPassword] = useState('');

  // Risk & Lot Sizing Management
  const [lotMode, setLotMode] = useState<LotSizingMode>('PROPORTIONAL');
  const [lotMultiplier, setLotMultiplier] = useState<number>(1.0); // 1.0x = 100% proportional
  const [fixedLotSize, setFixedLotSize] = useState<number>(0.05);
  const [enableEquityStop, setEnableEquityStop] = useState<boolean>(true);
  const [emergencyEquityStop, setEmergencyEquityStop] = useState<number>(500);
  const [maxOpenTrades, setMaxOpenTrades] = useState<number>(3);

  const [loading, setLoading] = useState(false);
  const [success, setSuccess] = useState(false);

  if (!isOpen || !strategy) return null;

  const handleSubscribe = async () => {
    if (!server.trim() || !login.trim() || !password.trim()) return;

    setLoading(true);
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
    setLoading(false);
    setSuccess(true);

    setTimeout(() => {
      setSuccess(false);
      setServer('');
      setLogin('');
      setPassword('');
      onClose();
      onSuccess();
    }, 2000);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-[var(--bg-overlay)] backdrop-blur-md p-0 sm:p-4 animate-fade-in">
      <div className="w-full sm:max-w-xl surface-card rounded-t-3xl sm:rounded-3xl shadow-2xl overflow-hidden flex flex-col text-theme-primary border border-theme-subtle animate-fade-in-up max-h-[92vh]">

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
            onClick={onClose}
            className="p-1.5 rounded-xl surface-elevated text-theme-muted hover:text-theme-primary hover:bg-[var(--bg-elevated)] transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Success state */}
        {success ? (
          <div className="p-10 text-center space-y-4">
            <div className="w-14 h-14 rounded-2xl badge-profit flex items-center justify-center mx-auto animate-pulse-glow">
              <CheckCircle2 className="w-8 h-8 text-profit" />
            </div>
            <div>
              <h3 className="text-base font-black text-theme-primary">Subscription & Risk Engine Active!</h3>
              <p className="text-xs text-theme-muted mt-1 max-w-sm mx-auto">
                Your MT5 account is linked to {strategy.traderName} with your custom risk limits and equity stop protection.
              </p>
            </div>
          </div>
        ) : (
          <>
            {/* Body */}
            <div className="p-4 sm:p-5 space-y-4 overflow-y-auto max-h-[70vh] text-xs">

              {/* Price Banner */}
              <div className="surface-elevated rounded-xl p-3.5 flex items-center justify-between">
                <div>
                  <span className="text-[11px] text-theme-muted uppercase font-semibold block">
                    Monthly Subscription Fee
                  </span>
                  <span className="text-lg font-black font-mono-nums text-theme-primary">
                    ${strategy.monthlyPrice}
                    <span className="text-xs font-normal text-theme-muted"> /month</span>
                  </span>
                </div>
                <span className="badge-profit px-2.5 py-1 rounded-full text-[10px] font-bold">
                  Billed Every 30 Days
                </span>
              </div>

              {/* ── SECTION 1: RISK & LOT SIZING MANAGEMENT ── */}
              <div className="surface-elevated rounded-2xl p-4 border border-theme-subtle space-y-3.5">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-1.5">
                    <Sliders className="w-4 h-4 text-profit" />
                    <h3 className="text-xs font-bold text-theme-primary uppercase tracking-wider">
                      1. Lot Sizing & Risk Management
                    </h3>
                  </div>
                  <span className="text-[10px] text-profit font-semibold">Auto-Scale</span>
                </div>

                {/* Sizing Mode Switcher */}
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => setLotMode('PROPORTIONAL')}
                    className={`p-3 rounded-xl border text-left transition-all cursor-pointer ${
                      lotMode === 'PROPORTIONAL'
                        ? 'badge-profit border-profit font-bold'
                        : 'surface-card border-theme-subtle text-theme-muted'
                    }`}
                  >
                    <div className="flex items-center justify-between mb-1">
                      <span className="text-xs font-bold text-theme-primary">Proportional Auto-Scale</span>
                      {lotMode === 'PROPORTIONAL' && <CheckCircle2 className="w-3.5 h-3.5 text-profit" />}
                    </div>
                    <p className="text-[10px] text-theme-muted leading-tight">
                      Scale order size relative to your account balance (Recommended)
                    </p>
                  </button>

                  <button
                    type="button"
                    onClick={() => setLotMode('FIXED')}
                    className={`p-3 rounded-xl border text-left transition-all cursor-pointer ${
                      lotMode === 'FIXED'
                        ? 'badge-profit border-profit font-bold'
                        : 'surface-card border-theme-subtle text-theme-muted'
                    }`}
                  >
                    <div className="flex items-center justify-between mb-1">
                      <span className="text-xs font-bold text-theme-primary">Fixed Lot Size</span>
                      {lotMode === 'FIXED' && <CheckCircle2 className="w-3.5 h-3.5 text-profit" />}
                    </div>
                    <p className="text-[10px] text-theme-muted leading-tight">
                      Execute exact same fixed lot on every copied order
                    </p>
                  </button>
                </div>

                {/* Proportional Multiplier Options */}
                {lotMode === 'PROPORTIONAL' ? (
                  <div className="space-y-2 pt-1">
                    <div className="flex items-center justify-between text-xs">
                      <span className="text-theme-muted font-medium">Risk Multiplier:</span>
                      <span className="font-bold font-mono-nums text-theme-primary">
                        {lotMultiplier}x ({lotMultiplier === 1 ? '100% Balanced' : lotMultiplier < 1 ? 'Conservative' : 'Aggressive'})
                      </span>
                    </div>

                    <div className="grid grid-cols-4 gap-2">
                      {[
                        { val: 0.5, label: '0.5x Conservative' },
                        { val: 1.0, label: '1.0x Balanced' },
                        { val: 1.5, label: '1.5x Moderate' },
                        { val: 2.0, label: '2.0x High' },
                      ].map((item) => (
                        <button
                          key={item.val}
                          type="button"
                          onClick={() => setLotMultiplier(item.val)}
                          className={`py-1.5 px-2 rounded-lg text-center transition-all cursor-pointer border text-[11px] font-mono-nums ${
                            lotMultiplier === item.val
                              ? 'border-profit badge-profit font-bold'
                              : 'surface-card border-theme-subtle text-theme-muted hover:text-theme-primary'
                          }`}
                        >
                          {item.val}x
                        </button>
                      ))}
                    </div>

                    <p className="text-[10px] text-theme-muted leading-relaxed">
                      💡 <em>Example:</em> If Master has $10,000 and opens 1.0 lot, your $1,000 account copies at <strong>{(0.1 * lotMultiplier).toFixed(2)} lots</strong>.
                    </p>
                  </div>
                ) : (
                  /* Fixed Lot Slider & Presets */
                  <div className="space-y-2.5 pt-1">
                    <div className="flex items-center justify-between text-xs">
                      <span className="text-theme-muted">Fixed Lot per Trade:</span>
                      <span className="font-bold font-mono-nums text-theme-primary">
                        {fixedLotSize.toFixed(2)} Lots
                      </span>
                    </div>

                    <input
                      type="range"
                      min="0.01"
                      max="1.00"
                      step="0.01"
                      value={fixedLotSize}
                      onChange={(e) => setFixedLotSize(parseFloat(e.target.value))}
                      className="w-full accent-[var(--profit)] cursor-pointer h-1.5 rounded-lg"
                    />

                    <div className="grid grid-cols-4 gap-2">
                      {[0.01, 0.05, 0.10, 0.25].map((preset) => (
                        <button
                          key={preset}
                          type="button"
                          onClick={() => setFixedLotSize(preset)}
                          className={`py-1 rounded-lg text-[11px] font-mono-nums font-bold border transition-all cursor-pointer ${
                            fixedLotSize === preset
                              ? 'badge-profit border-profit'
                              : 'surface-card border-theme-subtle text-theme-muted hover:text-theme-primary'
                          }`}
                        >
                          {preset}
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                {/* ── EQUITY STOP & MAX CONCURRENT TRADES ── */}
                <div className="pt-3 border-t border-theme-subtle space-y-3">
                  {/* Equity Hard Stop */}
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-start gap-2">
                      <input
                        type="checkbox"
                        id="equityStop"
                        checked={enableEquityStop}
                        onChange={(e) => setEnableEquityStop(e.target.checked)}
                        className="mt-0.5 rounded border-theme-subtle text-profit"
                      />
                      <div>
                        <label htmlFor="equityStop" className="font-bold text-theme-primary cursor-pointer">
                          Emergency Equity Stop (Drawdown Protection)
                        </label>
                        <p className="text-[10px] text-theme-muted leading-tight">
                          Automatically liquidates copied trades & unlinks if account equity drops below this floor.
                        </p>
                      </div>
                    </div>

                    {enableEquityStop && (
                      <div className="relative w-28 shrink-0">
                        <span className="absolute left-2.5 top-1/2 -translate-y-1/2 text-theme-muted font-bold">$</span>
                        <input
                          type="number"
                          min={50}
                          max={50000}
                          value={emergencyEquityStop}
                          onChange={(e) => setEmergencyEquityStop(Number(e.target.value))}
                          className="w-full pl-6 pr-2 py-1.5 rounded-lg border border-theme-subtle bg-[var(--bg-base)] text-xs font-mono-nums text-theme-primary font-bold focus:outline-none focus:border-[var(--border-focus)]"
                        />
                      </div>
                    )}
                  </div>

                  {/* Max Concurrent Open Trades */}
                  <div className="flex items-center justify-between pt-1">
                    <div>
                      <span className="font-semibold text-theme-primary block">Max Simultaneous Open Trades</span>
                      <span className="text-[10px] text-theme-muted">Protects free margin from overexposure</span>
                    </div>
                    <select
                      value={maxOpenTrades}
                      onChange={(e) => setMaxOpenTrades(Number(e.target.value))}
                      className="px-2.5 py-1.5 rounded-lg border border-theme-subtle bg-[var(--bg-base)] text-xs font-mono-nums text-theme-primary focus:outline-none focus:border-[var(--border-focus)] cursor-pointer"
                    >
                      <option value={1}>1 Trade Max</option>
                      <option value={2}>2 Trades Max</option>
                      <option value={3}>3 Trades (Recommended)</option>
                      <option value={5}>5 Trades</option>
                      <option value={99}>Unlimited</option>
                    </select>
                  </div>
                </div>
              </div>

              {/* ── SECTION 2: MT5 ACCOUNT LOGINS ── */}
              <div className="surface-elevated rounded-2xl p-4 border border-theme-subtle space-y-3">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-1.5">
                    <Lock className="w-4 h-4 text-cyan" />
                    <h3 className="text-xs font-bold text-theme-primary uppercase tracking-wider">
                      2. Your MT5 Copier Account Logins
                    </h3>
                  </div>
                  <span className="text-[10px] text-theme-muted flex items-center gap-1">
                    <Shield className="w-3 h-3 text-profit" />
                    AES-256 Encrypted
                  </span>
                </div>

                {/* Server */}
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

                {/* Login & Master Password */}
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
                      MT5 Password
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

            </div>

            {/* Footer */}
            <div className="p-4 sm:p-5 border-t border-theme-subtle flex items-center justify-between gap-3 bg-[var(--bg-elevated)]/40">
              <button
                onClick={onClose}
                className="py-2.5 px-4 rounded-xl border border-theme-subtle text-xs font-semibold text-theme-secondary hover:text-theme-primary cursor-pointer transition-colors"
              >
                Cancel
              </button>
              <button
                onClick={handleSubscribe}
                disabled={loading || !server.trim() || !login.trim() || !password.trim()}
                className="py-3 px-5 rounded-xl btn-cta text-xs font-bold flex items-center gap-1.5 cursor-pointer shadow-lg hover:scale-[1.02] active:scale-[0.98] transition-transform disabled:opacity-50 disabled:cursor-not-allowed"
              >
                {loading ? (
                  'Verifying & Connecting MT5...'
                ) : (
                  <>
                    <Zap className="w-3.5 h-3.5" />
                    Activate Copy Trading (${strategy.monthlyPrice}/mo)
                  </>
                )}
              </button>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
