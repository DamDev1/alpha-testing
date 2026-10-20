'use client';

import React, { createContext, useContext, useState, useEffect } from 'react';
import { TraderStrategy, Subscription, OpenTradePosition, VerificationStatus } from '@/types';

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
    monthlyPrice: number;
    payoutBank: string;
    payoutAccount: string;
    gainPercent?: number;
    drawdownPercent?: number;
    winRatePercent?: number;
  }) => void;
  
  approveStrategy: (strategyId: string) => void;
  rejectStrategy: (strategyId: string) => void;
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
    lotSize: number;
    emergencyStopEquity?: number;
  }) => { success: boolean; message: string };

  // Option A Execution & Manual Orders
  simulateOptionACutOff: (subscriptionId?: string) => void;
  closePosition: (positionId: string) => void;
  panicLiquidateAll: () => void;

  // System Toast Alerts
  alert: { type: 'success' | 'error' | 'warning' | 'info'; message: string } | null;
  clearAlert: () => void;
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

  // Load stored real data from localStorage
  useEffect(() => {
    try {
      const storedStrategies = localStorage.getItem(STRATEGIES_KEY);
      if (storedStrategies) {
        setStrategies(JSON.parse(storedStrategies));
      }
      const storedSubs = localStorage.getItem(SUBS_KEY);
      if (storedSubs) {
        setSubscriptions(JSON.parse(storedSubs));
      }
      const storedPos = localStorage.getItem(POSITIONS_KEY);
      if (storedPos) {
        setOpenPositions(JSON.parse(storedPos));
      }
    } catch (e) {
      console.error('Failed to load trading state', e);
    }
  }, []);

  // Save changes to localStorage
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

  // Register a new strategy (Starts strictly as PENDING_REVIEW for Option 1 Admin review)
  const registerStrategy = (data: {
    traderName: string;
    strategyTitle: string;
    description: string;
    mt5Server: string;
    mt5Login: string;
    monthlyPrice: number;
    payoutBank: string;
    payoutAccount: string;
    gainPercent?: number;
    drawdownPercent?: number;
    winRatePercent?: number;
  }) => {
    const newStrategy: TraderStrategy = {
      id: `strat_${Date.now()}`,
      userId: `trader_${Date.now()}`,
      traderName: data.traderName.trim(),
      strategyTitle: data.strategyTitle.trim(),
      description: data.description.trim(),
      mt5Server: data.mt5Server.trim(),
      mt5Login: data.mt5Login.trim(),
      monthlyPrice: Number(data.monthlyPrice),
      payoutBank: data.payoutBank.trim(),
      payoutAccount: data.payoutAccount.trim(),
      verifiedStatus: 'PENDING_REVIEW', // Strict Admin review per Option 1!
      isFeatured: false,
      createdAt: new Date().toISOString(),
      balance: 10000,
      equity: 10000,
      gainPercent: data.gainPercent !== undefined ? data.gainPercent : 0,
      drawdownPercent: data.drawdownPercent !== undefined ? data.drawdownPercent : 0,
      winRatePercent: data.winRatePercent !== undefined ? data.winRatePercent : 0,
      totalTrades: 0,
      subscribersCount: 0,
    };

    const updated = [newStrategy, ...strategies];
    saveStrategies(updated);

    setAlert({
      type: 'info',
      message: `Strategy "${newStrategy.strategyTitle}" submitted! It is in the Admin Approval Queue (Option 1) awaiting verification.`,
    });
  };

  // Admin Option 1: Approve Strategy
  const approveStrategy = (strategyId: string) => {
    const updated = strategies.map((s) =>
      s.id === strategyId ? { ...s, verifiedStatus: 'VERIFIED' as VerificationStatus } : s
    );
    saveStrategies(updated);
    setAlert({
      type: 'success',
      message: 'Strategy verified and published live on the marketplace.',
    });
  };

  // Admin Option 1: Reject Strategy
  const rejectStrategy = (strategyId: string) => {
    const updated = strategies.map((s) =>
      s.id === strategyId ? { ...s, verifiedStatus: 'REJECTED' as VerificationStatus } : s
    );
    saveStrategies(updated);
    setAlert({
      type: 'warning',
      message: 'Strategy rejected and unlisted from marketplace.',
    });
  };

  // Admin toggle featured
  const toggleFeatured = (strategyId: string) => {
    const updated = strategies.map((s) =>
      s.id === strategyId ? { ...s, isFeatured: !s.isFeatured } : s
    );
    saveStrategies(updated);
  };

  // Delete strategy
  const deleteStrategy = (strategyId: string) => {
    const updated = strategies.filter((s) => s.id !== strategyId);
    saveStrategies(updated);
    setAlert({ type: 'info', message: 'Strategy deleted.' });
  };

  // Subscribe to Strategy (Takes copier MT5 Master login, lot size, Flutterwave split)
  const subscribeToStrategy = (data: {
    copierUserId: string;
    copierEmail: string;
    strategyId: string;
    mt5Server: string;
    mt5Login: string;
    mt5MasterPassword: string;
    lotSize: number;
    emergencyStopEquity?: number;
  }) => {
    const strategy = strategies.find((s) => s.id === data.strategyId);
    if (!strategy) return { success: false, message: 'Strategy not found.' };

    const platformFee = Number((strategy.monthlyPrice * 0.2).toFixed(2));
    const traderPayout = Number((strategy.monthlyPrice * 0.8).toFixed(2));

    const newSub: Subscription = {
      id: `sub_${Date.now()}`,
      copierUserId: data.copierUserId,
      copierEmail: data.copierEmail,
      strategyId: strategy.id,
      strategyTitle: strategy.strategyTitle,
      traderName: strategy.traderName,
      mt5Server: data.mt5Server,
      mt5Login: data.mt5Login,
      lotSize: Number(data.lotSize),
      emergencyStopEquity: data.emergencyStopEquity,
      monthlyPrice: strategy.monthlyPrice,
      platformFee,
      traderPayout,
      status: 'ACTIVE',
      startDate: new Date().toISOString().split('T')[0],
      expiryDate: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString().split('T')[0],
      flutterwaveRef: `FLW-TX-${Math.floor(10000000 + Math.random() * 90000000)}`,
    };

    saveSubscriptions([newSub, ...subscriptions]);

    // Update subscribers count
    const updatedStrategies = strategies.map((s) =>
      s.id === strategy.id ? { ...s, subscribersCount: s.subscribersCount + 1 } : s
    );
    saveStrategies(updatedStrategies);

    // Create an initial open position with the copier's configured lot size
    const newPos: OpenTradePosition = {
      id: `pos_${Date.now()}`,
      subscriptionId: newSub.id,
      strategyId: strategy.id,
      traderName: strategy.traderName,
      symbol: 'XAUUSD',
      type: 'BUY',
      lots: Number(data.lotSize),
      openPrice: 2724.8,
      currentPrice: 2728.5,
      floatingProfit: Number(((2728.5 - 2724.8) * Number(data.lotSize) * 100).toFixed(2)),
      openTime: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      stopLoss: 2715.0,
      takeProfit: 2745.0,
    };

    savePositions([newPos, ...openPositions]);

    setAlert({
      type: 'success',
      message: `Subscribed! Flutterwave Split: Platform ($${platformFee}) / Trader ($${traderPayout}). MT5 orders syncing at ${data.lotSize} lots.`,
    });

    return { success: true, message: 'Subscription active.' };
  };

  // OPTION A: Instant cutoff on subscription expiry
  const simulateOptionACutOff = (subscriptionId?: string) => {
    const activeSub = subscriptions.find((s) => s.status === 'ACTIVE');
    if (!activeSub && !subscriptionId) {
      setAlert({ type: 'warning', message: 'No active subscription found to cut off.' });
      return;
    }

    const targetSubId = subscriptionId || activeSub?.id;

    // 1. Mark subscription as EXPIRED
    const updatedSubs = subscriptions.map((s) =>
      s.id === targetSubId ? { ...s, status: 'EXPIRED' as const } : s
    );
    saveSubscriptions(updatedSubs);

    // 2. Liquidate open positions copied under this subscription
    const closedCount = openPositions.filter((p) => p.subscriptionId === targetSubId).length;
    const remainingPos = openPositions.filter((p) => p.subscriptionId !== targetSubId);
    savePositions(remainingPos);

    setAlert({
      type: 'error',
      message: `⚡ OPTION A CUT-OFF: Subscription expired. All ${closedCount} open copied MT5 positions closed immediately at market price!`,
    });
  };

  // Manual close single position
  const closePosition = (positionId: string) => {
    const remaining = openPositions.filter((p) => p.id !== positionId);
    savePositions(remaining);
    setAlert({ type: 'info', message: 'Position closed at market price.' });
  };

  // Panic Button: Close all open positions immediately
  const panicLiquidateAll = () => {
    const count = openPositions.length;
    savePositions([]);
    setAlert({
      type: 'warning',
      message: `🚨 PANIC BUTTON: All ${count} open positions closed immediately!`,
    });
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
        simulateOptionACutOff,
        closePosition,
        panicLiquidateAll,
        alert,
        clearAlert,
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
