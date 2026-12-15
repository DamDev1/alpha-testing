'use client';

import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { OpenTradePosition, SyncAgentItem, TradeHistoryItem } from '@/types';
import { queryKeys } from './keys';

export interface ConnectedCopierTraderInfo {
  subscriptionId?: string;
  strategyId?: string;
  traderName?: string;
  strategyTitle?: string;
  lotSizingMode?: string;
  lotMultiplier?: number;
  lotSize?: number;
  emergencyStopEquity?: number;
  maxOpenTrades?: number;
  expiryDate?: string;
}

export interface CopierAccountItem {
  id: string;
  accountName: string;
  server: string;
  login: string;
  accountType?: 'INVESTOR' | 'MASTER';
  balance: number;
  equity: number;
  freeMargin?: number;
  marginFree?: number;
  margin?: number;
  currency?: string;
  leverage?: number;
  openPositionsCount: number;
  alphaSyncPositionsCount?: number;
  totalCopiedProfit?: number;
  connectedTrader?: ConnectedCopierTraderInfo | null;
  connectedTraders?: ConnectedCopierTraderInfo[];
  connectedTraderName?: string | null;
  connectedStrategyTitle?: string | null;
  status?: string;
  fleetStatus?: string;
  fleetLiveRunning?: boolean;
  connectedAt?: string;
  isSimulated?: boolean;
}

export interface CopierAccountDetailResponse {
  account: CopierAccountItem;
  positions: OpenTradePosition[];
  history: TradeHistoryItem[];
}

// ── GET ALL CONNECTED COPIER ACCOUNTS ──
export function useCopierAccounts() {
  return useQuery({
    queryKey: queryKeys.accounts.list(),
    queryFn: async () => {
      const res = await fetch('/api/copier/accounts');
      if (!res.ok) {
        throw new Error('Failed to fetch copier accounts');
      }
      const data = await res.json();
      return {
        accounts: (data.accounts || []) as CopierAccountItem[],
        maxAllowed: (typeof data.maxAllowed === 'number' ? data.maxAllowed : 0) as number,
        activeSubsCount: (typeof data.activeSubsCount === 'number' ? data.activeSubsCount : 0) as number,
        openAgentSlots: (
          typeof data.openAgentSlots === 'number'
            ? data.openAgentSlots
            : Math.max(
                0,
                (typeof data.maxAllowed === 'number' ? data.maxAllowed : 0) -
                  (typeof data.activeSubsCount === 'number' ? data.activeSubsCount : 0)
              )
        ) as number,
        agentPrice: (typeof data.agentPrice === 'number' ? data.agentPrice : 10) as number,
        agents: (data.agents || []) as SyncAgentItem[],
      };
    },
    staleTime: 5 * 60 * 1000,
  });
}

// ── GET SINGLE COPIER ACCOUNT DETAIL ──
export function useCopierAccount(
  accountId: string | undefined | null,
  subscriptionId?: string | null
) {
  return useQuery({
    queryKey: [
      ...queryKeys.accounts.detail(accountId || ''),
      subscriptionId || 'default',
    ],
    queryFn: async () => {
      if (!accountId) return null;
      const qs = subscriptionId
        ? `?subscriptionId=${encodeURIComponent(subscriptionId)}`
        : '';
      const res = await fetch(
        `/api/copier/accounts/${encodeURIComponent(accountId)}${qs}`
      );
      if (!res.ok) {
        throw new Error('Failed to fetch copier account detail');
      }
      return (await res.json()) as CopierAccountDetailResponse;
    },
    enabled: Boolean(accountId),
    staleTime: 5 * 60 * 1000,
    refetchInterval: false,
  });
}

// ── GET CONNECTED MT5 STATUS ──
export function useConnectedMT5Status() {
  return useQuery({
    queryKey: queryKeys.accounts.connected(),
    queryFn: async () => {
      const res = await fetch('/api/copier/connect-mt5');
      if (!res.ok) return { isConnected: false, account: null };
      return res.json();
    },
    staleTime: 5 * 60 * 1000,
  });
}

// ── CONNECT / VERIFY MT5 ACCOUNT ──
export function useConnectMT5Account() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (payload: {
      mt5Server: string;
      mt5Login: string;
      mt5MasterPassword: string;
    }) => {
      const res = await fetch('/api/copier/connect-mt5', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });

      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.error || 'Failed to authenticate on MT5 broker server');
      }
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.accounts.all });
      queryClient.invalidateQueries({ queryKey: queryKeys.trades.all });
    },
  });
}

// ── CREATE NEW COPIER ACCOUNT ──
export function useCreateCopierAccount() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (payload: {
      server: string;
      login: string;
      password?: string;
      accountName?: string;
      accountType?: 'INVESTOR' | 'MASTER';
    }) => {
      const res = await fetch('/api/copier/accounts', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });

      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err.error || 'Failed to connect MT5 account');
      }

      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.accounts.all });
    },
  });
}

// ── UPDATE COPIER ACCOUNT CREDENTIALS & RISK CONTROLS ──
export function useUpdateCopierAccount(accountId: string) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (payload: {
      subscriptionId?: string;
      accountName?: string;
      mt5Server?: string;
      mt5Login?: string;
      mt5MasterPassword?: string;
      lotSizingMode?: 'PROPORTIONAL' | 'FIXED';
      lotMultiplier?: number;
      lotSize?: number;
      emergencyStopEquity?: number;
      maxOpenTrades?: number;
    }) => {
      const res = await fetch(`/api/copier/accounts/${encodeURIComponent(accountId)}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Failed to update agent settings.');
      }
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.accounts.all });
      queryClient.invalidateQueries({ queryKey: queryKeys.subscriptions.all });
    },
  });
}

// ── BUY OR RENEW A MONTHLY SYNC AGENT ──
export function useBuySyncAgent() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (payload?: { action?: 'BUY' | 'RENEW'; agentId?: string }) => {
      const res = await fetch('/api/copier/agents', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload || { action: 'BUY' }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        const err = new Error(data.error || 'Failed to purchase Sync Agent') as Error & {
          insufficientBalance?: boolean;
        };
        err.insufficientBalance = Boolean(data.insufficientBalance);
        throw err;
      }
      return data as {
        success: boolean;
        walletBalance: number;
        activeCount: number;
        agents: SyncAgentItem[];
        message: string;
      };
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.accounts.all });
    },
  });
}

// ── START / RESTART A COPIER MT5 AGENT ROOM ──
export function useStartCopierAgent() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (accountId: string) => {
      const res = await fetch(
        `/api/copier/accounts/${encodeURIComponent(accountId)}/start`,
        { method: 'POST' }
      );
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(data.error || 'Failed to start MT5 agent.');
      }
      return data as { success: boolean; status?: string; message: string };
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.accounts.all });
      queryClient.invalidateQueries({ queryKey: queryKeys.subscriptions.all });
    },
  });
}
