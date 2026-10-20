'use client';

import React, { useState, useEffect } from 'react';
import { useTrading } from '@/context/TradingContext';
import { 
  Zap, 
  TrendingUp, 
  TrendingDown, 
  Clock, 
  ArrowUpRight, 
  Flame, 
  ShieldCheck, 
  CheckCircle2,
  Filter,
  Volume2
} from 'lucide-react';

interface PulseTrade {
  id: string;
  traderName: string;
  traderAvatar: string;
  strategyTitle: string;
  symbol: string;
  type: 'BUY' | 'SELL';
  lots: number;
  openPrice: number;
  currentPrice: number;
  profit: number;
  pips: number;
  timestamp: string;
  copiersCount: number;
  isHot?: boolean;
}

const INITIAL_PULSE_TRADES: PulseTrade[] = [
  {
    id: 'pt_1',
    traderName: 'Apex Gold Algo',
    traderAvatar: 'AG',
    strategyTitle: 'Apex XAU Scalper',
    symbol: 'XAUUSD',
    type: 'BUY',
    lots: 1.0,
    openPrice: 2652.40,
    currentPrice: 2658.20,
    profit: 580.0,
    pips: 58,
    timestamp: '4s ago',
    copiersCount: 342,
    isHot: true,
  },
  {
    id: 'pt_2',
    traderName: 'Marco Forex Pro',
    traderAvatar: 'MF',
    strategyTitle: 'London Session Alpha',
    symbol: 'EURUSD',
    type: 'BUY',
    lots: 2.5,
    openPrice: 1.0842,
    currentPrice: 1.0868,
    profit: 650.0,
    pips: 26,
    timestamp: '18s ago',
    copiersCount: 189,
    isHot: true,
  },
  {
    id: 'pt_3',
    traderName: 'Valkyrie Trend',
    traderAvatar: 'VT',
    strategyTitle: 'US30 High Volatility',
    symbol: 'US30',
    type: 'SELL',
    lots: 0.5,
    openPrice: 43210,
    currentPrice: 43120,
    profit: 450.0,
    pips: 90,
    timestamp: '42s ago',
    copiersCount: 215,
  },
  {
    id: 'pt_4',
    traderName: 'Titan Quantum',
    traderAvatar: 'TQ',
    strategyTitle: 'Titan Multi-Currency',
    symbol: 'GBPUSD',
    type: 'BUY',
    lots: 1.2,
    openPrice: 1.2985,
    currentPrice: 1.3012,
    profit: 324.0,
    pips: 27,
    timestamp: '1m ago',
    copiersCount: 128,
  },
  {
    id: 'pt_5',
    traderName: 'Gold Horizon',
    traderAvatar: 'GH',
    strategyTitle: 'Gold Intraday Pullback',
    symbol: 'XAUUSD',
    type: 'BUY',
    lots: 0.8,
    openPrice: 2650.10,
    currentPrice: 2654.80,
    profit: 376.0,
    pips: 47,
    timestamp: '2m ago',
    copiersCount: 94,
  },
];

interface PulseFeedViewProps {
  onQuickCopy: (strategyTitle: string) => void;
}

