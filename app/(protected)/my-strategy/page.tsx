'use client';

import React, { useState, useEffect, Suspense } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useTrading } from '@/context/TradingContext';
import { useAuth } from '@/context/AuthContext';
import DashboardSidebar from '@/components/dashboard/Sidebar';
import { Button, Input, Card, Badge, Modal } from '@/components/ui';
import { getTraderStrategies } from '@/lib/strategyHelpers';
import { PlatformSettingsConfig, TraderStrategy } from '@/types';
import {
  Settings,
  Server,
  Zap,
  ShieldCheck,
  CheckCircle2,
  AlertCircle,
  Lock,
  Users,
  Save,
  ExternalLink,
  Clock,
  AlertTriangle,
  Smartphone,
  Copy,
  RefreshCw,
  Plus,
  Pencil,
  LifeBuoy,
} from 'lucide-react';

export default function MyStrategyPage() {
  const router = useRouter();
  const { user } = useAuth();
  const { strategies, registerStrategy, refreshData } = useTrading();

  useEffect(() => {
    if (user && user.role !== 'TRADER') {
      router.replace('/dashboard');
    }
  }, [user, router]);

  const myStrategies = getTraderStrategies(strategies, user);
  const verifiedStrategy = myStrategies.find((s) => s.verifiedStatus === 'VERIFIED');
  const pendingStrategy = myStrategies.find((s) => s.verifiedStatus === 'PENDING_REVIEW');
  const canAddNewStrategy = !verifiedStrategy && !pendingStrategy;

  const [rules, setRules] = useState<PlatformSettingsConfig>({
    platformFeePercent: 10,
    maxCopiersPerTrader: 5,
    maxAllowedDrawdownPercent: 30,
    minProbationTrades: 3,
    minProbationGainPercent: 10,
    autoApproveAfterHours: 24,
  });

  useEffect(() => {
    let active = true;
    fetch('/api/platform-settings')
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (active && data?.settings) {
          setRules(data.settings);
        }
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  // Modal & Form State
  const [modalOpen, setModalOpen] = useState(false);
  const [editingStrategy, setEditingStrategy] = useState<TraderStrategy | null>(null);
  const [strategyTitle, setStrategyTitle] = useState('');
  const [description, setDescription] = useState('');
  const [monthlyPrice, setMonthlyPrice] = useState<number | ''>(49);
  const [mt5Server, setMt5Server] = useState('');
  const [mt5Login, setMt5Login] = useState('');
  const [password, setPassword] = useState('');
  const [formError, setFormError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  // Active Verification Actions State
  const [ownershipBusy, setOwnershipBusy] = useState<'GENERATE' | 'VERIFY' | null>(null);
  const [syncingProgress, setSyncingProgress] = useState(false);
  const [copiedPrice, setCopiedPrice] = useState(false);
  const [statusMsg, setStatusMsg] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  const openCreateModal = () => {
    if (!canAddNewStrategy) return;
    setEditingStrategy(null);
    setStrategyTitle('');
    setDescription('');
    setMonthlyPrice(49);
    setMt5Server('');
    setMt5Login('');
    setPassword('');
    setFormError(null);
    setModalOpen(true);
  };

  const openEditModal = (strat: TraderStrategy) => {
    if (strat.verifiedStatus === 'PAUSED' || strat.verifiedStatus === 'REJECTED') return;
    setEditingStrategy(strat);
    setStrategyTitle(strat.strategyTitle || '');
    setDescription(strat.description || '');
    setMonthlyPrice(strat.monthlyPrice ?? 49);
    setMt5Server(strat.mt5Server || '');
    setMt5Login(strat.mt5Login || '');
    setPassword('');
    setFormError(null);
    setModalOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setFormError(null);
    setStatusMsg(null);
    try {
      await registerStrategy({
        strategyId: editingStrategy?.id,
        traderName: user?.name || 'Master Trader',
        strategyTitle,
        description,
        mt5Server,
        mt5Login,
        mt5InvestorPassword: password || undefined,
        monthlyPrice: Number(monthlyPrice),
      });
      setPassword('');
      setModalOpen(false);
      setStatusMsg({
        type: 'success',
        text: editingStrategy
          ? 'Strategy settings updated successfully!'
          : 'Live MT5 strategy submitted! Complete the ownership verification step below.',
      });
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Failed to save strategy';
      setFormError(msg);
    } finally {
      setSaving(false);
    }
  };

  const handleOwnershipAction = async (action: 'GENERATE' | 'VERIFY') => {
    if (!pendingStrategy) return;
    setOwnershipBusy(action);
    setStatusMsg(null);
    try {
      const res = await fetch('/api/strategies/ownership', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action, strategyId: pendingStrategy.id }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(data.error || 'Ownership verification step failed');
      }
      await refreshData();
      setStatusMsg({
        type: 'success',
        text:
          data.message ||
          (action === 'VERIFY'
            ? 'Account ownership verified! Live performance tracking has started.'
            : 'MT5 ownership verification price generated.'),
      });
    } catch (err: unknown) {
      setStatusMsg({
        type: 'error',
        text: err instanceof Error ? err.message : 'Ownership check failed',
      });
    } finally {
      setOwnershipBusy(null);
    }
  };

  const handleSyncProgress = async () => {
    if (!pendingStrategy) return;
    setSyncingProgress(true);
    setStatusMsg(null);
    try {
      const res = await fetch('/api/strategies/sync', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ strategyId: pendingStrategy.id }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(data.error || 'Could not sync MT5 progress');
      }
      await refreshData();
      setStatusMsg({
        type: 'success',
        text: 'Live MT5 verification metrics refreshed.',
      });
    } catch (err: unknown) {
      setStatusMsg({
        type: 'error',
        text: err instanceof Error ? err.message : 'Failed to sync MT5 metrics',
      });
    } finally {
      setSyncingProgress(false);
    }
  };

  const handleCopyPrice = async (priceValue: number) => {
    try {
      await navigator.clipboard.writeText(String(priceValue));
      setCopiedPrice(true);
      setTimeout(() => setCopiedPrice(false), 2000);
    } catch {
      // clipboard fallback omitted
    }
  };

  const pendingOwnershipVerified = Boolean(pendingStrategy?.ownershipVerified);
  const pendingStage =
    pendingStrategy?.probationStatus ||
    (pendingOwnershipVerified ? 'MONITORING' : 'OWNERSHIP_PENDING');
  const pendingTradesCount =
    pendingStrategy?.probationTradesCount ?? pendingStrategy?.totalTrades ?? 0;
  const pendingBaselineBal =
    pendingStrategy?.probationBaselineBalance ??
    pendingStrategy?.initialBalance ??
    pendingStrategy?.balance ??
    0;
  const pendingGainPct =
    pendingStrategy?.probationGainPercent ?? pendingStrategy?.gainPercent ?? 0;
  const pendingNetProfitUsd = pendingStrategy?.probationNetProfit ?? 0;
  const pendingDdPct = pendingStrategy?.drawdownPercent ?? 0;
  const pendingChallenge = pendingStrategy?.ownershipChallenge;

  return (
    <div className="min-h-screen surface-base text-theme-primary font-sans flex flex-col lg:flex-row">
      <Suspense fallback={<div className="w-64 bg-[var(--bg-surface)] hidden lg:block" />}>
        <DashboardSidebar currentTab="setup" setCurrentTab={() => {}} />
      </Suspense>

      <main className="flex-1 min-w-0 overflow-x-clip lg:ml-64 pt-14 lg:pt-0 pb-8 lg:pb-0 min-h-screen flex flex-col">
        <header className="border-b border-theme-subtle bg-[var(--bg-surface)]/80 backdrop-blur-md px-3 sm:px-8 py-3 flex flex-wrap items-center justify-between gap-2 sticky top-14 lg:top-0 z-20">
          <div className="flex items-center gap-2 min-w-0">
            <Link
              href="/dashboard"
              className="hidden sm:inline-flex text-xs text-theme-muted hover:text-theme-primary transition-colors items-center gap-1 font-semibold"
            >
              Dashboard
            </Link>
            <span className="hidden sm:inline text-theme-muted text-xs">/</span>
            <span className="text-xs font-bold text-theme-primary truncate">My Strategies</span>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {canAddNewStrategy && (
              <Button
                type="button"
                size="xs"
                onClick={openCreateModal}
                leftIcon={<Plus className="w-3.5 h-3.5" />}
              >
                <span className="sm:hidden">Add</span>
                <span className="hidden sm:inline">Add New Strategy</span>
              </Button>
            )}
            <Link
              href="/my-subscribers"
              className="px-2.5 sm:px-3.5 py-1.5 rounded-xl surface-elevated text-xs font-bold text-theme-primary hover:text-profit border border-theme-subtle flex items-center gap-1.5 transition-colors whitespace-nowrap"
            >
              <Users className="w-3.5 h-3.5 text-profit" />
              <span className="sm:hidden">Subscribers</span>
              <span className="hidden sm:inline">View Subscribers</span>
            </Link>
          </div>
        </header>

        <div className="flex-1 p-3.5 sm:p-6 lg:p-8 max-w-6xl w-full mx-auto space-y-5 sm:space-y-6">
          {/* ── HERO BANNER ── */}
          <Card className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-start sm:items-center gap-3 sm:gap-3.5 min-w-0">
              <div className="w-9 h-9 sm:w-10 sm:h-10 rounded-xl bg-profit/15 text-profit flex items-center justify-center font-black shrink-0">
                <Settings className="w-5 h-5" />
              </div>
              <div className="min-w-0">
                <h1 className="text-lg sm:text-2xl font-black tracking-tight text-theme-primary">
                  Master Strategies
                </h1>
                <p className="text-xs text-theme-muted mt-0.5">
                  Connect your live MT5 account using your read-only Investor Password, confirm account ownership, and complete live verification to list on the Marketplace.
                </p>
              </div>
            </div>

            {/* <div className="flex items-center gap-2">
              {verifiedStrategy ? (
                <Badge variant="profit" icon={<ShieldCheck className="w-3.5 h-3.5" />}>
                  1 Approved Strategy Active
                </Badge>
              ) : pendingStrategy ? (
                <Badge variant="warning" icon={<Clock className="w-3.5 h-3.5" />}>
                  Verification In Progress
                </Badge>
              ) : (
                <Badge variant="cyan" icon={<Plus className="w-3.5 h-3.5" />}>
                  Ready for Submission
                </Badge>
              )}
            </div> */}
          </Card>

          {statusMsg && (
            <div
              className={`p-4 rounded-xl border text-xs font-bold flex items-center gap-2.5 ${
                statusMsg.type === 'success'
                  ? 'bg-profit/10 border-profit/30 text-profit'
                  : 'bg-loss/10 border-loss/30 text-loss'
              }`}
            >
              {statusMsg.type === 'success' ? (
                <CheckCircle2 className="w-4 h-4 shrink-0" />
              ) : (
                <AlertCircle className="w-4 h-4 shrink-0" />
              )}
              <span>{statusMsg.text}</span>
            </div>
          )}

          {/* ── ACTIVE VERIFICATION TRACKER (SHOWN FOR PENDING SUBMISSION) ── */}
          {pendingStrategy && (
            <Card className="space-y-4 border border-theme-subtle">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-theme-subtle">
                <div className="min-w-0">
                  <h3 className="text-sm font-bold text-theme-primary flex items-center gap-2">
                    <ShieldCheck className="w-4 h-4 text-profit shrink-0" />
                    <span className="break-words">
                      Live Verification Status &mdash; {pendingStrategy.strategyTitle}
                    </span>
                  </h3>
                  <p className="text-xs text-theme-muted mt-0.5">
                    {!pendingOwnershipVerified
                      ? 'Step 2: Confirm you control this MT5 account using the quick pending order check below.'
                      : pendingStage === 'PASSED_WAITING_ADMIN'
                      ? 'Verification milestone reached! Your profile is in final review and will be listed on the Marketplace shortly.'
                      : `Step 3: Trade normally on your MT5 account. Reach >${rules.minProbationGainPercent}% return across at least ${rules.minProbationTrades} closed trades from your $${pendingBaselineBal.toFixed(2)} starting balance to complete verification.`}
                  </p>
                </div>

                {pendingOwnershipVerified && (
                  <Button
                    type="button"
                    variant="secondary"
                    size="xs"
                    isLoading={syncingProgress}
                    onClick={handleSyncProgress}
                    className="w-full sm:w-auto shrink-0"
                    leftIcon={!syncingProgress ? <RefreshCw className="w-3.5 h-3.5" /> : undefined}
                  >
                    Sync Live Progress
                  </Button>
                )}
              </div>

              {!pendingOwnershipVerified && (
                <div className="p-3 sm:p-4 rounded-xl bg-amber-500/10 border border-amber-500/30 space-y-3 text-xs">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                    <div className="flex items-center gap-2 font-bold text-theme-primary">
                      <Smartphone className="w-4 h-4 text-warning shrink-0" />
                      <span>Quick MT5 Ownership Check</span>
                    </div>
                    <Button
                      type="button"
                      variant="ghost"
                      size="xs"
                      isLoading={ownershipBusy === 'GENERATE'}
                      onClick={() => handleOwnershipAction('GENERATE')}
                      className="self-start sm:self-auto"
                      leftIcon={<RefreshCw className="w-3 h-3" />}
                    >
                      {pendingChallenge ? 'Generate New Price' : 'Generate Verification Code'}
                    </Button>
                  </div>

                  {pendingChallenge ? (
                    <>
                      <p className="text-theme-secondary">
                        Open MT5 on mobile or desktop and place a pending Buy Limit order with the details below <strong>(placed ~5% below market so it does not execute)</strong>. Tap <strong>Verify Ownership Now</strong>, then delete the pending order in MT5:
                      </p>

                      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 sm:gap-2.5 font-mono-nums">
                        <div className="surface-card p-2.5 rounded-lg border border-theme-subtle min-w-0">
                          <span className="text-[10px] text-theme-muted uppercase font-sans block">Symbol</span>
                          <span className="text-xs sm:text-sm font-black text-theme-primary break-all">{pendingChallenge.symbol}</span>
                        </div>
                        <div className="surface-card p-2.5 rounded-lg border border-theme-subtle min-w-0">
                          <span className="text-[10px] text-theme-muted uppercase font-sans block">Order Type</span>
                          <span className="text-xs sm:text-sm font-black text-cyan">Buy Limit</span>
                        </div>
                        <div className="surface-card p-2.5 rounded-lg border border-theme-subtle min-w-0">
                          <span className="text-[10px] text-theme-muted uppercase font-sans block">Volume</span>
                          <span className="text-xs sm:text-sm font-black text-theme-primary">{pendingChallenge.volume}</span>
                        </div>
                        <div className="surface-card p-2.5 rounded-lg border border-profit/40 flex items-center justify-between gap-2 min-w-0">
                          <div className="min-w-0">
                            <span className="text-[10px] text-theme-muted uppercase font-sans block">Exact Price</span>
                            <span className="text-xs sm:text-sm font-black text-profit break-all">{pendingChallenge.targetPrice}</span>
                          </div>
                          <button
                            type="button"
                            onClick={() => handleCopyPrice(pendingChallenge.targetPrice)}
                            className="p-1.5 rounded-lg surface-elevated hover:text-profit text-theme-muted cursor-pointer shrink-0"
                            title="Copy price"
                          >
                            {copiedPrice ? <CheckCircle2 className="w-4 h-4 text-profit" /> : <Copy className="w-4 h-4" />}
                          </button>
                        </div>
                      </div>

                      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-end pt-1">
                        <Button
                          type="button"
                          variant="primary"
                          size="sm"
                          isLoading={ownershipBusy === 'VERIFY'}
                          onClick={() => handleOwnershipAction('VERIFY')}
                          className="w-full sm:w-auto"
                          leftIcon={<CheckCircle2 className="w-3.5 h-3.5" />}
                        >
                          Verify Ownership Now
                        </Button>
                      </div>
                    </>
                  ) : (
                    <p className="text-theme-muted">
                      Click <strong>Generate Verification Code</strong> above when the market is open to get your one-time pending order price.
                    </p>
                  )}
                </div>
              )}

              <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5 sm:gap-3 text-xs font-mono-nums">
                <div className="surface-elevated p-3 rounded-xl border border-theme-subtle min-w-0">
                  <span className="text-[10px] uppercase font-bold text-theme-muted block font-sans">
                    1. Broker &amp; Ownership
                  </span>
                  <span className={`text-xs sm:text-sm font-black block mt-1 break-words ${pendingOwnershipVerified ? 'text-profit' : 'text-warning'}`}>
                    {pendingOwnershipVerified ? 'OWNERSHIP VERIFIED' : 'OWNERSHIP PENDING'}
                  </span>
                  <span className="text-[10px] text-theme-muted font-sans block">
                    Starting Bal: ${pendingBaselineBal.toFixed(2)}
                  </span>
                </div>

                <div className="surface-elevated p-3 rounded-xl border border-theme-subtle min-w-0">
                  <span className="text-[10px] uppercase font-bold text-theme-muted block font-sans">
                    2. Closed Trades (Live)
                  </span>
                  <span className={`text-xs sm:text-sm font-black block mt-1 break-words ${pendingTradesCount >= rules.minProbationTrades ? 'text-profit' : 'text-warning'}`}>
                    {pendingTradesCount} / {rules.minProbationTrades} Trades
                  </span>
                  <span className="text-[10px] text-theme-muted font-sans block">
                    Tracked since joining
                  </span>
                </div>

                <div className="surface-elevated p-3 rounded-xl border border-theme-subtle min-w-0">
                  <span className="text-[10px] uppercase font-bold text-theme-muted block font-sans">
                    3. Live Profit Growth
                  </span>
                  <span className={`text-xs sm:text-sm font-black block mt-1 break-words ${pendingGainPct > rules.minProbationGainPercent ? 'text-profit' : 'text-cyan'}`}>
                    {pendingGainPct >= 0 ? `+${pendingGainPct.toFixed(1)}%` : `${pendingGainPct.toFixed(1)}%`}
                  </span>
                  <span className="text-[10px] text-theme-muted font-sans block">
                    Target: &gt;{rules.minProbationGainPercent}% (${pendingNetProfitUsd >= 0 ? `+${pendingNetProfitUsd.toFixed(2)}` : pendingNetProfitUsd.toFixed(2)})
                  </span>
                </div>

                <div className="surface-elevated p-3 rounded-xl border border-theme-subtle min-w-0">
                  <span className="text-[10px] uppercase font-bold text-theme-muted block font-sans">
                    4. Max Drawdown
                  </span>
                  <span
                    className={`text-xs sm:text-sm font-black block mt-1 break-words ${
                      pendingDdPct <= rules.maxAllowedDrawdownPercent - 5
                        ? 'text-profit'
                        : pendingDdPct <= rules.maxAllowedDrawdownPercent
                        ? 'text-warning'
                        : 'text-loss'
                    }`}
                  >
                    {pendingDdPct.toFixed(1)}%
                  </span>
                  <span className="text-[10px] text-theme-muted font-sans block">
                    Max allowed: {rules.maxAllowedDrawdownPercent}%
                  </span>
                </div>
              </div>
            </Card>
          )}

          {/* ── STRATEGY CARDS GRID + SIDE ADD-STRATEGY CARD ── */}
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4 sm:gap-5">
            {myStrategies.map((strat) => {
              const st = strat.verifiedStatus;
              const gain = strat.gainPercent || 0;
              const dd = strat.drawdownPercent || 0;

              return (
                <div
                  key={strat.id}
                  className="surface-card rounded-2xl p-4 sm:p-5 border border-theme-subtle flex flex-col justify-between gap-4 min-w-0"
                >
                  <div className="space-y-3">
                    <div className="flex items-start justify-between gap-2 flex-wrap">
                      {st === 'VERIFIED' ? (
                        <Badge variant="profit" size="xs" icon={<ShieldCheck className="w-3 h-3" />}>
                          Live on Marketplace
                        </Badge>
                      ) : st === 'PAUSED' ? (
                        <Badge variant="loss" size="xs" icon={<AlertTriangle className="w-3 h-3" />}>
                          Paused
                        </Badge>
                      ) : st === 'REJECTED' ? (
                        <Badge variant="loss" size="xs" icon={<AlertCircle className="w-3 h-3" />}>
                          Declined
                        </Badge>
                      ) : (
                        <Badge variant="warning" size="xs" icon={<Clock className="w-3 h-3" />}>
                          Under Verification
                        </Badge>
                      )}

                      <span className="text-xs font-black font-mono-nums text-theme-primary shrink-0">
                        ${strat.monthlyPrice}/mo
                      </span>
                    </div>

                    <div className="min-w-0">
                      <h2 className="text-base font-black text-theme-primary truncate">
                        {strat.strategyTitle}
                      </h2>
                      <p className="text-xs text-theme-muted mt-1 line-clamp-2 min-h-[32px]">
                        {strat.description || 'Automated MT5 trade mirroring strategy.'}
                      </p>
                    </div>

                    <div className="p-2.5 rounded-xl bg-[var(--bg-elevated)] border border-theme-subtle flex items-center gap-2 text-xs font-mono-nums min-w-0">
                      <Server className="w-3.5 h-3.5 text-cyan shrink-0" />
                      <span className="truncate text-theme-secondary">
                        {strat.mt5Server} (#{strat.mt5Login})
                      </span>
                    </div>

                    <div className="grid grid-cols-3 gap-2 pt-2 border-t border-theme-subtle font-mono-nums">
                      <div className="min-w-0">
                        <span className="text-[10px] uppercase font-bold text-theme-muted font-sans block">
                          Return
                        </span>
                        <span className={`text-xs sm:text-sm font-black ${gain >= 0 ? 'text-profit' : 'text-loss'}`}>
                          {gain >= 0 ? `+${gain.toFixed(1)}%` : `${gain.toFixed(1)}%`}
                        </span>
                      </div>
                      <div className="min-w-0">
                        <span className="text-[10px] uppercase font-bold text-theme-muted font-sans block">
                          Drawdown
                        </span>
                        <span className="text-xs sm:text-sm font-black text-theme-primary">
                          {dd.toFixed(1)}%
                        </span>
                      </div>
                      <div className="min-w-0">
                        <span className="text-[10px] uppercase font-bold text-theme-muted font-sans block">
                          Copiers
                        </span>
                        <span className="text-xs sm:text-sm font-black text-cyan">
                          {strat.subscribersCount || 0}
                        </span>
                      </div>
                    </div>

                    {st === 'PAUSED' && (
                      <div className="p-3 rounded-xl bg-loss/10 border border-loss/25 text-[11px] text-theme-secondary space-y-1">
                        <p className="font-bold text-loss">Strategy Paused</p>
                        <p>
                          {strat.rejectionReason || 'Paused by risk controls.'} To resume this strategy, please reach out to our Support team. You can still submit a new strategy using the card beside this.
                        </p>
                      </div>
                    )}

                    {st === 'REJECTED' && (
                      <div className="p-3 rounded-xl bg-amber-500/10 border border-amber-500/25 text-[11px] text-theme-secondary space-y-1">
                        <p className="font-bold text-warning">Submission Declined</p>
                        <p className="line-clamp-3">
                          {strat.rejectionReason || 'Did not meet live verification requirements. You can add a new strategy to try again.'}
                        </p>
                      </div>
                    )}
                  </div>

                  {/* Card Footer */}
                  <div className="pt-3 border-t border-theme-subtle flex flex-wrap items-center justify-between gap-2">
                    {st === 'VERIFIED' || st === 'PENDING_REVIEW' ? (
                      <>
                        <Button
                          type="button"
                          variant="secondary"
                          size="xs"
                          onClick={() => openEditModal(strat)}
                          leftIcon={<Pencil className="w-3 h-3" />}
                        >
                          Edit Settings
                        </Button>
                        <Link
                          href={`/dashboard/traders/${strat.id}`}
                          className="text-xs font-bold text-cyan hover:underline flex items-center gap-1"
                        >
                          <span>Preview</span>
                          <ExternalLink className="w-3 h-3" />
                        </Link>
                      </>
                    ) : st === 'PAUSED' ? (
                      <>
                        <a
                          href={`mailto:support@alphasync.io?subject=${encodeURIComponent(
                            `Resume Paused Strategy: ${strat.strategyTitle}`
                          )}`}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-profit/15 text-profit text-xs font-bold hover:bg-profit/25 transition-colors"
                        >
                          <LifeBuoy className="w-3.5 h-3.5" />
                          <span>Contact Support</span>
                        </a>
                        <Link
                          href={`/dashboard/traders/${strat.id}`}
                          className="text-xs font-bold text-theme-muted hover:text-theme-primary flex items-center gap-1"
                        >
                          <span>Details</span>
                          <ExternalLink className="w-3 h-3" />
                        </Link>
                      </>
                    ) : (
                      <>
                        <span className="text-[11px] font-semibold text-theme-muted">
                          Archived submission
                        </span>
                        <Link
                          href={`/dashboard/traders/${strat.id}`}
                          className="text-xs font-bold text-theme-muted hover:text-theme-primary flex items-center gap-1"
                        >
                          <span>Details</span>
                          <ExternalLink className="w-3 h-3" />
                        </Link>
                      </>
                    )}
                  </div>
                </div>
              );
            })}

            {/* ── SIDE CARD: ADD NEW STRATEGY (OR LOCKED NOTICE) ── */}
            {canAddNewStrategy ? (
              <button
                type="button"
                onClick={openCreateModal}
                className="surface-card rounded-2xl p-5 sm:p-6 border-2 border-dashed border-theme-subtle hover:border-profit/50 text-center flex flex-col items-center justify-center gap-3 transition-all cursor-pointer min-h-[200px] sm:min-h-[260px] w-full group"
              >
                <div className="w-12 h-12 rounded-2xl bg-profit/10 text-profit flex items-center justify-center group-hover:scale-110 transition-transform">
                  <Plus className="w-6 h-6" />
                </div>
                <div>
                  <h2 className="text-sm font-bold text-theme-primary">
                    Add New Strategy
                  </h2>
                  <p className="text-xs text-theme-muted mt-1 max-w-[220px] mx-auto">
                    Connect a live MT5 account using your read-only Investor Password and submit it for verification.
                  </p>
                </div>
                <span className="text-xs font-extrabold text-profit mt-1">
                  + Add New Strategy
                </span>
              </button>
            ) : pendingStrategy ? (
              <div className="surface-card rounded-2xl p-5 sm:p-6 border border-theme-subtle bg-[var(--bg-surface)]/60 text-center flex flex-col items-center justify-center gap-3 min-h-[200px] sm:min-h-[260px] w-full">
                <div className="w-12 h-12 rounded-2xl bg-warning/10 text-warning flex items-center justify-center">
                  <Clock className="w-6 h-6" />
                </div>
                <div>
                  <h2 className="text-sm font-bold text-theme-primary">
                    Verification In Progress
                  </h2>
                  <p className="text-xs text-theme-muted mt-1 max-w-[230px] mx-auto">
                    Your strategy &ldquo;{pendingStrategy.strategyTitle}&rdquo; is awaiting approval or review. You can submit another only if it is declined.
                  </p>
                </div>
              </div>
            ) : (
              <div className="surface-card rounded-2xl p-5 sm:p-6 border border-theme-subtle bg-[var(--bg-surface)]/60 text-center flex flex-col items-center justify-center gap-3 min-h-[200px] sm:min-h-[260px] w-full">
                <div className="w-12 h-12 rounded-2xl bg-profit/10 text-profit flex items-center justify-center">
                  <Lock className="w-6 h-6" />
                </div>
                <div>
                  <h2 className="text-sm font-bold text-theme-primary">
                    Active Strategy Limit Reached
                  </h2>
                  <p className="text-xs text-theme-muted mt-1 max-w-[230px] mx-auto">
                    Your strategy is approved and live on the Marketplace. Only 1 active listed strategy is permitted per trader.
                  </p>
                </div>
              </div>
            )}
          </div>
        </div>
      </main>

      {/* ── MODAL: ADD / EDIT STRATEGY ── */}
      <Modal
        isOpen={modalOpen}
        onClose={() => setModalOpen(false)}
        size="lg"
        title={editingStrategy ? 'Edit Strategy Settings' : 'Add New Master Strategy'}
        description={
          editingStrategy
            ? 'Update your strategy title, description, monthly price, or MT5 credentials.'
            : 'Connect a live MT5 account using your read-only Investor Password to start verification.'
        }
      >
        <form onSubmit={handleSave} className="space-y-5">
          {formError && (
            <div className="p-3 rounded-xl bg-loss/10 border border-loss/30 text-loss text-xs font-bold flex items-start gap-2">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{formError}</span>
            </div>
          )}

          <div className="space-y-4">
            <h3 className="text-xs font-bold uppercase tracking-wider text-theme-muted flex items-center gap-2">
              <Zap className="w-3.5 h-3.5 text-profit" />
              <span>Strategy Information</span>
            </h3>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <Input
                label="Strategy Display Title"
                type="text"
                value={strategyTitle}
                onChange={(e) => setStrategyTitle(e.target.value)}
                required
                placeholder="e.g. XAUUSD Precision Swing"
              />

              <Input
                label="Monthly Subscriber Fee ($ USD)"
                type="number"
                min="0"
                step="5"
                value={monthlyPrice}
                onChange={(e) => setMonthlyPrice(parseFloat(e.target.value) || 0)}
                required
              />
            </div>

            <div className="space-y-1.5">
              <label className="text-[11px] uppercase tracking-wider font-semibold text-theme-muted">
                Public Description &amp; Risk Approach
              </label>
              <textarea
                rows={3}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Describe your trading pair focus, risk management, and target session..."
                className="w-full px-3.5 py-2.5 rounded-xl border border-theme-subtle bg-[var(--bg-elevated)] text-sm sm:text-xs text-theme-primary focus:outline-none focus:border-[var(--profit)] resize-none"
              />
            </div>
          </div>

          <div className="pt-4 border-t border-theme-subtle space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-xs font-bold uppercase tracking-wider text-theme-muted flex items-center gap-2">
                <Server className="w-3.5 h-3.5 text-cyan" />
                <span>Live MT5 Account (Read-Only Investor Credentials)</span>
              </h3>
              <Badge variant="cyan" size="xs" icon={<Lock className="w-3 h-3" />}>
                100% Read-Only
              </Badge>
            </div>

            {editingStrategy?.verifiedStatus === 'VERIFIED' ? (
              <div className="p-3 rounded-xl surface-elevated border border-theme-subtle text-xs text-theme-secondary">
                Approved MT5 server and login are locked. Leave the Investor Password blank unless you are updating it.
              </div>
            ) : (
              <div className="p-3 rounded-xl surface-elevated border border-theme-subtle text-xs text-theme-secondary flex items-start gap-2.5">
                <ShieldCheck className="w-4 h-4 text-profit shrink-0 mt-0.5" />
                <span>
                  <strong>We never ask for your Master Trading Password.</strong> Enter your{' '}
                  <strong>MT5 Investor (Read-Only) Password</strong> so AlphaSync can verify ownership and mirror your trades to subscribers.
                </span>
              </div>
            )}

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <Input
                label="Live Broker Server Name"
                type="text"
                value={mt5Server}
                onChange={(e) => setMt5Server(e.target.value)}
                required
                disabled={editingStrategy?.verifiedStatus === 'VERIFIED'}
                placeholder="e.g. Exness-Real14"
              />

              <Input
                label="MT5 Account Login ID"
                type="text"
                value={mt5Login}
                onChange={(e) => setMt5Login(e.target.value)}
                required
                disabled={editingStrategy?.verifiedStatus === 'VERIFIED'}
                placeholder="e.g. 1200488067"
              />

              <Input
                label="Read-Only Investor Password"
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required={!editingStrategy}
                placeholder={editingStrategy ? 'Leave blank to keep current' : 'Enter Investor Password'}
              />
            </div>
          </div>

          <div className="pt-4 border-t border-theme-subtle flex flex-col-reverse sm:flex-row sm:items-center sm:justify-end gap-2.5">
            <Button type="button" variant="ghost" className="w-full sm:w-auto" onClick={() => setModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" isLoading={saving} className="w-full sm:w-auto" leftIcon={<Save className="w-4 h-4" />}>
              {editingStrategy ? 'Save Strategy Changes' : 'Submit Strategy'}
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
