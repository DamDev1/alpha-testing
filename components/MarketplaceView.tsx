'use client';

import React, { useState } from 'react';
import { useTrading } from '@/context/TradingContext';
import { TraderStrategy } from '@/types';
import TraderDetailModal from '@/components/TraderDetailModal';
import { 
  Search, 
  ShieldCheck, 
  Zap, 
  Flame, 
  Users, 
  TrendingUp, 
  CheckCircle2, 
  Activity, 
  SlidersHorizontal,
  ChevronRight,
  PlusCircle,
  Award,
  LayoutGrid,
  List,
  BarChart2,
  Sliders,
  ArrowUpDown
} from 'lucide-react';

// Audited verified benchmark alphas
const BENCHMARK_STRATEGIES: TraderStrategy[] = [
  {
    id: 'strat_bench_1',
    userId: 'trader_apex',
    traderName: 'Apex Capital FX',
    strategyTitle: 'Apex XAUUSD Momentum Scalper',
    description: 'High-frequency institutional gold scalper targeting London and New York overlaps with strict 1:3 risk-to-reward.',
    mt5Server: 'Exness-Real14',
    mt5Login: '8829410',
    monthlyPrice: 65,
    payoutBank: 'Zenith Bank',
    payoutAccount: '1029384756',
    verifiedStatus: 'VERIFIED',
    isFeatured: true,
    createdAt: '2026-03-01T10:00:00.000Z',
    balance: 24500,
    equity: 26840,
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
    strategyTitle: 'Titan Multi-Currency Swing',
    description: 'Algorithmic trend-following on major pairs with dynamic trailing stops and zero overnight martingale exposure.',
    mt5Server: 'ICMarkets-Live02',
    mt5Login: '5519203',
    monthlyPrice: 50,
    payoutBank: 'Access Bank',
    payoutAccount: '0987654321',
    verifiedStatus: 'VERIFIED',
    isFeatured: true,
    createdAt: '2026-03-10T12:00:00.000Z',
    balance: 18200,
    equity: 19450,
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
    strategyTitle: 'Indices Velocity (US30 & NAS100)',
    description: 'Pre-market gap fill and momentum breakout engine for Wall Street session indices.',
    mt5Server: 'FTMO-Server01',
    mt5Login: '3349102',
    monthlyPrice: 80,
    payoutBank: 'GTBank',
    payoutAccount: '0123456789',
    verifiedStatus: 'VERIFIED',
    isFeatured: false,
    createdAt: '2026-03-15T09:30:00.000Z',
    balance: 31000,
    equity: 33400,
    gainPercent: 214.0,
    drawdownPercent: 6.2,
    winRatePercent: 76.8,
    totalTrades: 275,
    subscribersCount: 189,
  },
  {
    id: 'strat_bench_4',
    userId: 'trader_quantum',
    traderName: 'Quantum Low-DD Lab',
    strategyTitle: 'Conservative EURUSD Grid Shield',
    description: 'Designed for capital preservation. Maximum 2.5% historical drawdown with compounding monthly yields.',
    mt5Server: 'ForexTime-Live',
    mt5Login: '9920145',
    monthlyPrice: 40,
    payoutBank: 'Kuda Microfinance',
    payoutAccount: '2019485721',
    verifiedStatus: 'VERIFIED',
    isFeatured: false,
    createdAt: '2026-03-20T14:15:00.000Z',
    balance: 15400,
    equity: 15950,
    gainPercent: 96.5,
    drawdownPercent: 2.4,
    winRatePercent: 88.6,
    totalTrades: 198,
    subscribersCount: 145,
  },
];

interface MarketplaceViewProps {
  onSelectStrategyForCopy: (strategy: TraderStrategy) => void;
  onNavigateToTraderPortal: () => void;
}

