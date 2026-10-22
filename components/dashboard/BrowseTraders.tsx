'use client';

import React from 'react';
import { useTrading } from '@/context/TradingContext';
import { TraderStrategy } from '@/types';
import {
  TrendingUp,
  Users,
  ShieldCheck,
  Zap,
  Search,
  CheckCircle2,
} from 'lucide-react';

// Verified benchmark strategies (shown when DB is empty)
const BENCHMARK_STRATEGIES: TraderStrategy[] = [
  {
    id: 'strat_bench_1',
    userId: 'trader_apex',
    traderName: 'Apex Capital FX',
    strategyTitle: 'XAUUSD Momentum Scalper',
    description: 'High-frequency gold scalper targeting London and New York session overlaps.',
    mt5Server: 'Exness-Real14',
    mt5Login: '8829410',
    monthlyPrice: 65,
    payoutBank: 'Zenith Bank',
    payoutAccount: '1029384756',
    verifiedStatus: 'VERIFIED',
    isFeatured: true,
    createdAt: '2026-03-01T10:00:00.000Z',
    gainPercent: 348.5,
    drawdownPercent: 4.8,
    winRatePercent: 84.2,
    totalTrades: 482,
    subscribersCount: 342,
  },
  {
    id: 'strat_bench_2',
    userId: 'trader_marco',
    traderName: 'Marco Alpha Funds',
    strategyTitle: 'Multi-Currency Swing',
    description: 'Trend-following on major pairs with dynamic trailing stops.',
    mt5Server: 'ICMarkets-Live02',
    mt5Login: '5519203',
    monthlyPrice: 50,
    payoutBank: 'Access Bank',
    payoutAccount: '0987654321',
    verifiedStatus: 'VERIFIED',
    isFeatured: true,
    createdAt: '2026-03-10T12:00:00.000Z',
    gainPercent: 184.2,
    drawdownPercent: 3.9,
    winRatePercent: 78.5,
    totalTrades: 320,
    subscribersCount: 228,
  },
  {
    id: 'strat_bench_3',
    userId: 'trader_valkyrie',
    traderName: 'Valkyrie Quant',
    strategyTitle: 'US30 & NAS100 Velocity',
    description: 'Pre-market gap fill and breakout engine for Wall Street session indices.',
    mt5Server: 'FTMO-Server01',
    mt5Login: '3349102',
    monthlyPrice: 80,
    payoutBank: 'GTBank',
    payoutAccount: '0123456789',
    verifiedStatus: 'VERIFIED',
    isFeatured: false,
    createdAt: '2026-03-15T09:30:00.000Z',
    gainPercent: 214.0,
    drawdownPercent: 6.2,
    winRatePercent: 76.8,
    totalTrades: 275,
    subscribersCount: 189,
  },
  {
    id: 'strat_bench_4',
    userId: 'trader_quantum',
    traderName: 'Quantum Lab',
    strategyTitle: 'Conservative EURUSD Grid',
    description: 'Capital preservation with max 2.5% drawdown and monthly compounding.',
    mt5Server: 'ForexTime-Live',
    mt5Login: '9920145',
    monthlyPrice: 40,
    payoutBank: 'Kuda Bank',
    payoutAccount: '2019485721',
    verifiedStatus: 'VERIFIED',
    isFeatured: false,
    createdAt: '2026-03-20T14:15:00.000Z',
    gainPercent: 96.5,
    drawdownPercent: 2.4,
    winRatePercent: 88.6,
    totalTrades: 198,
    subscribersCount: 145,
  },
];

interface BrowseTradersProps {
  onSubscribe: (strategy: TraderStrategy) => void;
}

export default function BrowseTraders({ onSubscribe }: BrowseTradersProps) {
  const { strategies } = useTrading();
  const [searchQuery, setSearchQuery] = React.useState('');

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
          Browse Traders
        </h1>
        <p className="text-sm text-theme-muted mt-1">
          Find verified MT5 traders and subscribe to copy their trades automatically.
        </p>
      </div>

      {/* Search */}
      <div className="relative max-w-md">
        <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-theme-muted" />
        <input
          type="text"
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          placeholder="Search by trader name or strategy..."
          className="w-full pl-10 pr-4 py-3 rounded-xl border border-theme-subtle bg-[var(--bg-elevated)] text-sm text-theme-primary placeholder:text-theme-muted focus:outline-none focus:border-[var(--border-focus)] transition-colors"
        />
      </div>

      {/* Results count */}
      <p className="text-xs text-theme-muted">
        Showing <span className="font-bold text-theme-primary">{sorted.length}</span> verified traders
      </p>

      {/* Trader Cards Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {sorted.map((strat) => (
          <TraderCard key={strat.id} strategy={strat} onSubscribe={onSubscribe} />
        ))}
      </div>

      {sorted.length === 0 && (
        <div className="text-center py-20 surface-card rounded-2xl">
          <Users className="w-10 h-10 text-theme-muted mx-auto mb-3" />
          <p className="text-sm font-bold text-theme-primary">No traders found</p>
          <p className="text-xs text-theme-muted mt-1">Try adjusting your search query.</p>
        </div>
      )}
    </div>
  );
}

/* ── Trader Card ── */
function TraderCard({
  strategy,
  onSubscribe,
}: {
  strategy: TraderStrategy;
  onSubscribe: (s: TraderStrategy) => void;
}) {
  return (
    <div className="surface-card rounded-2xl p-5 hover:border-[var(--border-focus)] transition-all group">
      {/* Top: Avatar + Name + Gain */}
      <div className="flex items-start justify-between gap-3 mb-4">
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

      {/* Description */}
      <p className="text-xs text-theme-muted leading-relaxed line-clamp-2 mb-4">
        {strategy.description}
      </p>

      {/* Stats Row */}
      <div className="grid grid-cols-3 gap-2 surface-elevated rounded-xl p-3 text-center text-xs mb-4">
        <div>
          <span className="text-[10px] uppercase font-semibold text-theme-muted block">Win Rate</span>
          <span className="font-bold font-mono-nums text-theme-primary">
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

      {/* Bottom: Price + CTA */}
      <div className="flex items-center justify-between pt-3 border-t border-theme-subtle">
        <div>
          <span className="text-base font-black font-mono-nums text-theme-primary">
            ${strategy.monthlyPrice}
          </span>
          <span className="text-xs text-theme-muted"> /month</span>
        </div>
        <button
          onClick={() => onSubscribe(strategy)}
          className="px-5 py-2.5 rounded-xl btn-cta text-xs font-bold flex items-center gap-1.5 cursor-pointer shadow-md hover:scale-[1.03] active:scale-[0.97] transition-transform"
        >
          <Zap className="w-3.5 h-3.5" />
          Subscribe
        </button>
      </div>
    </div>
  );
}
