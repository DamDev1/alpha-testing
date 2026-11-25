import React from 'react';
import { Award, DollarSign, EyeOff, Percent, Search } from 'lucide-react';
import { LeaderboardMetric, LeaderboardPeriod, LeaderboardTab } from '@/types';
import { PERIOD_OPTIONS } from './leaderboardUtils';

interface LeaderboardControlsProps {
  activeTab: LeaderboardTab;
  onTabChange: (tab: LeaderboardTab) => void;
  tradersCount: number;
  copiersCount: number;
  metric: LeaderboardMetric;
  onMetricChange: (metric: LeaderboardMetric) => void;
  period: LeaderboardPeriod;
  onPeriodChange: (period: LeaderboardPeriod) => void;
  searchQuery: string;
  onSearchChange: (value: string) => void;
}

export function LeaderboardControls({
  activeTab,
  onTabChange,
  tradersCount,
  copiersCount,
  metric,
  onMetricChange,
  period,
  onPeriodChange,
  searchQuery,
  onSearchChange,
}: LeaderboardControlsProps) {
  return (
    <div className="space-y-3">
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div className="inline-flex rounded-2xl p-1 bg-[var(--bg-elevated)] border border-theme-subtle self-start">
          <button
            type="button"
            onClick={() => onTabChange('TRADERS')}
            className={`flex items-center gap-2 px-3.5 sm:px-4 py-2 rounded-xl text-xs font-extrabold transition-all cursor-pointer ${
              activeTab === 'TRADERS'
                ? 'bg-[var(--profit)] text-black shadow-sm'
                : 'text-theme-muted hover:text-theme-primary'
            }`}
          >
            <Award className="w-4 h-4 shrink-0" />
            <span>Master Traders</span>
            <span
              className={`px-1.5 py-0.5 rounded-md text-[10px] font-mono-nums ${
                activeTab === 'TRADERS'
                  ? 'bg-black/15 text-black'
                  : 'bg-[var(--bg-surface)] text-theme-muted'
              }`}
            >
              {tradersCount}
            </span>
          </button>

          <button
            type="button"
            onClick={() => onTabChange('COPIERS')}
            className={`flex items-center gap-2 px-3.5 sm:px-4 py-2 rounded-xl text-xs font-extrabold transition-all cursor-pointer ${
              activeTab === 'COPIERS'
                ? 'bg-[var(--cyan)] text-black shadow-sm'
                : 'text-theme-muted hover:text-theme-primary'
            }`}
          >
            <EyeOff className="w-4 h-4 shrink-0" />
            <span>Copy Traders</span>
            <span
              className={`px-1.5 py-0.5 rounded-md text-[10px] font-mono-nums ${
                activeTab === 'COPIERS'
                  ? 'bg-black/15 text-black'
                  : 'bg-[var(--bg-surface)] text-theme-muted'
              }`}
            >
              {copiersCount}
            </span>
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div
            role="group"
            aria-label="Rank metric toggle"
            className="inline-flex rounded-xl p-1 bg-[var(--bg-elevated)] border border-theme-subtle"
          >
            <button
              type="button"
              onClick={() => onMetricChange('ROI')}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                metric === 'ROI'
                  ? 'bg-[var(--bg-surface)] text-theme-primary shadow-sm border border-theme-subtle'
                  : 'text-theme-muted hover:text-theme-primary'
              }`}
            >
              <Percent className="w-3.5 h-3.5 text-profit" />
              <span>Rank by ROI %</span>
            </button>
            <button
              type="button"
              onClick={() => onMetricChange('PROFIT')}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                metric === 'PROFIT'
                  ? 'bg-[var(--bg-surface)] text-theme-primary shadow-sm border border-theme-subtle'
                  : 'text-theme-muted hover:text-theme-primary'
              }`}
            >
              <DollarSign className="w-3.5 h-3.5 text-profit" />
              <span>Rank by Profit $</span>
            </button>
          </div>

          <div
            role="group"
            aria-label="Timeframe filter"
            className="inline-flex rounded-xl p-1 bg-[var(--bg-elevated)] border border-theme-subtle"
          >
            {PERIOD_OPTIONS.map((opt) => (
              <button
                key={opt.value}
                type="button"
                onClick={() => onPeriodChange(opt.value)}
                className={`px-2.5 sm:px-3 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                  period === opt.value
                    ? 'bg-[var(--cta-bg)] text-[var(--cta-text)] font-extrabold shadow-sm'
                    : 'text-theme-muted hover:text-theme-primary'
                }`}
              >
                <span className="sm:hidden">{opt.shortLabel}</span>
                <span className="hidden sm:inline">{opt.label}</span>
              </button>
            ))}
          </div>
        </div>
      </div>

      <div className="flex flex-col md:flex-row md:items-center justify-between gap-2.5">
        <div className="relative flex-1 md:max-w-md min-w-0">
          <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-theme-muted" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => onSearchChange(e.target.value)}
            placeholder={
              activeTab === 'TRADERS'
                ? 'Search Master Trader or strategy name...'
                : 'Search masked handle (#4821) or Top Strategy...'
            }
            className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-theme-subtle bg-[var(--bg-elevated)] text-base sm:text-xs text-theme-primary placeholder:text-theme-muted focus:outline-none focus:border-[var(--profit)] transition-colors"
          />
        </div>

        {activeTab === 'COPIERS' && (
          <div className="inline-flex items-center gap-1.5 text-[11px] font-medium text-theme-muted bg-[var(--bg-elevated)] border border-theme-subtle rounded-xl px-3 py-2">
            <EyeOff className="w-3.5 h-3.5 text-[var(--cyan)] shrink-0" />
            <span>
              Privacy Protected: Copy trader names are masked as{' '}
              <strong className="text-theme-primary">S***l D. (#4821)</strong>
            </span>
          </div>
        )}
      </div>
    </div>
  );
}
