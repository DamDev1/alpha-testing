import React from 'react';
import Link from 'next/link';
import { Badge, Button, Card } from '@/components/ui';
import { LeaderboardMetric, TraderLeaderboardEntry } from '@/types';
import { ExternalLink, ShieldCheck, Trophy, Zap } from 'lucide-react';
import { RankBadge } from './RankBadge';
import {
  RankedItem,
  formatSignedPercent,
  formatSignedUsd,
  getRankVisual,
} from './leaderboardUtils';

interface MasterTradersTabProps {
  rankedTraders: RankedItem<TraderLeaderboardEntry>[];
  filteredTraders: RankedItem<TraderLeaderboardEntry>[];
  normalizedQuery: string;
  metric: LeaderboardMetric;
  canCopyStrategies: boolean;
  onCopyStrategy: (strategyId: string) => void;
}

export function MasterTradersTab({
  rankedTraders,
  filteredTraders,
  normalizedQuery,
  metric,
  canCopyStrategies,
  onCopyStrategy,
}: MasterTradersTabProps) {
  return (
    <>
      {!normalizedQuery && rankedTraders.length > 0 && (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {rankedTraders.slice(0, 3).map(({ rank, entry }) => {
            const visual = getRankVisual(rank);
            const primaryMetricValue =
              metric === 'ROI'
                ? formatSignedPercent(entry.roiPercent)
                : formatSignedUsd(entry.netProfitUsd);
            const isPrimaryPositive =
              metric === 'ROI' ? entry.roiPercent >= 0 : entry.netProfitUsd >= 0;

            return (
              <Card
                key={entry.strategyId}
                padding="md"
                className={`flex flex-col justify-between gap-4 border ${visual.cardBorderClass}`}
              >
                <div className="space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <RankBadge rank={rank} />
                    <div className="flex items-center gap-1.5">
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
                  </div>

                  <div className="flex items-center gap-3 min-w-0">
                    <div className="w-11 h-11 rounded-xl bg-gradient-to-br from-[#00f576] to-[#00e5ff] flex items-center justify-center font-black text-sm text-black shrink-0">
                      {entry.traderName.slice(0, 2).toUpperCase()}
                    </div>
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5">
                        <h3 className="font-extrabold text-sm text-theme-primary truncate">
                          {entry.traderName}
                        </h3>
                        <ShieldCheck className="w-3.5 h-3.5 text-profit shrink-0" />
                      </div>
                      <p className="text-xs text-theme-muted truncate">{entry.strategyTitle}</p>
                    </div>
                  </div>

                  <div className="surface-elevated rounded-xl p-3 border border-theme-subtle flex items-center justify-between font-mono-nums">
                    <div>
                      <span className="text-[10px] uppercase font-bold text-theme-muted block">
                        {metric === 'ROI' ? 'Net ROI %' : 'Net Profit'}
                      </span>
                      <span
                        className={`text-lg font-black ${
                          isPrimaryPositive ? 'text-profit' : 'text-loss'
                        }`}
                      >
                        {primaryMetricValue}
                      </span>
                    </div>
                    <div className="text-right">
                      <span className="text-[10px] uppercase font-bold text-theme-muted block">
                        {metric === 'ROI' ? 'Net Profit' : 'Net ROI %'}
                      </span>
                      <span className="text-xs font-extrabold text-theme-primary">
                        {metric === 'ROI'
                          ? formatSignedUsd(entry.netProfitUsd)
                          : formatSignedPercent(entry.roiPercent)}
                      </span>
                    </div>
                  </div>

                  <div className="grid grid-cols-3 gap-2 text-center font-mono-nums text-xs">
                    <div className="surface-elevated py-1.5 px-2 rounded-lg">
                      <span className="text-[9px] uppercase font-bold text-theme-muted block">
                        Win Rate
                      </span>
                      <span className="font-bold text-theme-primary">{entry.winRatePercent}%</span>
                    </div>
                    <div className="surface-elevated py-1.5 px-2 rounded-lg">
                      <span className="text-[9px] uppercase font-bold text-theme-muted block">
                        Max DD
                      </span>
                      <span className="font-bold text-loss">{entry.maxDrawdownPercent}%</span>
                    </div>
                    <div className="surface-elevated py-1.5 px-2 rounded-lg">
                      <span className="text-[9px] uppercase font-bold text-theme-muted block">
                        Copiers
                      </span>
                      <span className="font-bold text-theme-primary">{entry.activeCopiers}</span>
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-2 pt-1">
                  <Link
                    href={`/dashboard/traders/${entry.strategyId}`}
                    className="flex-1 text-center px-3 py-2 rounded-xl surface-elevated text-xs font-bold text-theme-primary hover:text-profit border border-theme-subtle transition-colors"
                  >
                    View Stats
                  </Link>
                  {canCopyStrategies && (
                    <Button
                      size="sm"
                      onClick={() => onCopyStrategy(entry.strategyId)}
                      leftIcon={<Zap className="w-3.5 h-3.5" />}
                    >
                      Copy
                    </Button>
                  )}
                </div>
              </Card>
            );
          })}
        </div>
      )}

      {filteredTraders.length > 0 ? (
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

          <div className="hidden md:block overflow-x-auto">
            <table className="w-full text-left border-collapse">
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

          <div className="md:hidden divide-y divide-[var(--border-subtle)]">
            {filteredTraders.map(({ rank, entry }) => (
              <div
                key={entry.strategyId}
                className={`p-4 space-y-3 ${entry.isCurrentUser ? 'bg-[var(--profit-tint)]' : ''}`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <RankBadge rank={rank} />
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <span className="font-extrabold text-sm text-theme-primary truncate">
                          {entry.traderName}
                        </span>
                        {entry.isCurrentUser && (
                          <Badge variant="profit" size="xs">
                            YOU
                          </Badge>
                        )}
                      </div>
                      <span className="text-xs text-theme-muted block truncate">
                        {entry.strategyTitle}
                      </span>
                    </div>
                  </div>
                  <div className="text-right font-mono-nums shrink-0">
                    <span
                      className={`text-sm font-black block ${
                        (metric === 'ROI' ? entry.roiPercent : entry.netProfitUsd) >= 0
                          ? 'text-profit'
                          : 'text-loss'
                      }`}
                    >
                      {metric === 'ROI'
                        ? formatSignedPercent(entry.roiPercent)
                        : formatSignedUsd(entry.netProfitUsd)}
                    </span>
                    <span className="text-[11px] text-theme-muted">
                      {metric === 'ROI'
                        ? formatSignedUsd(entry.netProfitUsd)
                        : formatSignedPercent(entry.roiPercent)}
                    </span>
                  </div>
                </div>

                <div className="flex items-center justify-between gap-2 text-[11px] font-mono-nums text-theme-muted">
                  <span>Win: {entry.winRatePercent}%</span>
                  <span>DD: {entry.maxDrawdownPercent}%</span>
                  <span>{entry.activeCopiers} copiers</span>
                </div>

                <div className="flex items-center gap-2">
                  <Link
                    href={`/dashboard/traders/${entry.strategyId}`}
                    className="flex-1 text-center px-3 py-1.5 rounded-lg surface-elevated text-xs font-bold text-theme-primary border border-theme-subtle"
                  >
                    View Analytics
                  </Link>
                  {canCopyStrategies && (
                    <Button
                      size="xs"
                      onClick={() => onCopyStrategy(entry.strategyId)}
                      leftIcon={<Zap className="w-3 h-3" />}
                    >
                      Copy Strategy
                    </Button>
                  )}
                </div>
              </div>
            ))}
          </div>
        </Card>
      ) : (
        <Card className="text-center py-16 space-y-2">
          <Trophy className="w-10 h-10 text-theme-muted mx-auto mb-2" />
          <p className="text-sm font-bold text-theme-primary">No Master Traders ranked yet</p>
          <p className="text-xs text-theme-muted">
            {normalizedQuery
              ? 'No strategies match your search filter.'
              : 'Verified Master Traders will appear here as soon as their track records go live.'}
          </p>
        </Card>
      )}
    </>
  );
}
