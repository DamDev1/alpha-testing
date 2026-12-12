'use client';

import React from 'react';
import Link from 'next/link';
import { motion } from 'framer-motion';
import { BadgeCheck, ChevronRight } from 'lucide-react';
import {
  CopierLeaderboardEntry,
  LeaderboardMetric,
  TraderLeaderboardEntry,
} from '@/types';

export type UnifiedLeaderboardItem =
  | {
      kind: 'LEADER';
      id: string;
      rank: number;
      netProfitUsd: number;
      roiPercent: number;
      isCurrentUser: boolean;
      entry: TraderLeaderboardEntry;
    }
  | {
      kind: 'COPIER';
      id: string;
      rank: number;
      netProfitUsd: number;
      roiPercent: number;
      isCurrentUser: boolean;
      entry: CopierLeaderboardEntry;
    };

interface LeaderboardRowCardProps {
  item: UnifiedLeaderboardItem;
  metric: LeaderboardMetric;
  canCopyStrategies: boolean;
  isCopyingStrategy: boolean;
  onCopyStrategy: (strategyId: string) => void;
  index: number;
}

function formatLeaderboardMoney(value: number): string {
  const abs = Math.abs(value);
  const formatted =
    abs >= 1000
      ? abs.toLocaleString('en-US', {
          minimumFractionDigits: abs % 1 === 0 ? 0 : 2,
          maximumFractionDigits: 2,
        })
      : abs.toLocaleString('en-US', {
          minimumFractionDigits: 2,
          maximumFractionDigits: 2,
        });
  return value < 0 ? `-$${formatted}` : `+$${formatted}`;
}

function formatSignedPercent(value: number): string {
  const abs = Math.abs(value).toFixed(1);
  return value < 0 ? `-${abs}%` : `+${abs}%`;
}

