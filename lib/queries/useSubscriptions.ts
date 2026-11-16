'use client';

import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Subscription } from '@/types';
import { queryKeys } from './keys';

// ── GET COPIER ACTIVE SUBSCRIPTIONS ──
export function useSubscriptions(enabled: boolean = true) {
  return useQuery({
    queryKey: queryKeys.subscriptions.list(),
    queryFn: async (): Promise<Subscription[]> => {
      const res = await fetch('/api/subscriptions');
      if (!res.ok) {
        throw new Error('Failed to fetch subscriptions');
      }
      const data = await res.json();
      return Array.isArray(data.subscriptions) ? data.subscriptions : [];
    },
    staleTime: 5 * 60 * 1000,
    enabled,
  });
}

// ── SUBSCRIBE TO STRATEGY MUTATION ──
export interface SubscribePayload {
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
}

export function useSubscribeToStrategy() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (payload: SubscribePayload) => {
      const flwRef = payload.flutterwaveRef || `FLW-TX-${Math.floor(10000000 + Math.random() * 90000000)}`;

      const res = await fetch('/api/subscriptions', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          strategyId: payload.strategyId,
          mt5Server: payload.mt5Server,
          mt5Login: payload.mt5Login,
          mt5MasterPassword: payload.mt5MasterPassword,
          lotSizingMode: payload.lotSizingMode,
          lotSize: payload.lotSize,
          lotMultiplier: payload.lotMultiplier,
          emergencyStopEquity: payload.emergencyStopEquity,
          maxOpenTrades: payload.maxOpenTrades,
          flutterwaveRef: flwRef,
        }),
      });

      if (!res.ok) {
        const errData = await res.json().catch(() => ({}));
        throw new Error(errData.error || 'Subscription failed. Please check your MT5 login credentials.');
      }

      return res.json();
    },
    onSuccess: () => {
      // Refresh subscriptions & strategy copiers counts
      queryClient.invalidateQueries({ queryKey: queryKeys.subscriptions.all });
      queryClient.invalidateQueries({ queryKey: queryKeys.strategies.all });
      queryClient.invalidateQueries({ queryKey: queryKeys.accounts.all });
    },
  });
}

// ── UPDATE SUBSCRIPTION RISK SETTINGS MUTATION ──
export function useUpdateSubscriptionRiskSettings() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({
      subscriptionId,
      settings,
    }: {
      subscriptionId: string;
      settings: {
        lotSizingMode: 'PROPORTIONAL' | 'FIXED';
        lotSize: number;
        lotMultiplier?: number;
        emergencyStopEquity?: number;
        maxOpenTrades?: number;
      };
    }) => {
      const res = await fetch('/api/subscriptions', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ subscriptionId, ...settings }),
      });

      if (!res.ok) {
        const errData = await res.json().catch(() => ({}));
        throw new Error(errData.error || 'Failed to update risk parameters.');
      }

      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.subscriptions.all });
    },
  });
}
