'use client';

import React, { createContext, useContext, useState, useCallback, useEffect } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import {
  TraderStrategy,
  Subscription,
  OpenTradePosition,
  VerificationStatus,
  CopyNotification,
  PayoutRequestItem,
  WalletTransactionItem,
} from '@/types';
import { useAuth } from '@/context/AuthContext';
import {
  queryKeys,
  useStrategies,
  useSubscriptions,
  useOpenPositions,
} from '@/lib/queries';

export interface CancelSubscriptionOptions {
  /** true: close all copied positions at market; false: leave them open for manual management. */
  closeOpenPositions: boolean;
}

interface TradingContextType {
  strategies: TraderStrategy[];
  subscriptions: Subscription[];
  openPositions: OpenTradePosition[];

  // Wallet & 30-Day Win-Guarantee Escrow
  walletBalance: number;
  escrowBalance: number;
  totalWithdrawn: number;
  payoutRequests: PayoutRequestItem[];
  walletHistory: WalletTransactionItem[];
  fundCopierWallet: (
    amount: number,
    details?: {
      paymentRef?: string;
      currency?: string;
      paidAmount?: number;
      transaction_id?: string;
      tx_ref?: string;
    }
  ) => Promise<void>;
  withdrawTraderEarnings: (amount?: number) => Promise<void>;
  settleSubscriptionGuaranteeCycle: (
    subscriptionId: string,
    didTraderWin: boolean,
    reason?: string
  ) => Promise<void>;

  // Strategy Management
  registerStrategy: (strategyData: {
    strategyId?: string;
    traderName: string;
    strategyTitle: string;
    description: string;
    mt5Server: string;
    mt5Login: string;
    mt5InvestorPassword?: string;
    monthlyPrice: number;
    payoutBank?: string;
    payoutAccount?: string;
    gainPercent?: number;
    drawdownPercent?: number;
    winRatePercent?: number;
  }) => Promise<void>;

  approveStrategy: (strategyId: string) => Promise<void>;
  rejectStrategy: (strategyId: string, rejectionReason?: string) => Promise<void>;
  pauseStrategy: (strategyId: string, reason?: string) => Promise<void>;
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
    payWithWallet?: boolean;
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
  markNotificationRead: (id: string) => void;
  clearAllNotifications: () => void;

  // Subscription Management & Real MT5 Order Closing
  cancelSubscription: (
    subscriptionId: string,
    options?: CancelSubscriptionOptions
  ) => Promise<void>;
  closePosition: (positionId: string) => Promise<void>;
  panicLiquidateAll: () => Promise<void>;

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

  // Live mode counter (allows screens like live-trades to track live view mount state)
  const [, setLiveCount] = useState(0);
  const setLivePositions = useCallback((on: boolean) => {
    setLiveCount((c) => Math.max(0, c + (on ? 1 : -1)));
  }, []);

  // ── ⚡ POWERED BY TANSTACK QUERY ──
  // Automatically handles background cache, deduping, and visibility-change pausing!
  const { data: strategies = [] } = useStrategies('all', user?.role);
  const { data: subscriptions = [] } = useSubscriptions(isLoggedIn);
  const { data: openPositions = [] } = useOpenPositions({
    enabled: isLoggedIn,
  });

  // System alert toast state
  const [alert, setAlert] = useState<{ type: 'success' | 'error' | 'warning' | 'info'; message: string } | null>(null);
  const clearAlert = useCallback(() => setAlert(null), []);

  // Wallet & Escrow state
  const [walletBalance, setWalletBalance] = useState<number>(user?.walletBalance || 0);
  const [escrowBalance, setEscrowBalance] = useState<number>(user?.escrowBalance || 0);
  const [totalWithdrawn, setTotalWithdrawn] = useState<number>(user?.totalWithdrawn || 0);
  const [payoutRequests, setPayoutRequests] = useState<PayoutRequestItem[]>([]);
  const [walletHistory, setWalletHistory] = useState<WalletTransactionItem[]>([]);

  // Notifications and micro-toasts state
  const [notifications, setNotifications] = useState<CopyNotification[]>([]);
  const [activeToast, setActiveToast] = useState<CopyNotification | null>(null);

  const clearActiveToast = useCallback(() => setActiveToast(null), []);
  const clearAllNotifications = useCallback(() => setNotifications([]), []);
  const markNotificationRead = useCallback((id: string) => {
    setNotifications((prev) => prev.map((n) => (n.id === id ? { ...n, read: true } : n)));
  }, []);