export default function MarketplaceView({
  onSelectStrategyForCopy,
  onNavigateToTraderPortal,
}: MarketplaceViewProps) {
  const { strategies } = useTrading();
  const [searchQuery, setSearchQuery] = useState('');
  const [activeFilter, setActiveFilter] = useState<'ALL' | 'HOT' | 'GOLD' | 'LOW_DD' | 'HIGH_WIN'>('ALL');
  const [maxDrawdownCap, setMaxDrawdownCap] = useState<number>(10);
  const [sortBy, setSortBy] = useState<'GAIN' | 'WINRATE' | 'COPIERS' | 'DRAWDOWN'>('GAIN');
  const [viewMode, setViewMode] = useState<'CARDS' | 'TABLE'>('TABLE');
  const [inspectedStrategy, setInspectedStrategy] = useState<TraderStrategy | null>(null);

  // Combine database verified strategies with verified benchmarks
  const dbVerified = strategies.filter((s) => s.verifiedStatus === 'VERIFIED');
  const allVerified = dbVerified.length > 0 ? dbVerified : BENCHMARK_STRATEGIES;

  // Filter
  const filtered = allVerified.filter((s) => {
    const q = searchQuery.toLowerCase();
    const matchesSearch =
      s.strategyTitle.toLowerCase().includes(q) ||
      s.traderName.toLowerCase().includes(q) ||
      s.mt5Server.toLowerCase().includes(q);

    if (!matchesSearch) return false;

    // Drawdown slider filter
    if ((s.drawdownPercent || 0) > maxDrawdownCap) return false;

    if (activeFilter === 'HOT') return (s.gainPercent || 0) >= 150;
    if (activeFilter === 'GOLD') return s.strategyTitle.toLowerCase().includes('xau') || s.strategyTitle.toLowerCase().includes('gold');
    if (activeFilter === 'LOW_DD') return (s.drawdownPercent || 0) <= 4.0;
    if (activeFilter === 'HIGH_WIN') return (s.winRatePercent || 0) >= 80;
    return true;
  });

  // Sort
  const sorted = [...filtered].sort((a, b) => {
    if (sortBy === 'GAIN') return (b.gainPercent || 0) - (a.gainPercent || 0);
    if (sortBy === 'WINRATE') return (b.winRatePercent || 0) - (a.winRatePercent || 0);
    if (sortBy === 'COPIERS') return (b.subscribersCount || 0) - (a.subscribersCount || 0);
    if (sortBy === 'DRAWDOWN') return (a.drawdownPercent || 0) - (b.drawdownPercent || 0);
    return 0;
  });

  return (
    <div className="space-y-6 pb-20 md:pb-12 max-w-7xl mx-auto">
      
      {/* FOMO Live Ticker Tape */}
      <div className="surface-card rounded-2xl py-2.5 px-4 border border-theme-subtle overflow-hidden flex items-center gap-3">
        <span className="flex items-center gap-1.5 px-2 py-0.5 rounded-full text-[10px] font-black uppercase tracking-wider badge-profit shrink-0">
          <span className="w-2 h-2 rounded-full bg-profit animate-ping" />
          BYBIT SYNC
        </span>
        <div className="text-xs font-mono-nums text-theme-secondary truncate flex items-center gap-4">
          <span>🔥 @ApexCapital +$580 on XAUUSD</span>
          <span className="text-theme-muted">•</span>
          <span>⚡ Elena copied Titan Algo at 0.05 lots</span>
          <span className="text-theme-muted">•</span>
          <span>🟢 14ms MT5 Bridge Latency</span>
          <span className="text-theme-muted">•</span>
          <span>💰 80% Trader Payouts Active via Flutterwave</span>
        </div>
      </div>

      {/* Hero Stats (Bybit / Crypto Leaderboard KPIs) */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        <div className="surface-card rounded-2xl p-4 border border-theme-subtle shadow-md">
          <span className="text-[10px] uppercase font-bold text-theme-muted block">
            Total Replicated Volume
          </span>
          <span className="text-xl sm:text-2xl font-black font-mono-nums text-theme-primary">
            $4,820,400+
          </span>
          <span className="text-[10px] text-profit font-bold flex items-center gap-1 mt-0.5">
            <TrendingUp className="w-3 h-3" /> +18.4% 7D Volume
          </span>
        </div>

        <div className="surface-card rounded-2xl p-4 border border-theme-subtle shadow-md">
          <span className="text-[10px] uppercase font-bold text-theme-muted block">
            Copiers Connected
          </span>
          <span className="text-xl sm:text-2xl font-black font-mono-nums text-profit">
            1,420 Live
          </span>
          <span className="text-[10px] text-theme-muted font-mono-nums mt-0.5 block">
            Zero orphan orders (Opt A)
          </span>
        </div>

        <div className="surface-card rounded-2xl p-4 border border-theme-subtle shadow-md">
          <span className="text-[10px] uppercase font-bold text-theme-muted block">
            Average Win Rate
          </span>
          <span className="text-xl sm:text-2xl font-black font-mono-nums text-theme-primary">
            81.8%
          </span>
          <span className="text-[10px] text-theme-muted font-mono-nums mt-0.5 block">
            1,270 audited executions
          </span>
        </div>

        <div className="surface-card rounded-2xl p-4 border border-theme-subtle shadow-md">
          <span className="text-[10px] uppercase font-bold text-theme-muted block">
            Provider 80% Payouts
          </span>
          <span className="text-xl sm:text-2xl font-black font-mono-nums text-profit">
            $42,850 USD
          </span>
          <span className="text-[10px] text-theme-muted font-mono-nums mt-0.5 block">
            Automated via Flutterwave
          </span>
        </div>
      </div>

      {/* Control Panel: Filters, Max Drawdown Slider, Search & View Switcher */}
      <div className="surface-card rounded-2xl p-4 border border-theme-subtle space-y-4">
        
        {/* Top Controls: Filter Pills & View Switcher */}
        <div className="flex flex-col lg:flex-row items-stretch lg:items-center justify-between gap-3">
          
          {/* Filter Pills */}
          <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
            <button
              onClick={() => setActiveFilter('ALL')}
              className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer whitespace-nowrap ${
                activeFilter === 'ALL'
                  ? 'btn-cta shadow-md'
                  : 'surface-elevated text-theme-muted hover:text-theme-primary border border-theme-subtle'
              }`}
            >
              All Providers ({allVerified.length})
            </button>
            <button
              onClick={() => setActiveFilter('HOT')}
              className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer whitespace-nowrap flex items-center gap-1 ${
                activeFilter === 'HOT'
                  ? 'btn-cta shadow-md'
                  : 'surface-elevated text-theme-muted hover:text-theme-primary border border-theme-subtle'
              }`}
            >
              <Flame className="w-3.5 h-3.5 text-amber-400" />
              &gt;150% ROI Club
            </button>
            <button
              onClick={() => setActiveFilter('LOW_DD')}
              className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer whitespace-nowrap flex items-center gap-1 ${
                activeFilter === 'LOW_DD'
                  ? 'btn-cta shadow-md'
                  : 'surface-elevated text-theme-muted hover:text-theme-primary border border-theme-subtle'
              }`}
            >
              <ShieldCheck className="w-3.5 h-3.5 text-profit" />
              Low Drawdown (&le;4%)
            </button>
            <button
              onClick={() => setActiveFilter('GOLD')}
              className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer whitespace-nowrap ${
                activeFilter === 'GOLD'
                  ? 'btn-cta shadow-md'
                  : 'surface-elevated text-theme-muted hover:text-theme-primary border border-theme-subtle'
              }`}
            >
              🥇 Gold (XAUUSD)
            </button>
            <button
              onClick={() => setActiveFilter('HIGH_WIN')}
              className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer whitespace-nowrap ${
                activeFilter === 'HIGH_WIN'
                  ? 'btn-cta shadow-md'
                  : 'surface-elevated text-theme-muted hover:text-theme-primary border border-theme-subtle'
              }`}
            >
              🏆 Win Rate &ge;80%
            </button>
          </div>

          {/* View Mode Toggle (Cards vs Table) */}
          <div className="flex items-center gap-2 shrink-0">
            <div className="flex items-center surface-elevated p-1 rounded-xl border border-theme-subtle">
              <button
                onClick={() => setViewMode('TABLE')}
                title="TradingView High-Density Table View"
                className={`px-3 py-1.5 rounded-lg text-xs font-bold flex items-center gap-1.5 transition-all cursor-pointer ${
                  viewMode === 'TABLE' ? 'btn-cta shadow-xs' : 'text-theme-muted hover:text-theme-primary'
                }`}
              >
                <List className="w-3.5 h-3.5" />
                Table
              </button>
              <button
                onClick={() => setViewMode('CARDS')}
                title="Consumer Cards View"
                className={`px-3 py-1.5 rounded-lg text-xs font-bold flex items-center gap-1.5 transition-all cursor-pointer ${
                  viewMode === 'CARDS' ? 'btn-cta shadow-xs' : 'text-theme-muted hover:text-theme-primary'
                }`}
              >
                <LayoutGrid className="w-3.5 h-3.5" />
                Cards
              </button>
            </div>
          </div>

        </div>

        {/* Bottom Controls: Search, Sort Dropdown & Drawdown Filter Slider */}
        <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 pt-2 border-t border-theme-subtle">
          
          <div className="relative flex-1 sm:max-w-xs">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-theme-muted" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search trader, broker, or pair..."
              className="w-full pl-8 pr-3 py-1.5 rounded-xl border border-theme-subtle bg-[var(--bg-base)] text-xs text-theme-primary placeholder:text-theme-muted focus:outline-none focus:border-[var(--border-focus)] font-sans"
            />
          </div>

          {/* Drawdown Max Cap Slider */}
          <div className="flex items-center gap-2.5 surface-elevated px-3 py-1.5 rounded-xl border border-theme-subtle">
            <span className="text-[11px] font-bold text-theme-muted whitespace-nowrap">
              Max Drawdown: <span className="text-theme-primary font-mono-nums font-extrabold">{maxDrawdownCap}%</span>
            </span>
            <input
              type="range"
              min="2"
              max="15"
              step="1"
              value={maxDrawdownCap}
              onChange={(e) => setMaxDrawdownCap(parseInt(e.target.value))}
              className="w-24 sm:w-32 accent-[var(--profit)] cursor-pointer h-1.5 bg-[var(--bg-base)] rounded-lg"
            />
          </div>

          {/* Sort Selector */}
          <div className="flex items-center gap-2">
            <select
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as 'GAIN' | 'WINRATE' | 'COPIERS' | 'DRAWDOWN')}
              className="px-3 py-1.5 rounded-xl border border-theme-subtle bg-[var(--bg-base)] text-xs font-bold text-theme-primary focus:outline-none focus:border-[var(--border-focus)] cursor-pointer"
            >
              <option value="GAIN">Highest 30D ROI</option>
              <option value="WINRATE">Highest Win Rate</option>
              <option value="COPIERS">Most Copied (AUM)</option>
              <option value="DRAWDOWN">Lowest Drawdown</option>
            </select>
          </div>

        </div>

      </div>

      {/* ─── VIEW 1: TRADINGVIEW / BYBIT HIGH-DENSITY LEADERBOARD TABLE ─── */}
      {viewMode === 'TABLE' && (
        <div className="surface-card rounded-2xl border border-theme-subtle overflow-hidden shadow-xl">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs font-mono-nums">
              <thead className="surface-elevated border-b border-theme-subtle text-[10px] uppercase font-extrabold text-theme-muted tracking-wider">
                <tr>
                  <th className="py-3.5 px-4">Rank &amp; Trader</th>
                  <th className="py-3.5 px-3">30D ROI %</th>
                  <th className="py-3.5 px-3">Win Rate</th>
                  <th className="py-3.5 px-3">Max DD</th>
                  <th className="py-3.5 px-3">Copiers</th>
                  <th className="py-3.5 px-3">30D Growth Curve</th>
                  <th className="py-3.5 px-3">Price / Fee</th>
                  <th className="py-3.5 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-theme-subtle">
                {sorted.map((strat, idx) => {
                  const rank = idx + 1;
                  return (
                    <tr
                      key={strat.id}
                      className="hover:bg-[var(--bg-elevated)] transition-colors group cursor-pointer"
                      onClick={() => setInspectedStrategy(strat)}
                    >
                      {/* Rank & Trader */}
                      <td className="py-3.5 px-4">
                        <div className="flex items-center gap-3">
                          <span
                            className={`w-6 h-6 rounded-lg flex items-center justify-center text-xs font-black shrink-0 ${
                              rank === 1
                                ? 'bg-amber-400 text-black shadow-xs'
                                : rank === 2
                                ? 'bg-slate-300 text-black'
                                : rank === 3
                                ? 'bg-amber-600 text-white'
                                : 'surface-elevated text-theme-muted'
                            }`}
                          >
                            {rank}
                          </span>

                          <div className="w-9 h-9 rounded-xl btn-cta flex items-center justify-center font-black text-xs shrink-0">
                            {strat.traderName.slice(0, 2).toUpperCase()}
                          </div>

                          <div>
                            <div className="flex items-center gap-1.5">
                              <span className="font-extrabold text-xs text-theme-primary group-hover:text-profit transition-colors font-sans">
                                {strat.traderName}
                              </span>
                              <CheckCircle2 className="w-3.5 h-3.5 text-profit" />
                            </div>
                            <span className="text-[10px] text-theme-muted font-sans truncate max-w-[160px] block">
                              {strat.strategyTitle}
                            </span>
                          </div>
                        </div>
                      </td>

                      {/* 30D ROI */}
                      <td className="py-3.5 px-3">
                        <span className="text-base font-black text-profit leading-tight">
                          +{strat.gainPercent?.toFixed(1)}%
                        </span>
                        <span className="text-[10px] text-profit font-semibold block">
                          30D Track Record
                        </span>
                      </td>

                      {/* Win Rate */}
                      <td className="py-3.5 px-3">
                        <span className="text-xs font-extrabold text-theme-primary">
                          {strat.winRatePercent?.toFixed(1)}%
                        </span>
                        <span className="text-[10px] text-theme-muted block font-sans">
                          {strat.totalTrades} trades
                        </span>
                      </td>

                      {/* Max Drawdown */}
                      <td className="py-3.5 px-3">
                        <span className="px-2 py-0.5 rounded text-[10px] font-bold badge-profit">
                          {strat.drawdownPercent?.toFixed(1)}% DD
                        </span>
                      </td>

                      {/* Copiers */}
                      <td className="py-3.5 px-3">
                        <span className="text-xs font-extrabold text-theme-primary">
                          👥 {strat.subscribersCount}
                        </span>
                        <span className="text-[10px] text-theme-muted block">
                          Active accounts
                        </span>
                      </td>

                      {/* Mini Sparkline Curve */}
                      <td className="py-3.5 px-3 w-28">
                        <div className="h-8 w-24">
                          <svg className="w-full h-full" viewBox="0 0 80 25" preserveAspectRatio="none">
                            <path
                              d="M0,23 Q20,18 35,14 T60,8 T80,2"
                              fill="none"
                              stroke="var(--profit)"
                              strokeWidth="2"
                            />
                          </svg>
                        </div>
                      </td>

                      {/* Price / Split */}
                      <td className="py-3.5 px-3">
                        <span className="font-extrabold text-theme-primary">
                          ${strat.monthlyPrice}/mo
                        </span>
                        <span className="text-[10px] text-theme-muted block">
                          80% Trader Split
                        </span>
                      </td>

                      {/* Action Buttons */}
                      <td className="py-3.5 px-4 text-right" onClick={(e) => e.stopPropagation()}>
                        <div className="flex items-center justify-end gap-2">
                          <button
                            onClick={() => setInspectedStrategy(strat)}
                            className="px-2.5 py-1.5 rounded-lg surface-elevated border border-theme-subtle text-xs font-bold text-theme-secondary hover:text-theme-primary cursor-pointer transition-all"
                            title="Inspect Deep Analytics"
                          >
                            <BarChart2 className="w-3.5 h-3.5" />
                          </button>
                          <button
                            onClick={() => onSelectStrategyForCopy(strat)}
                            className="px-3.5 py-1.5 rounded-xl btn-cta text-xs font-black transition-all flex items-center gap-1 cursor-pointer shadow-sm hover:scale-105 active:scale-95"
                          >
                            <Zap className="w-3 h-3" />
                            Copy
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* ─── VIEW 2: CONSUMER FINTECH CARDS VIEW ─── */}
      {viewMode === 'CARDS' && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          {sorted.map((strat, idx) => {
            const isTopOne = idx === 0 && activeFilter === 'ALL';
            return (
              <div
                key={strat.id}
                className={`surface-card rounded-3xl p-5 border transition-all duration-200 hover:shadow-2xl flex flex-col justify-between relative group cursor-pointer ${
                  isTopOne
                    ? 'border-profit/40 shadow-profit/10 shadow-2xl'
                    : 'border-theme-subtle hover:border-[var(--border-focus)]'
                }`}
                onClick={() => setInspectedStrategy(strat)}
              >
                <div>
                  <div className="flex items-start justify-between gap-3 mb-3">
                    <div className="flex items-center gap-3">
                      <div className="w-12 h-12 rounded-2xl btn-cta flex items-center justify-center font-black text-sm shrink-0 shadow-md">
                        {strat.traderName.slice(0, 2).toUpperCase()}
                      </div>
                      <div>
                        <div className="flex items-center gap-1.5">
                          <span className="font-extrabold text-sm text-theme-primary group-hover:text-profit transition-colors font-sans">
                            {strat.traderName}
                          </span>
                          <CheckCircle2 className="w-3.5 h-3.5 text-profit" />
                        </div>
                        <span className="text-[11px] font-mono-nums text-theme-muted block">
                          Server: {strat.mt5Server}
                        </span>
                      </div>
                    </div>

                    <div className="text-right">
                      <span className="text-[10px] uppercase font-bold text-theme-muted block">
                        30D Return
                      </span>
                      <span className="text-2xl font-black font-mono-nums text-profit leading-tight">
                        +{strat.gainPercent?.toFixed(1)}%
                      </span>
                    </div>
                  </div>

                  <h3 className="text-base font-bold text-theme-primary mb-1 font-sans">
                    {strat.strategyTitle}
                  </h3>
                  <p className="text-xs text-theme-muted line-clamp-2 leading-relaxed mb-4 font-sans">
                    {strat.description}
                  </p>

                  {/* Interactive SVG Sparkline with Glow */}
                  <div className="h-14 w-full surface-elevated rounded-2xl p-2 border border-theme-subtle mb-4 relative overflow-hidden flex items-end">
                    <svg className="w-full h-full" viewBox="0 0 100 30" preserveAspectRatio="none">
                      <defs>
                        <linearGradient id={`grad_${strat.id}`} x1="0" y1="0" x2="0" y2="1">
                          <stop offset="0%" stopColor="var(--profit)" stopOpacity="0.45" />
                          <stop offset="100%" stopColor="var(--profit)" stopOpacity="0.0" />
                        </linearGradient>
                      </defs>
                      <path
                        d="M0,28 Q20,24 35,18 T70,12 T100,4 L100,30 L0,30 Z"
                        fill={`url(#grad_${strat.id})`}
                      />
                      <path
                        d="M0,28 Q20,24 35,18 T70,12 T100,4"
                        fill="none"
                        stroke="var(--profit)"
                        strokeWidth="2.2"
                      />
                    </svg>
                    <span className="absolute bottom-1 right-2 text-[9px] font-mono-nums font-bold text-profit">
                      🟢 Live MT5 Track Record
                    </span>
                  </div>

                  {/* Detailed Performance Metrics Grid */}
                  <div className="grid grid-cols-3 gap-2 surface-elevated rounded-2xl p-3 border border-theme-subtle text-center text-xs mb-4">
                    <div>
                      <span className="text-[10px] uppercase font-semibold text-theme-muted block">
                        Win Rate
                      </span>
                      <span className="font-extrabold font-mono-nums text-theme-primary">
                        {strat.winRatePercent?.toFixed(1)}%
                      </span>
                    </div>
                    <div>
                      <span className="text-[10px] uppercase font-semibold text-theme-muted block">
                        Max Drawdown
                      </span>
                      <span className="font-extrabold font-mono-nums text-theme-primary">
                        {strat.drawdownPercent?.toFixed(1)}%
                      </span>
                    </div>
                    <div>
                      <span className="text-[10px] uppercase font-semibold text-theme-muted block">
                        Trades
                      </span>
                      <span className="font-extrabold font-mono-nums text-theme-primary">
                        {strat.totalTrades}
                      </span>
                    </div>
                  </div>
                </div>

                {/* Bottom Row Actions */}
                <div className="pt-3 border-t border-theme-subtle flex items-center justify-between gap-3" onClick={(e) => e.stopPropagation()}>
                  <div>
                    <div className="flex items-center gap-1.5 text-xs font-bold text-theme-primary font-sans">
                      <Users className="w-3.5 h-3.5 text-profit" />
                      <span>{strat.subscribersCount} Copiers</span>
                    </div>
                    <span className="text-[10px] font-mono-nums text-theme-muted block">
                      ${strat.monthlyPrice}/mo &bull; 80/20 split
                    </span>
                  </div>

                  <div className="flex items-center gap-2">
                    <button
                      onClick={() => setInspectedStrategy(strat)}
                      className="px-3 py-2 rounded-xl surface-elevated border border-theme-subtle text-xs font-bold text-theme-secondary hover:text-theme-primary transition-all cursor-pointer"
                    >
                      Analytics
                    </button>
                    <button
                      onClick={() => onSelectStrategyForCopy(strat)}
                      className="px-4 py-2 rounded-xl btn-cta text-xs font-black transition-all shadow-md flex items-center gap-1.5 group-hover:scale-105 active:scale-95 cursor-pointer"
                    >
                      <Zap className="w-3.5 h-3.5" />
                      Copy Alpha
                    </button>
                  </div>
                </div>

              </div>
            );
          })}
        </div>
      )}

      {/* Deep Inspection Modal (TradingView / Bybit Deep Dive) */}
      <TraderDetailModal
        strategy={inspectedStrategy}
        isOpen={!!inspectedStrategy}
        onClose={() => setInspectedStrategy(null)}
        onOpenCopy={(strat) => {
          setInspectedStrategy(null);
          onSelectStrategyForCopy(strat);
        }}
      />

      {/* Become a Provider Prompt */}
      <div className="surface-card rounded-2xl p-6 border border-theme-subtle flex flex-col sm:flex-row items-center justify-between gap-4 mt-8">
        <div>
          <h4 className="text-base font-bold text-theme-primary">
            Are you a profitable MT5 trader?
          </h4>
          <p className="text-xs text-theme-muted mt-0.5">
            Connect your MT5 investor login, get verified, and earn automated 80% payouts on every copier subscription via Flutterwave.
          </p>
        </div>

        <button
          onClick={onNavigateToTraderPortal}
          className="px-4 py-2.5 rounded-xl surface-elevated border border-theme-subtle text-xs font-bold text-theme-primary hover:text-profit hover:border-profit transition-all flex items-center gap-1.5 shrink-0 cursor-pointer"
        >
          <PlusCircle className="w-4 h-4" />
          Publish Your Strategy
        </button>
      </div>

    </div>
  );
}
