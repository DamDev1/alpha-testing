'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useTrading } from '@/context/TradingContext';
import { TraderStrategy } from '@/types';
import { Button, Card, Badge } from '@/components/ui';
import {
  Users,
  Zap,
  Search,
  CheckCircle2,
  Clock,
  ArrowUpRight,
  ArrowDownRight,
  Eye,
} from 'lucide-react';

interface BrowseTradersProps {
  onSubscribe: (strategy: TraderStrategy) => void;
}

export default function BrowseTraders({ onSubscribe }: BrowseTradersProps) {
  const { strategies } = useTrading();
  const [searchQuery, setSearchQuery] = useState('');

  // Strictly verified database strategies only (zero demo data)
  const verifiedStrategies = strategies.filter((s) => s.verifiedStatus === 'VERIFIED');

  const filtered = verifiedStrategies.filter((s) => {
    const q = searchQuery.toLowerCase();
    return (
      s.strategyTitle.toLowerCase().includes(q) ||
      s.traderName.toLowerCase().includes(q)
    );
  });

  const sorted = [...filtered].sort((a, b) => {
    if (a.isFeatured && !b.isFeatured) return -1;
    if (!a.isFeatured && b.isFeatured) return 1;
    return (b.gainPercent || 0) - (a.gainPercent || 0);
  });

  return (
    <div className="space-y-6 animate-fade-in">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight text-alpha-black">
          Browse Verified Traders
        </h1>
        <p className="text-sm text-alpha-navy/70 mt-1">
          Inspect live-verified MT5 master traders and subscribe with 30-day win protection.
        </p>
      </div>

      {/* Search */}
      <div className="relative max-w-md">
        <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-alpha-navy/60" />
        <input
          type="text"
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          placeholder="Search by trader name or strategy..."
          className="w-full pl-10 pr-4 py-2.5 rounded-lg border border-alpha-border bg-alpha-white text-base sm:text-sm text-alpha-black placeholder:text-alpha-navy/50 focus:outline-none focus:border-alpha-navy transition-colors"
        />
      </div>

      <p className="text-xs text-alpha-navy/70">
        Showing <span className="font-semibold text-alpha-black">{sorted.length}</span> verified traders
      </p>

      {sorted.length > 0 ? (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {sorted.map((strat) => (
            <TraderCard
              key={strat.id}
              strategy={strat}
              onSubscribe={() => onSubscribe(strat)}
            />
          ))}
        </div>
      ) : (
        <Card className="text-center py-16">
          <Users className="w-8 h-8 text-alpha-navy/50 mx-auto mb-2" />
          <p className="text-sm font-semibold text-alpha-black">No verified traders found</p>
          <p className="text-xs text-alpha-navy/70 mt-1">
            Verified master traders will appear here once approved by Admin.
          </p>
        </Card>
      )}
    </div>
  );
}

