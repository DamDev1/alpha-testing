'use client';

import React, { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { AnimatePresence, MotionConfig, motion } from 'framer-motion';
import {
  AlertCircle,
  CheckCircle2,
  Clock,
  Lock,
  Plus,
  Users,
} from 'lucide-react';
import { useTrading } from '@/context/TradingContext';
import { useAuth } from '@/context/AuthContext';
import CopierTopNav from '@/components/copier/CopierTopNav';
import NotificationDrawer from '@/components/dashboard/NotificationDrawer';
import { getTraderStrategies } from '@/lib/strategyHelpers';
import { PlatformSettingsConfig, TraderStrategy } from '@/types';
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

  const myStrategies = useMemo(
    () => getTraderStrategies(strategies, user),
    [strategies, user]
  );
  const verifiedStrategy = myStrategies.find((s) => s.verifiedStatus === 'VERIFIED');
  const pendingStrategy = myStrategies.find(
    (s) => s.verifiedStatus === 'PENDING_REVIEW'
  );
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
  const [editingStrategy, setEditingStrategy] = useState<TraderStrategy | null>(
    null
  );
  const [strategyTitle, setStrategyTitle] = useState('');
  const [description, setDescription] = useState('');
  const [monthlyPrice, setMonthlyPrice] = useState<number | ''>(49);
  const [mt5Server, setMt5Server] = useState('');
  const [mt5Login, setMt5Login] = useState('');
  const [password, setPassword] = useState('');
  const [formError, setFormError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const [ownershipBusy, setOwnershipBusy] = useState<'GENERATE' | 'VERIFY' | null>(
    null
  );
  const [syncingProgress, setSyncingProgress] = useState(false);
  const [isNotificationOpen, setIsNotificationOpen] = useState(false);
  const [statusMsg, setStatusMsg] = useState<{
    type: 'success' | 'error';
    text: string;
  } | null>(null);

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
    if (strat.verifiedStatus === 'PAUSED' || strat.verifiedStatus === 'REJECTED') {
      return;
    }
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
          ? 'Strategy settings updated!'
          : 'MT5 strategy submitted! Complete the quick ownership check below.',
      });
    } catch (err: unknown) {
      setFormError(err instanceof Error ? err.message : 'Failed to save strategy');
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
            ? 'Account ownership verified! Live tracking has started.'
            : 'MT5 verification price generated.'),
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
    <MotionConfig reducedMotion="user">
      <div className="min-h-screen bg-[#FAF7F0] text-[#111614] antialiased selection:bg-[#FACC15]/40 selection:text-[#111614]">
        <CopierTopNav onOpenNotifications={() => setIsNotificationOpen(true)} />

        <main className="mx-auto w-full max-w-6xl px-4 pb-28 pt-6 sm:px-6 sm:pt-8 md:pb-16 lg:px-8">
          {/* Header Row */}
          <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
            <div>
              <h1 className="text-3xl font-extrabold tracking-tight text-[#111614] sm:text-4xl">
                My strategy
              </h1>
              <p className="mt-1 max-w-xl text-sm text-[#5F6862]">
                Connect your live MT5 using your read-only investor password, confirm ownership, and publish to the marketplace.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              <Link
                href="/my-subscribers"
                className="inline-flex h-10 items-center gap-1.5 rounded-full border border-[#E5DFD1] bg-white px-4 text-xs font-bold text-[#111614] shadow-xs transition-colors hover:border-[#0B5B37]/40"
              >
                <Users className="size-3.5 text-[#0B5B37]" />
                <span>My copiers</span>
              </Link>

              {canAddNewStrategy && (
                <motion.button
                  type="button"
                  whileTap={{ scale: 0.97 }}
                  onClick={openCreateModal}
                  className="inline-flex h-10 items-center gap-1.5 rounded-full bg-[#F7C948] px-5 text-xs font-extrabold text-[#111614] shadow-xs transition-colors hover:bg-[#EFC03B] cursor-pointer"
                >
                  <Plus className="size-4" />
                  <span>Add strategy</span>
                </motion.button>
              )}
            </div>
          </div>

          {/* Status Feedback Banner */}
          <AnimatePresence initial={false}>
            {statusMsg && (
              <motion.div
                initial={{ opacity: 0, y: -6 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -6 }}
                className={`mt-5 flex items-center gap-2.5 rounded-2xl border px-4 py-3.5 text-xs font-bold ${
                  statusMsg.type === 'success'
                    ? 'border-[#BFE3CE] bg-[#E5F4EC] text-[#0B5B37]'
                    : 'border-[#F5C6C2] bg-[#FDF1F1] text-[#C93B2B]'
                }`}
              >
                {statusMsg.type === 'success' ? (
                  <CheckCircle2 className="size-4 shrink-0" />
                ) : (
                  <AlertCircle className="size-4 shrink-0" />
                )}
                <span>{statusMsg.text}</span>
              </motion.div>
            )}
          </AnimatePresence>

          {/* Pending Strategy Verification Steps */}
          {pendingStrategy && (
            <div className="mt-6">
              <StrategyVerificationCard
                strategy={pendingStrategy}
                rules={rules}
                ownershipBusy={ownershipBusy}
                syncingProgress={syncingProgress}
                onOwnershipAction={(action) => void handleOwnershipAction(action)}
                onSyncProgress={() => void handleSyncProgress()}
              />
            </div>
          )}

          {/* Strategies Grid */}
          <div className="mt-6 grid grid-cols-1 gap-5 md:grid-cols-2 xl:grid-cols-3">
            {myStrategies.map((strat) => (
              <StrategyCard
                key={strat.id}
                strategy={strat}
                onEdit={openEditModal}
              />
            ))}

            {canAddNewStrategy ? (
              <motion.button
                type="button"
                whileTap={{ scale: 0.99 }}
                onClick={openCreateModal}
                className="group flex min-h-[260px] w-full flex-col items-center justify-center gap-3 rounded-3xl border-[1.5px] border-dashed border-[#D6CEBC] bg-[#FAF7F0]/70 p-6 text-center transition-colors hover:border-[#0B5B37]/45 hover:bg-white cursor-pointer"
              >
                <span className="flex size-12 items-center justify-center rounded-full bg-[#F7C948] text-[#111614] shadow-xs transition-transform group-hover:scale-105">
                  <Plus className="size-6" />
                </span>
                <div>
                  <h2 className="font-display text-base font-extrabold text-[#111614]">
                    Connect MT5 strategy
                  </h2>
                  <p className="mx-auto mt-1 max-w-[230px] text-xs leading-relaxed text-[#6B726D]">
                    Use your read-only MT5 investor password to verify your track record and earn from copiers.
                  </p>
                </div>
                <span className="mt-1 rounded-full bg-[#0B5B37] px-5 py-2 text-xs font-extrabold text-white">
                  Add strategy
                </span>
              </motion.button>
            ) : pendingStrategy ? (
              <div className="flex min-h-[260px] w-full flex-col items-center justify-center gap-3 rounded-3xl border border-[#E7E1D3] bg-white/80 p-6 text-center">
                <span className="flex size-12 items-center justify-center rounded-full bg-[#FEF3C7] text-[#92610B]">
                  <Clock className="size-5" />
                </span>
                <div>
                  <h2 className="font-display text-base font-extrabold text-[#111614]">
                    Verification in progress
                  </h2>
                  <p className="mx-auto mt-1 max-w-[240px] text-xs leading-relaxed text-[#6B726D]">
                    &ldquo;{pendingStrategy.strategyTitle}&rdquo; is being checked. Complete the steps above to publish it on the marketplace.
                  </p>
                </div>
              </div>
            ) : (
              <div className="flex min-h-[260px] w-full flex-col items-center justify-center gap-3 rounded-3xl border border-[#E7E1D3] bg-white/80 p-6 text-center">
                <span className="flex size-12 items-center justify-center rounded-full bg-[#E5F4EC] text-[#0B5B37]">
                  <Lock className="size-5" />
                </span>
                <div>
                  <h2 className="font-display text-base font-extrabold text-[#111614]">
                    1 live strategy active
                  </h2>
                  <p className="mx-auto mt-1 max-w-[240px] text-xs leading-relaxed text-[#6B726D]">
                    Your strategy is approved and live on the marketplace. Leaders can list one active strategy at a time.
                  </p>
                </div>
              </div>
            )}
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

        <NotificationDrawer
          isOpen={isNotificationOpen}
          onClose={() => setIsNotificationOpen(false)}
        />
      </div>
    </MotionConfig>
  );
}
