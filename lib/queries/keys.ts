/**
 * Centralized Query Keys Factory
 * Ensures consistent cache keys and safe invalidation across the app.
 */
export const queryKeys = {
  strategies: {
    all: ['strategies'] as const,
    list: (status: string = 'all', userRole?: string) =>
      ['strategies', 'list', status, userRole || 'guest'] as const,
    detail: (id: string) => ['strategies', 'detail', id] as const,
    reviews: (id: string) => ['strategies', 'reviews', id] as const,
  },
  subscriptions: {
    all: ['subscriptions'] as const,
    list: () => ['subscriptions', 'list'] as const,
  },
  trades: {
    all: ['trades'] as const,
    positions: () => ['trades', 'positions'] as const,
    history: () => ['trades', 'history'] as const,
  },
  accounts: {
    all: ['copier-accounts'] as const,
    list: () => ['copier-accounts', 'list'] as const,
    detail: (id: string) => ['copier-accounts', 'detail', id] as const,
    connected: () => ['copier-accounts', 'connected'] as const,
  },
  auth: {
    me: () => ['auth', 'me'] as const,
  },
};