export default function PulseFeedView({ onQuickCopy }: PulseFeedViewProps) {
  const [trades, setTrades] = useState<PulseTrade[]>(INITIAL_PULSE_TRADES);
  const [filter, setFilter] = useState<'ALL' | 'HOT' | 'GOLD'>('ALL');
  const [liveCounter, setLiveCounter] = useState(1420);
  const [mirroredId, setMirroredId] = useState<string | null>(null);

  // Simulate live incoming trades popping up in real time (FOMO style!)
  useEffect(() => {
    const interval = setInterval(() => {
      setLiveCounter((prev) => prev + (Math.random() > 0.5 ? 1 : -1));

      const symbols = ['XAUUSD', 'EURUSD', 'GBPUSD', 'US30', 'USDJPY'];
      const sym = symbols[Math.floor(Math.random() * symbols.length)];
      const isBuy = Math.random() > 0.4;
      const lots = [0.2, 0.5, 1.0, 1.5, 2.0][Math.floor(Math.random() * 5)];
      const profit = Math.floor(120 + Math.random() * 650);

      const newTrade: PulseTrade = {
        id: `pt_${Date.now()}`,
        traderName: ['Apex Gold Algo', 'Marco Forex Pro', 'Titan Quantum', 'Valkyrie Trend'][
          Math.floor(Math.random() * 4)
        ],
        traderAvatar: 'TX',
        strategyTitle: `${sym} Momentum Alpha`,
        symbol: sym,
        type: isBuy ? 'BUY' : 'SELL',
        lots,
        openPrice: sym === 'XAUUSD' ? 2653.2 : 1.0855,
        currentPrice: sym === 'XAUUSD' ? 2657.4 : 1.0882,
        profit,
        pips: Math.floor(15 + Math.random() * 50),
        timestamp: 'Just now',
        copiersCount: Math.floor(80 + Math.random() * 260),
        isHot: profit > 400,
      };

      setTrades((prev) => [newTrade, ...prev.slice(0, 14)]);
    }, 6000);

    return () => clearInterval(interval);
  }, []);

  const handleMirror = (trade: PulseTrade) => {
    setMirroredId(trade.id);
    setTimeout(() => setMirroredId(null), 2000);
    onQuickCopy(trade.strategyTitle);
  };

  const filteredTrades = trades.filter((t) => {
    if (filter === 'HOT') return t.isHot;
    if (filter === 'GOLD') return t.symbol === 'XAUUSD';
    return true;
  });

  return (
    <div className="space-y-6 max-w-5xl mx-auto pb-16">
      
      {/* Top Banner with Pulse Metrics */}
      <div className="surface-card rounded-2xl p-4 sm:p-6 border border-theme-subtle shadow-xl flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <span className="w-2.5 h-2.5 rounded-full bg-profit animate-pulse" />
            <h1 className="text-xl sm:text-2xl font-black tracking-tight text-theme-primary">
              The Alpha Pulse Feed
            </h1>
            <span className="px-2 py-0.5 rounded-full text-[10px] font-mono-nums font-bold badge-profit">
              LIVE MT5 FEED
            </span>
          </div>
          <p className="text-xs text-theme-muted mt-1">
            Real-time trade executions from audited master accounts. Mirror any trade or auto-copy the provider with one tap.
          </p>
        </div>

        {/* Live Counters */}
        <div className="flex items-center gap-3">
          <div className="surface-elevated px-3 py-2 rounded-xl border border-theme-subtle text-right">
            <span className="text-[10px] uppercase font-bold text-theme-muted block">
              Copiers Online
            </span>
            <span className="text-sm font-mono-nums font-extrabold text-profit">
              🟢 {liveCounter.toLocaleString()}
            </span>
          </div>

          <div className="surface-elevated px-3 py-2 rounded-xl border border-theme-subtle text-right">
            <span className="text-[10px] uppercase font-bold text-theme-muted block">
              Avg Latency
            </span>
            <span className="text-sm font-mono-nums font-extrabold text-theme-primary">
              ⚡ 14ms
            </span>
          </div>
        </div>
      </div>

      {/* Interactive Filter Pills */}
      <div className="flex items-center justify-between gap-3 overflow-x-auto pb-1">
        <div className="flex items-center gap-2">
          <button
            onClick={() => setFilter('ALL')}
            className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer ${
              filter === 'ALL'
                ? 'btn-cta shadow-md'
                : 'surface-card text-theme-muted hover:text-theme-primary border border-theme-subtle'
            }`}
          >
            ⚡ All Executions ({trades.length})
          </button>
          <button
            onClick={() => setFilter('HOT')}
            className={`px-3 py-1.5 rounded-xl text-xs font-bold flex items-center gap-1.5 transition-all cursor-pointer ${
              filter === 'HOT'
                ? 'bg-amber-500 text-black shadow-md'
                : 'surface-card text-theme-muted hover:text-theme-primary border border-theme-subtle'
            }`}
          >
            <Flame className="w-3.5 h-3.5 text-amber-400" />
            Big Wins &gt;$400
          </button>
          <button
            onClick={() => setFilter('GOLD')}
            className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer ${
              filter === 'GOLD'
                ? 'btn-cta shadow-md'
                : 'surface-card text-theme-muted hover:text-theme-primary border border-theme-subtle'
            }`}
          >
            🥇 XAUUSD / Gold Only
          </button>
        </div>

        <span className="text-[11px] font-mono-nums text-theme-muted hidden sm:inline-block">
          Auto-updating every 6s
        </span>
      </div>

      {/* Live Stream List */}
      <div className="space-y-3">
        {filteredTrades.map((trade) => {
          const isCopied = mirroredId === trade.id;
          return (
            <div
              key={trade.id}
              className="surface-card rounded-2xl p-4 sm:p-5 border border-theme-subtle hover:border-[var(--border-focus)] transition-all shadow-md flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 group"
            >
              {/* Left Info: Provider & Pair */}
              <div className="flex items-center gap-3.5">
                <div className="w-10 h-10 rounded-xl surface-elevated border border-theme-subtle flex items-center justify-center font-black text-xs text-profit shrink-0">
                  {trade.symbol.slice(0, 3)}
                </div>

                <div>
                  <div className="flex items-center gap-2">
                    <span className="text-sm font-extrabold text-theme-primary group-hover:text-profit transition-colors">
                      {trade.traderName}
                    </span>
                    {trade.isHot && (
                      <span className="px-1.5 py-0.2 rounded text-[9px] font-bold bg-amber-500/20 text-amber-400 border border-amber-500/30 flex items-center gap-0.5">
                        <Flame className="w-2.5 h-2.5" /> HOT
                      </span>
                    )}
                    <span className="text-[10px] text-theme-muted flex items-center gap-1">
                      <Clock className="w-3 h-3" /> {trade.timestamp}
                    </span>
                  </div>

                  <div className="flex items-center gap-2 mt-1">
                    <span
                      className={`px-2 py-0.5 rounded text-[10px] font-black uppercase tracking-wider ${
                        trade.type === 'BUY' ? 'badge-profit' : 'badge-loss'
                      }`}
                    >
                      {trade.type} {trade.lots} Lots
                    </span>
                    <span className="text-xs font-mono-nums font-bold text-theme-primary">
                      {trade.symbol}
                    </span>
                    <span className="text-[11px] font-mono-nums text-theme-muted">
                      @ {trade.openPrice.toLocaleString()}
                    </span>
                  </div>
                </div>
              </div>

              {/* Middle: Floating Gain */}
              <div className="flex items-center sm:justify-center gap-6 w-full sm:w-auto">
                <div className="text-left sm:text-right">
                  <span className="text-[10px] uppercase font-semibold text-theme-muted block">
                    Unrealized Gain
                  </span>
                  <div className="flex items-center gap-1">
                    <TrendingUp className="w-4 h-4 text-profit" />
                    <span className="text-base font-black font-mono-nums text-profit">
                      +${trade.profit.toFixed(2)}
                    </span>
                    <span className="text-[11px] font-mono-nums text-profit font-bold">
                      (+{trade.pips} pips)
                    </span>
                  </div>
                </div>

                <div className="text-left sm:text-right border-l border-theme-subtle pl-4 sm:pl-6">
                  <span className="text-[10px] uppercase font-semibold text-theme-muted block">
                    Copiers In Trade
                  </span>
                  <span className="text-xs font-mono-nums font-bold text-theme-primary">
                    👥 {trade.copiersCount} accounts
                  </span>
                </div>
              </div>

              {/* Right: Instant Mirror Button */}
              <div className="w-full sm:w-auto flex justify-end">
                <button
                  onClick={() => handleMirror(trade)}
                  className={`w-full sm:w-auto px-4 py-2.5 rounded-xl text-xs font-black transition-all flex items-center justify-center gap-1.5 cursor-pointer shadow-md ${
                    isCopied
                      ? 'bg-profit text-black'
                      : 'btn-cta hover:scale-105 active:scale-95'
                  }`}
                >
                  {isCopied ? (
                    <>
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      Mirrored to MT5!
                    </>
                  ) : (
                    <>
                      <Zap className="w-3.5 h-3.5" />
                      Mirror Trade
                    </>
                  )}
                </button>
              </div>
            </div>
          );
        })}
      </div>

    </div>
  );
}
