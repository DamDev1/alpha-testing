import { TraderStrategy, User, VerificationStatus } from '@/types';

const STATUS_PRIORITY: Record<VerificationStatus, number> = {
  VERIFIED: 0,
  PENDING_REVIEW: 1,
  PAUSED: 2,
  REJECTED: 3,
};

/**
 * Returns all strategies belonging to a trader, ordered with active/live
 * submissions first (VERIFIED -> PENDING_REVIEW -> PAUSED -> REJECTED) then newest.
 */
export function getTraderStrategies(
  strategies: TraderStrategy[],
  user: Pick<User, 'id' | 'name'> | null | undefined
): TraderStrategy[] {
  if (!user) return [];

  const matched = strategies.filter(
    (s) =>
      s.userId === user.id ||
      (!s.userId && s.traderName.toLowerCase() === (user.name || '').toLowerCase())
  );

  return [...matched].sort((a, b) => {
    const pDiff =
      (STATUS_PRIORITY[a.verifiedStatus] ?? 9) -
      (STATUS_PRIORITY[b.verifiedStatus] ?? 9);
    if (pDiff !== 0) return pDiff;
    return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
  });
}

/**
 * Selects the single highest-priority strategy for summary dashboards (VERIFIED -> PENDING_REVIEW -> latest).
 */
export function selectPrimaryTraderStrategy(
  strategies: TraderStrategy[],
  user: Pick<User, 'id' | 'name'> | null | undefined
): TraderStrategy | undefined {
  return getTraderStrategies(strategies, user)[0];
}
