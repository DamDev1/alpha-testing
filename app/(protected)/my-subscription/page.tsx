'use client';

import React, { useState, Suspense } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useTrading } from '@/context/TradingContext';
import { useAuth } from '@/context/AuthContext';
import DashboardSidebar from '@/components/dashboard/Sidebar';
import SubscribeDrawer from '@/components/dashboard/SubscribeDrawer';
import { Subscription, LotSizingMode, TraderStrategy } from '@/types';
import {
  DollarSign,
  Calendar,
  Server,
  Zap,
  CheckCircle2,
  Clock,
  Sliders,
  X,
  Percent,
  RefreshCw,
  ExternalLink,
  UserCheck,
} from 'lucide-react';

export default function MySubscriptionPage() {
  const router = useRouter();
  const { user } = useAuth();
  const {
    subscriptions,
    strategies,
    updateSubscriptionRiskSettings,
    refreshData,
  } = useTrading();

  const [refreshing, setRefreshing] = useState(false);
  const [selectedStrategyForSubscribe, setSelectedStrategyForSubscribe] = useState<TraderStrategy | null>(null);
  const [isSubscribeDrawerOpen, setIsSubscribeDrawerOpen] = useState(false);

  // Edit risk settings modal
  const [editingSub, setEditingSub] = useState<Subscription | null>(null);
  const [editMode, setEditMode] = useState<LotSizingMode>('PROPORTIONAL');
  const [editMultiplier, setEditMultiplier] = useState<number>(1.0);
  const [editFixedLot, setEditFixedLot] = useState<number>(0.05);
  const [editEquityStop, setEditEquityStop] = useState<number>(500);
  const [editMaxTrades, setEditMaxTrades] = useState<number>(3);
  const [saveSuccess, setSaveSuccess] = useState(false);

  // Cancel / Pause confirmation modal
  const [subToCancel, setSubToCancel] = useState<Subscription | null>(null);

  const activeSubs = subscriptions.filter((s) => s.status === 'ACTIVE');
  const pastSubs = subscriptions.filter((s) => s.status !== 'ACTIVE');

  const handleRefresh = async () => {
    setRefreshing(true);
    try {
      await refreshData();
    } finally {
      setTimeout(() => setRefreshing(false), 500);
    }
  };

  const openEditModal = (sub: Subscription) => {
    setEditingSub(sub);
    setEditMode(sub.lotSizingMode || 'PROPORTIONAL');
    setEditMultiplier(sub.lotMultiplier || 1.0);
    setEditFixedLot(sub.lotSize || 0.05);
    setEditEquityStop(sub.emergencyStopEquity || 500);
    setEditMaxTrades(sub.maxOpenTrades || 3);
    setSaveSuccess(false);
  };

  const handleSaveRisk = () => {
    if (!editingSub) return;
    updateSubscriptionRiskSettings(editingSub.id, {
      lotSizingMode: editMode,
      lotSize: editMode === 'FIXED' ? editFixedLot : 0.05,
      lotMultiplier: editMultiplier,
      emergencyStopEquity: editEquityStop,
      maxOpenTrades: editMaxTrades,
    });
    setSaveSuccess(true);
    setTimeout(() => {
      setEditingSub(null);
      setSaveSuccess(false);
    }, 600);
  };

  return (
    <div className="min-h-screen surface-base text-theme-primary font-sans flex flex-col lg:flex-row">
      {/* ── SIDEBAR NAVIGATION ── */}
      <Suspense fallback={<div className="w-64 bg-[var(--bg-surface)] hidden lg:block" />}>
        <DashboardSidebar
          currentTab="subscriptions"
          setCurrentTab={() => {}}
        />
      </Suspense>

      {/* ── MAIN CONTENT ── */}
      <main className="flex-1 lg:ml-64 pt-14 lg:pt-0 min-h-screen flex flex-col">
        {/* Top Header */}
        <header className="border-b border-theme-subtle bg-[var(--bg-surface)]/80 backdrop-blur-md px-4 sm:px-8 py-3.5 flex items-center justify-between sticky top-14 lg:top-0 z-20">
          <div className="flex items-center gap-2.5">
            <Link
              href="/dashboard"
              className="text-xs text-theme-muted hover:text-theme-primary transition-colors flex items-center gap-1 font-semibold"
            >
              Dashboard
            </Link>
            <span className="text-theme-muted text-xs">/</span>
            <span className="text-xs font-bold text-theme-primary">My Subscriptions</span>
          </div>

          <div className="flex items-center gap-2.5">
            <button
              onClick={handleRefresh}
              disabled={refreshing}
              className="px-3 py-1.5 rounded-xl surface-elevated text-xs font-bold text-theme-primary hover:text-profit border border-theme-subtle flex items-center gap-1.5 transition-colors cursor-pointer"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${refreshing ? 'animate-spin text-profit' : ''}`} />
              <span className="hidden sm:inline">{refreshing ? 'Syncing...' : 'Refresh'}</span>
            </button>
            <Link
              href="/browse-traders"
              className="btn-cta px-3.5 py-1.5 rounded-xl text-xs font-bold flex items-center gap-1.5 shadow-sm"
            >
              <Zap className="w-3.5 h-3.5" />
              <span>Browse Traders</span>
            </Link>
          </div>
        </header>

        <div className="flex-1 p-4 sm:p-6 lg:p-8 max-w-6xl w-full mx-auto space-y-6">
          {/* ── HERO BANNER ── */}
          <div className="surface-card rounded-2xl p-6 border border-theme-subtle flex flex-col md:flex-row md:items-center justify-between gap-6">
            <div className="flex items-center gap-3.5">
              <div className="w-12 h-12 rounded-2xl bg-profit/15 text-profit flex items-center justify-center font-black shadow-inner">
                <DollarSign className="w-6 h-6" />
              </div>
              <div>
                <h1 className="text-2xl font-black tracking-tight text-theme-primary">
                  My Active Subscriptions
                </h1>
                <p className="text-xs text-theme-muted mt-0.5">
                  Manage your active strategy copy feeds, execution multipliers, and account stop-loss limits.
                </p>
              </div>
            </div>

            <div className="flex items-center gap-3">
              <div className="surface-elevated px-4 py-2.5 rounded-xl border border-theme-subtle text-left">
                <span className="text-[10px] uppercase font-bold text-theme-muted block">Active Providers</span>
                <span className="text-base font-black font-mono-nums text-profit">
                  {activeSubs.length} Subscribed
                </span>
              </div>
              <div className="surface-elevated px-4 py-2.5 rounded-xl border border-theme-subtle text-left">
                <span className="text-[10px] uppercase font-bold text-theme-muted block">Cloud Engine</span>
                <span className="text-xs font-black text-theme-primary flex items-center gap-1.5 mt-0.5">
                  <span className="w-2 h-2 rounded-full bg-profit animate-pulse" />
                  Auto-Mirroring
                </span>
              </div>
            </div>
          </div>

          {/* ── ACTIVE SUBSCRIPTIONS LIST ── */}
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-base font-bold text-theme-primary flex items-center gap-2">
                <span>Active Master Copiers</span>
                <span className="px-2 py-0.5 rounded-full text-xs font-bold font-mono-nums badge-profit">
                  {activeSubs.length}
                </span>
              </h2>
            </div>

            {activeSubs.length > 0 ? (
              <div className="grid grid-cols-1 gap-4">
                {activeSubs.map((sub) => {
                  const isProportional = sub.lotSizingMode !== 'FIXED';
                  return (
                    <div
                      key={sub.id}
                      className="surface-card rounded-2xl p-5 border border-theme-subtle hover:border-[var(--profit)]/40 transition-all shadow-sm"
                    >
                      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 pb-4 border-b border-theme-subtle">
                        {/* Trader Info */}
                        <div className="flex items-center gap-3.5">
                          <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-[#00f576] to-[#00e5ff] flex items-center justify-center font-black text-base text-black shrink-0 shadow-md">
                            {sub.traderName?.slice(0, 2).toUpperCase() || 'TR'}
                          </div>
                          <div>
                            <div className="flex items-center gap-2">
                              <h3 className="font-extrabold text-base text-theme-primary">
                                {sub.traderName}
                              </h3>
                              <span className="badge-profit px-2 py-0.5 rounded-full text-[10px] font-extrabold uppercase flex items-center gap-1">
                                <CheckCircle2 className="w-3 h-3" />
                                Active
                              </span>
                            </div>
                            <p className="text-xs text-theme-muted mt-0.5">
                              {sub.strategyTitle}
                            </p>
                          </div>
                        </div>

                        {/* MT5 Account Target */}
                        <div className="flex flex-wrap items-center gap-4 text-xs font-mono-nums">
                          <div className="surface-elevated px-3 py-1.5 rounded-xl border border-theme-subtle">
                            <span className="text-[10px] uppercase font-bold text-theme-muted block">Replicating To</span>
                            <span className="font-bold text-theme-primary flex items-center gap-1.5 mt-0.5">
                              <Server className="w-3.5 h-3.5 text-profit" />
                              {sub.mt5Server} • #{sub.mt5Login}
                            </span>
                          </div>

                          <div className="surface-elevated px-3 py-1.5 rounded-xl border border-theme-subtle">
                            <span className="text-[10px] uppercase font-bold text-theme-muted block">Risk Sizing</span>
                            <span className="font-bold text-cyan flex items-center gap-1.5 mt-0.5">
                              {isProportional ? (
                                <>
                                  <Percent className="w-3.5 h-3.5" />
                                  Proportional ({sub.lotMultiplier || 1.0}x)
                                </>
                              ) : (
                                <>
                                  <Sliders className="w-3.5 h-3.5" />
                                  Fixed ({sub.lotSize} Lots)
                                </>
                              )}
                            </span>
                          </div>

                          <div className="surface-elevated px-3 py-1.5 rounded-xl border border-theme-subtle">
                            <span className="text-[10px] uppercase font-bold text-theme-muted block">Emergency Floor</span>
                            <span className="font-bold text-theme-primary mt-0.5 block">
                              ${sub.emergencyStopEquity || 500}
                            </span>
                          </div>
                        </div>
                      </div>

                      {/* Bottom Controls Bar */}
                      <div className="pt-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
                        <div className="flex items-center gap-4 text-theme-muted">
                          <span className="flex items-center gap-1.5">
                            <Calendar className="w-3.5 h-3.5 text-theme-muted" />
                            Subscribed: {sub.startDate ? new Date(sub.startDate).toLocaleDateString() : 'N/A'}
                          </span>
                          <span className="flex items-center gap-1.5 font-mono-nums">
                            <Clock className="w-3.5 h-3.5 text-theme-muted" />
                            Renews: {sub.expiryDate ? new Date(sub.expiryDate).toLocaleDateString() : 'Auto-renewing'}
                          </span>
                        </div>

                        <div className="flex items-center gap-2">
                          <Link
                            href={`/dashboard/traders/${sub.strategyId}`}
                            className="px-3 py-1.5 rounded-xl surface-elevated text-theme-secondary hover:text-theme-primary text-xs font-bold transition-colors flex items-center gap-1"
                          >
                            <span>Inspect Trader</span>
                            <ExternalLink className="w-3 h-3" />
                          </Link>

                          <button
                            onClick={() => openEditModal(sub)}
                            className="px-3.5 py-1.5 rounded-xl surface-elevated text-xs font-bold text-theme-primary hover:text-profit border border-theme-subtle flex items-center gap-1.5 cursor-pointer transition-colors"
                          >
                            <Sliders className="w-3.5 h-3.5" />
                            <span>Risk Controls</span>
                          </button>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            ) : (
              <div className="surface-card rounded-2xl p-12 border border-theme-subtle text-center space-y-4">
                <div className="w-14 h-14 rounded-2xl surface-elevated text-theme-muted flex items-center justify-center mx-auto">
                  <UserCheck className="w-7 h-7" />
                </div>
                <h3 className="text-base font-bold text-theme-primary">No Active Subscriptions</h3>
                <p className="text-xs text-theme-muted max-w-md mx-auto">
                  You are not currently copying any master traders. Explore the verified leaderboard to start mirroring trades automatically to your MT5 account.
                </p>
                <Link
                  href="/browse-traders"
                  className="btn-cta px-5 py-2.5 rounded-xl text-xs font-bold inline-flex items-center gap-2 shadow-md"
                >
                  <Zap className="w-4 h-4" />
                  <span>Browse Verified Traders</span>
                </Link>
              </div>
            )}
          </div>

          {/* ── PAST SUBSCRIPTIONS (IF ANY) ── */}
          {pastSubs.length > 0 && (
            <div className="surface-card rounded-2xl p-5 border border-theme-subtle space-y-3">
              <h3 className="text-sm font-bold text-theme-primary">Past & Expired Subscriptions</h3>
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs font-sans">
                  <thead>
                    <tr className="border-b border-theme-subtle text-theme-muted text-[10px] uppercase tracking-wider">
                      <th className="py-2.5 font-bold">Trader</th>
                      <th className="py-2.5 font-bold">Strategy</th>
                      <th className="py-2.5 font-bold">MT5 Account</th>
                      <th className="py-2.5 font-bold">Subscribed Date</th>
                      <th className="py-2.5 font-bold">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-theme-subtle">
                    {pastSubs.map((ps) => (
                      <tr key={ps.id} className="hover:bg-[var(--bg-elevated)] transition-colors">
                        <td className="py-3 font-bold text-theme-primary">{ps.traderName}</td>
                        <td className="py-3 text-theme-secondary">{ps.strategyTitle}</td>
                        <td className="py-3 font-mono-nums text-theme-muted">
                          {ps.mt5Server} • #{ps.mt5Login}
                        </td>
                        <td className="py-3 text-theme-muted">
                          {ps.startDate ? new Date(ps.startDate).toLocaleDateString() : 'N/A'}
                        </td>
                        <td className="py-3">
                          <span className="px-2 py-0.5 rounded text-[10px] font-bold surface-elevated text-theme-muted">
                            {ps.status}
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>
      </main>

      {/* ── EDIT RISK SETTINGS MODAL ── */}
      {editingSub && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm animate-fade-in">
          <div className="surface-card rounded-2xl border border-theme-subtle w-full max-w-lg p-6 space-y-5 shadow-2xl relative">
            <div className="flex items-center justify-between pb-3 border-b border-theme-subtle">
              <div>
                <h3 className="text-base font-bold text-theme-primary flex items-center gap-2">
                  <Sliders className="w-4 h-4 text-profit" />
                  <span>Configure Copier Risk</span>
                </h3>
                <p className="text-xs text-theme-muted mt-0.5">
                  Customizing execution rules for {editingSub.traderName} ({editingSub.strategyTitle})
                </p>
              </div>
              <button
                onClick={() => setEditingSub(null)}
                className="p-1.5 rounded-lg surface-elevated text-theme-muted hover:text-theme-primary cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Sizing Mode Tabs */}
            <div className="space-y-2">
              <label className="text-xs font-bold text-theme-primary block">Lot Sizing Mode</label>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setEditMode('PROPORTIONAL')}
                  className={`p-3 rounded-xl border text-left text-xs transition-all cursor-pointer ${
                    editMode === 'PROPORTIONAL'
                      ? 'border-profit bg-profit/10 text-theme-primary font-bold shadow-sm'
                      : 'border-theme-subtle surface-elevated text-theme-muted'
                  }`}
                >
                  <div className="flex items-center gap-1.5 text-xs font-extrabold text-profit mb-1">
                    <Percent className="w-3.5 h-3.5" />
                    Proportional (Recommended)
                  </div>
                  <p className="text-[11px] text-theme-muted leading-relaxed">
                    Auto-scales lot size based on your account balance relative to the master trader.
                  </p>
                </button>

                <button
                  type="button"
                  onClick={() => setEditMode('FIXED')}
                  className={`p-3 rounded-xl border text-left text-xs transition-all cursor-pointer ${
                    editMode === 'FIXED'
                      ? 'border-profit bg-profit/10 text-theme-primary font-bold shadow-sm'
                      : 'border-theme-subtle surface-elevated text-theme-muted'
                  }`}
                >
                  <div className="flex items-center gap-1.5 text-xs font-extrabold text-cyan mb-1">
                    <Sliders className="w-3.5 h-3.5" />
                    Fixed Lot Size
                  </div>
                  <p className="text-[11px] text-theme-muted leading-relaxed">
                    Copies all mirrored trades at an exact static lot volume regardless of master size.
                  </p>
                </button>
              </div>
            </div>

            {/* Mode-specific input */}
            {editMode === 'PROPORTIONAL' ? (
              <div className="space-y-1.5">
                <div className="flex justify-between items-center text-xs">
                  <label className="font-bold text-theme-primary">Lot Multiplier</label>
                  <span className="font-mono-nums font-black text-profit">{editMultiplier}x</span>
                </div>
                <input
                  type="range"
                  min="0.25"
                  max="3.0"
                  step="0.25"
                  value={editMultiplier}
                  onChange={(e) => setEditMultiplier(parseFloat(e.target.value))}
                  className="w-full accent-[var(--profit)]"
                />
                <div className="flex justify-between text-[10px] text-theme-muted font-mono-nums">
                  <span>0.25x (Safe)</span>
                  <span>1.0x (Standard)</span>
                  <span>3.0x (Aggressive)</span>
                </div>
              </div>
            ) : (
              <div className="space-y-1.5">
                <label className="text-xs font-bold text-theme-primary block">Fixed Volume (Lots)</label>
                <input
                  type="number"
                  step="0.01"
                  min="0.01"
                  max="10.0"
                  value={editFixedLot}
                  onChange={(e) => setEditFixedLot(parseFloat(e.target.value) || 0.01)}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-theme-subtle bg-[var(--bg-elevated)] text-sm font-mono-nums text-theme-primary focus:outline-none focus:border-[var(--profit)]"
                />
              </div>
            )}

            {/* Emergency Equity Stop */}
            <div className="space-y-1.5">
              <label className="text-xs font-bold text-theme-primary flex items-center justify-between">
                <span>Emergency Equity Floor ($)</span>
                <span className="text-[10px] text-theme-muted">Halts copying if account equity drops below</span>
              </label>
              <input
                type="number"
                step="50"
                min="0"
                value={editEquityStop}
                onChange={(e) => setEditEquityStop(parseFloat(e.target.value) || 0)}
                className="w-full px-3.5 py-2.5 rounded-xl border border-theme-subtle bg-[var(--bg-elevated)] text-sm font-mono-nums text-theme-primary focus:outline-none focus:border-[var(--profit)]"
              />
            </div>

            {/* Max Open Trades */}
            <div className="space-y-1.5">
              <label className="text-xs font-bold text-theme-primary flex items-center justify-between">
                <span>Maximum Simultaneous Open Trades</span>
                <span className="text-[10px] text-theme-muted font-mono-nums">{editMaxTrades} Trades max</span>
              </label>
              <input
                type="number"
                min="1"
                max="20"
                value={editMaxTrades}
                onChange={(e) => setEditMaxTrades(parseInt(e.target.value) || 1)}
                className="w-full px-3.5 py-2.5 rounded-xl border border-theme-subtle bg-[var(--bg-elevated)] text-sm font-mono-nums text-theme-primary focus:outline-none focus:border-[var(--profit)]"
              />
            </div>

            {/* Actions */}
            <div className="flex items-center justify-end gap-2.5 pt-3 border-t border-theme-subtle">
              <button
                type="button"
                onClick={() => setEditingSub(null)}
                className="px-4 py-2 rounded-xl surface-elevated text-xs font-bold text-theme-muted hover:text-theme-primary transition-colors cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleSaveRisk}
                className="btn-cta px-5 py-2 rounded-xl text-xs font-bold flex items-center gap-1.5 shadow-md cursor-pointer"
              >
                {saveSuccess ? (
                  <>
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    <span>Saved!</span>
                  </>
                ) : (
                  <span>Save Risk Controls</span>
                )}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ── SUBSCRIBE DRAWER ── */}
      {selectedStrategyForSubscribe && (
        <SubscribeDrawer
          strategy={selectedStrategyForSubscribe}
          isOpen={isSubscribeDrawerOpen}
          onClose={() => {
            setIsSubscribeDrawerOpen(false);
            setSelectedStrategyForSubscribe(null);
          }}
          onSuccess={() => {
            refreshData();
          }}
        />
      )}
    </div>
  );
}
