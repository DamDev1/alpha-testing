'use client';

import React, { useState, useMemo, useCallback } from 'react';
import { TrendingUp } from 'lucide-react';
import { ClosedTrade } from '@/types';

interface EquityPoint {
  date: string;
  gain: number;
  equity: number;
}

interface EquityGrowthChartProps {
  gainPercent?: number;
  initialBalance?: number;
  currentBalance?: number;
  currentEquity?: number;
  recentTrades?: ClosedTrade[];
  winRatePercent?: number;
  drawdownPercent?: number;
  totalTrades?: number;
}

export default function EquityGrowthChart({
  gainPercent = 0,
  initialBalance = 0,
  currentBalance,
  currentEquity,
  recentTrades = [],
  winRatePercent,
  totalTrades = 0,
}: EquityGrowthChartProps) {
  const [timeframe, setTimeframe] = useState<'7D' | '30D' | '90D' | 'ALL'>('90D');
  const [hoverIndex, setHoverIndex] = useState<number | null>(null);
  const [referenceNow] = useState(() => Date.now());

  const liveEquity = currentEquity ?? currentBalance ?? initialBalance;
  const displayStartCap = initialBalance > 0 ? initialBalance : liveEquity;

  // Build audited equity curve directly from real MT5 closed trades (no synthetic multipliers)
  const points: EquityPoint[] = useMemo(() => {
    const now = referenceNow;
    const cutoffDays =
      timeframe === '7D' ? 7 : timeframe === '30D' ? 30 : timeframe === '90D' ? 90 : 3650;
    const cutoffMs = now - cutoffDays * 24 * 60 * 60 * 1000;

    const validTrades = (Array.isArray(recentTrades) ? recentTrades : [])
      .filter((t) => {
        if (!t.closeTime) return true;
        const ts = new Date(t.closeTime.replace(' ', 'T')).getTime();
        return Number.isNaN(ts) || ts >= cutoffMs;
      })
      .slice()
      .reverse();

    if (validTrades.length > 0) {
      const windowPnl = validTrades.reduce((sum, t) => sum + Number(t.profit || 0), 0);
      const startEq = Math.max(0.01, Number((liveEquity - windowPnl).toFixed(2)));
      const firstDate = validTrades[0]?.closeTime
        ? validTrades[0].closeTime.slice(0, 10)
        : 'Start';

      const list: EquityPoint[] = [
        {
          date: firstDate,
          gain: 0,
          equity: Number(startEq.toFixed(2)),
        },
      ];

      let runningEq = startEq;
      let runningPnl = 0;
      for (const tr of validTrades) {
        const pnl = Number(tr.profit || 0);
        runningPnl += pnl;
        runningEq = Number((runningEq + pnl).toFixed(2));
        const pct = startEq > 0 ? Number(((runningPnl / startEq) * 100).toFixed(1)) : 0;
        list.push({
          date: tr.closeTime ? tr.closeTime.slice(5, 16) : 'Trade',
          gain: pct,
          equity: runningEq,
        });
      }
      return list;
    }

    const base = displayStartCap > 0 ? displayStartCap : 0;
    const endEq = liveEquity > 0 ? liveEquity : base;
    const startLabel = new Date(now - Math.min(cutoffDays, 90) * 24 * 60 * 60 * 1000).toLocaleDateString('en-US', {
      month: 'short',
      day: 'numeric',
    });
    const endLabel = new Date(now).toLocaleDateString('en-US', {
      month: 'short',
      day: 'numeric',
    });

    return [
      { date: startLabel, gain: 0, equity: Number(base.toFixed(2)) },
      { date: endLabel, gain: Number((gainPercent || 0).toFixed(1)), equity: Number(endEq.toFixed(2)) },
    ];
  }, [timeframe, recentTrades, liveEquity, displayStartCap, gainPercent, referenceNow]);

  // SVG Coordinates calculation
  const svgWidth = 700;
  const svgHeight = 220;
  const paddingX = 15;
  const paddingY = 25;

  const gains = points.map((p) => p.gain);
  const minGain = Math.min(0, ...gains);
  const maxGain = Math.max(minGain + 1, ...gains) * 1.08;

  const getX = useCallback(
    (index: number) =>
      paddingX + (index / Math.max(1, points.length - 1)) * (svgWidth - paddingX * 2),
    [points.length]
  );

  const getY = useCallback(
    (val: number) => {
      const ratio = (val - minGain) / (maxGain - minGain || 1);
      return svgHeight - paddingY - ratio * (svgHeight - paddingY * 2);
    },
    [minGain, maxGain]
  );

  // Build SVG Path
  const linePath = useMemo(() => {
    return points
      .map((p, i) => `${i === 0 ? 'M' : 'L'} ${getX(i).toFixed(1)} ${getY(p.gain).toFixed(1)}`)
      .join(' ');
  }, [points, getX, getY]);

  const areaPath = useMemo(() => {
    const bottomY = svgHeight - paddingY;
    return `${linePath} L ${getX(points.length - 1).toFixed(1)} ${bottomY} L ${getX(0).toFixed(1)} ${bottomY} Z`;
  }, [linePath, points.length, getX]);

  const activePoint = hoverIndex !== null && points[hoverIndex] ? points[hoverIndex] : points[points.length - 1];
  const isPositiveActive = activePoint.gain >= 0;

  return (
    <div className="surface-card rounded-2xl p-4 sm:p-5 border border-theme-subtle space-y-4">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-theme-subtle">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <TrendingUp className="w-4 h-4 text-profit shrink-0" />
            <span className="text-xs font-bold text-theme-primary uppercase tracking-wider">
              Equity Growth &amp; Profit Curve
            </span>
            <span className="badge-profit px-2 py-0.5 rounded-full text-[10px] font-bold">
              Verified MT5 Ledger
            </span>
          </div>
          <div className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5 mt-1">
            <span className={`text-xl sm:text-2xl font-black font-mono-nums leading-none ${isPositiveActive ? 'text-profit' : 'text-loss'}`}>
              {isPositiveActive ? `+${activePoint.gain}%` : `${activePoint.gain}%`}
            </span>
            <span className="text-xs text-theme-muted font-mono-nums">
              (${activePoint.equity.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} Equity)
            </span>
            <span className="text-[11px] text-theme-muted">&bull; {activePoint.date}</span>
          </div>
        </div>

        {/* Timeframe Pills */}
        <div className="flex max-w-full overflow-x-auto items-center gap-1.5 surface-elevated p-1 rounded-xl shrink-0 self-start sm:self-auto text-xs font-mono-nums font-bold">
          {(['7D', '30D', '90D', 'ALL'] as const).map((tf) => (
            <button
              key={tf}
              type="button"
              onClick={() => {
                setTimeframe(tf);
                setHoverIndex(null);
              }}
              className={`px-3 py-1 rounded-lg transition-all cursor-pointer shrink-0 ${
                timeframe === tf
                  ? 'badge-profit font-black shadow-sm'
                  : 'text-theme-muted hover:text-theme-primary'
              }`}
            >
              {tf}
            </button>
          ))}
        </div>
      </div>

      {/* SVG Interactive Chart */}
      <div className="relative w-full select-none">
        <svg
          viewBox={`0 0 ${svgWidth} ${svgHeight}`}
          className="w-full h-[170px] sm:h-[220px] overflow-visible"
          onMouseLeave={() => setHoverIndex(null)}
        >
          <defs>
            <linearGradient id="equityGradient" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#00f576" stopOpacity="0.28" />
              <stop offset="60%" stopColor="#00f576" stopOpacity="0.08" />
              <stop offset="100%" stopColor="#00f576" stopOpacity="0.00" />
            </linearGradient>
          </defs>

          {/* Dotted Horizontal Grid lines */}
          {[0.25, 0.5, 0.75].map((pct) => {
            const y = svgHeight - paddingY - pct * (svgHeight - paddingY * 2);
            return (
              <line
                key={pct}
                x1={paddingX}
                y1={y}
                x2={svgWidth - paddingX}
                y2={y}
                stroke="var(--border-subtle)"
                strokeDasharray="4 4"
                strokeWidth="1"
              />
            );
          })}

          {/* Gradient Filled Area */}
          <path d={areaPath} fill="url(#equityGradient)" />

          {/* Line Path */}
          <path
            d={linePath}
            fill="none"
            stroke="#00f576"
            strokeWidth="2.5"
            strokeLinecap="round"
            strokeLinejoin="round"
          />

          {/* Hover Crosshair & Dot */}
          {hoverIndex !== null && (
            <>
              {/* Vertical guideline */}
              <line
                x1={getX(hoverIndex)}
                y1={paddingY}
                x2={getX(hoverIndex)}
                y2={svgHeight - paddingY}
                stroke="#00f576"
                strokeWidth="1.2"
                strokeDasharray="2 2"
                opacity="0.8"
              />

              {/* Dot */}
              <circle
                cx={getX(hoverIndex)}
                cy={getY(points[hoverIndex].gain)}
                r="5"
                fill="#00f576"
                stroke="#05080c"
                strokeWidth="2.5"
                className="animate-pulse"
              />
            </>
          )}

          {/* Invisible interactive hover bars across points */}
          {points.map((_, i) => {
            const barWidth = svgWidth / points.length;
            const rawX = getX(i) - barWidth / 2;
            const x = Math.max(0, Math.min(svgWidth - barWidth, rawX));
            return (
              <rect
                key={i}
                x={x}
                y={0}
                width={barWidth}
                height={svgHeight}
                fill="transparent"
                className="cursor-crosshair"
                onMouseEnter={() => setHoverIndex(i)}
                onClick={() => setHoverIndex(i)}
              />
            );
          })}
        </svg>

        {/* X-Axis Dates Labels */}
        <div className="flex justify-between gap-2 px-1 sm:px-2 pt-1.5 text-[10px] text-theme-muted font-mono-nums">
          <span className="truncate">{points[0].date}</span>
          <span className="truncate">{points[Math.floor(points.length / 2)].date}</span>
          <span className="truncate">{points[points.length - 1].date}</span>
        </div>
      </div>

      {/* Audited Metric Badges */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 pt-2 border-t border-theme-subtle text-xs">
        <div className="surface-elevated rounded-xl p-2.5 text-center">
          <span className="text-[10px] uppercase font-semibold text-theme-muted block">
            Account Balance
          </span>
          <span className="font-bold font-mono-nums text-theme-primary mt-0.5 block">
            ${(currentBalance ?? liveEquity).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
          </span>
        </div>

        <div className="surface-elevated rounded-xl p-2.5 text-center">
          <span className="text-[10px] uppercase font-semibold text-theme-muted block">
            Realized Gain
          </span>
          <span className={`font-bold font-mono-nums mt-0.5 block ${gainPercent >= 0 ? 'text-profit' : 'text-loss'}`}>
            {gainPercent >= 0 ? `+${gainPercent.toFixed(1)}%` : `${gainPercent.toFixed(1)}%`}
          </span>
        </div>

        <div className="surface-elevated rounded-xl p-2.5 text-center">
          <span className="text-[10px] uppercase font-semibold text-theme-muted block">
            Win Rate
          </span>
          <span className="font-bold font-mono-nums text-profit mt-0.5 block">
            {winRatePercent !== undefined && winRatePercent !== null ? `${winRatePercent.toFixed(1)}%` : '0.0%'}
          </span>
        </div>

        <div className="surface-elevated rounded-xl p-2.5 text-center">
          <span className="text-[10px] uppercase font-semibold text-theme-muted block">
            Total Orders
          </span>
          <span className="font-bold font-mono-nums text-cyan mt-0.5 block">
            {totalTrades} Closed
          </span>
        </div>
      </div>
    </div>
  );
}
