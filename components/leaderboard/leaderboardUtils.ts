import { LeaderboardPeriod } from '@/types';

export interface RankedItem<T> {
  rank: number;
  entry: T;
}

export const PERIOD_OPTIONS: Array<{
  value: LeaderboardPeriod;
  label: string;
  shortLabel: string;
}> = [
  { value: 'ALL_TIME', label: 'All-Time', shortLabel: 'All' },
  { value: '30D', label: 'Last 30 Days', shortLabel: '30D' },
  { value: '7D', label: 'Last 7 Days', shortLabel: '7D' },
];

export function formatSignedUsd(amount: number): string {
  const abs = Math.abs(amount).toLocaleString(undefined, {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
  if (amount > 0) return `+$${abs}`;
  if (amount < 0) return `-$${abs}`;
  return `$${abs}`;
}

export function formatSignedPercent(value: number): string {
  const fixed = Math.abs(value).toFixed(2);
  if (value > 0) return `+${fixed}%`;
  if (value < 0) return `-${fixed}%`;
  return `${fixed}%`;
}

export function getRankVisual(rank: number): {
  badgeClass: string;
  cardBorderClass: string;
  label: string;
} {
  if (rank === 1) {
    return {
      badgeClass:
        'bg-amber-500/20 text-amber-600 dark:text-amber-300 border border-amber-500/40',
      cardBorderClass: 'border-amber-500/40 shadow-amber-500/5',
      label: '#1 Gold',
    };
  }
  if (rank === 2) {
    return {
      badgeClass:
        'bg-slate-400/20 text-slate-600 dark:text-slate-300 border border-slate-400/40',
      cardBorderClass: 'border-slate-400/40',
      label: '#2 Silver',
    };
  }
  if (rank === 3) {
    return {
      badgeClass:
        'bg-orange-500/20 text-orange-600 dark:text-orange-300 border border-orange-500/40',
      cardBorderClass: 'border-orange-500/40',
      label: '#3 Bronze',
    };
  }
  return {
    badgeClass: 'surface-elevated text-theme-muted border border-theme-subtle',
    cardBorderClass: 'border-theme-subtle',
    label: `#${rank}`,
  };
}
