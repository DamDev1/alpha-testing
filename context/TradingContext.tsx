'use client';

import React, { createContext, useContext, useState, useCallback, useMemo } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import {
  TraderStrategy,
  Subscription,
  OpenTradePosition,
  VerificationStatus,
  CopyNotification,
} from '@/types';
import { useAuth } from '@/context/AuthContext';
import {
  queryKeys,
  useStrategies,
  useSubscriptions,
  useOpenPositions,
} from '@/lib/queries';

interface TradingContextType {
  strategies: TraderStrategy[];
  subscriptions: Subscription[];
  openPositions: OpenTradePosition[];

  // Strategy Management
  registerStrategy: (strategyData: {
    traderName: string;
    strategyTitle: string;
    description: string;
    mt5Server: string;
    mt5Login: string;
    mt5InvestorPassword?: string;
    monthlyPrice: number;
    payoutBank: string;
    payoutAccount: string;
    gainPercent?: number;
    drawdownPercent?: number;
    winRatePercent?: number;
  }) => Promise<void>;

  approveStrategy: (strategyId: string) => Promise<void>;
  rejectStrategy: (strategyId: string) => Promise<void>;
  toggleFeatured: (strategyId: string) => void;
  deleteStrategy: (strategyId: string) => void;

  // Copy Trader Subscriptions
  subscribeToStrategy: (data: {
    copierUserId: string;
    copierEmail: string;
    strategyId: string;
    mt5Server: string;
    mt5Login: string;
    mt5MasterPassword: string;
    lotSizingMode?: 'PROPORTIONAL' | 'FIXED';
    lotSize: number;
    lotMultiplier?: number;
    emergencyStopEquity?: number;
    maxOpenTrades?: number;
    flutterwaveRef?: string;
  }) => Promise<{ success: boolean; message: string }>;

  updateSubscriptionRiskSettings: (
    subscriptionId: string,
    settings: {
      lotSizingMode: 'PROPORTIONAL' | 'FIXED';
      lotSize: number;
      lotMultiplier?: number;
      emergencyStopEquity?: number;
      maxOpenTrades?: number;
    }
  ) => void;

  // Live Notifications & Micro-Toasts
  notifications: CopyNotification[];
  activeToast: CopyNotification | null;
  clearActiveToast: () => void;
  simulateIncomingMasterTrade: () => void;
  markNotificationRead: (id: string) => void;
  clearAllNotifications: () => void;

  // Option A Execution & Manual Orders
  simulateOptionACutOff: (subscriptionId?: string) => void;
  closePosition: (positionId: string) => void;
  panicLiquidateAll: () => void;

  // System Toast Alerts
  alert: { type: 'success' | 'error' | 'warning' | 'info'; message: string } | null;
  clearAlert: () => void;
  refreshData: () => Promise<void>;
  refreshPositions: () => Promise<void>;

  // Live mode: accelerates positions sync while live trading screens are mounted
  setLivePositions: (on: boolean) => void;
}

const TradingContext = createContext<TradingContextType | undefined>(undefined);

