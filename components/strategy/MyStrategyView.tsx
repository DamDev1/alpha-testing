'use client';

import React, { Suspense, useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useTrading } from '@/context/TradingContext';
import { useAuth } from '@/context/AuthContext';
import DashboardSidebar from '@/components/dashboard/Sidebar';
import { Button, Card } from '@/components/ui';
import { getTraderStrategies } from '@/lib/strategyHelpers';
import { PlatformSettingsConfig, TraderStrategy } from '@/types';
import {
  AlertCircle,
  CheckCircle2,
  Clock,
  Lock,
  Plus,
  Settings,
  Users,
} from 'lucide-react';
import { StrategyVerificationCard } from './StrategyVerificationCard';
import { StrategyCard } from './StrategyCard';
import { StrategyFormModal } from './StrategyFormModal';

export default function MyStrategyView() {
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

  const [ownershipBusy, setOwnershipBusy] = useState<'GENERATE' | 'VERIFY' | null>(null);
  const [syncingProgress, setSyncingProgress] = useState(false);
  const [statusMsg, setStatusMsg] = useState<{ type: 'success' | 'error'; text: string } | null>(
    null
  );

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
                  Connect your live MT5 account using your read-only Investor Password, confirm
                  account ownership, and complete live verification to list on the Marketplace.
                </p>
              </div>
            </div>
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

          {pendingStrategy && (
            <StrategyVerificationCard
              strategy={pendingStrategy}
              rules={rules}
              ownershipBusy={ownershipBusy}
              syncingProgress={syncingProgress}
              onOwnershipAction={(action) => void handleOwnershipAction(action)}
              onSyncProgress={() => void handleSyncProgress()}
            />
          )}

          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4 sm:gap-5">
            {myStrategies.map((strat) => (
              <StrategyCard key={strat.id} strategy={strat} onEdit={openEditModal} />
            ))}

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
                  <h2 className="text-sm font-bold text-theme-primary">Add New Strategy</h2>
                  <p className="text-xs text-theme-muted mt-1 max-w-[220px] mx-auto">
                    Connect a live MT5 account using your read-only Investor Password and submit it
                    for verification.
                  </p>
                </div>
                <span className="text-xs font-extrabold text-profit mt-1">+ Add New Strategy</span>
              </button>
            ) : pendingStrategy ? (
              <div className="surface-card rounded-2xl p-5 sm:p-6 border border-theme-subtle bg-[var(--bg-surface)]/60 text-center flex flex-col items-center justify-center gap-3 min-h-[200px] sm:min-h-[260px] w-full">
                <div className="w-12 h-12 rounded-2xl bg-warning/10 text-warning flex items-center justify-center">
                  <Clock className="w-6 h-6" />
                </div>
                <div>
                  <h2 className="text-sm font-bold text-theme-primary">Verification In Progress</h2>
                  <p className="text-xs text-theme-muted mt-1 max-w-[230px] mx-auto">
                    Your strategy &ldquo;{pendingStrategy.strategyTitle}&rdquo; is awaiting approval
                    or review. You can submit another only if it is declined.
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
                    Your strategy is approved and live on the Marketplace. Only 1 active listed
                    strategy is permitted per trader.
                  </p>
                </div>
              </div>
            )}
          </div>
        </div>
      </main>

      <StrategyFormModal
        isOpen={modalOpen}
        onClose={() => setModalOpen(false)}
        editingStrategy={editingStrategy}
        strategyTitle={strategyTitle}
        onStrategyTitleChange={setStrategyTitle}
        description={description}
        onDescriptionChange={setDescription}
        monthlyPrice={monthlyPrice}
        onMonthlyPriceChange={setMonthlyPrice}
        mt5Server={mt5Server}
        onMt5ServerChange={setMt5Server}
        mt5Login={mt5Login}
        onMt5LoginChange={setMt5Login}
        password={password}
        onPasswordChange={setPassword}
        formError={formError}
        saving={saving}
        onSubmit={handleSave}
      />
    </div>
  );
}
