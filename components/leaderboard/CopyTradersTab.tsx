import React from 'react';
import Link from 'next/link';
import { Badge, Button, Card } from '@/components/ui';
import { CopierLeaderboardEntry, LeaderboardMetric, TraderStrategy } from '@/types';
import { ExternalLink, EyeOff, Sparkles, UserCheck, Zap } from 'lucide-react';
import { RankBadge } from './RankBadge';
import { RankedItem, formatSignedPercent, formatSignedUsd } from './leaderboardUtils';

interface CopyTradersTabProps {
  filteredCopiers: RankedItem<CopierLeaderboardEntry>[];
  normalizedQuery: string;
  metric: LeaderboardMetric;
  currentUserId?: string;
  canCopyStrategies: boolean;
  strategyById: Map<string, TraderStrategy>;
  onCopyStrategy: (strategyId: string) => void;
}

export function CopyTradersTab({
  filteredCopiers,
  normalizedQuery,
  metric,
  currentUserId,
  canCopyStrategies,
  strategyById,
  onCopyStrategy,
}: CopyTradersTabProps) {
  if (filteredCopiers.length === 0) {
    return (
      <Card className="text-center py-16 space-y-2">
        <Sparkles className="w-10 h-10 text-theme-muted mx-auto mb-2" />
        <p className="text-sm font-bold text-theme-primary">No Copy Traders ranked yet</p>
        <p className="text-xs text-theme-muted">
          {normalizedQuery
            ? 'No anonymized handles or strategies match your search.'
            : 'Active Copy Traders with connected accounts or copied trades will appear here.'}
        </p>
      </Card>
    );
  }

  return (
    <Card padding="none" className="overflow-hidden">
      <div className="px-4 sm:px-6 py-4 border-b border-theme-subtle flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <h2 className="text-sm sm:text-base font-extrabold text-theme-primary">
            Copy Trader Rankings
          </h2>
          <Badge variant="cyan" size="xs">
            {filteredCopiers.length}
          </Badge>
        </div>
        <span className="text-[11px] font-semibold text-theme-muted">
          Sorted by {metric === 'ROI' ? 'ROI %' : 'Copied Profit ($)'}
        </span>
      </div>

      <div className="overflow-x-auto">
        <table className="w-full min-w-[760px] text-left border-collapse">
          <thead>
            <tr className="border-b border-theme-subtle text-[10px] uppercase tracking-wider font-bold text-theme-muted bg-[var(--bg-elevated)]/60">
              <th className="py-3 px-4">Rank</th>
              <th className="py-3 px-4">Copy Trader (Masked)</th>
              <th className="py-3 px-4 text-right">ROI % {metric === 'ROI' ? '▼' : ''}</th>
              <th className="py-3 px-4 text-right">
                Copied Profit {metric === 'PROFIT' ? '▼' : ''}
              </th>
              <th className="py-3 px-4 text-right">Win Rate / Trades</th>
              <th className="py-3 px-4">Top Earning Strategy</th>
              <th className="py-3 px-4 text-right">Action</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[var(--border-subtle)] text-xs">
            {filteredCopiers.map(({ rank, entry }) => {
              const isMySubscriber = Boolean(
                currentUserId &&
                  entry.topStrategy?.traderUserId &&
                  entry.topStrategy.traderUserId === currentUserId
              );
              const topStrategyVerified = entry.topStrategy
                ? strategyById.get(entry.topStrategy.strategyId)?.verifiedStatus === 'VERIFIED'
                : false;

              return (
                <tr
                  key={entry.copierUserId}
                  className={`transition-colors hover:bg-[var(--bg-elevated)]/60 ${
                    entry.isCurrentUser ? 'bg-[var(--cyan-tint)]' : ''
                  }`}
                >
                  <td className="py-3.5 px-4 whitespace-nowrap">
                    <RankBadge rank={rank} />
                  </td>
                  <td className="py-3.5 px-4">
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-sky-400 to-indigo-500 flex items-center justify-center text-white shrink-0">
                        <EyeOff className="w-4 h-4" />
                      </div>
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <span className="font-extrabold font-mono-nums text-theme-primary">
                            {entry.maskedName}
                          </span>
                          {entry.isCurrentUser && (
                            <Badge variant="cyan" size="xs">
                              YOU
                            </Badge>
                          )}
                          {isMySubscriber && (
                            <Badge
                              variant="profit"
                              size="xs"
                              icon={<UserCheck className="w-3 h-3" />}
                            >
                              Your Copier
                            </Badge>
                          )}
                        </div>
                        <span className="text-[11px] text-theme-muted block">
                          Following {entry.activeStrategiesCount}{' '}
                          {entry.activeStrategiesCount === 1 ? 'strategy' : 'strategies'}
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
                      {entry.totalCopiedTrades} trades
                    </span>
                  </td>
                  <td className="py-3.5 px-4">
                    {entry.topStrategy ? (
                      <Link
                        href={`/dashboard/traders/${entry.topStrategy.strategyId}`}
                        className="inline-flex flex-col rounded-lg px-2.5 py-1.5 bg-[var(--bg-elevated)] border border-theme-subtle hover:border-[var(--profit)] transition-colors max-w-[230px]"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-[11px] font-extrabold text-theme-primary truncate">
                            {entry.topStrategy.strategyTitle}
                          </span>
                          <span
                            className={`text-[10px] font-mono-nums font-black shrink-0 ${
                              entry.topStrategy.profitUsd >= 0 ? 'text-profit' : 'text-loss'
                            }`}
                          >
                            {formatSignedUsd(entry.topStrategy.profitUsd)}
                          </span>
                        </div>
                        <span className="text-[10px] text-theme-muted truncate">
                          Master: {entry.topStrategy.traderName}
                        </span>
                      </Link>
                    ) : (
                      <span className="text-[11px] text-theme-muted">—</span>
                    )}
                  </td>
                  <td className="py-3.5 px-4 text-right whitespace-nowrap">
                    {entry.topStrategy ? (
                      <div className="inline-flex items-center gap-1.5">
                        <Link
                          href={`/dashboard/traders/${entry.topStrategy.strategyId}`}
                          className="px-2.5 py-1.5 rounded-lg surface-elevated text-[11px] font-bold text-theme-primary hover:text-profit border border-theme-subtle inline-flex items-center gap-1 transition-colors"
                        >
                          <span>Strategy</span>
                          <ExternalLink className="w-3 h-3" />
                        </Link>
                        {canCopyStrategies && topStrategyVerified && (
                          <Button
                            size="xs"
                            onClick={() => onCopyStrategy(entry.topStrategy!.strategyId)}
                            leftIcon={<Zap className="w-3 h-3" />}
                          >
                            Copy
                          </Button>
                        )}
                      </div>
                    ) : (
                      <span className="text-[11px] text-theme-muted">—</span>
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </Card>
  );
}
