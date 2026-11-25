import React from 'react';
import Link from 'next/link';
import { Badge, Card } from '@/components/ui';
import {
  CopierLeaderboardEntry,
  LeaderboardPeriod,
  LeaderboardSummary,
  LeaderboardTab,
  TraderLeaderboardEntry,
  UserRole,
} from '@/types';
import { RefreshCw, ShieldCheck, TrendingUp, Trophy, Users } from 'lucide-react';
import { RankBadge } from './RankBadge';
import {
  PERIOD_OPTIONS,
  RankedItem,
  formatSignedPercent,
  formatSignedUsd,
} from './leaderboardUtils';

interface LeaderboardTopBarProps {
  role?: UserRole;
  isRefreshing: boolean;
  isLoading: boolean;
  onRefresh: () => void;
}

export function LeaderboardTopBar({
  role,
  isRefreshing,
  isLoading,
  onRefresh,
}: LeaderboardTopBarProps) {
  return (
    <header className="border-b border-theme-subtle bg-[var(--bg-surface)]/80 backdrop-blur-md px-4 sm:px-8 py-3 flex flex-wrap items-center justify-between gap-2 sticky top-14 lg:top-0 z-20">
      <div className="flex min-w-0 items-center gap-2">
        <Link
          href={role === 'ADMIN' ? '/admin' : '/dashboard'}
          className="text-xs text-theme-muted hover:text-theme-primary transition-colors font-semibold shrink-0"
        >
          Dashboard
        </Link>
        <span className="text-theme-muted text-xs shrink-0">/</span>
        <span className="text-xs font-bold text-theme-primary truncate">Leaderboard</span>
      </div>

      <div className="flex shrink-0 items-center gap-2">
        <button
          type="button"
          onClick={onRefresh}
          disabled={isRefreshing || isLoading}
          className="px-3 py-1.5 rounded-xl surface-elevated text-xs font-bold text-theme-primary hover:text-profit border border-theme-subtle flex items-center gap-1.5 transition-colors cursor-pointer disabled:opacity-50"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${isRefreshing ? 'animate-spin' : ''}`} />
          <span className="hidden sm:inline">Refresh</span>
        </button>

        {role === 'TRADER' ? (
          <Link
            href="/my-strategy"
            className="px-3 py-1.5 rounded-xl surface-elevated text-xs font-bold text-theme-primary hover:text-profit border border-theme-subtle flex items-center gap-1.5 transition-colors whitespace-nowrap"
          >
            <TrendingUp className="w-3.5 h-3.5 text-profit shrink-0" />
            <span>My Strategy</span>
          </Link>
        ) : role === 'ADMIN' ? (
          <Link
            href="/admin"
            className="px-3 py-1.5 rounded-xl surface-elevated text-xs font-bold text-theme-primary hover:text-profit border border-theme-subtle flex items-center gap-1.5 transition-colors whitespace-nowrap"
          >
            <ShieldCheck className="w-3.5 h-3.5 text-profit shrink-0" />
            <span>Admin Console</span>
          </Link>
        ) : (
          <Link
            href="/browse-traders"
            className="px-3 py-1.5 rounded-xl surface-elevated text-xs font-bold text-theme-primary hover:text-profit border border-theme-subtle flex items-center gap-1.5 transition-colors whitespace-nowrap"
          >
            <Users className="w-3.5 h-3.5 text-profit shrink-0" />
            <span>Marketplace</span>
          </Link>
        )}
      </div>
    </header>
  );
}

interface LeaderboardHeaderProps {
  period: LeaderboardPeriod;
  activeTab: LeaderboardTab;
  isLoading: boolean;
  summary?: LeaderboardSummary;
  currentUserRankedTrader: RankedItem<TraderLeaderboardEntry> | null;
  currentUserRankedCopier: RankedItem<CopierLeaderboardEntry> | null;
}

export function LeaderboardHeader({
  period,
  activeTab,
  isLoading,
  summary,
  currentUserRankedTrader,
  currentUserRankedCopier,
}: LeaderboardHeaderProps) {
  const currentPeriodLabel =
    PERIOD_OPTIONS.find((p) => p.value === period)?.label ?? 'All-Time';

  return (
    <>
      <Card className="flex flex-col lg:flex-row lg:items-center justify-between gap-5">
        <div className="space-y-1.5 min-w-0">
          <div className="flex items-start sm:items-center gap-3">
            <div className="w-11 h-11 shrink-0 rounded-xl bg-amber-500/15 text-amber-600 dark:text-amber-300 border border-amber-500/30 flex items-center justify-center">
              <Trophy className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <h1 className="text-xl sm:text-2xl font-black tracking-tight text-theme-primary">
                  AlphaSync Performance Leaderboard
                </h1>
                <Badge variant="profit" size="xs">
                  {currentPeriodLabel}
                </Badge>
              </div>
              <p className="text-xs text-theme-muted mt-0.5 leading-relaxed">
                Compare verified Master Traders and privacy-protected Copy Traders by ROI % or Net Profit ($).
              </p>
            </div>
          </div>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-2 xl:grid-cols-4 gap-2.5 shrink-0 font-mono-nums">
          <div className="surface-elevated px-3.5 py-2.5 rounded-xl border border-theme-subtle">
            <span className="text-[10px] uppercase font-bold text-theme-muted block">
              Master Traders
            </span>
            <span className="text-base font-black text-theme-primary block mt-0.5">
              {summary?.totalVerifiedTraders ?? 0}
            </span>
          </div>
          <div className="surface-elevated px-3.5 py-2.5 rounded-xl border border-theme-subtle">
            <span className="text-[10px] uppercase font-bold text-theme-muted block">
              Copy Traders
            </span>
            <span className="text-base font-black text-theme-primary block mt-0.5">
              {summary?.totalActiveCopiers ?? 0}
            </span>
          </div>
          <div className="surface-elevated px-3.5 py-2.5 rounded-xl border border-theme-subtle">
            <span className="text-[10px] uppercase font-bold text-theme-muted block">
              Top Master ROI
            </span>
            <span
              className={`text-base font-black block mt-0.5 ${
                (summary?.bestTraderRoiPercent ?? 0) >= 0 ? 'text-profit' : 'text-loss'
              }`}
            >
              {formatSignedPercent(summary?.bestTraderRoiPercent ?? 0)}
            </span>
          </div>
          <div className="surface-elevated px-3.5 py-2.5 rounded-xl border border-theme-subtle">
            <span className="text-[10px] uppercase font-bold text-theme-muted block">
              Copier Profits
            </span>
            <span
              className={`text-base font-black block mt-0.5 ${
                (summary?.totalCopiedProfitUsd ?? 0) >= 0 ? 'text-profit' : 'text-loss'
              }`}
            >
              {formatSignedUsd(summary?.totalCopiedProfitUsd ?? 0)}
            </span>
          </div>
        </div>
      </Card>

      {!isLoading && activeTab === 'TRADERS' && currentUserRankedTrader && (
        <Card
          padding="sm"
          className="border-profit/40 bg-gradient-to-r from-[var(--profit-tint)] to-transparent flex flex-wrap items-center justify-between gap-3"
        >
          <div className="flex items-center gap-3 min-w-0">
            <RankBadge rank={currentUserRankedTrader.rank} />
            <div className="min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <span className="text-xs font-extrabold text-theme-primary">
                  Your Master Strategy Rank
                </span>
                <Badge variant="profit" size="xs">
                  YOU
                </Badge>
              </div>
              <p className="text-xs text-theme-muted truncate">
                {currentUserRankedTrader.entry.strategyTitle} •{' '}
                {currentUserRankedTrader.entry.activeCopiers} active copiers
              </p>
            </div>
          </div>
          <div className="flex items-center gap-4 font-mono-nums shrink-0">
            <div className="text-right">
              <span className="text-[10px] uppercase font-bold text-theme-muted block">ROI</span>
              <span
                className={`text-sm font-black ${
                  currentUserRankedTrader.entry.roiPercent >= 0 ? 'text-profit' : 'text-loss'
                }`}
              >
                {formatSignedPercent(currentUserRankedTrader.entry.roiPercent)}
              </span>
            </div>
            <div className="text-right">
              <span className="text-[10px] uppercase font-bold text-theme-muted block">
                Net Profit
              </span>
              <span
                className={`text-sm font-black ${
                  currentUserRankedTrader.entry.netProfitUsd >= 0 ? 'text-profit' : 'text-loss'
                }`}
              >
                {formatSignedUsd(currentUserRankedTrader.entry.netProfitUsd)}
              </span>
            </div>
          </div>
        </Card>
      )}

      {!isLoading && activeTab === 'COPIERS' && currentUserRankedCopier && (
        <Card
          padding="sm"
          className="border-cyan-500/40 bg-gradient-to-r from-[var(--cyan-tint)] to-transparent flex flex-wrap items-center justify-between gap-3"
        >
          <div className="flex items-center gap-3 min-w-0">
            <RankBadge rank={currentUserRankedCopier.rank} />
            <div className="min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <span className="text-xs font-extrabold text-theme-primary">
                  Your Copy Trader Rank
                </span>
                <Badge variant="cyan" size="xs">
                  YOU
                </Badge>
                <span className="text-[11px] font-mono-nums font-bold text-theme-muted">
                  Shown publicly as {currentUserRankedCopier.entry.maskedName}
                </span>
              </div>
              <p className="text-xs text-theme-muted truncate">
                Your real name, email, and MT5 account login stay hidden from all other users.
              </p>
            </div>
          </div>
          <div className="flex items-center gap-4 font-mono-nums shrink-0">
            <div className="text-right">
              <span className="text-[10px] uppercase font-bold text-theme-muted block">ROI</span>
              <span
                className={`text-sm font-black ${
                  currentUserRankedCopier.entry.roiPercent >= 0 ? 'text-profit' : 'text-loss'
                }`}
              >
                {formatSignedPercent(currentUserRankedCopier.entry.roiPercent)}
              </span>
            </div>
            <div className="text-right">
              <span className="text-[10px] uppercase font-bold text-theme-muted block">
                Copied Profit
              </span>
              <span
                className={`text-sm font-black ${
                  currentUserRankedCopier.entry.netProfitUsd >= 0 ? 'text-profit' : 'text-loss'
                }`}
              >
                {formatSignedUsd(currentUserRankedCopier.entry.netProfitUsd)}
              </span>
            </div>
          </div>
        </Card>
      )}
    </>
  );
}
