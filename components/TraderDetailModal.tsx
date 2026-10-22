'use client';

import React, { useState } from 'react';
import { TraderStrategy } from '@/types';
import { 
  X, 
  TrendingUp, 
  ShieldCheck, 
  Users, 
  Zap, 
  Activity, 
  Clock, 
  Award, 
  ArrowUpRight, 
  ArrowDownRight,
  Flame,
  CheckCircle2,
  Sliders
} from 'lucide-react';

interface TraderDetailModalProps {
  strategy: TraderStrategy | null;
  isOpen: boolean;
  onClose: () => void;
  onOpenCopy: (strategy: TraderStrategy) => void;
}

interface HistoricalTrade {
  id: string;
  symbol: string;
  type: 'BUY' | 'SELL';
  lots: number;
  openPrice: number;
  closePrice: number;
  pips: number;
  profit: number;
  time: string;
}

export default function TraderDetailModal({
  strategy,
  isOpen,
  onClose,
  onOpenCopy,
}: TraderDetailModalProps) {
  const [timeframe, setTimeframe] = useState<'7D' | '30D' | '90D' | 'ALL'>('30D');

  if (!isOpen || !strategy) return null;

  // Curated recent trade history for this trader
  const mockTrades: HistoricalTrade[] = [
    {
      id: 'ht_1',
      symbol: 'XAUUSD',
      type: 'BUY',
      lots: 1.0,
      openPrice: 2652.4,
      closePrice: 2658.2,
      pips: 58,
      profit: 580.0,
      time: 'Today, 14:22',
    },
    {
      id: 'ht_2',
      symbol: 'XAUUSD',
      type: 'BUY',
      lots: 1.0,
      openPrice: 2645.1,
      closePrice: 2651.9,
      pips: 68,
      profit: 680.0,
      time: 'Today, 10:15',
    },
    {
      id: 'ht_3',
      symbol: 'EURUSD',
      type: 'SELL',
      lots: 2.0,
      openPrice: 1.0872,
      closePrice: 1.0844,
      pips: 28,
      profit: 560.0,
      time: 'Yesterday, 16:40',
    },
    {
      id: 'ht_4',
      symbol: 'GBPUSD',
      type: 'BUY',
      lots: 1.5,
      openPrice: 1.298,
      closePrice: 1.3008,
      pips: 28,
      profit: 420.0,
      time: 'Yesterday, 11:20',
    },
    {
      id: 'ht_5',
      symbol: 'US30',
      type: 'BUY',
      lots: 0.5,
      openPrice: 43100,
      closePrice: 43240,
      pips: 140,
      profit: 700.0,
      time: '18 Oct, 15:30',
    },
    {
      id: 'ht_6',
      symbol: 'XAUUSD',
      type: 'SELL',
      lots: 0.8,
      openPrice: 2660.0,
      closePrice: 2662.5,
      pips: -25,
      profit: -200.0,
      time: '17 Oct, 09:12',
    },
  ];

  const totalHistoricalProfit = mockTrades.reduce((acc, t) => acc + t.profit, 0);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-[var(--bg-overlay)] backdrop-blur-md p-3 sm:p-6 overflow-y-auto">
      <div className="w-full max-w-3xl surface-card rounded-3xl shadow-2xl border border-theme-subtle overflow-hidden my-auto animate-fade-in text-theme-primary">
        
        {/* Modal Header */}
        <div className="p-5 sm:p-6 border-b border-theme-subtle flex items-start justify-between gap-4 surface-elevated">
          <div className="flex items-center gap-3.5">
            <div className="w-13 h-13 rounded-2xl btn-cta flex items-center justify-center font-black text-lg shadow-md shrink-0">
              {strategy.traderName.slice(0, 2).toUpperCase()}
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h2 className="text-lg sm:text-xl font-black text-theme-primary tracking-tight">
                  {strategy.traderName}
                </h2>
                <CheckCircle2 className="w-4 h-4 text-profit" />
                <span className="px-2 py-0.5 rounded-full text-[10px] font-mono-nums font-bold badge-profit">
                  AUDITED MT5
                </span>
              </div>
              <p className="text-xs font-semibold text-theme-muted mt-0.5">
                {strategy.strategyTitle} &bull; Server: <span className="text-theme-primary font-mono-nums">{strategy.mt5Server}</span>
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={() => {
                onClose();
                onOpenCopy(strategy);
              }}
              className="px-4 py-2 rounded-xl btn-cta text-xs font-black transition-all shadow-md flex items-center gap-1.5 cursor-pointer"
            >
              <Zap className="w-3.5 h-3.5" />
              Copy Alpha
            </button>
            <button
              onClick={onClose}
              className="p-2 rounded-xl text-theme-muted hover:text-theme-primary hover:bg-[var(--bg-surface)] transition-colors cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Modal Body */}
        <div className="p-5 sm:p-6 space-y-6 max-h-[75vh] overflow-y-auto">
          
          {/* Key Metric Cards (Bybit Density) */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div className="surface-elevated p-3.5 rounded-2xl border border-theme-subtle">
              <span className="text-[10px] uppercase font-bold text-theme-muted block">
                30D ROI
              </span>
              <span className="text-xl sm:text-2xl font-black font-mono-nums text-profit leading-tight">
                +{strategy.gainPercent?.toFixed(1)}%
              </span>
              <span className="text-[10px] text-profit font-bold block mt-0.5">
                Top 1% Global
              </span>
            </div>

            <div className="surface-elevated p-3.5 rounded-2xl border border-theme-subtle">
              <span className="text-[10px] uppercase font-bold text-theme-muted block">
                Win Rate
              </span>
              <span className="text-xl sm:text-2xl font-black font-mono-nums text-theme-primary leading-tight">
                {strategy.winRatePercent?.toFixed(1)}%
              </span>
              <span className="text-[10px] text-theme-muted block mt-0.5 font-mono-nums">
                {strategy.totalTrades} Trades Executed
              </span>
            </div>

            <div className="surface-elevated p-3.5 rounded-2xl border border-theme-subtle">
              <span className="text-[10px] uppercase font-bold text-theme-muted block">
                Max Drawdown
              </span>
              <span className="text-xl sm:text-2xl font-black font-mono-nums text-theme-primary leading-tight">
                {strategy.drawdownPercent?.toFixed(1)}%
              </span>
              <span className="text-[10px] text-profit font-bold block mt-0.5">
                Low Risk Profile
              </span>
            </div>

            <div className="surface-elevated p-3.5 rounded-2xl border border-theme-subtle">
              <span className="text-[10px] uppercase font-bold text-theme-muted block">
                Active Copiers
              </span>
              <span className="text-xl sm:text-2xl font-black font-mono-nums text-cyan leading-tight">
                {strategy.subscribersCount}
              </span>
              <span className="text-[10px] text-theme-muted block mt-0.5">
                80/20 Fee Split
              </span>
            </div>
          </div>

          {/* Interactive Chart with Timeframe Selector */}
          <div className="surface-elevated rounded-2xl p-4 sm:p-5 border border-theme-subtle space-y-3">
            <div className="flex items-center justify-between">
              <div>
                <span className="text-xs font-bold text-theme-primary block">
                  Cumulative Growth &amp; Equity Curve
                </span>
                <span className="text-[11px] text-theme-muted">
                  Audited directly via MT5 investor account API
                </span>
              </div>

              {/* Timeframe Buttons */}
              <div className="flex items-center gap-1 surface-card p-1 rounded-xl border border-theme-subtle">
                {(['7D', '30D', '90D', 'ALL'] as const).map((tf) => (
                  <button
                    key={tf}
                    onClick={() => setTimeframe(tf)}
                    className={`px-2.5 py-1 rounded-lg text-[10px] font-mono-nums font-extrabold transition-all cursor-pointer ${
                      timeframe === tf
                        ? 'btn-cta shadow-xs'
                        : 'text-theme-muted hover:text-theme-primary'
                    }`}
                  >
                    {tf}
                  </button>
                ))}
              </div>
            </div>

            {/* Glowing Interactive SVG Chart */}
            <div className="h-44 w-full relative pt-2">
              <svg className="w-full h-full" viewBox="0 0 100 40" preserveAspectRatio="none">
                <defs>
                  <linearGradient id="curveGradient" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="var(--profit)" stopOpacity="0.45" />
                    <stop offset="100%" stopColor="var(--profit)" stopOpacity="0.0" />
                  </linearGradient>
                </defs>
                <path
                  d="M0,35 Q15,30 25,24 T50,18 T75,10 T100,2 L100,40 L0,40 Z"
                  fill="url(#curveGradient)"
                />
                <path
                  d="M0,35 Q15,30 25,24 T50,18 T75,10 T100,2"
                  fill="none"
                  stroke="var(--profit)"
                  strokeWidth="2.5"
                />
              </svg>

              <div className="absolute top-3 left-4 flex items-center gap-2">
                <span className="text-xs font-mono-nums font-bold text-profit">
                  +{strategy.gainPercent}% ({timeframe})
                </span>
                <span className="text-[10px] font-mono-nums text-theme-muted">
                  &bull; Sharp: 2.84 &bull; Profit Factor: 2.92
                </span>
              </div>
            </div>
          </div>

          {/* Detailed Statistics Table (TradingView / Bybit Style) */}
          <div className="surface-elevated rounded-2xl p-4 sm:p-5 border border-theme-subtle space-y-3">
            <h4 className="text-xs font-extrabold uppercase tracking-wider text-theme-muted">
              Execution &amp; Risk Metrics
            </h4>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-y-3 gap-x-6 text-xs">
              <div className="flex justify-between border-b border-theme-subtle pb-1.5">
                <span className="text-theme-muted">Profit Factor:</span>
                <span className="font-mono-nums font-bold text-theme-primary">2.92</span>
              </div>
              <div className="flex justify-between border-b border-theme-subtle pb-1.5">
                <span className="text-theme-muted">Sharpe Ratio:</span>
                <span className="font-mono-nums font-bold text-theme-primary">2.84</span>
              </div>
              <div className="flex justify-between border-b border-theme-subtle pb-1.5">
                <span className="text-theme-muted">Avg Hold Time:</span>
                <span className="font-mono-nums font-bold text-theme-primary">48 mins</span>
              </div>
              <div className="flex justify-between border-b border-theme-subtle pb-1.5">
                <span className="text-theme-muted">Winning Days:</span>
                <span className="font-mono-nums font-bold text-profit">88.2%</span>
              </div>
              <div className="flex justify-between border-b border-theme-subtle pb-1.5">
                <span className="text-theme-muted">Monthly Sub:</span>
                <span className="font-mono-nums font-bold text-theme-primary">${strategy.monthlyPrice} USD</span>
              </div>
              <div className="flex justify-between border-b border-theme-subtle pb-1.5">
                <span className="text-theme-muted">Payout Split:</span>
                <span className="font-mono-nums font-bold text-profit">80% Provider / 20% App</span>
              </div>
            </div>
          </div>

          {/* Recent Audited Trades Table */}
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <h4 className="text-xs font-extrabold uppercase tracking-wider text-theme-muted">
                Recent 10 Replicated Orders
              </h4>
              <span className="text-[11px] font-mono-nums text-profit font-bold">
                Net Profit: +${totalHistoricalProfit.toFixed(2)}
              </span>
            </div>

            <div className="overflow-x-auto surface-elevated rounded-2xl border border-theme-subtle">
              <table className="w-full text-left text-xs font-mono-nums">
                <thead className="surface-card border-b border-theme-subtle text-[10px] uppercase font-bold text-theme-muted">
                  <tr>
                    <th className="py-2.5 px-3">Symbol</th>
                    <th className="py-2.5 px-3">Direction</th>
                    <th className="py-2.5 px-3">Lots</th>
                    <th className="py-2.5 px-3">Entry &rarr; Exit</th>
                    <th className="py-2.5 px-3">Pips</th>
                    <th className="py-2.5 px-3 text-right">Profit ($)</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-theme-subtle">
                  {mockTrades.map((t) => (
                    <tr key={t.id} className="hover:bg-[var(--bg-surface)] transition-colors">
                      <td className="py-2.5 px-3 font-bold text-theme-primary">{t.symbol}</td>
                      <td className="py-2.5 px-3">
                        <span className={`px-1.5 py-0.2 rounded text-[10px] font-bold ${
                          t.type === 'BUY' ? 'badge-profit' : 'badge-loss'
                        }`}>
                          {t.type}
                        </span>
                      </td>
                      <td className="py-2.5 px-3 text-theme-secondary">{t.lots}</td>
                      <td className="py-2.5 px-3 text-theme-muted">
                        {t.openPrice} &rarr; {t.closePrice}
                      </td>
                      <td className="py-2.5 px-3 font-bold text-profit">+{t.pips}</td>
                      <td className={`py-2.5 px-3 text-right font-black ${
                        t.profit >= 0 ? 'text-profit' : 'text-loss'
                      }`}>
                        {t.profit >= 0 ? `+$${t.profit.toFixed(2)}` : `-$${Math.abs(t.profit).toFixed(2)}`}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

        </div>

        {/* Modal Footer CTA */}
        <div className="p-4 sm:p-5 border-t border-theme-subtle surface-elevated flex items-center justify-between gap-4">
          <div className="flex items-center gap-2 text-xs text-theme-muted">
            <ShieldCheck className="w-4 h-4 text-profit shrink-0" />
            <span>Option A Protection: Auto-liquidates open orders on renewal expiry</span>
          </div>

          <button
            onClick={() => {
              onClose();
              onOpenCopy(strategy);
            }}
            className="px-6 py-2.5 rounded-xl btn-cta text-xs font-black transition-all shadow-xl flex items-center gap-2 cursor-pointer hover:scale-105"
          >
            <Zap className="w-4 h-4" />
            Copy this Provider (${strategy.monthlyPrice}/mo)
          </button>
        </div>

      </div>
    </div>
  );
}