export function TradingProvider({ children }: { children: React.ReactNode }) {
  const queryClient = useQueryClient();
  const { user } = useAuth();
  const isLoggedIn = Boolean(user);

  // Live mode counter (allows screens like live-trades to request 3s sync rate)
  const [liveCount, setLiveCount] = useState(0);
  const setLivePositions = useCallback((on: boolean) => {
    setLiveCount((c) => Math.max(0, c + (on ? 1 : -1)));
  }, []);

  // ── ⚡ POWERED BY TANSTACK QUERY ──
  // Automatically handles background cache, deduping, and visibility-change pausing!
  const { data: strategies = [] } = useStrategies('all');
  const { data: subscriptions = [] } = useSubscriptions(isLoggedIn);
  const { data: openPositions = [] } = useOpenPositions({
    enabled: isLoggedIn,
    refetchInterval: liveCount > 0 ? 3000 : 15000,
  });

  // System alert toast state
  const [alert, setAlert] = useState<{ type: 'success' | 'error' | 'warning' | 'info'; message: string } | null>(null);
  const clearAlert = useCallback(() => setAlert(null), []);

  // Notifications and micro-toasts state
  const [notifications, setNotifications] = useState<CopyNotification[]>([]);
  const [activeToast, setActiveToast] = useState<CopyNotification | null>(null);

  const clearActiveToast = useCallback(() => setActiveToast(null), []);
  const clearAllNotifications = useCallback(() => setNotifications([]), []);
  const markNotificationRead = useCallback((id: string) => {
    setNotifications((prev) => prev.map((n) => (n.id === id ? { ...n, read: true } : n)));
  }, []);

  // Full manual refresh
  const refreshData = useCallback(async () => {
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: queryKeys.strategies.all }),
      queryClient.invalidateQueries({ queryKey: queryKeys.subscriptions.all }),
      queryClient.invalidateQueries({ queryKey: queryKeys.trades.all }),
      queryClient.invalidateQueries({ queryKey: queryKeys.accounts.all }),
    ]);
  }, [queryClient]);

  const refreshPositions = useCallback(async () => {
    await queryClient.invalidateQueries({ queryKey: queryKeys.trades.positions() });
  }, [queryClient]);

  // Register strategy
  const registerStrategy = async (data: {
    traderName: string;
    strategyTitle: string;
    description: string;
    mt5Server: string;
    mt5Login: string;
    mt5InvestorPassword?: string;
    monthlyPrice: number;
    payoutBank: string;
    payoutAccount: string;
    gainPercent?: number;
    drawdownPercent?: number;
    winRatePercent?: number;
  }) => {
    const res = await fetch('/api/strategies/connect', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(data),
    });

    if (!res.ok) {
      const errorData = await res.json().catch(() => ({}));
      const errorMessage =
        errorData.error ||
        `Failed to authenticate MT5 account on server '${data.mt5Server}'. Please verify your Login ID and Investor Password.`;
      setAlert({ type: 'error', message: errorMessage });
      throw new Error(errorMessage);
    }

    await queryClient.invalidateQueries({ queryKey: queryKeys.strategies.all });
    setAlert({
      type: 'success',
      message: `Strategy "${data.strategyTitle}" connected and verified successfully!`,
    });
  };

  const approveStrategy = async (strategyId: string) => {
    try {
      await fetch(`/api/strategies/${strategyId}/approve`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'APPROVE' }),
      });
    } catch {
      // offline fallback
    }

    queryClient.setQueryData<TraderStrategy[]>(queryKeys.strategies.list('all'), (old = []) =>
      old.map((s) => (s.id === strategyId ? { ...s, verifiedStatus: 'VERIFIED' as VerificationStatus } : s))
    );
    setAlert({ type: 'success', message: 'Strategy verified and listed on marketplace.' });
  };

  const rejectStrategy = async (strategyId: string) => {
    try {
      await fetch(`/api/strategies/${strategyId}/approve`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'REJECT' }),
      });
    } catch {
      // offline fallback
    }

    queryClient.setQueryData<TraderStrategy[]>(queryKeys.strategies.list('all'), (old = []) =>
      old.map((s) => (s.id === strategyId ? { ...s, verifiedStatus: 'REJECTED' as VerificationStatus } : s))
    );
    setAlert({ type: 'warning', message: 'Strategy rejected and unlisted from marketplace.' });
  };

  const toggleFeatured = (strategyId: string) => {
    queryClient.setQueryData<TraderStrategy[]>(queryKeys.strategies.list('all'), (old = []) =>
      old.map((s) => (s.id === strategyId ? { ...s, isFeatured: !s.isFeatured } : s))
    );
  };

  const deleteStrategy = (strategyId: string) => {
    queryClient.setQueryData<TraderStrategy[]>(queryKeys.strategies.list('all'), (old = []) =>
      old.filter((s) => s.id !== strategyId)
    );
    setAlert({ type: 'info', message: 'Strategy deleted.' });
  };

  // Subscribe to Strategy
  const subscribeToStrategy = async (data: {
    copierUserId: string;
    copierEmail: string;
    strategyId: string;
    mt5Server: string;
    mt5Login: string;
    mt5MasterPassword: string;
    lotSizingMode?: 'PROPORTIONAL' | 'FIXED';
    lotSize: number;
    lotMultiplier?: number;
    emergencyStopEquity?: number;
    maxOpenTrades?: number;
    flutterwaveRef?: string;
  }) => {
    const strategy = strategies.find((s) => s.id === data.strategyId);
    if (!strategy) throw new Error('Strategy not found.');

    const flwRef = data.flutterwaveRef || `FLW-TX-${Math.floor(10000000 + Math.random() * 90000000)}`;

    const res = await fetch('/api/subscriptions', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        strategyId: data.strategyId,
        mt5Server: data.mt5Server,
        mt5Login: data.mt5Login,
        mt5MasterPassword: data.mt5MasterPassword,
        lotSizingMode: data.lotSizingMode,
        lotSize: data.lotSize,
        lotMultiplier: data.lotMultiplier,
        emergencyStopEquity: data.emergencyStopEquity,
        maxOpenTrades: data.maxOpenTrades,
        flutterwaveRef: flwRef,
      }),
    });

    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      const message = err.error || 'Failed to activate copier subscription';
      setAlert({ type: 'error', message });
      throw new Error(message);
    }

    // Invalidate caches to refresh both subscriptions and strategy follower counts
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: queryKeys.subscriptions.all }),
      queryClient.invalidateQueries({ queryKey: queryKeys.strategies.all }),
    ]);

    const sizingLabel =
      data.lotSizingMode === 'PROPORTIONAL'
        ? `Proportional (${data.lotMultiplier || 1.0}x Auto-Scale)`
        : `Fixed (${data.lotSize} Lots)`;

    setAlert({
      type: 'success',
      message: `Active! Copied "${strategy.strategyTitle}" with ${sizingLabel}.`,
    });

    return { success: true, message: 'Subscription activated' };
  };

  const updateSubscriptionRiskSettings = async (
    subscriptionId: string,
    settings: {
      lotSizingMode: 'PROPORTIONAL' | 'FIXED';
      lotSize: number;
      lotMultiplier?: number;
      emergencyStopEquity?: number;
      maxOpenTrades?: number;
    }
  ) => {
    try {
      await fetch('/api/subscriptions', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ subscriptionId, ...settings }),
      });
    } catch {
      // optimistic
    }

    queryClient.setQueryData<Subscription[]>(queryKeys.subscriptions.list(), (old = []) =>
      old.map((s) => (s.id === subscriptionId ? { ...s, ...settings } : s))
    );

    setAlert({
      type: 'success',
      message: 'Risk settings updated successfully.',
    });
  };

  const simulateOptionACutOff = (subscriptionId?: string) => {
    const targetSub = subscriptionId
      ? subscriptions.find((s) => s.id === subscriptionId)
      : subscriptions.find((s) => s.status === 'ACTIVE');

    if (!targetSub) {
      setAlert({
        type: 'info',
        message: 'No active subscription found to trigger Option A cut-off.',
      });
      return;
    }

    queryClient.setQueryData<Subscription[]>(queryKeys.subscriptions.list(), (old = []) =>
      old.map((s) => (s.id === targetSub.id ? { ...s, status: 'EXPIRED' as const } : s))
    );

    queryClient.setQueryData<OpenTradePosition[]>(queryKeys.trades.positions(), (old = []) =>
      old.filter((p) => p.subscriptionId !== targetSub.id)
    );

    setAlert({
      type: 'warning',
      message: `[OPTION A EXECUTED] Subscription for "${targetSub.strategyTitle}" expired! Copied positions liquidated safely.`,
    });
  };

  const closePosition = async (positionId: string) => {
    const pos = openPositions.find((p) => p.id === positionId);
    if (!pos) return;

    // Optimistically remove from cache
    queryClient.setQueryData<OpenTradePosition[]>(queryKeys.trades.positions(), (old = []) =>
      old.filter((p) => p.id !== positionId)
    );

    try {
      await fetch('/api/copier/trades', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'CLOSE', ticket: pos.ticket }),
      });
      queryClient.invalidateQueries({ queryKey: queryKeys.trades.all });
    } catch {
      // rollback if failed
      queryClient.invalidateQueries({ queryKey: queryKeys.trades.positions() });
    }

    setAlert({
      type: 'info',
      message: `Position #${pos.ticket || pos.id.slice(-6)} closed successfully.`,
    });
  };

  const panicLiquidateAll = async () => {
    const count = openPositions.length;
    queryClient.setQueryData<OpenTradePosition[]>(queryKeys.trades.positions(), []);

    try {
      await fetch('/api/copier/trades', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'CLOSE_ALL' }),
      });
      queryClient.invalidateQueries({ queryKey: queryKeys.trades.all });
    } catch {
      queryClient.invalidateQueries({ queryKey: queryKeys.trades.positions() });
    }

    setAlert({
      type: 'error',
      message: `[PANIC STOP] Liquidated ${count} positions immediately.`,
    });
  };

  const simulateIncomingMasterTrade = () => {
    const activeSub = subscriptions.find((s) => s.status === 'ACTIVE');
    const traderName = activeSub?.traderName || 'Apex Capital FX';
    const subId = activeSub?.id || 'sub_demo';
    const stratId = activeSub?.strategyId || 'strat_bench_1';

    const pairs = [
      { sym: 'XAUUSD', open: 2654.80, lots: 0.10, type: 'BUY' as const, tp: 2675.0, sl: 2640.0 },
      { sym: 'US30', open: 43240.0, lots: 0.08, type: 'BUY' as const, tp: 43450.0, sl: 43100.0 },
      { sym: 'EURUSD', open: 1.0865, lots: 0.15, type: 'BUY' as const, tp: 1.0910, sl: 1.0830 },
      { sym: 'GBPUSD', open: 1.2975, lots: 0.12, type: 'SELL' as const, tp: 1.2920, sl: 1.3010 },
    ];
    const picked = pairs[Math.floor(Math.random() * pairs.length)];

    const newPos: OpenTradePosition = {
      id: `pos_${Date.now()}`,
      ticket: Math.floor(10000000 + Math.random() * 90000000),
      subscriptionId: subId,
      strategyId: stratId,
      traderName,
      strategyTitle: activeSub?.strategyTitle || 'Momentum Scalper',
      symbol: picked.sym,
      type: picked.type,
      lots: picked.lots,
      openPrice: picked.open,
      currentPrice: picked.open,
      floatingProfit: 0.0,
      isAlphaSync: true,
      openTime: new Date().toISOString().replace('T', ' ').slice(0, 19),
      stopLoss: picked.sl,
      takeProfit: picked.tp,
    };

    queryClient.setQueryData<OpenTradePosition[]>(queryKeys.trades.positions(), (old = []) => [newPos, ...old]);

    const newNotif: CopyNotification = {
      id: `notif_${Date.now()}`,
      title: '⚡ Order Copied Automatically',
      message: `${traderName} opened ${picked.type} ${picked.sym} (${newPos.lots} lots) at ${picked.open}`,
      traderName,
      symbol: picked.sym,
      type: 'TRADE_OPEN',
      timestamp: 'Just now',
      read: false,
    };

    setNotifications((prev) => [newNotif, ...prev]);
    setActiveToast(newNotif);

    setTimeout(() => {
      setActiveToast((current) => (current?.id === newNotif.id ? null : current));
    }, 6000);
  };

  // Memoize context value to guarantee components only re-render when the actual data changes
  const contextValue = useMemo(
    () => ({
      strategies,
      subscriptions,
      openPositions,
      registerStrategy,
      approveStrategy,
      rejectStrategy,
      toggleFeatured,
      deleteStrategy,
      subscribeToStrategy,
      updateSubscriptionRiskSettings,
      notifications,
      activeToast,
      clearActiveToast,
      simulateIncomingMasterTrade,
      markNotificationRead,
      clearAllNotifications,
      simulateOptionACutOff,
      closePosition,
      panicLiquidateAll,
      alert,
      clearAlert,
      refreshData,
      refreshPositions,
      setLivePositions,
    }),
    [
      strategies,
      subscriptions,
      openPositions,
      notifications,
      activeToast,
      clearActiveToast,
      clearAllNotifications,
      markNotificationRead,
      alert,
      clearAlert,
      refreshData,
      refreshPositions,
      setLivePositions,
    ]
  );

  return <TradingContext.Provider value={contextValue}>{children}</TradingContext.Provider>;
}

export function useTrading() {
  const context = useContext(TradingContext);
  if (!context) {
    throw new Error('useTrading must be used within a TradingProvider');
  }
  return context;
}
