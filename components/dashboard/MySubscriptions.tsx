'use client';

import React, { useState } from 'react';
import { useTrading } from '@/context/TradingContext';
import { Subscription, LotSizingMode } from '@/types';
import {
  DollarSign,
  Calendar,
  Server,
  Zap,
  CheckCircle2,
  Clock,
  ArrowRight,
  ShieldCheck,
  Sliders,
  X,
  Lock,
  Percent,
} from 'lucide-react';

interface MySubscriptionsProps {
  onBrowseTraders: () => void;
}

export default function MySubscriptions({ onBrowseTraders }: MySubscriptionsProps) {
  const { subscriptions, simulateOptionACutOff, updateSubscriptionRiskSettings } = useTrading();

  const activeSubs = subscriptions.filter((s) => s.status === 'ACTIVE');
  const pastSubs = subscriptions.filter((s) => s.status !== 'ACTIVE');

  // Edit risk settings state
  const [editingSub, setEditingSub] = useState<Subscription | null>(null);
  const [editMode, setEditMode] = useState<LotSizingMode>('PROPORTIONAL');
  const [editMultiplier, setEditMultiplier] = useState<number>(1.0);
  const [editFixedLot, setEditFixedLot] = useState<number>(0.05);
  const [editEquityStop, setEditEquityStop] = useState<number>(500);
  const [editMaxTrades, setEditMaxTrades] = useState<number>(3);

  const openEditModal = (sub: Subscription) => {
    setEditingSub(sub);
    setEditMode(sub.lotSizingMode || 'PROPORTIONAL');
    setEditMultiplier(sub.lotMultiplier || 1.0);
    setEditFixedLot(sub.lotSize || 0.05);
    setEditEquityStop(sub.emergencyStopEquity || 500);
    setEditMaxTrades(sub.maxOpenTrades || 3);
  };

  const handleSaveRiskSettings = () => {
    if (!editingSub) return;
    updateSubscriptionRiskSettings(editingSub.id, {
      lotSizingMode: editMode,
      lotSize: editMode === 'FIXED' ? editFixedLot : 0.05,
      lotMultiplier: editMultiplier,
      emergencyStopEquity: editEquityStop,
      maxOpenTrades: editMaxTrades,
    });
    setEditingSub(null);
  };

  return (
    <div className="space-y-6 animate-fade-in">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-black tracking-tight text-theme-primary">
            My Subscriptions
          </h1>
          <p className="text-sm text-theme-muted mt-1">
            Manage your active copy trading subscriptions, risk controls, and linked MT5 terminals.
          </p>
        </div>
        <button
          onClick={onBrowseTraders}
          className="px-4 py-2.5 rounded-xl btn-cta text-xs font-bold flex items-center justify-center gap-2 cursor-pointer shadow-md shrink-0"
        >
          <Zap className="w-4 h-4" />
          Browse More Traders
        </button>
      </div>

      {/* Active Subscriptions List */}
      <div className="space-y-4">
        <h2 className="text-sm font-bold text-theme-primary flex items-center gap-2">
          <span>Active Subscriptions</span>
          <span className="px-2 py-0.5 rounded-full text-xs font-bold font-mono-nums badge-profit">
            {activeSubs.length}
          </span>
        </h2>

        {activeSubs.length > 0 ? (
          <div className="grid grid-cols-1 gap-4">
            {activeSubs.map((sub) => {
              const isProportional = sub.lotSizingMode !== 'FIXED';
              return (
                <div
                  key={sub.id}
                  className="surface-card rounded-2xl p-5 border border-theme-subtle hover:border-[var(--border-focus)] transition-all"
                >
                  <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-4 border-b border-theme-subtle">
                    {/* Trader Info */}
                    <div className="flex items-center gap-3">
                      <div className="w-12 h-12 rounded-xl bg-gradient-to-br from-[#00f576] to-[#00e5ff] flex items-center justify-center font-black text-sm text-black shrink-0 shadow-md">
                        {sub.traderName.slice(0, 2).toUpperCase()}
                      </div>
                      <div>
                        <div className="flex items-center gap-2">
                          <span className="text-base font-bold text-theme-primary">
                            {sub.traderName}
                          </span>
                          <span className="px-2 py-0.5 rounded-md text-[10px] font-bold font-mono-nums badge-profit">
                            ACTIVE
                          </span>
                        </div>
                        <span className="text-xs text-theme-muted block mt-0.5">
                          {sub.strategyTitle}
                        </span>
                      </div>
                    </div>

                    {/* Monthly Fee */}
                    <div className="text-left md:text-right">
                      <span className="text-xl font-black font-mono-nums text-theme-primary">
                        ${sub.monthlyPrice}
                      </span>
                      <span className="text-xs text-theme-muted block">Billed monthly</span>
                    </div>
                  </div>

                  {/* Subscription Details & Risk Grid */}
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 py-4 text-xs">
                    <div className="surface-elevated rounded-xl p-3">
                      <span className="text-[10px] uppercase font-semibold text-theme-muted flex items-center gap-1">
                        <Server className="w-3 h-3 text-cyan" />
                        MT5 Account
                      </span>
                      <span className="font-bold font-mono-nums text-theme-primary mt-1 block">
                        {sub.mt5Login}
                      </span>
                      <span className="text-[10px] text-theme-muted block truncate font-mono-nums">
                        {sub.mt5Server}
                      </span>
                    </div>

                    <div className="surface-elevated rounded-xl p-3">
                      <span className="text-[10px] uppercase font-semibold text-theme-muted flex items-center gap-1">
                        <Zap className="w-3 h-3 text-profit" />
                        Lot Sizing Mode
                      </span>
                      <span className="font-bold font-mono-nums text-theme-primary mt-1 block">
                        {isProportional
                          ? `Auto-Scale (${sub.lotMultiplier || 1.0}x)`
                          : `${sub.lotSize} Lots Fixed`}
                      </span>
                      <span className="text-[10px] text-theme-muted block">
                        {isProportional ? 'Proportional to equity' : 'Fixed per trade'}
                      </span>
                    </div>

                    <div className="surface-elevated rounded-xl p-3">
                      <span className="text-[10px] uppercase font-semibold text-theme-muted flex items-center gap-1">
                        <ShieldCheck className="w-3 h-3 text-profit" />
                        Emergency Stop Floor
                      </span>
                      <span className="font-bold font-mono-nums text-profit mt-1 block">
                        {sub.emergencyStopEquity ? `$${sub.emergencyStopEquity}` : '$500'} USD
                      </span>
                      <span className="text-[10px] text-theme-muted block">Auto-liquidate floor</span>
                    </div>

                    <div className="surface-elevated rounded-xl p-3">
                      <span className="text-[10px] uppercase font-semibold text-theme-muted flex items-center gap-1">
                        <Calendar className="w-3 h-3 text-warning" />
                        Next Renewal
                      </span>
                      <span className="font-bold font-mono-nums text-theme-primary mt-1 block">
                        {sub.expiryDate || 'In 30 days'}
                      </span>
                      <span className="text-[10px] text-theme-muted block">Auto-renews</span>
                    </div>
                  </div>

                  {/* Actions Bar */}
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-3 border-t border-theme-subtle text-xs">
                    <div className="text-[11px] text-theme-muted flex items-center gap-1.5">
                      <CheckCircle2 className="w-3.5 h-3.5 text-profit" />
                      <span>Replication active &bull; Max {sub.maxOpenTrades || 3} concurrent orders</span>
                    </div>

                    <div className="flex items-center gap-2">
                      <button
                        onClick={() => openEditModal(sub)}
                        className="px-3 py-1.5 rounded-lg surface-elevated text-theme-primary hover:text-profit text-xs font-semibold flex items-center gap-1.5 transition-colors cursor-pointer border border-theme-subtle"
                      >
                        <Sliders className="w-3.5 h-3.5 text-profit" />
                        <span>Adjust Risk & Lots</span>
                      </button>

                      <button
                        onClick={() => simulateOptionACutOff(sub.id)}
                        className="px-3 py-1.5 rounded-lg surface-elevated text-theme-muted hover:text-loss text-xs font-semibold transition-colors cursor-pointer"
                      >
                        Cancel
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        ) : (
          <div className="text-center py-16 surface-card rounded-2xl border border-theme-subtle">
            <div className="w-12 h-12 rounded-2xl surface-elevated flex items-center justify-center mx-auto mb-3">
              <DollarSign className="w-6 h-6 text-theme-muted" />
            </div>
            <h3 className="text-base font-bold text-theme-primary">No active subscriptions yet</h3>
            <p className="text-xs text-theme-muted mt-1 max-w-sm mx-auto">
              Subscribe to verified MT5 traders to start copying their trades automatically to your account with custom risk controls.
            </p>
            <button
              onClick={onBrowseTraders}
              className="mt-5 px-5 py-2.5 rounded-xl btn-cta text-xs font-bold inline-flex items-center gap-2 cursor-pointer shadow-md"
            >
              Browse Traders
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        )}
      </div>

      {/* Past Subscriptions */}
      {pastSubs.length > 0 && (
        <div className="space-y-4 pt-4">
          <h2 className="text-sm font-bold text-theme-muted">Past Subscriptions</h2>
          <div className="space-y-3">
            {pastSubs.map((sub) => (
              <div
                key={sub.id}
                className="surface-card rounded-xl p-4 flex items-center justify-between opacity-70"
              >
                <div className="flex items-center gap-3">
                  <div className="w-9 h-9 rounded-lg surface-elevated flex items-center justify-center font-bold text-xs text-theme-muted">
                    {sub.traderName.slice(0, 2).toUpperCase()}
                  </div>
                  <div>
                    <span className="text-sm font-bold text-theme-primary">{sub.traderName}</span>
                    <span className="text-xs text-theme-muted block">{sub.strategyTitle}</span>
                  </div>
                </div>
                <div className="text-right">
                  <span className="px-2 py-0.5 rounded-md text-[10px] font-bold font-mono-nums bg-[var(--bg-elevated)] text-theme-muted">
                    {sub.status}
                  </span>
                  <span className="text-[10px] text-theme-muted block mt-1">
                    Expired {sub.expiryDate}
                  </span>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* ── ADJUST RISK SETTINGS MODAL ── */}
      {editingSub && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[var(--bg-overlay)] backdrop-blur-md animate-fade-in">
          <div className="surface-card rounded-3xl w-full max-w-md p-6 border border-theme-subtle shadow-2xl space-y-5 animate-fade-in-up text-xs">
            
            <div className="flex items-center justify-between pb-3 border-b border-theme-subtle">
              <div className="flex items-center gap-2">
                <Sliders className="w-4 h-4 text-profit" />
                <h3 className="text-sm font-bold text-theme-primary">
                  Adjust Risk & Lot Sizing
                </h3>
              </div>
              <button
                onClick={() => setEditingSub(null)}
                className="p-1 rounded-lg surface-elevated text-theme-muted hover:text-theme-primary cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <p className="text-theme-muted">
              Updating risk parameters for <strong className="text-theme-primary">{editingSub.traderName}</strong>. Changes take effect on next replicated order.
            </p>

            {/* Mode Switcher */}
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setEditMode('PROPORTIONAL')}
                className={`p-2.5 rounded-xl border text-left transition-all cursor-pointer ${
                  editMode === 'PROPORTIONAL'
                    ? 'badge-profit border-profit font-bold'
                    : 'surface-elevated border-theme-subtle text-theme-muted'
                }`}
              >
                <span className="block font-bold text-theme-primary">Proportional Auto-Scale</span>
                <span className="text-[10px] text-theme-muted">Scale by balance</span>
              </button>

              <button
                type="button"
                onClick={() => setEditMode('FIXED')}
                className={`p-2.5 rounded-xl border text-left transition-all cursor-pointer ${
                  editMode === 'FIXED'
                    ? 'badge-profit border-profit font-bold'
                    : 'surface-elevated border-theme-subtle text-theme-muted'
                }`}
              >
                <span className="block font-bold text-theme-primary">Fixed Lot</span>
                <span className="text-[10px] text-theme-muted">Same lot per trade</span>
              </button>
            </div>

            {/* Parameters */}
            {editMode === 'PROPORTIONAL' ? (
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-theme-muted">Multiplier:</span>
                  <span className="font-bold font-mono-nums text-theme-primary">{editMultiplier}x</span>
                </div>
                <div className="grid grid-cols-4 gap-2">
                  {[0.5, 1.0, 1.5, 2.0].map((m) => (
                    <button
                      key={m}
                      type="button"
                      onClick={() => setEditMultiplier(m)}
                      className={`py-1.5 rounded-lg border font-mono-nums font-bold text-center cursor-pointer ${
                        editMultiplier === m
                          ? 'border-profit badge-profit'
                          : 'surface-elevated border-theme-subtle text-theme-muted'
                      }`}
                    >
                      {m}x
                    </button>
                  ))}
                </div>
              </div>
            ) : (
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-theme-muted">Fixed Lot:</span>
                  <span className="font-bold font-mono-nums text-theme-primary">{editFixedLot} Lots</span>
                </div>
                <div className="grid grid-cols-4 gap-2">
                  {[0.01, 0.05, 0.10, 0.25].map((l) => (
                    <button
                      key={l}
                      type="button"
                      onClick={() => setEditFixedLot(l)}
                      className={`py-1.5 rounded-lg border font-mono-nums font-bold text-center cursor-pointer ${
                        editFixedLot === l
                          ? 'border-profit badge-profit'
                          : 'surface-elevated border-theme-subtle text-theme-muted'
                      }`}
                    >
                      {l}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {/* Equity Stop */}
            <div className="space-y-1.5">
              <label className="text-[11px] font-semibold text-theme-muted uppercase tracking-wider block">
                Emergency Equity Stop Floor (USD)
              </label>
              <div className="relative">
                <span className="absolute left-3 top-1/2 -translate-y-1/2 text-theme-muted font-bold">$</span>
                <input
                  type="number"
                  value={editEquityStop}
                  onChange={(e) => setEditEquityStop(Number(e.target.value))}
                  className="w-full pl-7 pr-3 py-2 rounded-xl border border-theme-subtle bg-[var(--bg-elevated)] font-mono-nums text-theme-primary font-bold focus:outline-none focus:border-[var(--border-focus)]"
                />
              </div>
            </div>

            {/* Max Concurrent Trades */}
            <div className="space-y-1.5">
              <label className="text-[11px] font-semibold text-theme-muted uppercase tracking-wider block">
                Max Concurrent Open Trades
              </label>
              <select
                value={editMaxTrades}
                onChange={(e) => setEditMaxTrades(Number(e.target.value))}
                className="w-full px-3 py-2 rounded-xl border border-theme-subtle bg-[var(--bg-elevated)] text-theme-primary focus:outline-none focus:border-[var(--border-focus)] cursor-pointer"
              >
                <option value={1}>1 Trade Max</option>
                <option value={2}>2 Trades Max</option>
                <option value={3}>3 Trades (Recommended)</option>
                <option value={5}>5 Trades</option>
                <option value={99}>Unlimited</option>
              </select>
            </div>

            {/* Actions */}
            <div className="pt-3 flex gap-2 justify-end">
              <button
                type="button"
                onClick={() => setEditingSub(null)}
                className="px-4 py-2 rounded-xl surface-elevated text-theme-muted hover:text-theme-primary cursor-pointer font-semibold"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleSaveRiskSettings}
                className="px-5 py-2 rounded-xl btn-cta text-xs font-bold cursor-pointer shadow-md"
              >
                Save Settings
              </button>
            </div>

          </div>
        </div>
      )}
    </div>
  );
}
