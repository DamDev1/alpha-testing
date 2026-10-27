'use client';

import { QueryClient } from '@tanstack/react-query';

export function makeQueryClient() {
  return new QueryClient({
    defaultOptions: {
      queries: {
        staleTime: 10 * 1000, // Data is fresh for 10s before background revalidation
        gcTime: 5 * 60 * 1000, // Garbage collection retention: 5 minutes
        refetchOnWindowFocus: true, // Auto-sync when user returns to AlphaSync tab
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
