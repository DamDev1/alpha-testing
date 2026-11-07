'use client';

import React, { useState, Suspense } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useTrading } from '@/context/TradingContext';
import DashboardSidebar from '@/components/dashboard/Sidebar';
import SubscribeDrawer from '@/components/dashboard/SubscribeDrawer';
import { Button, Card, Badge, Modal, ModalFooter, Input } from '@/components/ui';
import { Subscription, LotSizingMode, TraderStrategy } from '@/types';
import {
  DollarSign,
  Calendar,
  Server,
  Zap,
  CheckCircle2,
  Clock,
  Sliders,
  Percent,
  RefreshCw,
  ExternalLink,
  UserCheck,
  Wallet,
  ShieldCheck,
  Lock,
  PlusCircle,
  RotateCcw,
} from 'lucide-react';

export default function MySubscriptionPage() {
  const router = useRouter();
  const {
    subscriptions,
    walletBalance,
    walletHistory,
    fundCopierWallet,
    settleSubscriptionGuaranteeCycle,
    updateSubscriptionRiskSettings,
    refreshData,
  } = useTrading();

  const [refreshing, setRefreshing] = useState(false);
  const [selectedStrategyForSubscribe, setSelectedStrategyForSubscribe] = useState<TraderStrategy | null>(null);
  const [isSubscribeDrawerOpen, setIsSubscribeDrawerOpen] = useState(false);

  // Fund Copy Trader Wallet modal (Fund-Only, Non-Withdrawable)
  const [isFundModalOpen, setIsFundModalOpen] = useState(false);
  const [fundAmount, setFundAmount] = useState<number>(100);
  const [funding, setFunding] = useState(false);

  // Settle / Claim 30-day guarantee refund state
  const [claimingSubId, setClaimingSubId] = useState<string | null>(null);

  // Edit risk settings modal
  const [editingSub, setEditingSub] = useState<Subscription | null>(null);
  const [editMode, setEditMode] = useState<LotSizingMode>('PROPORTIONAL');
  const [editMultiplier, setEditMultiplier] = useState<number>(1.0);
  const [editFixedLot, setEditFixedLot] = useState<number>(0.05);
  const [editEquityStop, setEditEquityStop] = useState<number>(500);
  const [editMaxTrades, setEditMaxTrades] = useState<number>(3);
  const [saveSuccess, setSaveSuccess] = useState(false);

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

  const handleFundWallet = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!fundAmount || fundAmount <= 0) return;
    setFunding(true);
    try {
      await fundCopierWallet(fundAmount);
      setIsFundModalOpen(false);
    } catch {
      // handled by context alert
    } finally {
      setFunding(false);
    }
  };

  const handleClaimNoWinRefund = async (sub: Subscription) => {
    setClaimingSubId(sub.id);
    try {
      await settleSubscriptionGuaranteeCycle(
        sub.id,
        false,
        `${sub.traderName} did not win during the 1-month guarantee cycle — 100% refunded to Copy Trader Wallet`
      );
    } catch {
      // handled by context alert
    } finally {
      setClaimingSubId(null);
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
        <DashboardSidebar currentTab="subscriptions" setCurrentTab={() => {}} />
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
            <span className="text-xs font-bold text-theme-primary">My Subscriptions &amp; Wallet</span>
          </div>

          <div className="flex items-center gap-2.5">
            <Button
              variant="secondary"
              size="xs"
              onClick={handleRefresh}
              isLoading={refreshing}
              leftIcon={<RefreshCw className={`w-3.5 h-3.5 ${refreshing ? 'animate-spin text-profit' : ''}`} />}
            >
              <span className="hidden sm:inline">Refresh</span>
            </Button>
            <Button
              variant="secondary"
              size="xs"
              onClick={() => setIsFundModalOpen(true)}
              leftIcon={<PlusCircle className="w-3.5 h-3.5 text-profit" />}
            >
              Fund Wallet (${walletBalance.toFixed(2)})
            </Button>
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
          {/* ── COPY TRADER SUBSCRIPTION WALLET & 30-DAY WIN-GUARANTEE CARD ── */}
          <Card className="space-y-4 border border-profit/30 bg-gradient-to-r from-[var(--bg-elevated)] to-[var(--bg-surface)]">
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-4 border-b border-theme-subtle">
              <div className="flex items-center gap-3.5">
                <div className="w-12 h-12 rounded-2xl bg-profit/15 text-profit flex items-center justify-center font-black shrink-0">
                  <Wallet className="w-6 h-6" />
                </div>
                <div>
                  <div className="flex items-center gap-2 flex-wrap">
                    <h1 className="text-xl font-black tracking-tight text-theme-primary">
                      Copy Trader Subscription Wallet
                    </h1>
                    <Badge variant="cyan" size="xs" icon={<Lock className="w-3 h-3" />}>
                      Fund-Only &bull; Non-Withdrawable
                    </Badge>
                  </div>
                  <p className="text-xs text-theme-muted mt-0.5">
                    Fund your wallet to subscribe to Verified Real Traders. If a trader does not win in 1 month, your money is refunded here so you can subscribe to another trader.
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-2.5 shrink-0">
                <Button
                  variant="primary"
                  size="sm"
                  onClick={() => setIsFundModalOpen(true)}
                  leftIcon={<PlusCircle className="w-4 h-4" />}
                >
                  Fund Subscription Wallet
                </Button>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs font-mono-nums">
              <div className="surface-card p-3.5 rounded-xl border border-theme-subtle">
                <span className="text-[10px] uppercase font-bold text-theme-muted block font-sans">
                  Available Wallet Balance
                </span>
                <span className="text-2xl font-black text-profit block mt-1">
                  ${walletBalance.toFixed(2)}
                </span>
                <span className="text-[10px] text-theme-muted font-sans">
                  Ready to subscribe to any Verified Trader (refunds are credited here)
                </span>
              </div>

              <div className="surface-card p-3.5 rounded-xl border border-theme-subtle">
                <span className="text-[10px] uppercase font-bold text-theme-muted block font-sans">
                  Active Verified Providers
                </span>
                <span className="text-2xl font-black text-theme-primary block mt-1">
                  {activeSubs.length} Subscribed
                </span>
                <span className="text-[10px] text-profit font-sans font-semibold">
                  100% refunded to your wallet if trader doesn&apos;t win
                </span>
              </div>
            </div>
          </Card>

          {/* ── ACTIVE SUBSCRIPTIONS LIST ── */}
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-base font-bold text-theme-primary flex items-center gap-2">
                <span>Active Master Copiers</span>
                <Badge variant="profit" size="xs">
                  {activeSubs.length}
                </Badge>
              </h2>
            </div>

            {activeSubs.length > 0 ? (
              <div className="grid grid-cols-1 gap-4">
                {activeSubs.map((sub) => {
                  const isProportional = sub.lotSizingMode !== 'FIXED';
                  const isEscrowLocked = !sub.escrowStatus || sub.escrowStatus === 'LOCKED';

                  return (
                    <Card key={sub.id} hoverable padding="md" className="shadow-sm">
                      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 pb-4 border-b border-theme-subtle">
                        {/* Trader Info */}
                        <div className="flex items-center gap-3.5">
                          <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-[#00f576] to-[#00e5ff] flex items-center justify-center font-black text-base text-black shrink-0 shadow-md">
                            {sub.traderName?.slice(0, 2).toUpperCase() || 'TR'}
                          </div>
                          <div>
                            <div className="flex items-center gap-2 flex-wrap">
                              <h3 className="font-extrabold text-base text-theme-primary">
                                {sub.traderName}
                              </h3>
                              <Badge variant="profit" icon={<CheckCircle2 className="w-3 h-3" />}>
                                Active
                              </Badge>
                            </div>
                            <p className="text-xs text-theme-muted mt-0.5">{sub.strategyTitle}</p>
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
                        <div className="flex items-center gap-4 text-theme-muted flex-wrap">
                          <span className="flex items-center gap-1.5">
                            <Calendar className="w-3.5 h-3.5 text-theme-muted" />
                            Subscribed: {sub.startDate ? new Date(sub.startDate).toLocaleDateString() : 'N/A'}
                          </span>
                          <span className="flex items-center gap-1.5 font-mono-nums">
                            <Clock className="w-3.5 h-3.5 text-theme-muted" />
                            30D Win-Guarantee Ends: {sub.expiryDate ? new Date(sub.expiryDate).toLocaleDateString() : '30 Days'}
                          </span>
                        </div>

                        <div className="flex items-center gap-2 flex-wrap">
                          {isEscrowLocked && (
                            <Button
                              variant="secondary"
                              size="xs"
                              isLoading={claimingSubId === sub.id}
                              onClick={() => handleClaimNoWinRefund(sub)}
                              leftIcon={<RotateCcw className="w-3.5 h-3.5 text-warning" />}
                            >
                              Trader Didn&apos;t Win (Refund ${sub.monthlyPrice} to Wallet)
                            </Button>
                          )}

                          <Link
                            href={`/dashboard/traders/${sub.strategyId}`}
                            className="px-3 py-1.5 rounded-xl surface-elevated text-theme-secondary hover:text-theme-primary text-xs font-bold transition-colors flex items-center gap-1"
                          >
                            <span>Inspect Trader</span>
                            <ExternalLink className="w-3 h-3" />
                          </Link>

                          <Button
                            variant="secondary"
                            size="xs"
                            onClick={() => openEditModal(sub)}
                            leftIcon={<Sliders className="w-3.5 h-3.5" />}
                          >
                            Risk Controls
                          </Button>
                        </div>
                      </div>
                    </Card>
                  );
                })}
              </div>
            ) : (
              <Card padding="lg" className="text-center space-y-4">
                <div className="w-14 h-14 rounded-2xl surface-elevated text-theme-muted flex items-center justify-center mx-auto">
                  <UserCheck className="w-7 h-7" />
                </div>
                <h3 className="text-base font-bold text-theme-primary">No Active Subscriptions</h3>
                <p className="text-xs text-theme-muted max-w-md mx-auto">
                  {walletBalance > 0
                    ? `You have $${walletBalance.toFixed(2)} in your Subscription Wallet! Choose a Verified Real Trader to subscribe with 30-Day Win-Guarantee protection.`
                    : 'Explore our 90-day audited Real Traders to start mirroring trades with a 1-month money-back Win-Guarantee.'}
                </p>
                <Link
                  href="/browse-traders"
                  className="btn-cta px-5 py-2.5 rounded-xl text-xs font-bold inline-flex items-center gap-2 shadow-md"
                >
                  <Zap className="w-4 h-4" />
                  <span>Browse Verified Traders</span>
                </Link>
              </Card>
            )}
          </div>

          {/* ── COPY TRADER WALLET TRANSACTION HISTORY ── */}
          <Card className="space-y-3">
            <div className="flex items-center justify-between pb-3 border-b border-theme-subtle">
              <div>
                <h3 className="text-sm font-bold text-theme-primary flex items-center gap-2">
                  <Wallet className="w-4 h-4 text-profit" />
                  <span>Copy Trader Wallet History ({walletHistory.length})</span>
                </h3>
                <p className="text-[11px] text-theme-muted mt-0.5">
                  All wallet deposits, strategy subscription payments, and 100% subscription refunds.
                </p>
              </div>
              <Badge variant="cyan" size="xs">
                Fund-Only Wallet
              </Badge>
            </div>

            {walletHistory.length === 0 ? (
              <div className="text-center py-8 text-xs text-theme-muted">
                No wallet transactions yet. Click &ldquo;Fund Subscription Wallet&rdquo; above to add credits.
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs font-sans">
                  <thead>
                    <tr className="border-b border-theme-subtle text-theme-muted text-[10px] uppercase tracking-wider">
                      <th className="py-2.5 font-bold">Date</th>
                      <th className="py-2.5 font-bold">Type</th>
                      <th className="py-2.5 font-bold">Description</th>
                      <th className="py-2.5 font-bold">Status</th>
                      <th className="py-2.5 font-bold text-right">Amount</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-theme-subtle">
                    {walletHistory.map((tx) => (
                      <tr key={tx.id} className="hover:bg-[var(--bg-elevated)] transition-colors">
                        <td className="py-3 text-theme-muted font-mono-nums">
                          {new Date(tx.createdAt).toLocaleDateString('en-US', {
                            month: 'short',
                            day: 'numeric',
                            year: 'numeric',
                          })}
                        </td>
                        <td className="py-3">
                          <Badge
                            variant={
                              tx.type === 'DEPOSIT'
                                ? 'profit'
                                : tx.type === 'REFUND'
                                ? 'cyan'
                                : 'neutral'
                            }
                            size="xs"
                          >
                            {tx.type === 'DEPOSIT'
                              ? 'WALLET FUNDED'
                              : tx.type === 'REFUND'
                              ? 'REFUND CREDIT'
                              : 'SUBSCRIPTION FEE'}
                          </Badge>
                        </td>
                        <td className="py-3 font-medium text-theme-primary">{tx.description}</td>
                        <td className="py-3">
                          <Badge variant="profit" size="xs">
                            {tx.status}
                          </Badge>
                        </td>
                        <td className="py-3 text-right font-mono-nums font-bold">
                          <span className={tx.direction === 'CREDIT' ? 'text-profit' : 'text-theme-primary'}>
                            {tx.direction === 'CREDIT' ? '+' : '-'}${tx.amount.toFixed(2)}
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </Card>

          {/* ── PAST & REFUNDED SUBSCRIPTIONS ── */}
          {pastSubs.length > 0 && (
            <Card className="space-y-3">
              <h3 className="text-sm font-bold text-theme-primary">
                Past &amp; Refunded Subscriptions (30-Day Win-Guarantee Ledger)
              </h3>
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs font-sans">
                  <thead>
                    <tr className="border-b border-theme-subtle text-theme-muted text-[10px] uppercase tracking-wider">
                      <th className="py-2.5 font-bold">Trader</th>
                      <th className="py-2.5 font-bold">Strategy</th>
                      <th className="py-2.5 font-bold">Fee</th>
                      <th className="py-2.5 font-bold">Subscribed Date</th>
                      <th className="py-2.5 font-bold">Outcome</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-theme-subtle">
                    {pastSubs.map((ps) => (
                      <tr key={ps.id} className="hover:bg-[var(--bg-elevated)] transition-colors">
                        <td className="py-3 font-bold text-theme-primary">{ps.traderName}</td>
                        <td className="py-3 text-theme-secondary">{ps.strategyTitle}</td>
                        <td className="py-3 font-mono-nums text-theme-primary">${ps.monthlyPrice}</td>
                        <td className="py-3 text-theme-muted">
                          {ps.startDate ? new Date(ps.startDate).toLocaleDateString() : 'N/A'}
                        </td>
                        <td className="py-3">
                          {ps.status === 'REFUNDED' ? (
                            <Badge variant="profit" size="xs">
                              REFUNDED TO WALLET (+${ps.monthlyPrice})
                            </Badge>
                          ) : (
                            <span className="px-2 py-0.5 rounded text-[10px] font-bold surface-elevated text-theme-muted">
                              {ps.status}
                            </span>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </Card>
          )}
        </div>
      </main>

      {/* ── FUND COPY TRADER WALLET MODAL (FUND-ONLY, NON-WITHDRAWABLE) ── */}
      <Modal
        isOpen={isFundModalOpen}
        onClose={() => setIsFundModalOpen(false)}
        title="Fund Copy Trader Subscription Wallet"
        description="Copy traders can only fund this wallet (not withdraw). Credits are used to subscribe to Verified Real Traders and are refunded here if a trader does not win in 1 month."
      >
        <form onSubmit={handleFundWallet} className="space-y-4 text-xs">
          <div className="p-3.5 rounded-xl surface-elevated border border-theme-subtle flex items-center justify-between">
            <span className="text-theme-muted">Current Wallet Credits:</span>
            <span className="text-base font-black font-mono-nums text-profit">
              ${walletBalance.toFixed(2)}
            </span>
          </div>

          <div>
            <label className="text-[11px] uppercase tracking-wider font-semibold text-theme-muted block mb-2">
              Quick Credit Presets
            </label>
            <div className="grid grid-cols-4 gap-2 font-mono-nums">
              {[49, 100, 200, 500].map((preset) => (
                <button
                  key={preset}
                  type="button"
                  onClick={() => setFundAmount(preset)}
                  className={`py-2 rounded-xl border text-center cursor-pointer font-bold transition-all ${
                    fundAmount === preset
                      ? 'badge-profit border-profit'
                      : 'surface-elevated border-theme-subtle text-theme-muted'
                  }`}
                >
                  +${preset}
                </button>
              ))}
            </div>
          </div>

          <Input
            label="Custom Deposit Amount ($ USD)"
            type="number"
            min="5"
            step="1"
            required
            value={fundAmount}
            onChange={(e) => setFundAmount(Number(e.target.value))}
          />

          <div className="p-3 rounded-xl surface-elevated border border-theme-subtle text-[11px] text-theme-muted flex items-start gap-2">
            <ShieldCheck className="w-4 h-4 text-profit shrink-0 mt-0.5" />
            <span>
              <strong>1-Month Win-Guarantee:</strong> If a subscribed trader does not win in the next 1 month, your subscription fee is refunded directly back to this wallet so you can subscribe to another verified trader.
            </span>
          </div>

          <ModalFooter>
            <Button
              type="button"
              variant="secondary"
              size="sm"
              onClick={() => setIsFundModalOpen(false)}
            >
              Cancel
            </Button>
            <Button
              type="submit"
              variant="primary"
              size="sm"
              isLoading={funding}
              leftIcon={<DollarSign className="w-3.5 h-3.5" />}
            >
              Fund ${fundAmount || 0} to Wallet
            </Button>
          </ModalFooter>
        </form>
      </Modal>

      {/* ── EDIT RISK SETTINGS MODAL ── */}
      <Modal
        isOpen={!!editingSub}
        onClose={() => setEditingSub(null)}
        title="Configure Copier Risk"
        description={editingSub ? `Customizing execution rules for ${editingSub.traderName} (${editingSub.strategyTitle})` : undefined}
      >
        <div className="space-y-4 py-2">
          {/* Sizing Mode Tabs */}
          <div className="space-y-2">
            <label className="text-[11px] uppercase tracking-wider font-semibold text-theme-muted block">
              Lot Sizing Mode
            </label>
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

          {editMode === 'PROPORTIONAL' ? (
            <div className="space-y-1.5">
              <div className="flex justify-between items-center text-xs">
                <label className="text-[11px] uppercase tracking-wider font-semibold text-theme-muted">
                  Lot Multiplier
                </label>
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
            <Input
              label="Fixed Volume (Lots)"
              type="number"
              step="0.01"
              min="0.01"
              max="10.0"
              value={editFixedLot}
              onChange={(e) => setEditFixedLot(parseFloat(e.target.value) || 0.01)}
            />
          )}

          <Input
            label="Emergency Equity Floor ($)"
            helperText="Halts copying if account equity drops below"
            type="number"
            step="50"
            min="0"
            value={editEquityStop}
            onChange={(e) => setEditEquityStop(parseFloat(e.target.value) || 0)}
          />

          <Input
            label="Maximum Simultaneous Open Trades"
            helperText={`${editMaxTrades} Trades max`}
            type="number"
            min="1"
            max="20"
            value={editMaxTrades}
            onChange={(e) => setEditMaxTrades(parseInt(e.target.value) || 1)}
          />
        </div>

        <ModalFooter>
          <Button variant="secondary" size="sm" onClick={() => setEditingSub(null)}>
            Cancel
          </Button>
          <Button
            size="sm"
            onClick={handleSaveRisk}
            leftIcon={saveSuccess ? <CheckCircle2 className="w-3.5 h-3.5" /> : undefined}
          >
            {saveSuccess ? 'Saved!' : 'Save Risk Controls'}
          </Button>
        </ModalFooter>
      </Modal>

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
