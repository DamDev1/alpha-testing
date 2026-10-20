'use client';

import React, { useState } from 'react';
import { useTrading } from '@/context/TradingContext';
import { TraderStrategy } from '@/types';
import { 
  Search, 
  ShieldCheck, 
  PlusCircle, 
  Server,
  Zap,
  Users
} from 'lucide-react';

interface MarketplaceViewProps {
  onSelectStrategyForCopy: (strategy: TraderStrategy) => void;
  onNavigateToTraderPortal: () => void;
}

export default function MarketplaceView({
  onSelectStrategyForCopy,
  onNavigateToTraderPortal,
}: MarketplaceViewProps) {
  const { strategies, registerStrategy } = useTrading();
  const [searchQuery, setSearchQuery] = useState('');

  // Per business rules: Only VERIFIED strategies appear on public marketplace
  const verifiedStrategies = strategies.filter((s) => s.verifiedStatus === 'VERIFIED');

  const filteredStrategies = verifiedStrategies.filter((s) => {
    const q = searchQuery.toLowerCase();
    return (
      s.strategyTitle.toLowerCase().includes(q) ||
      s.traderName.toLowerCase().includes(q) ||
      s.mt5Server.toLowerCase().includes(q)
    );
  });

  return (
    <div className="space-y-6 pb-20 md:pb-12 max-w-7xl mx-auto">
      
      {/* Institutional Header */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 border-b border-theme-subtle pb-5">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-theme-primary">
            Signal Marketplace
          </h1>
          <p className="text-xs text-theme-muted mt-1">
            Audited MT5 strategy providers. Subscribe and automatically replicate trades to your master account.
          </p>
        </div>

        <button
          onClick={onNavigateToTraderPortal}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl btn-cta text-xs font-bold shadow-xs"
        >
          <PlusCircle className="w-3.5 h-3.5" />
          Publish MT5 Strategy
        </button>
      </div>

      {/* Search & Filter Bar */}
      <div className="flex items-center gap-3">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-theme-muted" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search by strategy title, trader, or broker server..."
            className="w-full pl-9 pr-4 py-2 rounded-xl border border-theme-subtle bg-[var(--bg-surface)] text-xs text-theme-primary placeholder:text-theme-muted focus:outline-none focus:border-[var(--border-focus)] transition-colors"
          />
        </div>
      </div>

      {/* Grid of Real Strategies or Clean Empty State */}
      {filteredStrategies.length === 0 ? (
        <div className="p-12 text-center border border-dashed border-theme-subtle rounded-2xl bg-[var(--bg-elevated)]/50 space-y-4">
          <div className="w-12 h-12 rounded-xl surface-elevated flex items-center justify-center mx-auto text-theme-muted">
            <Server className="w-6 h-6" />
          </div>
          <div className="max-w-md mx-auto space-y-1">
            <h3 className="text-sm font-bold text-theme-primary">
              No Verified Strategies Listed Yet
            </h3>
            <p className="text-xs text-theme-muted leading-relaxed">
              Real traders must submit their MT5 investor credentials and monthly subscription fee. Under <strong>Option 1</strong>, strategies only appear here once you approve them in the Admin portal.
            </p>
          </div>
          <div className="flex flex-col sm:flex-row items-center justify-center gap-2 pt-2">
            <button
              onClick={onNavigateToTraderPortal}
              className="px-4 py-2 rounded-xl btn-cta text-xs font-bold"
            >
              Submit Your MT5 Strategy
            </button>
            <button
              onClick={() => {
                registerStrategy({
                  traderName: 'David Kalu',
                  strategyTitle: 'Prime London Gold',
                  description: 'XAUUSD scalping on London open with strict 1:2.5 risk reward.',
                  mt5Server: 'Exness-Real14',
                  mt5Login: '8491021',
                  monthlyPrice: 40,
                  payoutBank: 'Access Bank',
                  payoutAccount: '0129481920',
                  gainPercent: 44.2,
                  drawdownPercent: 7.8,
                  winRatePercent: 72,
                });
              }}
              className="px-4 py-2 rounded-xl border border-theme-subtle hover:bg-[var(--bg-elevated)] text-xs font-semibold text-theme-secondary transition-colors"
            >
              + Create Sample Strategy for Admin Review
            </button>
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {filteredStrategies.map((strategy) => (
            <div
              key={strategy.id}
              className="p-5 rounded-2xl surface-card hover:border-[var(--border-focus)] transition-all flex flex-col justify-between"
            >
              <div>
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <div className="flex items-center gap-1.5">
                      <h3 className="font-bold text-sm text-theme-primary">
                        {strategy.strategyTitle}
                      </h3>
                      <ShieldCheck className="w-4 h-4 text-profit shrink-0" />
                    </div>
                    <span className="text-xs text-theme-muted">
                      by {strategy.traderName}
                    </span>
                  </div>

                  <div className="text-right">
                    <span className="text-lg font-black font-mono-nums text-theme-primary">
                      ${strategy.monthlyPrice}
                    </span>
                    <span className="text-[10px] text-theme-muted block font-medium">/month</span>
                  </div>
                </div>

                <p className="text-xs text-theme-secondary mt-3 line-clamp-2 leading-relaxed">
                  {strategy.description}
                </p>

                {/* Key Financial Metrics */}
                <div className="grid grid-cols-3 gap-2 mt-4 p-3 rounded-xl surface-elevated text-xs font-mono-nums">
                  <div>
                    <span className="text-[10px] text-theme-muted uppercase font-sans block">Gain</span>
                    <span className="font-bold text-profit">+{strategy.gainPercent}%</span>
                  </div>
                  <div>
                    <span className="text-[10px] text-theme-muted uppercase font-sans block">Max DD</span>
                    <span className="font-bold text-loss">{strategy.drawdownPercent}%</span>
                  </div>
                  <div>
                    <span className="text-[10px] text-theme-muted uppercase font-sans block">Win Rate</span>
                    <span className="font-bold text-theme-primary">{strategy.winRatePercent}%</span>
                  </div>
                </div>

                {/* Server info */}
                <div className="mt-3 flex items-center justify-between text-[11px] text-theme-muted font-mono-nums">
                  <span>Server: {strategy.mt5Server}</span>
                  <span className="flex items-center gap-1">
                    <Users className="w-3 h-3" />
                    {strategy.subscribersCount} copiers
                  </span>
                </div>
              </div>

              {/* Action */}
              <div className="mt-5 pt-3 border-t border-theme-subtle">
                <button
                  onClick={() => onSelectStrategyForCopy(strategy)}
                  className="w-full py-2 px-3 rounded-xl btn-cta text-xs font-bold transition-all flex items-center justify-center gap-1.5 shadow-xs"
                >
                  <Zap className="w-3.5 h-3.5 fill-current" />
                  Subscribe & Copy (${strategy.monthlyPrice}/mo)
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

    </div>
  );
}
