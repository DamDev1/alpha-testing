import React from 'react';
import Link from 'next/link';
import { Badge, Button, Card } from '@/components/ui';
import { CopierLeaderboardEntry, LeaderboardMetric, TraderStrategy } from '@/types';
import { ExternalLink, EyeOff, Flame, Sparkles, UserCheck, Zap } from 'lucide-react';
import { RankBadge } from './RankBadge';
import {
  RankedItem,
  formatSignedPercent,
  formatSignedUsd,
  getRankVisual,
} from './leaderboardUtils';

interface CopyTradersTabProps {
  rankedCopiers: RankedItem<CopierLeaderboardEntry>[];
  filteredCopiers: RankedItem<CopierLeaderboardEntry>[];
  normalizedQuery: string;
  metric: LeaderboardMetric;
  currentUserId?: string;
  canCopyStrategies: boolean;
  strategyById: Map<string, TraderStrategy>;
  onCopyStrategy: (strategyId: string) => void;
}

export function CopyTradersTab({
  rankedCopiers,
  filteredCopiers,
  normalizedQuery,
  metric,
  currentUserId,
  canCopyStrategies,
  strategyById,
  onCopyStrategy,
}: CopyTradersTabProps) {
  return (
    <>
      {!normalizedQuery && rankedCopiers.length > 0 && (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {rankedCopiers.slice(0, 3).map(({ rank, entry }) => {
            const visual = getRankVisual(rank);
            const primaryMetricValue =
              metric === 'ROI'
                ? formatSignedPercent(entry.roiPercent)
                : formatSignedUsd(entry.netProfitUsd);
            const isPrimaryPositive =
              metric === 'ROI' ? entry.roiPercent >= 0 : entry.netProfitUsd >= 0;
            const isMySubscriber = Boolean(
              currentUserId &&
                entry.topStrategy?.traderUserId &&
                entry.topStrategy.traderUserId === currentUserId
            );

            return (
              <Card
                key={entry.copierUserId}
                padding="md"
                className={`flex flex-col justify-between gap-4 border ${visual.cardBorderClass}`}
              >
                <div className="space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <RankBadge rank={rank} />
                    <div className="flex items-center gap-1.5">
                      {entry.isCurrentUser && (
                        <Badge variant="cyan" size="xs">
                          YOU
                        </Badge>
                      )}
                      {isMySubscriber && (
                        <Badge variant="profit" size="xs">
                          Your Copier
                        </Badge>
                      )}
                    </div>
                  </div>

                  <div className="flex items-center gap-3 min-w-0">
                    <div className="w-11 h-11 rounded-xl bg-gradient-to-br from-sky-400 to-indigo-500 flex items-center justify-center font-black text-xs text-white shrink-0">
                      <EyeOff className="w-5 h-5" />
                    </div>
                    <div className="min-w-0">
                      <h3 className="font-extrabold text-sm text-theme-primary font-mono-nums truncate">
                        {entry.maskedName}
                      </h3>
                      <p className="text-[11px] text-theme-muted truncate">
                        Following {entry.activeStrategiesCount}{' '}
                        {entry.activeStrategiesCount === 1 ? 'strategy' : 'strategies'}
                      </p>
                    </div>
                  </div>

                  <div className="surface-elevated rounded-xl p-3 border border-theme-subtle flex items-center justify-between font-mono-nums">
                    <div>
                      <span className="text-[10px] uppercase font-bold text-theme-muted block">
                        {metric === 'ROI' ? 'Copier ROI %' : 'Copied Profit'}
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
                        {metric === 'ROI' ? 'Copied Profit' : 'Copier ROI %'}
                      </span>
                      <span className="text-xs font-extrabold text-theme-primary">
                        {metric === 'ROI'
                          ? formatSignedUsd(entry.netProfitUsd)
                          : formatSignedPercent(entry.roiPercent)}
                      </span>
                    </div>
                  </div>

                  {entry.topStrategy ? (
                    <Link
                      href={`/dashboard/traders/${entry.topStrategy.strategyId}`}
                      className="block rounded-xl border border-theme-subtle bg-[var(--bg-elevated)]/70 hover:border-[var(--profit)] px-3 py-2 transition-colors"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-[10px] uppercase font-bold text-theme-muted flex items-center gap-1">
                          <Flame className="w-3 h-3 text-amber-500" />
                          Top Strategy
                        </span>
                        <span
                          className={`text-[11px] font-black font-mono-nums ${
                            entry.topStrategy.profitUsd >= 0 ? 'text-profit' : 'text-loss'
                          }`}
                        >
                          {formatSignedUsd(entry.topStrategy.profitUsd)}
                        </span>
                      </div>
                      <p className="text-xs font-extrabold text-theme-primary truncate mt-0.5">
                        {entry.topStrategy.strategyTitle}
                      </p>
                      <p className="text-[11px] text-theme-muted truncate">
                        by {entry.topStrategy.traderName}
                      </p>
                    </Link>
                  ) : (
                    <div className="rounded-xl border border-theme-subtle bg-[var(--bg-elevated)]/40 px-3 py-2 text-[11px] text-theme-muted">
                      No strategy attribution in this timeframe yet
                    </div>
                  )}
                </div>

                <div className="flex items-center justify-between gap-2 text-[11px] font-mono-nums text-theme-muted pt-1 border-t border-theme-subtle">
                  <span>Win Rate: {entry.winRatePercent}%</span>
                  <span>{entry.totalCopiedTrades} copied trades</span>
                </div>
              </Card>
            );
          })}
        </div>
      )}

      {filteredCopiers.length > 0 ? (
        <Card padding="none" className="overflow-hidden">
          <div className="px-4 sm:px-6 py-4 border-b border-theme-subtle flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <h2 className="text-sm sm:text-base font-extrabold text-theme-primary">
                Anonymized Copy Trader Rankings
              </h2>
              <Badge variant="cyan" size="xs">
                {filteredCopiers.length}
              </Badge>
            </div>
            <span className="text-[11px] font-semibold text-theme-muted">
              Sorted by {metric === 'ROI' ? 'ROI %' : 'Copied Profit ($)'}
            </span>
          </div>

          <div className="hidden md:block overflow-x-auto">
            <table className="w-full text-left border-collapse">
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

          <div className="md:hidden divide-y divide-[var(--border-subtle)]">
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
                <div
                  key={entry.copierUserId}
                  className={`p-4 space-y-3 ${entry.isCurrentUser ? 'bg-[var(--cyan-tint)]' : ''}`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <RankBadge rank={rank} />
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <span className="font-extrabold font-mono-nums text-sm text-theme-primary truncate">
                            {entry.maskedName}
                          </span>
                          {entry.isCurrentUser && (
                            <Badge variant="cyan" size="xs">
                              YOU
                            </Badge>
                          )}
                          {isMySubscriber && (
                            <Badge variant="profit" size="xs">
                              Your Copier
                            </Badge>
                          )}
                        </div>
                        <span className="text-[11px] text-theme-muted">
                          Win Rate: {entry.winRatePercent}% • {entry.totalCopiedTrades} trades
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

                  {entry.topStrategy && (
                    <div className="rounded-xl border border-theme-subtle bg-[var(--bg-elevated)]/70 p-2.5 flex items-center justify-between gap-2">
                      <div className="min-w-0">
                        <span className="text-[10px] uppercase font-bold text-theme-muted block">
                          Top Strategy • {entry.topStrategy.traderName}
                        </span>
                        <Link
                          href={`/dashboard/traders/${entry.topStrategy.strategyId}`}
                          className="text-xs font-extrabold text-theme-primary hover:text-profit truncate block"
                        >
                          {entry.topStrategy.strategyTitle}
                        </Link>
                      </div>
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
                  )}
                </div>
              );
            })}
          </div>
        </Card>
      ) : (
        <Card className="text-center py-16 space-y-2">
          <Sparkles className="w-10 h-10 text-theme-muted mx-auto mb-2" />
          <p className="text-sm font-bold text-theme-primary">No Copy Traders ranked yet</p>
          <p className="text-xs text-theme-muted">
            {normalizedQuery
              ? 'No anonymized handles or strategies match your search.'
              : 'Active Copy Traders with connected accounts or copied trades will appear here.'}
          </p>
        </Card>
      )}
    </>
  );
}
