import React from 'react';
import { Crown, Medal } from 'lucide-react';
import { getRankVisual } from './leaderboardUtils';

export function RankBadge({ rank }: { rank: number }) {
  const visual = getRankVisual(rank);
  const Icon = rank === 1 ? Crown : rank <= 3 ? Medal : null;

  return (
    <span
      className={`inline-flex items-center gap-1 rounded-lg px-2 py-1 text-xs font-black font-mono-nums ${visual.badgeClass}`}
    >
      {Icon && <Icon className="w-3.5 h-3.5 shrink-0" />}
      <span>#{rank}</span>
    </span>
  );
}
