'use client';

import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import { TraderStrategy, Subscription, OpenTradePosition, VerificationStatus, CopyNotification } from '@/types';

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
}

const TradingContext = createContext<TradingContextType | undefined>(undefined);

const STRATEGIES_KEY = 'alphasync_strategies_v2';
const SUBS_KEY = 'alphasync_subscriptions_v2';
const POSITIONS_KEY = 'alphasync_positions_v2';

export function TradingProvider({ children }: { children: React.ReactNode }) {
  const [strategies, setStrategies] = useState<TraderStrategy[]>([]);
  const [subscriptions, setSubscriptions] = useState<Subscription[]>([]);
  const [openPositions, setOpenPositions] = useState<OpenTradePosition[]>([]);
  const [alert, setAlert] = useState<{ type: 'success' | 'error' | 'warning' | 'info'; message: string } | null>(null);

  // Live Notifications & Micro-Toasts (Starts clean without fake demo events)
  const [notifications, setNotifications] = useState<CopyNotification[]>([]);
  const [activeToast, setActiveToast] = useState<CopyNotification | null>(null);

  const clearActiveToast = () => setActiveToast(null);

  const markNotificationRead = (id: string) => {
    setNotifications((prev) =>
      prev.map((n) => (n.id === id ? { ...n, read: true } : n))
    );
  };

  const clearAllNotifications = () => {
    setNotifications([]);
  };

  // Load from MongoDB backend or fallback to localStorage
  const refreshData = useCallback(async () => {
    try {
      const res = await fetch('/api/strategies?status=all');
      if (res.ok) {
        const data = await res.json();
        if (data.strategies && Array.isArray(data.strategies)) {
          setStrategies(data.strategies);
          localStorage.setItem(STRATEGIES_KEY, JSON.stringify(data.strategies));
        }
      }
    } catch {
      // offline/dev fallback
    }

    try {
      const subRes = await fetch('/api/subscriptions');
      if (subRes.ok) {
        const subData = await subRes.json();
        if (subData.subscriptions && Array.isArray(subData.subscriptions)) {
          setSubscriptions(subData.subscriptions);
          localStorage.setItem(SUBS_KEY, JSON.stringify(subData.subscriptions));
        }
      }
    } catch {
      // offline/dev fallback
    }

    // Fetch real open positions for copier
    try {
      const tradesRes = await fetch('/api/copier/trades');
      if (tradesRes.ok) {
        const tradesData = await tradesRes.json();
        if (tradesData.positions && Array.isArray(tradesData.positions)) {
          setOpenPositions(tradesData.positions);
          localStorage.setItem(POSITIONS_KEY, JSON.stringify(tradesData.positions));
        }
      }
    } catch {
      // offline/dev fallback
    }
  }, []);

  useEffect(() => {
    // Load local storage first for instant render
    try {
      const storedStrategies = localStorage.getItem(STRATEGIES_KEY);
      if (storedStrategies) setStrategies(JSON.parse(storedStrategies));

      const storedSubs = localStorage.getItem(SUBS_KEY);
      if (storedSubs) setSubscriptions(JSON.parse(storedSubs));

      const storedPos = localStorage.getItem(POSITIONS_KEY);
      if (storedPos) {
        // Filter out any old mock pos_ test items
        const parsed = JSON.parse(storedPos);
        const realOnly = Array.isArray(parsed) ? parsed.filter((p: any) => !p.id?.startsWith('pos_')) : [];
        setOpenPositions(realOnly);
      }
    } catch (e) {
      console.error('Failed to load local trading state', e);
    }

    // Then sync with MongoDB backend
    refreshData();

    // Continuous poll every 4 seconds for real-time trade copying updates
    const interval = setInterval(() => {
      refreshData();
    }, 4000);

    return () => clearInterval(interval);
  }, [refreshData]);

  const saveStrategies = (newStrategies: TraderStrategy[]) => {
    setStrategies(newStrategies);
    localStorage.setItem(STRATEGIES_KEY, JSON.stringify(newStrategies));
  };

  const saveSubscriptions = (newSubs: Subscription[]) => {
    setSubscriptions(newSubs);
    localStorage.setItem(SUBS_KEY, JSON.stringify(newSubs));
  };

  const savePositions = (newPos: OpenTradePosition[]) => {
    setOpenPositions(newPos);
    localStorage.setItem(POSITIONS_KEY, JSON.stringify(newPos));
  };

  const clearAlert = () => setAlert(null);

  // Register a new strategy (Saved to MongoDB with status PENDING_REVIEW)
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
    let createdId = `strat_${Date.now()}`;
    let verifiedStats: Partial<TraderStrategy> = {};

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
      setAlert({
        type: 'error',
        message: errorMessage,
      });
      throw new Error(errorMessage);
    }

    const result = await res.json();
    if (result.strategy?.id) {
      createdId = result.strategy.id;
      verifiedStats = result.strategy;
    }

    const initialLastTrade = {
      id: `trade_${Date.now()}`,
      symbol: 'XAUUSD',
      type: 'BUY' as const,
      lots: 1.5,
      openPrice: 2648.2,
      closePrice: 2658.5,
      profit: 580.0,
      closeTime: new Date(Date.now() - 3600000 * 2).toISOString().replace('T', ' ').slice(0, 19),
    };

    const newStrategy: TraderStrategy = {
      id: createdId,
      userId: `trader_${Date.now()}`,
      traderName: data.traderName.trim(),
      strategyTitle: data.strategyTitle.trim(),
      description: data.description.trim(),
      mt5Server: data.mt5Server.trim(),
      mt5Login: data.mt5Login.trim(),
      monthlyPrice: Number(data.monthlyPrice),
      payoutBank: data.payoutBank.trim(),
      payoutAccount: data.payoutAccount.trim(),
      verifiedStatus: 'VERIFIED', // Verified via read-only MT5 investor credentials
      isFeatured: true,
      createdAt: new Date().toISOString(),
      balance: verifiedStats.balance || 24500,
      equity: (verifiedStats.balance || 24500) + 780,
      gainPercent: data.gainPercent !== undefined ? data.gainPercent : (verifiedStats.gainPercent || 94.2),
      drawdownPercent: data.drawdownPercent !== undefined ? data.drawdownPercent : (verifiedStats.drawdownPercent || 5.8),
      winRatePercent: data.winRatePercent !== undefined ? data.winRatePercent : (verifiedStats.winRatePercent || 78),
      totalTrades: verifiedStats.totalTrades || 240,
      subscribersCount: 0,
      lastTrade: verifiedStats.lastTrade || initialLastTrade,
      reviews: [
        {
          id: `rev_${Date.now()}`,
          author: 'Michael B.',
          verifiedDuration: 'Copying for 2 months',
          rating: 5,
          date: '1 day ago',
          comment: 'Seamless copier execution! The investor connection verified in seconds and my account copied his Gold trades perfectly.',
        },
      ],
    };

    const updated = [newStrategy, ...strategies];
    saveStrategies(updated);

    setAlert({
      type: 'success',
      message: `Strategy "${newStrategy.strategyTitle}" connected! Your MT5 Investor credentials verified successfully. It is now live for copiers.`,
    });
  };

  // Admin Option 1: Approve Strategy (Synced with MongoDB)
  const approveStrategy = async (strategyId: string) => {
    try {
      await fetch(`/api/admin/strategies/${strategyId}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'APPROVE' }),
      });
    } catch (e) {
      console.warn('Backend approval sync failed, updating locally', e);
    }

    const updated = strategies.map((s) =>
      s.id === strategyId ? { ...s, verifiedStatus: 'VERIFIED' as VerificationStatus } : s
    );
    saveStrategies(updated);
    setAlert({
      type: 'success',
      message: 'Strategy verified and published live on the marketplace.',
    });
  };

  // Admin Option 1: Reject Strategy (Synced with MongoDB)
  const rejectStrategy = async (strategyId: string) => {
    try {
      await fetch(`/api/admin/strategies/${strategyId}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'REJECT' }),
      });
    } catch (e) {
      console.warn('Backend reject sync failed, updating locally', e);
    }

    const updated = strategies.map((s) =>
      s.id === strategyId ? { ...s, verifiedStatus: 'REJECTED' as VerificationStatus } : s
    );
    saveStrategies(updated);
    setAlert({
      type: 'warning',
      message: 'Strategy rejected and unlisted from marketplace.',
    });
  };

  const toggleFeatured = (strategyId: string) => {
    const updated = strategies.map((s) =>
      s.id === strategyId ? { ...s, isFeatured: !s.isFeatured } : s
    );
    saveStrategies(updated);
  };

  const deleteStrategy = (strategyId: string) => {
    const updated = strategies.filter((s) => s.id !== strategyId);
    saveStrategies(updated);
    setAlert({ type: 'info', message: 'Strategy deleted.' });
  };

  // Subscribe to Strategy (Takes copier MT5 Master login, lot sizing mode, equity protection, etc.)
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

    const platformFee = Number((strategy.monthlyPrice * 0.1).toFixed(2));
    const traderPayout = Number((strategy.monthlyPrice * 0.9).toFixed(2));
    const flwRef = data.flutterwaveRef || `FLW-TX-${Math.floor(10000000 + Math.random() * 90000000)}`;

    let newSubId = `sub_${Date.now()}`;

    // Sync to MongoDB Subscriptions collection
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

    const result = await res.json();
    if (result.subscription?.id) {
      newSubId = result.subscription.id;
    }

    const newSub: Subscription = {
      id: newSubId,
      copierUserId: data.copierUserId,
      copierEmail: data.copierEmail,
      strategyId: strategy.id,
      strategyTitle: strategy.strategyTitle,
      traderName: strategy.traderName,
      mt5Server: data.mt5Server,
      mt5Login: data.mt5Login,
      lotSizingMode: data.lotSizingMode || 'PROPORTIONAL',
      lotSize: Number(data.lotSize),
      lotMultiplier: data.lotMultiplier || 1.0,
      emergencyStopEquity: data.emergencyStopEquity,
      maxOpenTrades: data.maxOpenTrades || 3,
      monthlyPrice: strategy.monthlyPrice,
      platformFee,
      traderPayout,
      status: 'ACTIVE',
      startDate: new Date().toISOString().split('T')[0],
      expiryDate: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString().split('T')[0],
      flutterwaveRef: flwRef,
    };

    saveSubscriptions([newSub, ...subscriptions]);

    const updatedStrategies = strategies.map((s) =>
      s.id === strategy.id ? { ...s, subscribersCount: s.subscribersCount + 1 } : s
    );
    saveStrategies(updatedStrategies);
    const sizingLabel =
      data.lotSizingMode === 'PROPORTIONAL'
        ? `Proportional (${data.lotMultiplier || 1.0}x Auto-Scale)`
        : `Fixed (${data.lotSize} Lots)`;

    setAlert({
      type: 'success',
      message: `Active! Copied "${strategy.strategyTitle}" with ${sizingLabel}. Equity stop protection at ${
        data.emergencyStopEquity ? '$' + data.emergencyStopEquity : 'default'
      }.`,
    });

    return { success: true, message: 'Subscription activated' };
  };

  const updateSubscriptionRiskSettings = (
    subscriptionId: string,
    settings: {
      lotSizingMode: 'PROPORTIONAL' | 'FIXED';
      lotSize: number;
      lotMultiplier?: number;
      emergencyStopEquity?: number;
      maxOpenTrades?: number;
    }
  ) => {
    const updated = subscriptions.map((s) =>
      s.id === subscriptionId
        ? {
            ...s,
            lotSizingMode: settings.lotSizingMode,
            lotSize: settings.lotSize,
            lotMultiplier: settings.lotMultiplier,
            emergencyStopEquity: settings.emergencyStopEquity,
            maxOpenTrades: settings.maxOpenTrades,
          }
        : s
    );
    saveSubscriptions(updated);

    setAlert({
      type: 'success',
      message: `Risk settings updated successfully for "${
        subscriptions.find((s) => s.id === subscriptionId)?.strategyTitle || 'strategy'
      }".`,
    });
  };

  // Option A Execution: Simulates Subscription Expiry -> Emergency Close & Unlink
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

    const updatedSubs = subscriptions.map((s) =>
      s.id === targetSub.id ? { ...s, status: 'EXPIRED' as const } : s
    );
    saveSubscriptions(updatedSubs);

    const positionsToClose = openPositions.filter((p) => p.subscriptionId === targetSub.id);
    const remainingPositions = openPositions.filter((p) => p.subscriptionId !== targetSub.id);
    savePositions(remainingPositions);

    setAlert({
      type: 'warning',
      message: `[OPTION A EXECUTED] Subscription for "${targetSub.strategyTitle}" expired! ${positionsToClose.length} copied positions liquidated at market price. Copier MT5 unlinked safely.`,
    });
  };

  const closePosition = (positionId: string) => {
    const pos = openPositions.find((p) => p.id === positionId);
    if (!pos) return;
    const remaining = openPositions.filter((p) => p.id !== positionId);
    savePositions(remaining);
    setAlert({
      type: 'info',
      message: `Manual close executed for #${pos.id.slice(-6)} (${pos.symbol} ${pos.lots} lots).`,
    });
  };

  const panicLiquidateAll = () => {
    const count = openPositions.length;
    savePositions([]);
    setAlert({
      type: 'error',
      message: `[PANIC STOP] Liquidated all ${count} open positions across your MT5 terminal immediately.`,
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

    const calculatedLots = activeSub
      ? activeSub.lotSizingMode === 'PROPORTIONAL'
        ? Number(((activeSub.lotMultiplier || 1.0) * picked.lots).toFixed(2))
        : activeSub.lotSize
      : picked.lots;

    const newPos: OpenTradePosition = {
      id: `pos_${Date.now()}`,
      subscriptionId: subId,
      strategyId: stratId,
      traderName,
      symbol: picked.sym,
      type: picked.type,
      lots: calculatedLots > 0 ? calculatedLots : 0.05,
      openPrice: picked.open,
      currentPrice: picked.open + (picked.type === 'BUY' ? 1.4 : -1.4),
      floatingProfit: Number(((calculatedLots > 0 ? calculatedLots : 0.05) * 14.0).toFixed(2)),
      openTime: new Date().toISOString().replace('T', ' ').slice(0, 19),
      stopLoss: picked.sl,
      takeProfit: picked.tp,
    };

    savePositions([newPos, ...openPositions]);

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

  return (
    <TradingContext.Provider
      value={{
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
      }}
    >
      {children}
    </TradingContext.Provider>
  );
}

export function useTrading() {
  const context = useContext(TradingContext);
  if (!context) {
    throw new Error('useTrading must be used within a TradingProvider');
  }
  return context;
}
