import React from 'react';
import Link from 'next/link';
import { Badge, Button, Card } from '@/components/ui';
import { LeaderboardMetric, TraderLeaderboardEntry } from '@/types';
import { ExternalLink, ShieldCheck, Trophy, Zap } from 'lucide-react';
import { RankBadge } from './RankBadge';
import { RankedItem, formatSignedPercent, formatSignedUsd } from './leaderboardUtils';

interface MasterTradersTabProps {
  filteredTraders: RankedItem<TraderLeaderboardEntry>[];
  normalizedQuery: string;
  metric: LeaderboardMetric;
  canCopyStrategies: boolean;
  onCopyStrategy: (strategyId: string) => void;
}

export function MasterTradersTab({
  filteredTraders,
  normalizedQuery,
  metric,
  canCopyStrategies,
  onCopyStrategy,
}: MasterTradersTabProps) {
  if (filteredTraders.length === 0) {
    return (
      <Card className="text-center py-16 space-y-2">
        <Trophy className="w-10 h-10 text-theme-muted mx-auto mb-2" />
        <p className="text-sm font-bold text-theme-primary">No Master Traders ranked yet</p>
        <p className="text-xs text-theme-muted">
          {normalizedQuery
            ? 'No strategies match your search filter.'
            : 'Verified Master Traders will appear here as soon as their track records go live.'}
        </p>
      </Card>
    );
  }

  return (
    <Card padding="none" className="overflow-hidden">
      <div className="px-4 sm:px-6 py-4 border-b border-theme-subtle flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <h2 className="text-sm sm:text-base font-extrabold text-theme-primary">
            Master Trader Rankings
          </h2>
          <Badge variant="profit" size="xs">
            {filteredTraders.length}
          </Badge>
        </div>
        <span className="text-[11px] font-semibold text-theme-muted">
          Sorted by {metric === 'ROI' ? 'ROI %' : 'Net Profit ($)'}
        </span>
      </div>

      <div className="overflow-x-auto">
        <table className="w-full min-w-[760px] text-left border-collapse">
          <thead>
            <tr className="border-b border-theme-subtle text-[10px] uppercase tracking-wider font-bold text-theme-muted bg-[var(--bg-elevated)]/60">
              <th className="py-3 px-4">Rank</th>
              <th className="py-3 px-4">Trader &amp; Strategy</th>
              <th className="py-3 px-4 text-right">ROI % {metric === 'ROI' ? '▼' : ''}</th>
              <th className="py-3 px-4 text-right">
                Net Profit {metric === 'PROFIT' ? '▼' : ''}
              </th>
              <th className="py-3 px-4 text-right">Win Rate / Trades</th>
              <th className="py-3 px-4 text-right">Max DD</th>
              <th className="py-3 px-4 text-right">Copiers</th>
              <th className="py-3 px-4 text-right">Action</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[var(--border-subtle)] text-xs">
            {filteredTraders.map(({ rank, entry }) => (
              <tr
                key={entry.strategyId}
                className={`transition-colors hover:bg-[var(--bg-elevated)]/60 ${
                  entry.isCurrentUser ? 'bg-[var(--profit-tint)]' : ''
                }`}
              >
                <td className="py-3.5 px-4 whitespace-nowrap">
                  <RankBadge rank={rank} />
                </td>
                <td className="py-3.5 px-4">
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-[#00f576] to-[#00e5ff] flex items-center justify-center font-black text-xs text-black shrink-0">
                      {entry.traderName.slice(0, 2).toUpperCase()}
                    </div>
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <span className="font-extrabold text-theme-primary">
                          {entry.traderName}
                        </span>
                        <ShieldCheck className="w-3.5 h-3.5 text-profit shrink-0" />
                        {entry.isCurrentUser && (
                          <Badge variant="profit" size="xs">
                            YOU
                          </Badge>
                        )}
                        {entry.isFeatured && (
                          <Badge variant="warning" size="xs">
                            Featured
                          </Badge>
                        )}
                      </div>
                      <span className="text-[11px] text-theme-muted block truncate max-w-[240px]">
                        {entry.strategyTitle}
                      </span>
                    </div>
                  </div>
                </td>
                <td
                  className={`py-3.5 px-4 text-right font-mono-nums font-extrabold whitespace-nowrap ${
                    entry.roiPercent >= 0 ? 'text-profit' : 'text-loss'
                  } ${metric === 'ROI' ? 'text-sm' : ''}`}
                >
                  {formatSignedPercent(entry.roiPercent)}
                </td>
                <td
                  className={`py-3.5 px-4 text-right font-mono-nums font-extrabold whitespace-nowrap ${
                    entry.netProfitUsd >= 0 ? 'text-profit' : 'text-loss'
                  } ${metric === 'PROFIT' ? 'text-sm' : ''}`}
                >
                  {formatSignedUsd(entry.netProfitUsd)}
                </td>
                <td className="py-3.5 px-4 text-right font-mono-nums whitespace-nowrap">
                  <span className="font-bold text-theme-primary">{entry.winRatePercent}%</span>
                  <span className="text-[11px] text-theme-muted block">
                    {entry.totalTrades} trades
                  </span>
                </td>
                <td className="py-3.5 px-4 text-right font-mono-nums font-bold text-loss whitespace-nowrap">
                  {entry.maxDrawdownPercent}%
                </td>
                <td className="py-3.5 px-4 text-right font-mono-nums font-bold text-theme-primary whitespace-nowrap">
                  {entry.activeCopiers}
                </td>
                <td className="py-3.5 px-4 text-right whitespace-nowrap">
                  <div className="inline-flex items-center gap-1.5">
                    <Link
                      href={`/dashboard/traders/${entry.strategyId}`}
                      className="px-2.5 py-1.5 rounded-lg surface-elevated text-[11px] font-bold text-theme-primary hover:text-profit border border-theme-subtle inline-flex items-center gap-1 transition-colors"
                    >
                      <span>View</span>
                      <ExternalLink className="w-3 h-3" />
                    </Link>
                    {canCopyStrategies && (
                      <Button
                        size="xs"
                        onClick={() => onCopyStrategy(entry.strategyId)}
                        leftIcon={<Zap className="w-3 h-3" />}
                      >
                        Copy
                      </Button>
                    )}
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </Card>
  );
}
