'use client';

import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { OpenTradePosition, TradeHistoryItem } from '@/types';
import { queryKeys } from './keys';

export function useOpenPositions(options?: {
  refetchInterval?: number | false;
  enabled?: boolean;
}) {
  return useQuery({
    queryKey: queryKeys.trades.positions(),
    queryFn: async (): Promise<OpenTradePosition[]> => {
      const res = await fetch('/api/copier/trades');
      if (!res.ok) {
        throw new Error('Failed to fetch open trade positions');
      }
      const data = await res.json();
      return Array.isArray(data.positions) ? data.positions : [];
    },
    // SSE pushes live open-position updates in memory; no periodic background polling needed
    refetchInterval: options?.refetchInterval ?? false,
    staleTime: 5 * 60 * 1000,
    enabled: options?.enabled ?? true,
  });
}

// ── GET CLOSED TRADE HISTORY ──
export function useTradeHistory(options?: {
  refetchInterval?: number | false;
  enabled?: boolean;
}) {
  return useQuery({
    queryKey: queryKeys.trades.history(),
    queryFn: async (): Promise<TradeHistoryItem[]> => {
      const res = await fetch('/api/copier/trades');
      if (!res.ok) {
        throw new Error('Failed to fetch trade history');
      }
      const data = await res.json();
      return Array.isArray(data.history) ? data.history : [];
    },
    refetchInterval: options?.refetchInterval ?? false,
    staleTime: 5 * 60 * 1000,
    enabled: options?.enabled ?? true,
  });
}

// ── CLOSE SINGLE TRADE MUTATION (WITH OPTIMISTIC UI) ──
export function useCloseTrade() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (ticket: number) => {
      const res = await fetch('/api/copier/trades', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'CLOSE', ticket }),
      });

      if (!res.ok) {
        const errData = await res.json().catch(() => ({}));
        throw new Error(errData.error || 'Failed to close position on broker terminal');
      }

      return res.json();
    },

    // ⚡ Optimistic Update: Immediately remove position from cache for 0ms visual latency!
    onMutate: async (ticket: number) => {
      await queryClient.cancelQueries({ queryKey: queryKeys.trades.positions() });
      const previousPositions = queryClient.getQueryData<OpenTradePosition[]>(queryKeys.trades.positions());

      if (previousPositions) {
        queryClient.setQueryData<OpenTradePosition[]>(
          queryKeys.trades.positions(),
          previousPositions.filter((p) => p.ticket !== ticket)
        );
      }

      return { previousPositions };
    },

    // Rollback if broker rejects the close order
    onError: (_err, _ticket, context) => {
      if (context?.previousPositions) {
        queryClient.setQueryData(queryKeys.trades.positions(), context.previousPositions);
      }
    },

    // Always re-sync both positions and trade history with the broker database
    onSettled: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.trades.positions() });
      queryClient.invalidateQueries({ queryKey: queryKeys.trades.history() });
    },
  });
}

// ── CLOSE ALL TRADES (PANIC LIQUIDATE) ──
export function useCloseAllTrades() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async () => {
      const res = await fetch('/api/copier/trades', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'CLOSE_ALL' }),
      });

      if (!res.ok) {
        const errData = await res.json().catch(() => ({}));
        throw new Error(errData.error || 'Failed to close all open positions');
      }

      return res.json();
    },

    // Optimistically clear all positions
    onMutate: async () => {
      await queryClient.cancelQueries({ queryKey: queryKeys.trades.positions() });
      const previousPositions = queryClient.getQueryData<OpenTradePosition[]>(queryKeys.trades.positions());
      queryClient.setQueryData<OpenTradePosition[]>(queryKeys.trades.positions(), []);
      return { previousPositions };
    },

    onError: (_err, _variables, context) => {
      if (context?.previousPositions) {
        queryClient.setQueryData(queryKeys.trades.positions(), context.previousPositions);
      }
    },

    onSettled: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.trades.positions() });
      queryClient.invalidateQueries({ queryKey: queryKeys.trades.history() });
    },
  });
}

// ── SIMULATE MASTER REPLICATED TRADE ──
export function useSimulateMasterTrade() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async () => {
      const res = await fetch('/api/copier/trades', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'SIMULATE' }),
      });

      if (!res.ok) {
        const errData = await res.json().catch(() => ({}));
        throw new Error(errData.error || 'Failed to simulate incoming trade');
      }

      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.trades.positions() });
    },
  });
}
