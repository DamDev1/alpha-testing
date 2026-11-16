'use client';

import { QueryClient } from '@tanstack/react-query';

export function makeQueryClient() {
  return new QueryClient({
    defaultOptions: {
      queries: {
        staleTime: 5 * 60 * 1000, // Keep cache fresh for 5m; SSE pushes real-time updates
        gcTime: 10 * 60 * 1000, // Garbage collection retention: 10 minutes
        refetchOnWindowFocus: false, // Prevent refetch storms when switching between MT5/DevTools and browser
        refetchOnReconnect: true, // Auto-sync if internet connection drops and returns
        retry: 1, // Single retry on transient network failures
      },
      mutations: {
        retry: 0,
      },
    },
  });
}

let browserQueryClient: QueryClient | undefined = undefined;

export function getQueryClient() {
  if (typeof window === 'undefined') {
    // Server: always create a fresh client per SSR request
    return makeQueryClient();
  } else {
    // Browser: singleton client shared across components
    if (!browserQueryClient) browserQueryClient = makeQueryClient();
    return browserQueryClient;
  }
}