  const syncWalletAndNotifications = useCallback(async () => {
    if (!isLoggedIn) return;
    try {
      const res = await fetch('/api/wallet');
      if (res.ok) {
        const data = await res.json();
        if (typeof data.walletBalance === 'number') setWalletBalance(data.walletBalance);
        if (typeof data.escrowBalance === 'number') setEscrowBalance(data.escrowBalance);
        if (typeof data.totalWithdrawn === 'number') setTotalWithdrawn(data.totalWithdrawn);
        if (Array.isArray(data.payoutRequests)) setPayoutRequests(data.payoutRequests);
        if (Array.isArray(data.walletHistory)) setWalletHistory(data.walletHistory);
        if (Array.isArray(data.notifications) && data.notifications.length > 0) {
          setNotifications((prev) => {
            const existingIds = new Set(prev.map((n) => n.id));
            const merged = [...prev];
            for (const n of data.notifications) {
              if (!existingIds.has(n.id)) {
                merged.unshift(n);
              }
            }
            return merged;
          });
        }
      }
    } catch {
      // ignore offline
    }
  }, [isLoggedIn]);

  useEffect(() => {
    if (!user) return;
    queueMicrotask(() => {
      setWalletBalance(user.walletBalance || 0);
      setEscrowBalance(user.escrowBalance || 0);
      setTotalWithdrawn(user.totalWithdrawn || 0);
      void syncWalletAndNotifications();
      queryClient.invalidateQueries({ queryKey: queryKeys.strategies.all });
      queryClient.invalidateQueries({ queryKey: queryKeys.subscriptions.all });
    });
  }, [user, syncWalletAndNotifications, queryClient]);