export default function LeaderboardRowCard({
  item,
  metric,
  canCopyStrategies,
  isCopyingStrategy,
  onCopyStrategy,
  index,
}: LeaderboardRowCardProps) {
  const isFirst = item.rank === 1;
  const isTopThree = item.rank <= 3;
  const isProfitPositive = item.netProfitUsd >= 0;
  const isRoiPositive = item.roiPercent >= 0;

  const rankBadgeClass = isFirst
    ? 'bg-[#F7C948] text-[#111614]'
    : isTopThree
      ? 'bg-[#E9E3D5] text-[#111614]'
      : 'bg-[#F4F0E5] text-[#5F6862]';

  const cardBorderClass = isFirst
    ? 'border-[1.5px] border-[#0B5B37] shadow-sm'
    : item.isCurrentUser
      ? 'border-[1.5px] border-[#E8C547] bg-[#FFFDF5]'
      : 'border border-[#E7E1D3]';

  const primaryMetricPositive = metric === 'PROFIT' ? isProfitPositive : isRoiPositive;
  const primaryMetricLabel =
    metric === 'PROFIT'
      ? formatLeaderboardMoney(item.netProfitUsd)
      : formatSignedPercent(item.roiPercent);

  const secondaryMetricLabel =
    metric === 'PROFIT'
      ? `${formatSignedPercent(item.roiPercent)} return`
      : formatLeaderboardMoney(item.netProfitUsd);

  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{
        duration: 0.28,
        delay: Math.min(index * 0.03, 0.24),
        ease: [0.22, 1, 0.36, 1],
      }}
      className={`group flex items-center justify-between gap-3 rounded-2xl bg-white px-4 py-3.5 sm:px-5 sm:py-4 transition-all hover:border-[#0B5B37]/45 ${cardBorderClass}`}
    >
      {/* Left: Rank circle + Name & role meta */}
      <div className="flex min-w-0 flex-1 items-center gap-3.5">
        <span
          aria-label={`Rank ${item.rank}`}
          className={`flex size-9 shrink-0 items-center justify-center rounded-full text-sm font-extrabold font-mono-nums sm:size-10 ${rankBadgeClass}`}
        >
          {item.rank}
        </span>

        <div className="min-w-0 flex-1">
          {item.kind === 'LEADER' ? (
            <>
              <div className="flex items-center gap-1.5">
                <Link
                  href={`/dashboard/traders/${item.entry.strategyId}`}
                  className="truncate text-sm font-extrabold text-[#111614] transition-colors hover:text-[#0B5B37] sm:text-[15px]"
                >
                  {item.entry.traderName}
                </Link>
                {item.entry.isVerified && (
                  <BadgeCheck
                    aria-label="Verified leader"
                    className="size-4 shrink-0 fill-[#0B5B37] text-white"
                  />
                )}
                {item.isCurrentUser && (
                  <span className="shrink-0 rounded-full bg-[#FBF1CC] px-2 py-0.5 text-[10px] font-extrabold text-[#5E521C]">
                    You
                  </span>
                )}
              </div>
              <p className="mt-0.5 truncate text-xs text-[#6B726D]">
                <span className="font-bold text-[#0B5B37]">Leader</span>
                <span aria-hidden="true"> · </span>
                <span className="font-mono-nums">
                  {item.entry.activeCopiers}{' '}
                  {item.entry.activeCopiers === 1 ? 'copier' : 'copiers'}
                </span>
              </p>
            </>
          ) : (
            <>
              <div className="flex items-center gap-1.5">
                <span className="truncate text-sm font-extrabold text-[#111614] sm:text-[15px]">
                  {item.entry.maskedName}
                </span>
                {item.isCurrentUser && (
                  <span className="shrink-0 rounded-full bg-[#FBF1CC] px-2 py-0.5 text-[10px] font-extrabold text-[#5E521C]">
                    You
                  </span>
                )}
              </div>
              <p className="mt-0.5 truncate text-xs text-[#6B726D]">
                <span className="font-bold text-[#9A6B16]">Copier</span>
                <span aria-hidden="true"> · </span>
                {item.entry.topStrategy ? (
                  <span>
                    copies{' '}
                    <Link
                      href={`/dashboard/traders/${item.entry.topStrategy.strategyId}`}
                      className="font-semibold text-[#111614] underline-offset-2 hover:text-[#0B5B37] hover:underline"
                    >
                      {item.entry.topStrategy.traderName}
                    </Link>
                  </span>
                ) : (
                  <span>
                    {item.entry.activeStrategiesCount > 0
                      ? `${item.entry.activeStrategiesCount} active`
                      : 'active copier'}
                  </span>
                )}
              </p>
            </>
          )}
        </div>
      </div>

      {/* Desktop Middle Stats */}
      <div className="hidden items-center gap-6 md:flex">
        {item.kind === 'LEADER' ? (
          <>
            <div className="w-16 text-right">
              <span className="block text-[10.5px] font-medium text-[#6B726D]">Win rate</span>
              <span className="font-mono-nums text-xs font-extrabold text-[#111614]">
                {item.entry.winRatePercent.toFixed(0)}%
              </span>
            </div>
            <div className="w-20 text-right">
              <span className="block text-[10.5px] font-medium text-[#6B726D]">Drawdown</span>
              <span className="font-mono-nums text-xs font-extrabold text-[#111614]">
                {item.entry.maxDrawdownPercent.toFixed(1)}%
              </span>
            </div>
          </>
        ) : (
          <>
            <div className="w-16 text-right">
              <span className="block text-[10.5px] font-medium text-[#6B726D]">Win rate</span>
              <span className="font-mono-nums text-xs font-extrabold text-[#111614]">
                {item.entry.winRatePercent.toFixed(0)}%
              </span>
            </div>
            <div className="w-20 text-right">
              <span className="block text-[10.5px] font-medium text-[#6B726D]">Trades</span>
              <span className="font-mono-nums text-xs font-extrabold text-[#111614]">
                {item.entry.totalCopiedTrades}
              </span>
            </div>
          </>
        )}
      </div>

      {/* Right: Earnings / Return + Optional Action */}
      <div className="flex shrink-0 items-center gap-2.5 sm:gap-3.5">
        <div className="text-right">
          <span
            className={`block font-mono-nums text-base font-extrabold tracking-tight sm:text-lg ${
              primaryMetricPositive ? 'text-[#0B5B37]' : 'text-[#C93B2B]'
            }`}
          >
            {primaryMetricLabel}
          </span>
          <span className="hidden font-mono-nums text-[11px] font-medium text-[#6B726D] sm:block">
            {secondaryMetricLabel}
          </span>
        </div>

        {item.kind === 'LEADER' && (
          <div className="hidden items-center gap-1.5 sm:flex">
            {canCopyStrategies ? (
              isCopyingStrategy ? (
                <Link
                  href={`/dashboard/traders/${item.entry.strategyId}`}
                  className="inline-flex h-8 items-center rounded-full bg-[#E8F5EE] px-3.5 text-xs font-bold text-[#0B5B37] transition-colors hover:bg-[#D8EDE1]"
                >
                  Copying
                </Link>
              ) : (
                <motion.button
                  type="button"
                  whileTap={{ scale: 0.96 }}
                  onClick={() => onCopyStrategy(item.entry.strategyId)}
                  className="inline-flex h-8 items-center rounded-full bg-[#0B5B37] px-4 text-xs font-bold text-white transition-colors hover:bg-[#09472B] cursor-pointer"
                >
                  Copy
                </motion.button>
              )
            ) : (
              <Link
                href={`/dashboard/traders/${item.entry.strategyId}`}
                aria-label={`View ${item.entry.traderName} profile`}
                className="inline-flex h-8 items-center gap-1 rounded-full border border-[#E2DDD0] bg-[#FAF7F0] px-3 text-xs font-bold text-[#111614] transition-colors hover:border-[#0B5B37]/40 hover:text-[#0B5B37]"
              >
                <span>View</span>
                <ChevronRight className="size-3.5" />
              </Link>
            )}
          </div>
        )}
      </div>
    </motion.div>
  );
}
