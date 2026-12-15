'use client';

import React, { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useQueryClient } from '@tanstack/react-query';
import { MotionConfig, motion } from 'framer-motion';
import {
  AlertCircle,
  Bot,
  CheckCircle2,
  Lock,
  Play,
  Plus,
  RefreshCw,
  Server,
} from 'lucide-react';
import { useAuth } from '@/context/AuthContext';
import { useTrading } from '@/context/TradingContext';
import {
  queryKeys,
  useCopierAccounts,
  useStartCopierAgent,
  useTradeHistory,
} from '@/lib/queries';
import CopierTopNav from '@/components/copier/CopierTopNav';
import { BuySyncAgentModal } from '@/components/copier/BuySyncAgentModal';
import NotificationDrawer from '@/components/dashboard/NotificationDrawer';
import LiveReplicationToast from '@/components/dashboard/LiveReplicationToast';
import { Modal } from '@/components/ui';
import { Subscription, SyncAgentItem } from '@/types';

interface CopierAccountItem {
  id: string;
  accountName: string;
  server: string;
  login: string;
  balance: number;
  equity: number;
  marginFree?: number;
  currency?: string;
  leverage?: number;
  connectedTraderName?: string | null;
  connectedStrategyTitle?: string | null;
  status?: string;
  fleetStatus?: string;
  fleetLiveRunning?: boolean;
  openPositionsCount: number;
  alphaSyncPositionsCount?: number;
}

function getInitials(name: string): string {
  const parts = (name || 'AG').trim().split(/\s+/).filter(Boolean);
  if (parts.length >= 2) return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
  return (parts[0] || 'AG').slice(0, 2).toUpperCase();
}