  // Real-time Server-Sent Events (SSE) listener for instant strategy & copier updates
  useEffect(() => {
    if (typeof window === 'undefined' || typeof EventSource === 'undefined') {
      return;
    }

    const es = new EventSource('/api/events');

    es.onmessage = (ev) => {
      try {
        const msg = JSON.parse(ev.data);
        if (!msg || !msg.type) return;

        if (msg.type === 'strategy_updated' && msg.data?.strategyId) {
          const d = msg.data;
          const mergeStrategy = (s: TraderStrategy): TraderStrategy => ({
            ...s,
            balance: d.balance ?? s.balance,
            equity: d.equity ?? s.equity,
            initialBalance: d.initialBalance ?? s.initialBalance,
            gainPercent: d.gainPercent ?? s.gainPercent,
            drawdownPercent: d.drawdownPercent ?? s.drawdownPercent,
            winRatePercent: d.winRatePercent ?? s.winRatePercent,
            totalTrades: d.totalTrades ?? s.totalTrades,
            lastTrade: d.lastTrade ?? s.lastTrade,
            recentTrades: Array.isArray(d.recentTrades) ? d.recentTrades : s.recentTrades,
            auditScorecard: d.auditScorecard ?? s.auditScorecard,
          });

          queryClient.setQueriesData<TraderStrategy[]>(
            { queryKey: ['strategies', 'list'] },
            (old) => (Array.isArray(old) ? old.map((s) => (s.id === d.strategyId ? mergeStrategy(s) : s)) : old)
          );
          queryClient.setQueryData<TraderStrategy | null>(
            queryKeys.strategies.detail(d.strategyId),
            (old) => (old ? mergeStrategy(old) : old)
          );
        } else if (msg.type === 'copier_updated') {
          if (
            msg.data?.copierUserId &&
            user?.id &&
            msg.data.copierUserId !== user.id &&
            user.role !== 'ADMIN'
          ) {
            return;
          }

          const targetLogin = String(msg.data?.copierLogin || '');
          if (Array.isArray(msg.data?.positions)) {
            queryClient.setQueryData<OpenTradePosition[]>(
              queryKeys.trades.positions(),
              (old) => {
                const incoming = msg.data.positions as OpenTradePosition[];
                if (!Array.isArray(old)) return incoming;
                const preservedOtherLogins = targetLogin
                  ? old.filter((pos) => pos.copierLogin && String(pos.copierLogin) !== targetLogin)
                  : [];
                const mergedIncoming = incoming.map((fresh) => {
                  const prev = old.find((p) => Number(p.ticket) === Number(fresh.ticket));
                  return prev
                    ? {
                        ...prev,
                        currentPrice: fresh.currentPrice ?? prev.currentPrice,
                        floatingProfit: fresh.floatingProfit ?? prev.floatingProfit,
                      }
                    : fresh;
                });
                return [...preservedOtherLogins, ...mergedIncoming];
              }
            );
          }

          if (typeof msg.data?.equity === 'number' && typeof msg.data?.balance === 'number') {
            type AccountListCache = {
              accounts?: Array<{
                login?: string | number;
                balance?: number;
                equity?: number;
                openPositionsCount?: number;
              }>;
            };
            type AccountDetailCache = {
              account?: { login?: string | number; balance?: number; equity?: number };
              positions?: OpenTradePosition[];
            };
            queryClient.setQueriesData<AccountListCache>(
              { queryKey: queryKeys.accounts.list() },
              (old) =>
                old && Array.isArray(old.accounts)
                  ? {
                      ...old,
                      accounts: old.accounts.map((acc) =>
                        String(acc.login) === targetLogin
                          ? {
                              ...acc,
                              balance: msg.data.balance,
                              equity: msg.data.equity,
                              openPositionsCount: Array.isArray(msg.data.positions)
                                ? msg.data.positions.length
                                : acc.openPositionsCount,
                            }
                          : acc
                      ),
                    }
                  : old
            );
            queryClient.setQueriesData<AccountDetailCache>(
              { queryKey: queryKeys.accounts.all },
              (old) =>
                old && old.account && String(old.account.login) === targetLogin
                  ? {
                      ...old,
                      account: {
                        ...old.account,
                        balance: msg.data.balance,
                        equity: msg.data.equity,
                      },
                      positions: Array.isArray(msg.data.positions)
                        ? (msg.data.positions as OpenTradePosition[])
                        : old.positions,
                    }
                  : old
            );
            queryClient.setQueryData<Subscription[]>(
              queryKeys.subscriptions.list(),
              (old) =>
                Array.isArray(old)
                  ? old.map((sub) =>
                      String(sub.mt5Login) === targetLogin
                        ? {
                            ...sub,
                            currentBalance: msg.data.balance,
                            currentEquity: msg.data.equity,
                          }
                        : sub
                    )
                  : old
            );
          }
        } else if (msg.type === 'trade_event') {
          if (
            msg.data?.copierUserId &&
            user?.id &&
            msg.data.copierUserId !== user.id &&
            user.role !== 'ADMIN'
          ) {
            return;
          }

          if (msg.data?.action === 'CLOSED') {
            queryClient.invalidateQueries({ queryKey: queryKeys.trades.history() });
            queryClient.invalidateQueries({ queryKey: queryKeys.accounts.all });
          }

          if (
            msg.data?.action === 'MIRRORED' &&
            isLoggedIn
          ) {
            const newNotif: CopyNotification = {
              id: `notif_${Date.now()}`,
              title: '⚡ Trade Mirrored Automatically',
              message: `${msg.data.traderName || 'Master'} opened ${msg.data.type || ''} ${msg.data.symbol || ''} (${msg.data.lots ?? ''} lots) on Copier #${msg.data.copierLogin || ''}`,
              traderName: msg.data.traderName || 'Master Trader',
              symbol: msg.data.symbol,
              type: 'TRADE_OPEN',
              timestamp: 'Just now',
              read: false,
            };
            setNotifications((prev) => [newNotif, ...prev]);
            setActiveToast(newNotif);
            setTimeout(() => {
              setActiveToast((current) => (current?.id === newNotif.id ? null : current));
            }, 6000);
          }
        }
      } catch {
        // ignore malformed SSE payloads
      }
    };

    return () => {
      es.close();
    };
  }, [queryClient, isLoggedIn, user?.id, user?.role]);