function TraderCard({
  strategy,
  onSubscribe,
}: {
  strategy: TraderStrategy;
  onSubscribe: () => void;
}) {
  const router = useRouter();
  const lastTrade = strategy.lastTrade || null;
  const isProfit = lastTrade ? lastTrade.profit >= 0 : true;

  return (
    <Card
      hoverable
      padding="md"
      onClick={() => router.push(`/dashboard/traders/${strategy.id}`)}
      className="cursor-pointer group flex flex-col justify-between"
    >
      <div>
        <div className="flex items-start justify-between gap-3 mb-3">
          <div className="flex min-w-0 items-center gap-3">
            <div className="w-10 h-10 rounded-lg bg-alpha-navy text-alpha-white flex items-center justify-center font-bold text-sm shrink-0">
              {strategy.traderName.slice(0, 2).toUpperCase()}
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-1.5 flex-wrap">
                <span className="text-sm font-semibold text-alpha-black truncate">
                  {strategy.traderName}
                </span>
                <CheckCircle2 className="w-3.5 h-3.5 text-alpha-navy shrink-0" />
                {strategy.isFeatured && (
                  <span className="px-1.5 py-0.5 rounded bg-alpha-orange/25 text-alpha-navy text-[10px] font-bold uppercase">
                    Featured
                  </span>
                )}
              </div>
              <span className="text-xs text-alpha-navy/70 block truncate">
                {strategy.strategyTitle}
              </span>
            </div>
          </div>

          <div className="text-right shrink-0">
            <span className={`text-lg font-bold font-mono-nums leading-tight ${(strategy.gainPercent || 0) >= 0 ? 'text-alpha-navy' : 'text-red-600'}`}>
              {(strategy.gainPercent || 0) >= 0 ? `+${(strategy.gainPercent || 0).toFixed(1)}%` : `${(strategy.gainPercent || 0).toFixed(1)}%`}
            </span>
            <span className="text-[10px] text-alpha-navy/70 block">Live Return</span>
          </div>
        </div>

        {lastTrade && (
          <div className="mb-3 p-2.5 rounded-lg bg-alpha-border/30 flex items-center justify-between text-xs">
            <span className="text-[10px] uppercase font-semibold text-alpha-navy/70 flex items-center gap-1">
              <Clock className="w-3 h-3" />
              Last Trade:
            </span>
            <div className="flex items-center gap-2">
              <span className="font-semibold font-mono-nums text-alpha-black">
                {lastTrade.type} {lastTrade.symbol}
              </span>
              <Badge
                variant={isProfit ? 'profit' : 'loss'}
                size="xs"
                icon={isProfit ? <ArrowUpRight className="w-3 h-3" /> : <ArrowDownRight className="w-3 h-3" />}
              >
                <span className="font-mono-nums">
                  {isProfit ? `+$${lastTrade.profit.toFixed(2)}` : `-$${Math.abs(lastTrade.profit).toFixed(2)}`}
                </span>
              </Badge>
            </div>
          </div>
        )}

        <p className="text-xs text-alpha-navy/70 leading-relaxed line-clamp-2 mb-4">
          {strategy.description}
        </p>

        <div className="grid grid-cols-3 gap-1.5 sm:gap-2 rounded-lg border border-alpha-border bg-alpha-border/25 p-2.5 sm:p-3 text-center text-xs mb-4">
          <div className="min-w-0">
            <span className="text-[10px] uppercase font-semibold text-alpha-navy/70 block truncate">Win Rate</span>
            <span className="font-bold font-mono-nums text-alpha-navy">
              {(strategy.winRatePercent || 0).toFixed(1)}%
            </span>
          </div>
          <div className="min-w-0">
            <span className="text-[10px] uppercase font-semibold text-alpha-navy/70 block truncate">Drawdown</span>
            <span className="font-bold font-mono-nums text-alpha-black">
              {(strategy.drawdownPercent || 0).toFixed(1)}%
            </span>
          </div>
          <div className="min-w-0">
            <span className="text-[10px] uppercase font-semibold text-alpha-navy/70 block truncate">Copiers</span>
            <span className="font-bold font-mono-nums text-alpha-black">
              {strategy.subscribersCount || 0}
            </span>
          </div>
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2.5 pt-3 border-t border-alpha-border">
        <div>
          <span className="text-base font-bold font-mono-nums text-alpha-black">
            ${strategy.monthlyPrice}
          </span>
          <span className="text-xs text-alpha-navy/70"> /month</span>
        </div>

        <div className="flex items-center gap-2">
          <Link
            href={`/dashboard/traders/${strategy.id}`}
            onClick={(e) => e.stopPropagation()}
            className="px-3 py-1.5 rounded-lg border border-alpha-border bg-alpha-white text-xs font-medium flex items-center gap-1 text-alpha-navy hover:bg-alpha-border/30 transition-colors"
          >
            <Eye className="w-3.5 h-3.5" />
            <span>View</span>
          </Link>

          <Button
            size="sm"
            onClick={(e) => {
              e.stopPropagation();
              onSubscribe();
            }}
            leftIcon={<Zap className="w-3.5 h-3.5" />}
          >
            Subscribe
          </Button>
        </div>
      </div>
    </Card>
  );
}