function formatSignedUsd(value: number): string {
  const abs = Math.abs(value).toLocaleString('en-US', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
  return value < 0 ? `-$${abs}` : `+$${abs}`;
}

function formatShortDate(isoDate?: string): string {
  if (!isoDate) return '';
  const d = new Date(isoDate);
  if (Number.isNaN(d.getTime())) return '';
  return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
}

function formatRelativeTime(isoDate: string | undefined, nowMs: number): string {
  if (!isoDate) return 'just now';
  const ts = Date.parse(isoDate);
  if (!Number.isFinite(ts)) return 'just now';
  const diffSec = Math.max(0, Math.floor((nowMs - ts) / 1000));
  if (diffSec < 60) return `${Math.max(1, diffSec)} sec ago`;
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `${diffMin} min ago`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return `${diffHr} hr ago`;
  const diffDay = Math.floor(diffHr / 24);
  return `${diffDay}d ago`;
}

export default function MyAgentsView() {
  const queryClient = useQueryClient();
  const { user } = useAuth();
  const { subscriptions, openPositions, cancelSubscription, refreshPositions } = useTrading();

  const { data, isLoading: loading, refetch } = useCopierAccounts();
  const { data: tradeHistory = [] } = useTradeHistory({ enabled: Boolean(user) });

  const accounts = useMemo(
    () => (data?.accounts || []) as CopierAccountItem[],
    [data?.accounts]
  );
  const agents = useMemo(
    () => (data?.agents || []) as SyncAgentItem[],
    [data?.agents]
  );
  const maxAllowed = typeof data?.maxAllowed === 'number' ? data.maxAllowed : 0;
  const agentPrice = data?.agentPrice ?? 10;

  const [refreshing, setRefreshing] = useState(false);
  const [lastCheckedAt, setLastCheckedAt] = useState<number>(() => Date.now());
  const [nowMs, setNowMs] = useState<number>(() => Date.now());
  const [isNotificationOpen, setIsNotificationOpen] = useState(false);

  // Add MT5 account modal
  const [showAddModal, setShowAddModal] = useState(false);
  const [newServer, setNewServer] = useState('');
  const [newLogin, setNewLogin] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [newName, setNewName] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState('');
  const [formSuccess, setFormSuccess] = useState('');

  // Buy / Renew Sync Agent modal
  const [showAgentModal, setShowAgentModal] = useState(false);
  const [renewTarget, setRenewTarget] = useState<SyncAgentItem | null>(null);

  // Pause / Stop Copying modal
  const [pauseTarget, setPauseTarget] = useState<Subscription | null>(null);
  const [pausing, setPausing] = useState(false);
  const [pauseError, setPauseError] = useState('');

  // Self-start MT5 Agent state
  const startAgentMutation = useStartCopierAgent();
  const [startingAccountId, setStartingAccountId] = useState<string | null>(null);
  const [agentActionNotice, setAgentActionNotice] = useState<{
    type: 'success' | 'error';
    text: string;
  } | null>(null);

  const handleStartAgent = async (accountId: string) => {
    setStartingAccountId(accountId);
    setAgentActionNotice(null);
    try {
      const res = await startAgentMutation.mutateAsync(accountId);
      setAgentActionNotice({
        type: 'success',
        text: res.message || 'Agent started! Your MT5 is booting back online.',
      });
      await refetch();
    } catch (err: unknown) {
      setAgentActionNotice({
        type: 'error',
        text: err instanceof Error ? err.message : 'Failed to start agent.',
      });
    } finally {
      setStartingAccountId(null);
    }
  };

  useEffect(() => {
    const id = setInterval(() => setNowMs(Date.now()), 15_000);
    return () => clearInterval(id);
  }, []);

  const handleManualRefresh = async () => {
    setRefreshing(true);
    await Promise.all([refetch(), refreshPositions()]);
    const ts = Date.now();
    setLastCheckedAt(ts);
    setNowMs(ts);
    setRefreshing(false);
  };

  const activeAgents = useMemo(
    () => agents.filter((a) => a.status === 'ACTIVE'),
    [agents]
  );
  const expiredAgents = useMemo(
    () => agents.filter((a) => a.status === 'EXPIRED'),
    [agents]
  );
  const activeSubs = useMemo(
    () => subscriptions.filter((s) => s.status === 'ACTIVE'),
    [subscriptions]
  );

  // Pair each active slot with an active subscription / MT5 account / SyncAgent license
  interface AgentSlot {
    slotNumber: number;
    state: 'RUNNING' | 'READY' | 'EMPTY';
    license?: SyncAgentItem;
    account?: CopierAccountItem;
    subscription?: Subscription;
    todayProfit: number;
    sinceStartProfit: number;
    openTradesCount: number;
    lastTradeSummary: string | null;
    lastTradeTime?: string;
  }

  const slots: AgentSlot[] = useMemo(() => {
    const startOfToday = new Date(nowMs);
    startOfToday.setHours(0, 0, 0, 0);
    const todayStartMs = startOfToday.getTime();

    // Build list of active running/ready pairings first
    const usedSubIds = new Set<string>();
    const usedAccIds = new Set<string>();
    const builtActive: Omit<AgentSlot, 'slotNumber'>[] = [];

    // 1. Active subscriptions paired with matching CopierAccount
    // Multiple active agents can share the same MT5 account (Option 1)
    for (const sub of activeSubs) {
      usedSubIds.add(sub.id);
      const matchedAcc =
        accounts.find(
          (a) =>
            a.login === sub.mt5Login &&
            a.server.toLowerCase() === sub.mt5Server.toLowerCase()
        ) ||
        accounts.find((a) => a.login === sub.mt5Login) ||
        accounts.find(
          (a) => !usedAccIds.has(a.id) && a.connectedTraderName === sub.traderName
        );
      if (matchedAcc) usedAccIds.add(matchedAcc.id);

      const relPositions = openPositions.filter(
        (p) =>
          p.subscriptionId === sub.id ||
          (p.strategyId === sub.strategyId &&
            (!p.copierLogin || p.copierLogin === sub.mt5Login)) ||
          p.traderName === sub.traderName
      );
      const floatingSum = relPositions.reduce((sum, p) => sum + (p.floatingProfit || 0), 0);

      const relHistory = tradeHistory.filter(
        (h) => h.traderName === sub.traderName
      );
      const todayClosed = relHistory
        .filter((h) => {
          const ts = Date.parse(h.closeTime || '');
          return Number.isFinite(ts) && ts >= todayStartMs;
        })
        .reduce((sum, h) => sum + (h.profit || 0), 0);

      const totalClosed = relHistory.reduce((sum, h) => sum + (h.profit || 0), 0);
      const sinceStart =
        sub.cycleNetProfit !== undefined && sub.cycleNetProfit !== 0
          ? sub.cycleNetProfit + floatingSum
          : totalClosed + floatingSum;

      // Latest trade summary
      let lastTradeSummary: string | null = null;
      let lastTradeTime: string | undefined;
      if (relPositions.length > 0) {
        const p = relPositions[0];
        lastTradeSummary = `${p.type} ${p.symbol} ${p.lots}`;
        lastTradeTime = p.openTime;
      } else if (relHistory.length > 0) {
        const h = relHistory[0];
        lastTradeSummary = `${h.type} ${h.symbol} ${h.lots}`;
        lastTradeTime = h.closeTime;
      }

      builtActive.push({
        state: 'RUNNING',
        subscription: sub,
        account: matchedAcc,
        todayProfit: todayClosed + floatingSum,
        sinceStartProfit: sinceStart,
        openTradesCount: relPositions.length,
        lastTradeSummary,
        lastTradeTime,
      });
    }

    // 2. Remaining MT5 accounts without an active subscription
    for (const acc of accounts) {
      if (usedAccIds.has(acc.id)) continue;
      usedAccIds.add(acc.id);
      builtActive.push({
        state: 'READY',
        account: acc,
        todayProfit: 0,
        sinceStartProfit: (acc.equity || 0) - (acc.balance || 0),
        openTradesCount: acc.openPositionsCount ?? 0,
        lastTradeSummary: null,
      });
    }

    // 3. Remaining paid active agent licenses that don't have a leader yet
    // (Can reuse an existing MT5 account or connect a new MT5 account)
    const paidRemaining = Math.max(0, maxAllowed - builtActive.length);
    for (let i = 0; i < paidRemaining; i++) {
      builtActive.push({
        state: 'READY',
        todayProfit: 0,
        sinceStartProfit: 0,
        openTradesCount: 0,
        lastTradeSummary: null,
      });
    }

    // Attach active licenses in order
    const totalVisibleSlots = Math.max(3, builtActive.length + (builtActive.length >= 3 ? 1 : 0));
    const result: AgentSlot[] = [];

    for (let i = 0; i < totalVisibleSlots; i++) {
      const existing = builtActive[i];
      if (existing) {
        result.push({
          ...existing,
          slotNumber: i + 1,
          license: activeAgents[i],
        });
      } else {
        result.push({
          slotNumber: i + 1,
          state: 'EMPTY',
          todayProfit: 0,
          sinceStartProfit: 0,
          openTradesCount: 0,
          lastTradeSummary: null,
        });
      }
    }

    return result;
  }, [activeSubs, accounts, openPositions, tradeHistory, maxAllowed, activeAgents, nowMs]);

  const usedCount = activeSubs.length;
  const totalCapDisplay = Math.max(3, maxAllowed);
  const canAddAccount = accounts.length < maxAllowed;

  const nextPaymentDate = useMemo(() => {
    if (activeAgents.length === 0) return null;
    const sorted = [...activeAgents].sort(
      (a, b) => new Date(a.expiryDate).getTime() - new Date(b.expiryDate).getTime()
    );
    return formatShortDate(sorted[0]?.expiryDate);
  }, [activeAgents]);

  const checkedAgoText = useMemo(() => {
    const diffSec = Math.max(1, Math.floor((nowMs - lastCheckedAt) / 1000));
    if (diffSec < 60) return `Checked ${diffSec} sec ago`;
    return `Checked ${Math.floor(diffSec / 60)} min ago`;
  }, [nowMs, lastCheckedAt]);

  const handleCreateAccount = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError('');
    setFormSuccess('');

    if (!newServer.trim() || !newLogin.trim() || !newPassword.trim()) {
      setFormError('Please fill in server, login, and trading password.');
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch('/api/copier/accounts', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          mt5Server: newServer.trim(),
          mt5Login: newLogin.trim(),
          mt5MasterPassword: newPassword.trim(),
          accountName: newName.trim() || undefined,
        }),
      });

      const json = await res.json();
      if (!res.ok) {
        if (json.upgradeRequired || json.agentRequired) {
          setShowAddModal(false);
          setRenewTarget(null);
          setShowAgentModal(true);
        }
        setFormError(json.error || 'Failed to connect MT5 account.');
        setSubmitting(false);
        return;
      }

      setFormSuccess(json.message || 'MT5 account connected!');
      setTimeout(async () => {
        setShowAddModal(false);
        setNewServer('');
        setNewLogin('');
        setNewPassword('');
        setNewName('');
        setFormSuccess('');
        await queryClient.invalidateQueries({ queryKey: queryKeys.accounts.all });
      }, 900);
    } catch (err: unknown) {
      setFormError(err instanceof Error ? err.message : 'Network error.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleConfirmPause = async (closeOpenPositions: boolean) => {
    if (!pauseTarget) return;
    setPausing(true);
    setPauseError('');
    try {
      await cancelSubscription(pauseTarget.id, { closeOpenPositions });
      await queryClient.invalidateQueries({ queryKey: queryKeys.accounts.all });
      setPauseTarget(null);
    } catch (err: unknown) {
      setPauseError(
        err instanceof Error ? err.message : 'Unable to pause copying right now.'
      );
    } finally {
      setPausing(false);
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
                My agents
              </h1>
              <p className="mt-1 text-sm text-[#5F6862]">
                <span className="font-mono-nums font-semibold text-[#111614]">
                  {usedCount} of {totalCapDisplay}
                </span>{' '}
                used · <span className="font-mono-nums">${agentPrice.toFixed(0)}</span> a month each
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              {canAddAccount && (
                <motion.button
                  type="button"
                  whileTap={{ scale: 0.97 }}
                  onClick={() => setShowAddModal(true)}
                  className="inline-flex h-10 items-center gap-1.5 rounded-full bg-[#0B5B37] px-4 text-xs font-extrabold text-white shadow-xs transition-colors hover:bg-[#09472B] cursor-pointer"
                >
                  <Plus className="size-3.5" />
                  <span>Connect MT5</span>
                </motion.button>
              )}

              <motion.button
                type="button"
                whileTap={{ scale: 0.97 }}
                onClick={() => {
                  setRenewTarget(null);
                  setShowAgentModal(true);
                }}
                className="inline-flex h-10 items-center gap-1.5 rounded-full bg-[#F7C948] px-4 text-xs font-extrabold text-[#111614] shadow-xs transition-colors hover:bg-[#EFC03B] cursor-pointer"
              >
                <Bot className="size-3.5" />
                <span>Get an agent</span>
              </motion.button>

              <motion.button
                type="button"
                whileTap={{ scale: 0.94 }}
                onClick={() => void handleManualRefresh()}
                disabled={refreshing}
                aria-label="Refresh agents"
                className="flex size-10 items-center justify-center rounded-full border border-[#E5DFD1] bg-white text-[#5F6862] shadow-xs transition-colors hover:border-[#0B5B37]/40 hover:text-[#0B5B37] disabled:opacity-50 cursor-pointer"
              >
                <RefreshCw
                  aria-hidden="true"
                  className={`size-4 ${refreshing ? 'animate-spin' : ''}`}
                />
              </motion.button>
            </div>
          </div>

          {/* Self-Start Agent Feedback */}
          {agentActionNotice && (
            <div
              className={`mt-4 flex items-center justify-between gap-3 rounded-2xl border px-4 py-3 text-xs font-semibold ${
                agentActionNotice.type === 'success'
                  ? 'border-[#D8E9DF] bg-[#E8F4ED] text-[#0B5B37]'
                  : 'border-[#F5C6C2] bg-[#FDF1F1] text-[#C93B2B]'
              }`}
            >
              <div className="flex items-center gap-2">
                {agentActionNotice.type === 'success' ? (
                  <CheckCircle2 className="size-4 shrink-0" />
                ) : (
                  <AlertCircle className="size-4 shrink-0" />
                )}
                <span>{agentActionNotice.text}</span>
              </div>
              <button
                type="button"
                onClick={() => setAgentActionNotice(null)}
                className="font-extrabold hover:underline cursor-pointer"
              >
                Dismiss
              </button>
            </div>
          )}

          {/* Agent Slots Grid (Mobile stacked matching screenshot, Desktop 3-column grid) */}
          {loading ? (
            <div className="mt-6 grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3 md:gap-5">
              {Array.from({ length: 3 }).map((_, idx) => (
                <div
                  key={idx}
                  className="h-64 animate-pulse rounded-3xl border border-[#E7E1D3] bg-white/80"
                />
              ))}
            </div>
          ) : (
            <div className="mt-6 grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3 md:gap-5">
              {slots.map((slot, idx) => {
                if (slot.state === 'RUNNING' && slot.subscription) {
                  const sub = slot.subscription;
                  const todayPos = slot.todayProfit >= 0;
                  const sincePos = slot.sinceStartProfit >= 0;
                  const isMt5Offline = slot.account?.fleetLiveRunning === false;
                  const isStartingThis =
                    Boolean(slot.account?.id) &&
                    startingAccountId === slot.account?.id;

                  return (
                    <motion.article
                      key={`agent-${slot.slotNumber}`}
                      initial={{ opacity: 0, y: 12 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{
                        duration: 0.3,
                        delay: idx * 0.05,
                        ease: [0.22, 1, 0.36, 1],
                      }}
                      className={`flex flex-col justify-between rounded-3xl border-[1.5px] bg-white p-5 shadow-xs ${
                        isMt5Offline ? 'border-[#EAB308]' : 'border-[#0B5B37]'
                      }`}
                    >
                      <div>
                        {/* Card Top */}
                        <div className="flex items-center justify-between gap-2">
                          <h2 className="text-lg font-extrabold text-[#111614]">
                            Agent {slot.slotNumber}
                          </h2>
                          {isMt5Offline ? (
                            <span className="inline-flex items-center gap-1.5 rounded-full bg-[#FEF3C7] px-3 py-1 text-xs font-bold text-[#92610B]">
                              <span className="size-2 rounded-full bg-[#D97706]" />
                              Offline
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1.5 rounded-full bg-[#E5F4EC] px-3 py-1 text-xs font-bold text-[#0B5B37]">
                              <span className="size-2 rounded-full bg-[#16A34A]" />
                              Running
                            </span>
                          )}
                        </div>

                        {isMt5Offline && slot.account && (
                          <div className="mt-3 flex items-center justify-between gap-2 rounded-2xl border border-[#F3D56A] bg-[#FEF9E3] px-3.5 py-2.5 text-[11px] text-[#5E521C]">
                            <span className="font-semibold">
                              MT5 closed after a server update. Tap Start Agent to resume.
                            </span>
                          </div>
                        )}

                        {/* Leader Inner Box */}
                        <div className="mt-3.5 flex items-center justify-between gap-2.5 rounded-2xl bg-[#FAF6EE] p-3.5">
                          <div className="flex min-w-0 items-center gap-3">
                            <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-[#0B5B37] text-xs font-extrabold text-white">
                              {getInitials(sub.traderName)}
                            </span>
                            <div className="min-w-0">
                              <span className="block text-[11px] font-medium text-[#6B726D]">
                                Copying
                              </span>
                              <Link
                                href={`/dashboard/traders/${sub.strategyId}`}
                                className="block truncate text-sm font-extrabold text-[#111614] hover:text-[#0B5B37]"
                              >
                                {sub.traderName}
                              </Link>
                            </div>
                          </div>

                          <span className="shrink-0 text-[11px] font-medium text-[#6B726D]">
                            {checkedAgoText}
                          </span>
                        </div>

                        {/* 3 Metrics Row */}
                        <div className="mt-4 grid grid-cols-3 gap-2 border-b border-[#EFEAE0] pb-4">
                          <div>
                            <span className="block text-[11px] font-medium text-[#6B726D]">
                              Today
                            </span>
                            <span
                              className={`mt-0.5 block font-mono-nums text-base font-extrabold ${
                                todayPos ? 'text-[#0B5B37]' : 'text-[#C93B2B]'
                              }`}
                            >
                              {formatSignedUsd(slot.todayProfit)}
                            </span>
                          </div>

                          <div>
                            <span className="block text-[11px] font-medium text-[#6B726D]">
                              Since start
                            </span>
                            <span
                              className={`mt-0.5 block font-mono-nums text-base font-extrabold ${
                                sincePos ? 'text-[#0B5B37]' : 'text-[#C93B2B]'
                              }`}
                            >
                              {formatSignedUsd(slot.sinceStartProfit)}
                            </span>
                          </div>

                          <div>
                            <span className="block text-[11px] font-medium text-[#6B726D]">
                              Open trades
                            </span>
                            <span className="mt-0.5 block font-mono-nums text-base font-extrabold text-[#111614]">
                              {slot.openTradesCount}
                            </span>
                          </div>
                        </div>

                        {/* Last Trade / MT5 Summary Line */}
                        <p className="mt-3 truncate text-xs text-[#5F6862]">
                          {slot.lastTradeSummary ? (
                            <>
                              Last:{' '}
                              <strong className="font-mono-nums font-bold text-[#111614]">
                                {slot.lastTradeSummary}
                              </strong>
                              {' · '}
                              {formatRelativeTime(slot.lastTradeTime, nowMs)}
                            </>
                          ) : (
                            <>
                              MT5{' '}
                              <strong className="font-mono-nums font-bold text-[#111614]">
                                #{slot.account?.login || sub.mt5Login}
                              </strong>
                              {' · '}
                              {slot.account?.server || sub.mt5Server}
                            </>
                          )}
                        </p>
                      </div>

                      {/* Start (only when offline) / Pause & Settings Buttons */}
                      <div className="mt-4 space-y-2">
                        {isMt5Offline && slot.account && (
                          <motion.button
                            type="button"
                            whileTap={!isStartingThis ? { scale: 0.98 } : undefined}
                            disabled={isStartingThis}
                            onClick={() => void handleStartAgent(slot.account!.id)}
                            className="flex h-10 w-full items-center justify-center gap-1.5 rounded-full bg-[#0B5B37] text-xs font-extrabold text-white shadow-xs transition-colors hover:bg-[#09472B] disabled:opacity-60 cursor-pointer"
                          >
                            <Play className="size-3.5 fill-current" />
                            <span>
                              {isStartingThis ? 'Starting MT5...' : 'Start Agent'}
                            </span>
                          </motion.button>
                        )}

                        <div className="grid grid-cols-2 gap-2.5">
                          <motion.button
                            type="button"
                            whileTap={{ scale: 0.97 }}
                            onClick={() => {
                              setPauseError('');
                              setPauseTarget(sub);
                            }}
                            className="h-11 rounded-full border-[1.5px] border-[#111614] bg-white text-xs font-extrabold text-[#111614] transition-colors hover:bg-[#FAF7F0] cursor-pointer"
                          >
                            Pause
                          </motion.button>

                          {slot.account ? (
                            <Link
                              href={`/my-mt5-accounts/${slot.account.id}?subscriptionId=${encodeURIComponent(sub.id)}`}
                              className="inline-flex h-11 items-center justify-center rounded-full border border-[#DDD7C8] bg-white text-xs font-extrabold text-[#111614] transition-colors hover:border-[#0B5B37]/45 hover:text-[#0B5B37]"
                            >
                              Settings
                            </Link>
                          ) : (
                            <Link
                              href="/wallet"
                              className="inline-flex h-11 items-center justify-center rounded-full border border-[#DDD7C8] bg-white text-xs font-extrabold text-[#111614] transition-colors hover:border-[#0B5B37]/45 hover:text-[#0B5B37]"
                            >
                              Settings
                            </Link>
                          )}
                        </div>
                      </div>
                    </motion.article>
                  );
                }

                if (slot.state === 'READY') {
                  const acc = slot.account;
                  return (
                    <motion.article
                      key={`agent-${slot.slotNumber}`}
                      initial={{ opacity: 0, y: 12 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{
                        duration: 0.3,
                        delay: idx * 0.05,
                        ease: [0.22, 1, 0.36, 1],
                      }}
                      className="flex flex-col justify-between rounded-3xl border-[1.5px] border-[#0B5B37]/40 bg-white p-5 shadow-xs"
                    >
                      <div>
                        <div className="flex items-center justify-between gap-2">
                          <h2 className="text-lg font-extrabold text-[#111614]">
                            Agent {slot.slotNumber}
                          </h2>
                          <span className="inline-flex items-center gap-1.5 rounded-full bg-[#FEF3C7] px-3 py-1 text-xs font-bold text-[#92610B]">
                            <span className="size-2 rounded-full bg-[#D97706]" />
                            Ready
                          </span>
                        </div>

                        {acc ? (
                          <div className="mt-3.5 rounded-2xl bg-[#FAF6EE] p-3.5">
                            <div className="flex items-center justify-between gap-2">
                              <div className="min-w-0">
                                <span className="block text-[11px] font-medium text-[#6B726D]">
                                  MT5 linked
                                </span>
                                <span className="block truncate font-mono-nums text-sm font-extrabold text-[#111614]">
                                  #{acc.login}
                                </span>
                              </div>
                              <div className="text-right">
                                <span className="block text-[11px] font-medium text-[#6B726D]">
                                  Balance
                                </span>
                                <span className="block font-mono-nums text-sm font-extrabold text-[#111614]">
                                  ${(acc.balance || 0).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                                </span>
                              </div>
                            </div>
                            <p className="mt-2 truncate text-[11px] text-[#6B726D]">
                              {acc.server} · No leader selected yet
                            </p>
                          </div>
                        ) : (
                          <div className="mt-3.5 rounded-2xl bg-[#FAF6EE] p-4">
                            <p className="text-xs font-extrabold text-[#111614]">
                              Paid agent ready to deploy
                            </p>
                            <p className="mt-1 text-xs leading-relaxed text-[#6B726D]">
                              Connect your MT5 account or pick a verified leader from the marketplace to start copying.
                            </p>
                          </div>
                        )}

                        {slot.license && (
                          <div className="mt-3 flex items-center justify-between text-xs text-[#6B726D]">
                            <span>
                              Active until{' '}
                              <strong className="font-mono-nums text-[#111614]">
                                {formatShortDate(slot.license.expiryDate)}
                              </strong>
                            </span>
                            <button
                              type="button"
                              onClick={() => {
                                setRenewTarget(slot.license ?? null);
                                setShowAgentModal(true);
                              }}
                              className="font-bold text-[#0B5B37] hover:underline cursor-pointer"
                            >
                              Renew
                            </button>
                          </div>
                        )}
                      </div>

                      <div className="mt-5 grid grid-cols-2 gap-2.5">
                        {acc ? (
                          <>
                            <Link
                              href="/browse-traders"
                              className="inline-flex h-11 items-center justify-center rounded-full bg-[#0B5B37] text-xs font-extrabold text-white transition-colors hover:bg-[#09472B]"
                            >
                              Pick a leader
                            </Link>
                            <Link
                              href={`/my-mt5-accounts/${acc.id}`}
                              className="inline-flex h-11 items-center justify-center rounded-full border border-[#DDD7C8] bg-white text-xs font-extrabold text-[#111614] transition-colors hover:border-[#0B5B37]/45 hover:text-[#0B5B37]"
                            >
                              Settings
                            </Link>
                          </>
                        ) : (
                          <>
                            <button
                              type="button"
                              onClick={() => setShowAddModal(true)}
                              className="h-11 rounded-full bg-[#0B5B37] text-xs font-extrabold text-white transition-colors hover:bg-[#09472B] cursor-pointer"
                            >
                              Connect MT5
                            </button>
                            <Link
                              href="/browse-traders"
                              className="inline-flex h-11 items-center justify-center rounded-full border border-[#DDD7C8] bg-white text-xs font-extrabold text-[#111614] transition-colors hover:border-[#0B5B37]/45 hover:text-[#0B5B37]"
                            >
                              Marketplace
                            </Link>
                          </>
                        )}
                      </div>
                    </motion.article>
                  );
                }

                // EMPTY SLOT — Mobile horizontal dashed row matching screenshot, Desktop vertical dashed card
                return (
                  <motion.div
                    key={`agent-${slot.slotNumber}`}
                    initial={{ opacity: 0, y: 12 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{
                      duration: 0.3,
                      delay: idx * 0.05,
                      ease: [0.22, 1, 0.36, 1],
                    }}
                    className="flex items-center justify-between gap-4 rounded-3xl border-[1.5px] border-dashed border-[#D6CEBC] bg-[#FAF7F0]/70 px-5 py-4 transition-colors hover:border-[#0B5B37]/40 md:min-h-[296px] md:flex-col md:justify-center md:p-6 md:text-center"
                  >
                    <div>
                      <h2 className="text-base font-extrabold text-[#111614] md:text-lg">
                        Agent {slot.slotNumber}
                      </h2>
                      <p className="mt-0.5 text-xs text-[#6B726D]">
                        Empty ·{' '}
                        <span className="font-mono-nums">${agentPrice.toFixed(0)}</span> a month
                      </p>
                      <p className="mt-2 hidden max-w-[210px] text-xs leading-relaxed text-[#7A827D] md:block">
                        Watches 1 leader and mirrors trades onto your MT5 24/7.
                      </p>
                    </div>

                    <motion.button
                      type="button"
                      whileTap={{ scale: 0.96 }}
                      onClick={() => {
                        setRenewTarget(null);
                        setShowAgentModal(true);
                      }}
                      className="shrink-0 rounded-full bg-[#F7C948] px-6 py-2.5 text-xs font-extrabold text-[#111614] shadow-xs transition-colors hover:bg-[#EFC03B] md:mt-2 md:px-7 md:py-3 cursor-pointer"
                    >
                      <span className="md:hidden">Get</span>
                      <span className="hidden md:inline">Get an agent</span>
                    </motion.button>
                  </motion.div>
                );
              })}
            </div>
          )}

          {/* Expired Licenses Renewal Strip (only if any expired licenses exist) */}
          {expiredAgents.length > 0 && (
            <section className="mt-6 rounded-3xl border border-[#F3D56A] bg-[#FEF9E3] p-4 sm:p-5">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-2 text-xs font-extrabold text-[#111614]">
                  <Bot className="size-4 text-[#9A6B16]" />
                  <span>Expired agent licenses ({expiredAgents.length})</span>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  {expiredAgents.map((ag) => (
                    <div
                      key={ag.id}
                      className="inline-flex items-center gap-2 rounded-full border border-[#E7D8A1] bg-white px-3.5 py-1.5 text-xs"
                    >
                      <span className="font-bold text-[#111614]">{ag.label}</span>
                      <span className="font-mono-nums text-[#7A827D]">
                        Expired {formatShortDate(ag.expiryDate)}
                      </span>
                      <button
                        type="button"
                        onClick={() => {
                          setRenewTarget(ag);
                          setShowAgentModal(true);
                        }}
                        className="font-extrabold text-[#0B5B37] hover:underline cursor-pointer"
                      >
                        Renew
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            </section>
          )}

          {/* Bottom Helper Footnote (Matches Screenshot) */}
          <p className="mt-6 text-xs leading-relaxed text-[#6B726D]">
            One agent watches one leader.
            {nextPaymentDate
              ? ` Next payment $${agentPrice.toFixed(0)} on ${nextPaymentDate}.`
              : ` Each agent costs $${agentPrice.toFixed(0)} every 30 days.`}
            {' '}Trading has risk. You can lose money.
          </p>
        </main>

        {/* ── MODAL: PAUSE / STOP COPYING ── */}
        <Modal
          isOpen={Boolean(pauseTarget)}
          onClose={() => !pausing && setPauseTarget(null)}
          title={pauseTarget ? `Pause ${pauseTarget.traderName}?` : 'Pause copying'}
          size="sm"
          className="bg-[#FAF7F0] border-[#E7E1D3] text-[#111614]"
        >
          <div className="space-y-4 text-xs">
            <p className="leading-relaxed text-[#5F6862]">
              Stopping auto-copy prevents new trades from{' '}
              <strong className="text-[#111614]">{pauseTarget?.traderName}</strong>{' '}
              from opening on your MT5 account. Choose how to handle any currently open trades:
            </p>

            {pauseError && (
              <div className="flex items-center gap-2 rounded-2xl border border-[#F5C6C2] bg-[#FDF1F1] p-3 font-semibold text-[#C93B2B]">
                <AlertCircle className="size-4 shrink-0" />
                <span>{pauseError}</span>
              </div>
            )}

            <div className="space-y-2.5 pt-1">
              <button
                type="button"
                disabled={pausing}
                onClick={() => void handleConfirmPause(false)}
                className="w-full rounded-full bg-[#0B5B37] px-5 py-3 text-xs font-extrabold text-white transition-colors hover:bg-[#09472B] disabled:opacity-60 cursor-pointer"
              >
                {pausing ? 'Pausing...' : 'Pause & keep open trades'}
              </button>

              <button
                type="button"
                disabled={pausing}
                onClick={() => void handleConfirmPause(true)}
                className="w-full rounded-full border border-[#F5C6C2] bg-[#FDF1F1] px-5 py-3 text-xs font-extrabold text-[#C93B2B] transition-colors hover:bg-[#FBE2E2] disabled:opacity-60 cursor-pointer"
              >
                {pausing ? 'Closing...' : 'Pause & close all copied trades'}
              </button>

              <button
                type="button"
                disabled={pausing}
                onClick={() => setPauseTarget(null)}
                className="w-full rounded-full border border-[#DDD7C8] bg-white px-5 py-2.5 text-xs font-bold text-[#111614] transition-colors hover:bg-[#F4EFE4] cursor-pointer"
              >
                Cancel
              </button>
            </div>
          </div>
        </Modal>

        {/* ── MODAL: CONNECT NEW MT5 ACCOUNT ── */}
        <Modal
          isOpen={showAddModal}
          onClose={() => setShowAddModal(false)}
          title={
            <div className="flex items-center gap-2 text-[#111614]">
              <Server className="size-5 text-[#0B5B37]" />
              <span>Connect MT5 Account ({accounts.length + 1}/{Math.max(1, maxAllowed)})</span>
            </div>
          }
          description="We verify your login with your broker, then store it encrypted."
          size="md"
          className="bg-[#FAF7F0] border-[#E7E1D3] text-[#111614]"
        >
          <div className="space-y-4">
            {formError && (
              <div className="flex items-center gap-2 rounded-2xl border border-[#F5C6C2] bg-[#FDF1F1] p-3.5 text-xs font-semibold text-[#C93B2B]">
                <AlertCircle className="size-4 shrink-0" />
                <span>{formError}</span>
              </div>
            )}

            {formSuccess && (
              <div className="flex items-center gap-2 rounded-2xl border border-[#BFE3CE] bg-[#E5F4EC] p-3.5 text-xs font-semibold text-[#0B5B37]">
                <CheckCircle2 className="size-4 shrink-0" />
                <span>{formSuccess}</span>
              </div>
            )}

            <form onSubmit={handleCreateAccount} className="space-y-4 text-xs">
              <div>
                <label className="mb-1.5 block font-bold text-[#111614]">
                  Account nickname (optional)
                </label>
                <input
                  type="text"
                  value={newName}
                  onChange={(e) => setNewName(e.target.value)}
                  placeholder="e.g. Main Exness Account"
                  className="h-11 w-full rounded-2xl border border-[#DDD7C8] bg-white px-4 text-sm text-[#111614] placeholder:text-[#8A928C] focus:border-[#0B5B37] focus:outline-none sm:text-xs"
                />
              </div>

              <div>
                <label className="mb-1.5 block font-bold text-[#111614]">
                  MT5 broker server
                </label>
                <input
                  type="text"
                  required
                  value={newServer}
                  onChange={(e) => setNewServer(e.target.value)}
                  placeholder="e.g. Exness-MT5Trial9 or ICMarkets-Live02"
                  className="h-11 w-full rounded-2xl border border-[#DDD7C8] bg-white px-4 text-sm text-[#111614] placeholder:text-[#8A928C] focus:border-[#0B5B37] focus:outline-none sm:text-xs"
                />
              </div>

              <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
                <div>
                  <label className="mb-1.5 block font-bold text-[#111614]">
                    Account login ID
                  </label>
                  <input
                    type="text"
                    required
                    value={newLogin}
                    onChange={(e) => setNewLogin(e.target.value)}
                    placeholder="e.g. 477987786"
                    className="h-11 w-full rounded-2xl border border-[#DDD7C8] bg-white px-4 font-mono-nums text-sm text-[#111614] placeholder:text-[#8A928C] focus:border-[#0B5B37] focus:outline-none sm:text-xs"
                  />
                </div>

                <div>
                  <label className="mb-1.5 block font-bold text-[#111614]">
                    Trading password
                  </label>
                  <input
                    type="password"
                    required
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    placeholder="••••••••••••"
                    className="h-11 w-full rounded-2xl border border-[#DDD7C8] bg-white px-4 text-sm text-[#111614] placeholder:text-[#8A928C] focus:border-[#0B5B37] focus:outline-none sm:text-xs"
                  />
                </div>
              </div>

              <div className="flex items-start gap-2.5 rounded-2xl border border-[#E7E1D3] bg-white p-3.5 text-xs text-[#5F6862]">
                <Lock className="mt-0.5 size-4 shrink-0 text-[#0B5B37]" />
                <span>
                  Your trading password is encrypted with AES-256-GCM and used only to execute mirrored trades.
                </span>
              </div>

              <div className="flex flex-col-reverse gap-2.5 pt-2 sm:flex-row sm:items-center sm:justify-end">
                <button
                  type="button"
                  onClick={() => setShowAddModal(false)}
                  className="h-11 w-full rounded-full border border-[#DDD7C8] bg-white px-5 text-xs font-bold text-[#111614] transition-colors hover:bg-[#F4EFE4] sm:w-auto cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="h-11 w-full rounded-full bg-[#0B5B37] px-6 text-xs font-extrabold text-white transition-colors hover:bg-[#09472B] disabled:opacity-60 sm:w-auto cursor-pointer"
                >
                  {submitting ? 'Connecting to broker...' : 'Verify & connect MT5'}
                </button>
              </div>
            </form>
          </div>
        </Modal>

        {/* ── MODAL: BUY / RENEW SYNC AGENT ── */}
        <BuySyncAgentModal
          isOpen={showAgentModal}
          onClose={() => {
            setShowAgentModal(false);
            setRenewTarget(null);
          }}
          agentPrice={agentPrice}
          renewTarget={renewTarget}
          onPurchased={() => {
            if (!renewTarget) {
              setShowAddModal(true);
            }
          }}
        />

        <NotificationDrawer
          isOpen={isNotificationOpen}
          onClose={() => setIsNotificationOpen(false)}
        />
        <LiveReplicationToast />
      </div>
    </MotionConfig>
  );
}