  // Full manual refresh
  const refreshData = useCallback(async () => {
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: queryKeys.strategies.all }),
      queryClient.invalidateQueries({ queryKey: queryKeys.subscriptions.all }),
      queryClient.invalidateQueries({ queryKey: queryKeys.trades.all }),
      queryClient.invalidateQueries({ queryKey: queryKeys.accounts.all }),
      syncWalletAndNotifications(),
    ]);
  }, [queryClient, syncWalletAndNotifications]);

  const refreshPositions = useCallback(async () => {
    await queryClient.invalidateQueries({ queryKey: queryKeys.trades.positions() });
  }, [queryClient]);

  // Register strategy
  const registerStrategy = async (data: {
    strategyId?: string;
    traderName: string;
    strategyTitle: string;
    description: string;
    mt5Server: string;
    mt5Login: string;
    mt5InvestorPassword?: string;
    monthlyPrice: number;
    payoutBank?: string;
    payoutAccount?: string;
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

    const resData = await res.json().catch(() => ({}));
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: queryKeys.strategies.all }),
      syncWalletAndNotifications(),
    ]);
    setAlert({
      type: resData?.strategy?.verifiedStatus === 'PAUSED' ? 'error' : 'success',
      message:
        resData?.message ||
        `Live MT5 account connected! Complete account ownership verification and live performance tracking to list on the Marketplace.`,
    });
  };

  const approveStrategy = async (strategyId: string) => {
    try {
      await fetch(`/api/admin/strategies/${strategyId}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'APPROVE' }),
      });
    } catch {
      // offline fallback
    }

    queryClient.setQueryData<TraderStrategy[]>(queryKeys.strategies.list('all', user?.role), (old = []) =>
      old.map((s) =>
        s.id === strategyId
          ? {
              ...s,
              verifiedStatus: 'VERIFIED' as VerificationStatus,
              probationStatus: 'VERIFIED',
              isPublic: true,
            }
          : s
      )
    );
    await queryClient.invalidateQueries({ queryKey: queryKeys.strategies.all });
    setAlert({
      type: 'success',
      message: 'Real Trader verified and published to Marketplace! In-app and Email notifications dispatched.',
    });
  };

  const rejectStrategy = async (strategyId: string, rejectionReason?: string) => {
    const reason =
      rejectionReason ||
      'Did not meet live MT5 verification criteria (live account ownership, performance check, and <= 30% max drawdown).';
    try {
      await fetch(`/api/admin/strategies/${strategyId}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'REJECT', rejectionReason: reason }),
      });
    } catch {
      // offline fallback
    }

    queryClient.setQueryData<TraderStrategy[]>(queryKeys.strategies.list('all', user?.role), (old = []) =>
      old.map((s) =>
        s.id === strategyId
          ? { ...s, verifiedStatus: 'REJECTED' as VerificationStatus, isPublic: false, rejectionReason: reason }
          : s
      )
    );
    await queryClient.invalidateQueries({ queryKey: queryKeys.strategies.all });
    setAlert({
      type: 'warning',
      message: 'Strategy declined and kept unlisted. Notification sent to trader.',
    });
  };

  const pauseStrategy = async (strategyId: string, reason?: string) => {
    const pauseReason =
      reason || 'Max drawdown exceeded 30% risk limit — Strategy auto-paused and active copiers refunded';
    try {
      await fetch(`/api/admin/strategies/${strategyId}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'PAUSE', rejectionReason: pauseReason }),
      });
    } catch {
      // offline fallback
    }

    queryClient.setQueryData<TraderStrategy[]>(queryKeys.strategies.list('all', user?.role), (old = []) =>
      old.map((s) =>
        s.id === strategyId
          ? { ...s, verifiedStatus: 'PAUSED' as VerificationStatus, isPublic: false, rejectionReason: pauseReason }
          : s
      )
    );
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: queryKeys.strategies.all }),
      queryClient.invalidateQueries({ queryKey: queryKeys.subscriptions.all }),
      syncWalletAndNotifications(),
    ]);
    setAlert({
      type: 'error',
      message:
        'Strategy auto-paused and removed from Browse Traders! Active copiers in their 30-day guarantee window have been refunded to their wallets.',
    });
  };

  const fundCopierWallet = async (
    amount: number,
    details?: {
      paymentRef?: string;
      currency?: string;
      paidAmount?: number;
      transaction_id?: string;
      tx_ref?: string;
    }
  ) => {
    const res = await fetch('/api/wallet', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'FUND_COPIER_WALLET', amount, ...(details || {}) }),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      const msg = data.error || 'Failed to fund wallet';
      setAlert({ type: 'error', message: msg });
      throw new Error(msg);
    }
    if (typeof data.walletBalance === 'number') setWalletBalance(data.walletBalance);
    if (typeof data.escrowBalance === 'number') setEscrowBalance(data.escrowBalance);
    await syncWalletAndNotifications();
    setAlert({
      type: 'success',
      message: data.message || `Added $${amount.toFixed(2)} to your Subscription Wallet!`,
    });
  };

  const withdrawTraderEarnings = async (amount?: number) => {
    const res = await fetch('/api/wallet', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'WITHDRAW_TRADER_EARNINGS', amount }),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      const msg = data.error || 'Failed to withdraw earnings';
      setAlert({ type: 'error', message: msg });
      throw new Error(msg);
    }
    if (typeof data.walletBalance === 'number') setWalletBalance(data.walletBalance);
    if (typeof data.escrowBalance === 'number') setEscrowBalance(data.escrowBalance);
    if (typeof data.totalWithdrawn === 'number') setTotalWithdrawn(data.totalWithdrawn);
    await syncWalletAndNotifications();
    setAlert({
      type: 'success',
      message: data.message || 'Payout withdrawal initiated to your linked bank account!',
    });
  };

  const settleSubscriptionGuaranteeCycle = async (
    subscriptionId: string,
    didTraderWin: boolean,
    reason?: string
  ) => {
    const res = await fetch('/api/wallet', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        action: 'SETTLE_30D_CYCLE',
        subscriptionId,
        didTraderWin,
        reason,
      }),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      const msg = data.error || 'Failed to settle 30-day guarantee cycle';
      setAlert({ type: 'error', message: msg });
      throw new Error(msg);
    }
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: queryKeys.subscriptions.all }),
      queryClient.invalidateQueries({ queryKey: queryKeys.strategies.all }),
      syncWalletAndNotifications(),
    ]);
    setAlert({
      type: didTraderWin ? 'success' : 'info',
      message: data.message,
    });
  };

  const toggleFeatured = async (strategyId: string) => {
    try {
      await fetch(`/api/admin/strategies/${strategyId}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'TOGGLE_FEATURED' }),
      });
    } catch {
      // optimistic fallback
    }

    queryClient.setQueryData<TraderStrategy[]>(queryKeys.strategies.list('all', user?.role), (old = []) =>
      old.map((s) => (s.id === strategyId ? { ...s, isFeatured: !s.isFeatured } : s))
    );
    await queryClient.invalidateQueries({ queryKey: queryKeys.strategies.all });
    setAlert({ type: 'success', message: 'Featured status updated on Browse Traders.' });
  };

  const deleteStrategy = async (strategyId: string) => {
    try {
      await fetch(`/api/admin/strategies/${strategyId}`, {
        method: 'DELETE',
      });
    } catch {
      // optimistic fallback
    }

    queryClient.setQueryData<TraderStrategy[]>(queryKeys.strategies.list('all', user?.role), (old = []) =>
      old.filter((s) => s.id !== strategyId)
    );
    await queryClient.invalidateQueries({ queryKey: queryKeys.strategies.all });
    setAlert({ type: 'info', message: 'Strategy deleted from database.' });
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
    payWithWallet?: boolean;
  }) => {
    const strategy = strategies.find((s) => s.id === data.strategyId);
    if (!strategy) throw new Error('Strategy not found.');

    const flwRef = data.flutterwaveRef || `WALLET-${Date.now()}`;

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
        payWithWallet: true,
      }),
    });

    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      const message = err.error || 'Failed to activate copier subscription';
      setAlert({ type: 'error', message });
      throw new Error(message);
    }

    // Invalidate caches to refresh both subscriptions, strategy follower counts, and wallet/escrow
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: queryKeys.subscriptions.all }),
      queryClient.invalidateQueries({ queryKey: queryKeys.strategies.all }),
      syncWalletAndNotifications(),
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

  const cancelSubscription = async (
    subscriptionId: string,
    options: CancelSubscriptionOptions = { closeOpenPositions: false }
  ) => {
    const targetSub = subscriptions.find((s) => s.id === subscriptionId);
    if (!targetSub) {
      setAlert({
        type: 'error',
        message: 'Subscription not found.',
      });
      return;
    }

    try {
      const res = await fetch(`/api/subscriptions/${encodeURIComponent(subscriptionId)}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          status: 'CANCELLED',
          closeOpenPositions: options.closeOpenPositions,
        }),
      });
      const data = await res.json().catch(() => ({}));

      if (!res.ok) {
        setAlert({
          type: 'error',
          message: data.error || 'Failed to cancel subscription.',
        });
        return;
      }

      queryClient.setQueryData<Subscription[]>(queryKeys.subscriptions.list(), (old = []) =>
        old.map((s) => (s.id === targetSub.id ? { ...s, status: 'CANCELLED' as const } : s))
      );
      queryClient.invalidateQueries({ queryKey: queryKeys.subscriptions.list() });
      queryClient.invalidateQueries({ queryKey: queryKeys.strategies.all });
      queryClient.invalidateQueries({ queryKey: queryKeys.accounts.all });
      queryClient.invalidateQueries({ queryKey: queryKeys.trades.positions() });

      setAlert({
        type: 'warning',
        message:
          data.message ||
          `Subscription for "${targetSub.strategyTitle}" cancelled. New master trades will no longer be copied.`,
      });
    } catch {
      setAlert({
        type: 'error',
        message: 'Network error while cancelling subscription.',
      });
    }
  };

  const closePosition = async (positionId: string) => {
    const pos = openPositions.find((p) => p.id === positionId);
    if (!pos || !pos.ticket) {
      setAlert({
        type: 'error',
        message: 'Position ticket not found for MT5 close.',
      });
      return;
    }

    // Optimistically remove from cache
    const previousPositions = queryClient.getQueryData<OpenTradePosition[]>(queryKeys.trades.positions());
    queryClient.setQueryData<OpenTradePosition[]>(queryKeys.trades.positions(), (old = []) =>
      old.filter((p) => p.id !== positionId)
    );

    try {
      const res = await fetch('/api/copier/trades', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'CLOSE',
          ticket: pos.ticket,
          ...(pos.copierLogin ? { copierLogin: pos.copierLogin } : {}),
        }),
      });
      const data = await res.json().catch(() => ({}));

      if (!res.ok) {
        if (previousPositions) {
          queryClient.setQueryData(queryKeys.trades.positions(), previousPositions);
        }
        setAlert({
          type: 'error',
          message: data.error || `Failed to close MT5 position #${pos.ticket}.`,
        });
        return;
      }

      queryClient.invalidateQueries({ queryKey: queryKeys.trades.all });
      setAlert({
        type: 'success',
        message: data.message || `MT5 position #${pos.ticket} closed successfully.`,
      });
    } catch {
      if (previousPositions) {
        queryClient.setQueryData(queryKeys.trades.positions(), previousPositions);
      }
      queryClient.invalidateQueries({ queryKey: queryKeys.trades.positions() });
      setAlert({
        type: 'error',
        message: 'Network error while closing MT5 position.',
      });
    }
  };

  const panicLiquidateAll = async () => {
    const previousPositions = queryClient.getQueryData<OpenTradePosition[]>(queryKeys.trades.positions());
    queryClient.setQueryData<OpenTradePosition[]>(queryKeys.trades.positions(), []);

    try {
      const res = await fetch('/api/copier/trades', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'CLOSE_ALL' }),
      });
      const data = await res.json().catch(() => ({}));

      if (!res.ok) {
        if (previousPositions) {
          queryClient.setQueryData(queryKeys.trades.positions(), previousPositions);
        }
        setAlert({
          type: 'error',
          message: data.error || 'Failed to close open MT5 positions.',
        });
        return;
      }

      queryClient.invalidateQueries({ queryKey: queryKeys.trades.all });
      setAlert({
        type: 'warning',
        message: data.message || 'Closed all open MT5 positions.',
      });
    } catch {
      if (previousPositions) {
        queryClient.setQueryData(queryKeys.trades.positions(), previousPositions);
      }
      queryClient.invalidateQueries({ queryKey: queryKeys.trades.positions() });
      setAlert({
        type: 'error',
        message: 'Network error while closing MT5 positions.',
      });
    }
  };

  // Provide context value cleanly without stale memo dependency drift
  const contextValue: TradingContextType = {
    strategies,
    subscriptions,
    openPositions,
    walletBalance,
    escrowBalance,
    totalWithdrawn,
    payoutRequests,
    walletHistory,
    fundCopierWallet,
    withdrawTraderEarnings,
    settleSubscriptionGuaranteeCycle,
    registerStrategy,
    approveStrategy,
    rejectStrategy,
    pauseStrategy,
    toggleFeatured,
    deleteStrategy,
    subscribeToStrategy,
    updateSubscriptionRiskSettings,
    notifications,
    activeToast,
    clearActiveToast,
    markNotificationRead,
    clearAllNotifications,
    cancelSubscription,
    closePosition,
    panicLiquidateAll,
    alert,
    clearAlert,
    refreshData,
    refreshPositions,
    setLivePositions,
  };

  return <TradingContext.Provider value={contextValue}>{children}</TradingContext.Provider>;
}

export function useTrading() {
  const context = useContext(TradingContext);
  if (!context) {
    throw new Error('useTrading must be used within a TradingProvider');
  }
  return context;
}
