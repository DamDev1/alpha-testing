'use client';

import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { TraderStrategy } from '@/types';
import { queryKeys } from './keys';

// ── GET ALL STRATEGIES ──
export function useStrategies(status: string = 'all', userRole?: string) {
  return useQuery({
    queryKey: queryKeys.strategies.list(status, userRole),
    queryFn: async (): Promise<TraderStrategy[]> => {
      const res = await fetch(`/api/strategies?status=${encodeURIComponent(status)}`);
      if (!res.ok) {
        throw new Error('Failed to fetch strategies');
      }
      const data = await res.json();
      return Array.isArray(data.strategies) ? data.strategies : [];
    },
    staleTime: 5 * 60 * 1000,
    refetchInterval: false,
  });
}

// ── GET SINGLE STRATEGY BY ID (REAL MT5 AUDITED DATA) ──
export function useStrategy(id: string | undefined | null) {
  return useQuery({
    queryKey: queryKeys.strategies.detail(id || ''),
    queryFn: async (): Promise<TraderStrategy | null> => {
      if (!id) return null;
      const res = await fetch(`/api/strategies/${encodeURIComponent(id)}`);
      if (!res.ok) {
        if (res.status === 404) return null;
        throw new Error('Failed to fetch strategy detail');
      }
      const data = await res.json();
      return data.strategy || null;
    },
    enabled: Boolean(id),
    staleTime: 5 * 60 * 1000,
    refetchInterval: false,
  });
}

// ── REGISTER / CONNECT STRATEGY MUTATION ──
export interface RegisterStrategyPayload {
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
}

export function useRegisterStrategy() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (payload: RegisterStrategyPayload) => {
      const res = await fetch('/api/strategies/connect', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });

      if (!res.ok) {
        const errorData = await res.json().catch(() => ({}));
        throw new Error(
          errorData.error ||
          `Failed to authenticate MT5 account on server '${payload.mt5Server}'. Please verify your Login ID and Investor Password.`
        );
      }

      return res.json();
    },
    onSuccess: (data) => {
      // Invalidate strategy lists so the new or updated strategy immediately reflects
      queryClient.invalidateQueries({ queryKey: queryKeys.strategies.all });
      if (data?.strategy?.id) {
        queryClient.invalidateQueries({ queryKey: queryKeys.strategies.detail(data.strategy.id) });
      }
    },
  });
}

// ── SUBMIT COPIER REVIEW MUTATION ──
export function useSubmitReview(strategyId: string) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (review: { author: string; rating: number; comment: string; verifiedDuration?: string }) => {
      const res = await fetch(`/api/strategies/${encodeURIComponent(strategyId)}/reviews`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(review),
      });

      if (!res.ok) {
        const errorData = await res.json().catch(() => ({}));
        throw new Error(errorData.error || 'Failed to submit review');
      }

      return res.json();
    },
    onSuccess: () => {
      // Re-fetch the strategy detail and reviews
      queryClient.invalidateQueries({ queryKey: queryKeys.strategies.detail(strategyId) });
      queryClient.invalidateQueries({ queryKey: queryKeys.strategies.reviews(strategyId) });
    },
  });
}
