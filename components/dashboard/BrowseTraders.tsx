'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useTrading } from '@/context/TradingContext';
import { TraderStrategy } from '@/types';
import { BENCHMARK_STRATEGIES } from '@/lib/traderData';
import {
  TrendingUp,
  Users,
  ShieldCheck,
  Zap,
  Search,
  CheckCircle2,
  Clock,
  ArrowUpRight,
  ArrowDownRight,
  ChevronRight,
  Eye,
} from 'lucide-react';

interface BrowseTradersProps {
  onSubscribe: (strategy: TraderStrategy) => void;
}

export default function BrowseTraders({ onSubscribe }: BrowseTradersProps) {
  const router = useRouter();
  const { strategies } = useTrading();
  const [searchQuery, setSearchQuery] = useState('');

  // Merge DB strategies or fallback to benchmark
  const dbVerified = strategies.filter((s) => s.verifiedStatus === 'VERIFIED');
  const allStrategies = dbVerified.length > 0 ? dbVerified : BENCHMARK_STRATEGIES;

  const filtered = allStrategies.filter((s) => {
    const q = searchQuery.toLowerCase();
    return (
      s.strategyTitle.toLowerCase().includes(q) ||
      s.traderName.toLowerCase().includes(q)
    );
  });

  const sorted = [...filtered].sort((a, b) => (b.gainPercent || 0) - (a.gainPercent || 0));

  return (
    <div className="space-y-6 animate-fade-in">
      {/* Header */}
      <div>
        <h1 className="text-2xl font-black tracking-tight text-theme-primary">
          Browse Verified Traders
        </h1>
        <p className="text-sm text-theme-muted mt-1">
          Click any trader to inspect their win rate, latest trade result, and copier reviews.
        </p>
      </div>

      {/* Search */}
      <div className="relative max-w-md">
        <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-theme-muted" />
        <input
          type="text"
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          placeholder="Search by trader name, pair, or strategy..."
          className="w-full pl-10 pr-4 py-3 rounded-xl border border-theme-subtle bg-[var(--bg-elevated)] text-sm text-theme-primary placeholder:text-theme-muted focus:outline-none focus:border-[var(--border-focus)] transition-colors"
        />
      </div>

      {/* Results count */}
      <p className="text-xs text-theme-muted">
        Showing <span className="font-bold text-theme-primary">{sorted.length}</span> verified traders &bull; Click to open trader profile page
      </p>

      {/* Trader Cards Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {sorted.map((strat) => (
          <TraderCard
            key={strat.id}
            strategy={strat}
            onSubscribe={() => onSubscribe(strat)}
          />
        ))}
      </div>

      {sorted.length === 0 && (
        <div className="text-center py-20 surface-card rounded-2xl border border-theme-subtle">
          <Users className="w-10 h-10 text-theme-muted mx-auto mb-3" />
          <p className="text-sm font-bold text-theme-primary">No traders found</p>
          <p className="text-xs text-theme-muted mt-1">Try adjusting your search query.</p>
        </div>
      )}
    </div>
  );
}

/* ── Interactive Trader Card ── */
function TraderCard({
  strategy,
  onSubscribe,
}: {
  strategy: TraderStrategy;
  onSubscribe: () => void;
}) {
  const router = useRouter();

  const lastTrade = strategy.lastTrade || {
    symbol: 'XAUUSD',
    type: 'BUY',
    profit: 580.0,
    closeTime: 'Recent',
  };
  const isProfit = lastTrade.profit >= 0;

  const navigateToProfile = () => {
    router.push(`/dashboard/traders/${strategy.id}`);
  };

  return (
    <div
      onClick={navigateToProfile}
      className="surface-card rounded-2xl p-5 hover:border-[var(--border-focus)] transition-all cursor-pointer group border border-theme-subtle flex flex-col justify-between"
    >
      <div>
        {/* Top: Avatar + Name + Gain */}
        <div className="flex items-start justify-between gap-3 mb-3">
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 rounded-xl bg-gradient-to-br from-[#00f576] to-[#00e5ff] flex items-center justify-center font-black text-sm text-black shrink-0 shadow-md">
              {strategy.traderName.slice(0, 2).toUpperCase()}
            </div>
            <div>
              <div className="flex items-center gap-1.5">
                <span className="text-sm font-bold text-theme-primary group-hover:text-profit transition-colors">
                  {strategy.traderName}
                </span>
                <CheckCircle2 className="w-3.5 h-3.5 text-profit" />
              </div>
              <span className="text-xs text-theme-muted block">
                {strategy.strategyTitle}
              </span>
            </div>
          </div>

          <div className="text-right shrink-0">
            <span className="text-xl font-black font-mono-nums text-profit leading-tight">
              +{strategy.gainPercent?.toFixed(1)}%
            </span>
            <span className="text-[10px] text-theme-muted block">30D Return</span>
          </div>
        </div>

        {/* 🌟 LATEST TRADE PILL (PROFIT OR LOSS) 🌟 */}
        <div className="mb-3 p-2.5 rounded-xl surface-elevated flex items-center justify-between text-xs">
          <span className="text-[10px] uppercase font-bold text-theme-muted flex items-center gap-1">
            <Clock className="w-3 h-3 text-cyan" />
            Last Trade:
          </span>
          <div className="flex items-center gap-2">
            <span className="font-bold font-mono-nums text-theme-primary">
              {lastTrade.type} {lastTrade.symbol}
            </span>
            <span
              className={`px-1.5 py-0.5 rounded text-[10px] font-black font-mono-nums flex items-center gap-0.5 ${
                isProfit ? 'badge-profit' : 'badge-loss'
              }`}
            >
              {isProfit ? <ArrowUpRight className="w-3 h-3 text-profit" /> : <ArrowDownRight className="w-3 h-3 text-loss" />}
              {isProfit ? `+$${lastTrade.profit.toFixed(0)}` : `-$${Math.abs(lastTrade.profit).toFixed(0)}`}
              <span className="ml-0.5">{isProfit ? 'PROFIT' : 'LOSS'}</span>
            </span>
          </div>
        </div>

        {/* Description */}
        <p className="text-xs text-theme-muted leading-relaxed line-clamp-2 mb-4">
          {strategy.description}
        </p>

        {/* Stats Row */}
        <div className="grid grid-cols-3 gap-2 surface-elevated rounded-xl p-3 text-center text-xs mb-4">
          <div>
            <span className="text-[10px] uppercase font-semibold text-theme-muted block">Win Rate</span>
            <span className="font-bold font-mono-nums text-profit">
              {strategy.winRatePercent?.toFixed(1)}%
            </span>
          </div>
          <div>
            <span className="text-[10px] uppercase font-semibold text-theme-muted block">Drawdown</span>
            <span className="font-bold font-mono-nums text-theme-primary">
              {strategy.drawdownPercent?.toFixed(1)}%
            </span>
          </div>
          <div>
            <span className="text-[10px] uppercase font-semibold text-theme-muted block">Copiers</span>
            <span className="font-bold font-mono-nums text-theme-primary">
              {strategy.subscribersCount}
            </span>
          </div>
        </div>
      </div>

      {/* Bottom: Price + CTA */}
      <div className="flex items-center justify-between pt-3 border-t border-theme-subtle">
        <div>
          <span className="text-base font-black font-mono-nums text-theme-primary">
            ${strategy.monthlyPrice}
          </span>
          <span className="text-xs text-theme-muted"> /month</span>
        </div>

        <div className="flex items-center gap-2">
          <Link
            href={`/dashboard/traders/${strategy.id}`}
            onClick={(e) => e.stopPropagation()}
            className="px-3 py-2 rounded-xl surface-elevated hover:text-profit text-xs font-semibold flex items-center gap-1 text-theme-muted transition-colors cursor-pointer"
          >
            <Eye className="w-3.5 h-3.5" />
            <span>View Page</span>
          </Link>

          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onSubscribe();
            }}
            className="px-4 py-2 rounded-xl btn-cta text-xs font-bold flex items-center gap-1.5 cursor-pointer shadow-md hover:scale-[1.03] active:scale-[0.97] transition-transform"
          >
            <Zap className="w-3.5 h-3.5" />
            Subscribe
          </button>
        </div>
      </div>
    </div>
  );
}
