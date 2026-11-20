'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import {
  ArrowRight,
  Award,
  Check,
  Clock,
  ExternalLink,
  History,
  Landmark,
  RefreshCw,
  Search,
  Server,
  ShieldCheck,
  TrendingUp,
  UsersRound,
  Wallet,
} from 'lucide-react';
import { useAuth } from '@/context/AuthContext';
import { useTrading } from '@/context/TradingContext';
import { DashboardTab } from '@/components/dashboard/Sidebar';
import { Badge } from '@/components/ui';
import { selectPrimaryTraderStrategy } from '@/lib/strategyHelpers';
import { ClosedTrade } from '@/types';

const EMPTY_TRADES: ClosedTrade[] = [];

interface RealTraderDashboardProps {
  currentTab?: DashboardTab;
  onTabChange?: (tab: DashboardTab) => void;
}

export default function RealTraderDashboard({}: RealTraderDashboardProps) {
  const { user } = useAuth();
  const { strategies, subscriptions, walletBalance, totalWithdrawn, refreshData } = useTrading();

  const [chartMode, setChartMode] = useState<'EQUITY' | 'PNL'>('EQUITY');
  const [hoverIdx, setHoverIdx] = useState<number | null>(null);
  const [tradeFilter, setTradeFilter] = useState<'ALL' | 'WINS' | 'LOSSES'>('ALL');
  const [symbolSearch, setSymbolSearch] = useState('');
  const [syncingMt5, setSyncingMt5] = useState(false);

  const handleSyncLiveMt5 = async () => {
    setSyncingMt5(true);
    try {
      await fetch('/api/strategies/sync', { method: 'POST' }).catch(() => null);
      await refreshData();
    } finally {
      setSyncingMt5(false);
    }
  };

  const myStrategy = selectPrimaryTraderStrategy(strategies, user);

  const status = myStrategy?.verifiedStatus;
  const subscribersCount = myStrategy?.subscribersCount || 0;
  const initialBalance = myStrategy?.initialBalance || myStrategy?.balance || 0;
  const currentBalance = myStrategy?.balance || 0;
  const currentEquity = myStrategy?.equity || currentBalance;
  const balanceDelta = Number((currentEquity - initialBalance).toFixed(2));
  const gainPercent = myStrategy?.gainPercent || 0;
  const drawdownPercent = myStrategy?.drawdownPercent || 0;
  const winRatePercent = myStrategy?.winRatePercent || 0;
  const totalTrades = myStrategy?.totalTrades || 0;
  const strategyTitle = myStrategy?.strategyTitle;
  const auditProfitFactor = myStrategy?.auditScorecard?.profitFactor;
  const recentTrades = myStrategy?.recentTrades ?? EMPTY_TRADES;

  // Active subscribers copying this Real Trader
  const myActiveSubscribers = subscriptions.filter((s) => s.status === 'ACTIVE');

  const totalCopierCurrentCapital = myActiveSubscribers.reduce(
    (sum, s) => sum + (s.currentEquity || s.currentBalance || s.initialBalance || 0),
    0
  );

  // Build interactive chart points strictly from real audited trades anchored to live currentEquity
  const chartPoints = (() => {
    const baseCap = initialBalance > 0 ? initialBalance : currentEquity > 0 ? currentEquity : 0;
    const chronological = [...recentTrades].reverse();

    if (chronological.length === 0) {
      const steps = 2;
      const totalDiff = Number((currentEquity - baseCap).toFixed(2));
      return Array.from({ length: steps }, (_, idx) => ({
        step: idx,
        label: idx === 0 ? 'Connected' : 'Current',
        symbol: strategyTitle || 'Not Connected',
        tradeProfit: 0,
        cumPnl: idx === 0 ? 0 : totalDiff,
        equity: idx === 0 ? Number(baseCap.toFixed(2)) : Number(currentEquity.toFixed(2)),
      }));
    }

    const windowPnl = chronological.reduce((sum, t) => sum + Number(t.profit || 0), 0);
    const windowStartEq = Number(Math.max(0.01, currentEquity - windowPnl).toFixed(2));

    const pts = [
      {
        step: 0,
        label: chronological[0]?.closeTime ? chronological[0].closeTime.slice(5, 16) : 'Window Start',
        symbol: 'Window Start',
        tradeProfit: 0,
        cumPnl: 0,
        equity: windowStartEq,
      },
    ];

    let runningPnl = 0;
    chronological.forEach((t, idx) => {
      runningPnl = Number((runningPnl + (t.profit || 0)).toFixed(2));
      pts.push({
        step: idx + 1,
        label: t.closeTime ? t.closeTime.slice(5, 16) : `Trade #${idx + 1}`,
        symbol: `${t.type} ${t.symbol}`,
        tradeProfit: t.profit || 0,
        cumPnl: runningPnl,
        equity: Number((windowStartEq + runningPnl).toFixed(2)),
      });
    });

    return pts;
  })();

  // Trade analytics breakdown
  const tradeStats = (() => {
    const wins = recentTrades.filter((t) => (t.profit || 0) > 0);
    const losses = recentTrades.filter((t) => (t.profit || 0) < 0);
    const grossProfit = Number(
      wins.reduce((s, t) => s + (t.profit || 0), 0).toFixed(2)
    );
    const grossLoss = Number(
      Math.abs(losses.reduce((s, t) => s + (t.profit || 0), 0)).toFixed(2)
    );
    const avgWin = wins.length > 0 ? Number((grossProfit / wins.length).toFixed(2)) : 0;
    const avgLoss = losses.length > 0 ? Number((grossLoss / losses.length).toFixed(2)) : 0;
    const bestTrade =
      recentTrades.length > 0
        ? Math.max(...recentTrades.map((t) => t.profit || 0), 0)
        : 0;
    const profitFactor =
      grossLoss > 0
        ? Number((grossProfit / grossLoss).toFixed(2))
        : grossProfit > 0
        ? 9.99
        : auditProfitFactor || 0;

    return {
      winsCount: wins.length,
      lossesCount: losses.length,
      grossProfit,
      grossLoss,
      avgWin,
      avgLoss,
      bestTrade,
      profitFactor,
    };
  })();

  const filteredTrades = recentTrades.filter((t) => {
    const p = t.profit || 0;
    if (tradeFilter === 'WINS' && p <= 0) return false;
    if (tradeFilter === 'LOSSES' && p >= 0) return false;
    if (symbolSearch.trim()) {
      return t.symbol.toLowerCase().includes(symbolSearch.toLowerCase());
    }
    return true;
  });

  const checklist = [
    {
      label: 'Connect live MT5 read-only investor credentials',
      done: Boolean(myStrategy?.mt5Login && myStrategy?.mt5Server),
    },
    {
      label: 'Confirm MT5 account ownership',
      done: Boolean(myStrategy?.ownershipVerified),
    },
    {
      label: 'Complete live performance verification',
      done:
        myStrategy?.probationStatus === 'PASSED_WAITING_ADMIN' ||
        myStrategy?.probationStatus === 'VERIFIED' ||
        status === 'VERIFIED',
    },
    {
      label: 'Verified & published on Marketplace',
      done: status === 'VERIFIED',
    },
  ];

  // SVG Chart Geometry
  const svgW = 680;
  const svgH = 220;
  const padX = 24;
  const padY = 24;

  const values = chartPoints.map((p) => (chartMode === 'EQUITY' ? p.equity : p.cumPnl));
  const minVal = Math.min(...values);
  const maxVal = Math.max(...values, minVal + 10);
  const range = maxVal - minVal || 1;

  const getX = (i: number) =>
    padX + (i / Math.max(1, chartPoints.length - 1)) * (svgW - padX * 2);
  const getY = (val: number) =>
    svgH - padY - ((val - minVal) / range) * (svgH - padY * 2);

  const linePath = chartPoints
    .map((p, i) => {
      const v = chartMode === 'EQUITY' ? p.equity : p.cumPnl;
      return `${i === 0 ? 'M' : 'L'} ${getX(i).toFixed(1)} ${getY(v).toFixed(1)}`;
    })
    .join(' ');

  const areaPath = `${linePath} L ${getX(chartPoints.length - 1).toFixed(1)} ${
    svgH - padY
  } L ${getX(0).toFixed(1)} ${svgH - padY} Z`;

  const activePoint =
    hoverIdx !== null && chartPoints[hoverIdx]
      ? chartPoints[hoverIdx]
      : chartPoints[chartPoints.length - 1];

  const ringRadius = 46;
  const ringCircumference = 2 * Math.PI * ringRadius;
  const ringOffset =
    ringCircumference - (Math.min(100, Math.max(0, winRatePercent)) / 100) * ringCircumference;

  return (
    <div className="space-y-6 pb-8 lg:pb-12 animate-fade-in font-sans">
      {/* ── 1. CLEAN EXECUTIVE HERO BANNER ── */}
      <div className="rounded-2xl border border-alpha-border bg-alpha-white p-4 sm:p-6 shadow-xs">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-5 sm:gap-6">
          {/* Identity & Metadata */}
          <div className="flex items-start sm:items-center gap-3.5 sm:gap-4 min-w-0">
            <div className="size-12 sm:size-14 rounded-xl bg-alpha-navy text-alpha-white font-bold text-base sm:text-lg flex items-center justify-center shrink-0 shadow-xs">
              {(myStrategy?.traderName || user?.name || 'RT').slice(0, 2).toUpperCase()}
            </div>

            <div className="space-y-1 min-w-0">
              <div className="flex items-center gap-2 sm:gap-2.5 flex-wrap">
                <h1 className="text-lg sm:text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
                  {myStrategy?.strategyTitle || `${user?.name || 'Real Trader'}'s Strategy`}
                </h1>

                {status === 'VERIFIED' ? (
                  <Badge variant="profit" size="xs">
                    <span className="size-1.5 rounded-full bg-emerald-500 mr-1" />
                    Verified &amp; Published
                  </Badge>
                ) : status === 'PAUSED' ? (
                  <Badge variant="loss" size="xs">
                    Auto-Paused (&gt;30% DD)
                  </Badge>
                ) : status === 'REJECTED' ? (
                  <Badge variant="loss" size="xs">
                    Declined (Unlisted)
                  </Badge>
                ) : myStrategy ? (
                  <Badge variant="warning" size="xs">
                    <Clock className="size-3 mr-1" />
                    Pending Review
                  </Badge>
                ) : (
                  <Badge variant="neutral" size="xs">
                    Not Connected
                  </Badge>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-3 text-xs text-slate-500 font-mono-nums">
                <span className="flex items-center gap-1.5 font-sans">
                  <Server className="size-3.5 text-slate-400" />
                  {myStrategy
                    ? `${myStrategy.mt5Server} (#${myStrategy.mt5Login})`
                    : 'No MT5 Connected'}
                </span>
                <span>&bull;</span>
                <span>Fee: ${myStrategy?.monthlyPrice || 0}/mo</span>
                {(() => {
                  const bank =
                    user?.payoutBank ||
                    (myStrategy?.payoutBank &&
                    !['Pending Bank', 'Default Bank'].includes(myStrategy.payoutBank)
                      ? myStrategy.payoutBank
                      : '');
                  if (!bank) return null;
                  return (
                    <>
                      <span>&bull;</span>
                      <span className="flex items-center gap-1 font-sans">
                        <Landmark className="size-3.5 text-slate-400" />
                        {bank}
                      </span>
                    </>
                  );
                })()}
              </div>
            </div>
          </div>

          {/* Capital Highlights & Actions */}
          <div className="flex flex-wrap items-center gap-2.5 sm:gap-3">
            <div className="rounded-xl border border-alpha-border bg-alpha-border/20 px-3.5 py-2 flex-1 min-w-[130px] sm:flex-initial">
              <span className="text-[10px] uppercase font-semibold text-slate-500 block">
                Connected Capital
              </span>
              <span className="text-sm sm:text-base font-bold font-mono-nums text-slate-900 dark:text-white">
                ${initialBalance.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
              </span>
            </div>

            <div className="rounded-xl border border-alpha-border bg-alpha-border/20 px-3.5 py-2 flex-1 min-w-[140px] sm:flex-initial">
              <span className="text-[10px] uppercase font-semibold text-slate-500 block">
                Current Live Equity
              </span>
              <div className="flex items-baseline gap-1.5">
                <span className="text-sm sm:text-base font-bold font-mono-nums text-slate-900 dark:text-white">
                  ${currentEquity.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                </span>
                {myStrategy && (
                  <span
                    className={`text-[10px] font-mono-nums font-bold ${
                      balanceDelta >= 0 ? 'text-emerald-600 dark:text-emerald-400' : 'text-rose-600'
                    }`}
                  >
                    {balanceDelta >= 0
                      ? `+$${balanceDelta.toLocaleString()}`
                      : `-$${Math.abs(balanceDelta).toLocaleString()}`}
                  </span>
                )}
              </div>
            </div>

            {myStrategy && (
              <>
                <button
                  type="button"
                  onClick={handleSyncLiveMt5}
                  disabled={syncingMt5}
                  className="inline-flex h-9 items-center justify-center gap-1.5 rounded-lg border border-alpha-border bg-alpha-white px-3 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-alpha-border/30 transition-colors cursor-pointer disabled:opacity-50"
                  title="Re-sync with MT5 Investor Terminal"
                >
                  <RefreshCw className={`size-3.5 ${syncingMt5 ? 'animate-spin text-slate-600' : 'text-slate-400'}`} />
                  <span>{syncingMt5 ? 'Syncing...' : 'Sync MT5'}</span>
                </button>

                <Link
                  href={`/dashboard/traders/${myStrategy.id}`}
                  className="inline-flex h-9 items-center justify-center gap-1.5 rounded-lg border border-alpha-border bg-alpha-white px-3 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-alpha-border/30 transition-colors"
                >
                  <span>Public View</span>
                  <ExternalLink className="size-3 text-slate-400" />
                </Link>
              </>
            )}

            <Link
              href="/my-strategy"
              className="inline-flex h-9 items-center justify-center gap-1.5 rounded-lg bg-alpha-orange px-4 text-xs font-bold text-alpha-navy hover:bg-alpha-orange/90 transition-colors shadow-xs"
            >
              <span>{myStrategy ? 'Strategy Settings' : 'Connect MT5'}</span>
              <ArrowRight className="size-3.5" />
            </Link>
          </div>
        </div>
      </div>

      {/* ── 2. UNIFIED, PROFESSIONAL 4 KPI CARDS ── */}
      <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {/* 1. Live Return */}
        <div className="rounded-xl border border-alpha-border bg-alpha-white p-5 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
              Live Return
            </span>
            <div className="size-8 rounded-lg bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 flex items-center justify-center">
              <TrendingUp className="size-4" />
            </div>
          </div>
          <p className="text-2xl sm:text-3xl font-bold font-mono-nums text-emerald-600 dark:text-emerald-400 mt-2">
            {gainPercent >= 0 ? `+${gainPercent.toFixed(1)}%` : `${gainPercent.toFixed(1)}%`}
          </p>
          <p className="text-xs text-slate-500 mt-1 font-mono-nums">
            Max Drawdown: {drawdownPercent.toFixed(1)}% (&lt;30% limit)
          </p>
        </div>

        {/* 2. Active Copiers */}
        <Link
          href="/my-subscribers"
          className="rounded-xl border border-alpha-border bg-alpha-white p-5 shadow-xs hover:border-slate-400 transition-colors"
        >
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
              Active Copiers
            </span>
            <div className="size-8 rounded-lg bg-alpha-border/40 text-alpha-navy dark:text-slate-300 flex items-center justify-center">
              <UsersRound className="size-4" />
            </div>
          </div>
          <p className="text-2xl sm:text-3xl font-bold font-mono-nums text-slate-900 dark:text-white mt-2">
            {subscribersCount} <span className="text-sm font-normal text-slate-500 font-sans">Traders</span>
          </p>
          <p className="text-xs text-slate-500 mt-1 font-mono-nums truncate">
            Copying: ${totalCopierCurrentCapital.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
          </p>
        </Link>

        {/* 3. Trader Wallet */}
        <Link
          href="/earnings"
          className="rounded-xl border border-alpha-border bg-alpha-white p-5 shadow-xs hover:border-slate-400 transition-colors"
        >
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
              Trader Wallet
            </span>
            <div className="size-8 rounded-lg bg-amber-500/10 text-amber-500 flex items-center justify-center">
              <Wallet className="size-4" />
            </div>
          </div>
          <p className="text-2xl sm:text-3xl font-bold font-mono-nums text-slate-900 dark:text-white mt-2">
            ${walletBalance.toFixed(2)}
          </p>
          <p className="text-xs text-slate-500 mt-1 font-mono-nums">
            Withdrawn so far: ${totalWithdrawn.toFixed(2)}
          </p>
        </Link>

        {/* 4. Profit Factor */}
        <div className="rounded-xl border border-alpha-border bg-alpha-white p-5 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
              Profit Factor
            </span>
            <div className="size-8 rounded-lg bg-alpha-border/40 text-alpha-navy dark:text-slate-300 flex items-center justify-center">
              <Award className="size-4" />
            </div>
          </div>
          <p className="text-2xl sm:text-3xl font-bold font-mono-nums text-slate-900 dark:text-white mt-2">
            {tradeStats.profitFactor.toFixed(2)}x
          </p>
          <p className="text-xs text-slate-500 mt-1">
            {totalTrades} audited trades ({winRatePercent.toFixed(0)}% win rate)
          </p>
        </div>
      </section>

      {/* ── 3. PERFORMANCE CHART & WIN/LOSS ANALYTICS ── */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Left 8 Cols: Equity Curve */}
        <div className="lg:col-span-8 rounded-2xl border border-alpha-border bg-alpha-white p-4 sm:p-6 flex flex-col justify-between shadow-xs">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-alpha-border">
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-xs font-bold uppercase tracking-wider text-slate-900 dark:text-white">
                  {chartMode === 'EQUITY'
                    ? 'Account Equity Trajectory'
                    : 'Cumulative Realized Profit & Loss'}
                </span>
                <span className="rounded-full bg-alpha-border/60 px-2 py-0.5 text-[10px] font-semibold text-slate-600 dark:text-slate-300">
                  Live MT5 Feed
                </span>
              </div>
              <div className="flex flex-wrap items-baseline gap-x-2.5 gap-y-0.5 mt-1.5">
                <span className="text-2xl font-bold font-mono-nums text-slate-900 dark:text-white">
                  {chartMode === 'EQUITY'
                    ? `$${activePoint.equity.toLocaleString('en-US', {
                        minimumFractionDigits: 2,
                        maximumFractionDigits: 2,
                      })}`
                    : activePoint.cumPnl >= 0
                    ? `+$${activePoint.cumPnl.toFixed(2)}`
                    : `-$${Math.abs(activePoint.cumPnl).toFixed(2)}`}
                </span>
                <span className="text-xs text-slate-500 font-mono-nums">
                  {activePoint.symbol} &bull; {activePoint.label}
                </span>
              </div>
            </div>

            {/* Toggle */}
            <div className="inline-flex rounded-lg border border-alpha-border bg-alpha-border/30 p-1 self-start sm:self-auto">
              <button
                type="button"
                onClick={() => setChartMode('EQUITY')}
                className={`px-3 py-1 rounded-md text-xs font-semibold transition-colors cursor-pointer ${
                  chartMode === 'EQUITY'
                    ? 'bg-alpha-navy text-alpha-white shadow-xs'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900'
                }`}
              >
                Equity Curve
              </button>
              <button
                type="button"
                onClick={() => setChartMode('PNL')}
                className={`px-3 py-1 rounded-md text-xs font-semibold transition-colors cursor-pointer ${
                  chartMode === 'PNL'
                    ? 'bg-alpha-navy text-alpha-white shadow-xs'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900'
                }`}
              >
                Realized PnL
              </button>
            </div>
          </div>

          {/* Clean, Crisp SVG Curve */}
          <div className="relative w-full mt-4 select-none">
            <svg
              viewBox={`0 0 ${svgW} ${svgH}`}
              className="w-full h-[170px] sm:h-[220px] overflow-visible"
              onMouseLeave={() => setHoverIdx(null)}
            >
              <defs>
                <linearGradient id="cleanTraderFill" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#10b981" stopOpacity="0.15" />
                  <stop offset="100%" stopColor="#10b981" stopOpacity="0.0" />
                </linearGradient>
              </defs>

              {/* Grid Lines */}
              {[0.25, 0.5, 0.75].map((ratio) => {
                const y = svgH - padY - ratio * (svgH - padY * 2);
                const labelVal = minVal + ratio * range;
                return (
                  <g key={ratio}>
                    <line
                      x1={padX}
                      y1={y}
                      x2={svgW - padX}
                      y2={y}
                      stroke="currentColor"
                      className="text-alpha-border"
                      strokeDasharray="4 4"
                      strokeWidth="1"
                    />
                    <text
                      x={svgW - padX}
                      y={y - 4}
                      textAnchor="end"
                      className="text-[9px] font-mono fill-slate-400"
                    >
                      ${labelVal.toFixed(0)}
                    </text>
                  </g>
                );
              })}

              <path d={areaPath} fill="url(#cleanTraderFill)" />

              <path
                d={linePath}
                fill="none"
                stroke="#10b981"
                strokeWidth="2.5"
                strokeLinecap="round"
                strokeLinejoin="round"
              />

              {chartPoints.map((pt, i) => {
                const val = chartMode === 'EQUITY' ? pt.equity : pt.cumPnl;
                const isHovered = hoverIdx === i;
                return (
                  <circle
                    key={i}
                    cx={getX(i)}
                    cy={getY(val)}
                    r={isHovered ? 5 : 2.5}
                    fill={isHovered ? '#fca311' : '#10b981'}
                    stroke="#ffffff"
                    strokeWidth="1.5"
                  />
                );
              })}

              {hoverIdx !== null && chartPoints[hoverIdx] && (
                <line
                  x1={getX(hoverIdx)}
                  y1={padY}
                  x2={getX(hoverIdx)}
                  y2={svgH - padY}
                  stroke="#fca311"
                  strokeWidth="1"
                  strokeDasharray="3 3"
                />
              )}

              {chartPoints.map((_, i) => {
                const barWidth = svgW / chartPoints.length;
                const x = Math.max(0, Math.min(svgW - barWidth, getX(i) - barWidth / 2));
                return (
                  <rect
                    key={i}
                    x={x}
                    y={0}
                    width={barWidth}
                    height={svgH}
                    fill="transparent"
                    className="cursor-crosshair"
                    onMouseEnter={() => setHoverIdx(i)}
                    onClick={() => setHoverIdx(i)}
                  />
                );
              })}
            </svg>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 pt-3 border-t border-alpha-border text-xs text-slate-500 font-mono-nums">
            <span>
              Connected: ${initialBalance.toLocaleString()} &rarr; Current: ${currentEquity.toLocaleString()}
            </span>
            <span className="font-semibold text-slate-800 dark:text-slate-200">
              {totalTrades} Audited Trades
            </span>
          </div>
        </div>

        {/* Right 4 Cols: Win Rate & Profit/Loss Breakdown */}
        <div className="lg:col-span-4 rounded-2xl border border-alpha-border bg-alpha-white p-4 sm:p-6 flex flex-col justify-between space-y-5 shadow-xs">
          <div>
            <h2 className="text-xs font-bold uppercase tracking-wider text-slate-900 dark:text-white border-b border-alpha-border pb-3">
              Live Win / Loss Analytics
            </h2>

            <div className="flex flex-wrap items-center justify-center gap-4 sm:gap-6 py-5">
              <div className="relative size-28 flex items-center justify-center">
                <svg className="size-full -rotate-90" viewBox="0 0 110 110">
                  <circle
                    cx="55"
                    cy="55"
                    r={ringRadius}
                    fill="none"
                    stroke="currentColor"
                    className="text-alpha-border"
                    strokeWidth="10"
                  />
                  <circle
                    cx="55"
                    cy="55"
                    r={ringRadius}
                    fill="none"
                    stroke="#10b981"
                    strokeWidth="10"
                    strokeDasharray={ringCircumference}
                    strokeDashoffset={ringOffset}
                    strokeLinecap="round"
                  />
                </svg>
                <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
                  <span className="text-xl font-bold font-mono-nums text-slate-900 dark:text-white">
                    {winRatePercent.toFixed(0)}%
                  </span>
                  <span className="text-[9px] uppercase font-semibold text-slate-500">
                    Win Rate
                  </span>
                </div>
              </div>

              <div className="space-y-2.5 text-xs">
                <div className="flex items-center gap-2">
                  <span className="size-2.5 rounded-full bg-emerald-500 inline-block" />
                  <div>
                    <span className="font-bold text-slate-900 dark:text-white block">
                      {tradeStats.winsCount} Wins
                    </span>
                    <span className="text-[10px] text-slate-500 font-mono-nums">
                      Avg +${tradeStats.avgWin.toFixed(2)}
                    </span>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <span className="size-2.5 rounded-full bg-rose-500 inline-block" />
                  <div>
                    <span className="font-bold text-slate-900 dark:text-white block">
                      {tradeStats.lossesCount} Losses
                    </span>
                    <span className="text-[10px] text-slate-500 font-mono-nums">
                      Avg -${tradeStats.avgLoss.toFixed(2)}
                    </span>
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Gross Profit vs Gross Loss Bars */}
          <div className="space-y-3 border-t border-alpha-border pt-4 text-xs">
            <div>
              <div className="flex justify-between font-mono-nums mb-1">
                <span className="text-[11px] font-semibold text-slate-500">
                  Gross Profit
                </span>
                <span className="font-bold text-emerald-600 dark:text-emerald-400">
                  +${tradeStats.grossProfit.toFixed(2)}
                </span>
              </div>
              <div className="h-2 w-full rounded-full bg-alpha-border overflow-hidden">
                <div
                  className="h-full rounded-full bg-emerald-500"
                  style={{
                    width: `${Math.min(
                      100,
                      (tradeStats.grossProfit /
                        Math.max(1, tradeStats.grossProfit + tradeStats.grossLoss)) *
                        100
                    )}%`,
                  }}
                />
              </div>
            </div>

            <div>
              <div className="flex justify-between font-mono-nums mb-1">
                <span className="text-[11px] font-semibold text-slate-500">
                  Gross Loss
                </span>
                <span className="font-bold text-rose-600">
                  -${tradeStats.grossLoss.toFixed(2)}
                </span>
              </div>
              <div className="h-2 w-full rounded-full bg-alpha-border overflow-hidden">
                <div
                  className="h-full rounded-full bg-rose-500"
                  style={{
                    width: `${Math.min(
                      100,
                      (tradeStats.grossLoss /
                        Math.max(1, tradeStats.grossProfit + tradeStats.grossLoss)) *
                        100
                    )}%`,
                  }}
                />
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ── 4. CONNECTED COPY TRADERS & VERIFICATION STATUS ── */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Left 7 Cols: Active Copy Traders */}
        <div className="lg:col-span-7 rounded-2xl border border-alpha-border bg-alpha-white p-4 sm:p-6 space-y-4 shadow-xs">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-alpha-border pb-3">
            <div className="min-w-0">
              <h2 className="text-xs font-bold uppercase tracking-wider text-slate-900 dark:text-white flex items-center gap-2">
                <UsersRound className="size-4 text-slate-500 shrink-0" />
                <span>Connected Copy Traders ({myActiveSubscribers.length})</span>
              </h2>
              <p className="text-[11px] text-slate-500 mt-0.5">
                Capital mirroring your trades under the 30-Day Win-Guarantee.
              </p>
            </div>
            <Link
              href="/my-subscribers"
              className="text-xs font-semibold text-alpha-navy dark:text-slate-300 hover:underline shrink-0"
            >
              View All &rarr;
            </Link>
          </div>

          {myActiveSubscribers.length === 0 ? (
            <div className="text-center py-8 text-xs text-slate-500">
              No active Copy Traders connected yet. Once your strategy is approved on Browse Traders, subscribers appear here.
            </div>
          ) : (
            <div className="overflow-x-auto -mx-4 px-4 sm:mx-0 sm:px-0">
              <table className="w-full min-w-[600px] text-left text-xs font-mono-nums">
                <thead>
                  <tr className="border-b border-alpha-border text-slate-500 text-[10px] uppercase font-sans">
                    <th className="pb-2 pr-3 whitespace-nowrap">Copier MT5</th>
                    <th className="pb-2 px-2.5 whitespace-nowrap">Connected With</th>
                    <th className="pb-2 px-2.5 whitespace-nowrap">Current Balance</th>
                    <th className="pb-2 px-2.5 whitespace-nowrap">Sizing</th>
                    <th className="pb-2 pl-2.5 text-right whitespace-nowrap">Your Payout</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-alpha-border">
                  {myActiveSubscribers.slice(0, 5).map((sub) => {
                    const initCap = sub.initialBalance || sub.currentBalance || 0;
                    const curCap = sub.currentEquity || sub.currentBalance || initCap;
                    const diff = Number((curCap - initCap).toFixed(2));
                    return (
                      <tr key={sub.id} className="hover:bg-alpha-border/20 transition-colors">
                        <td className="py-3 pr-3 font-sans whitespace-nowrap">
                          <span className="font-semibold text-slate-900 dark:text-white block">
                            {sub.mt5Server} (#{sub.mt5Login})
                          </span>
                          <span className="text-[10px] text-slate-500">
                            Expires {new Date(sub.expiryDate).toLocaleDateString()}
                          </span>
                        </td>
                        <td className="py-3 px-2.5 font-semibold text-slate-900 dark:text-white whitespace-nowrap">
                          ${initCap.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                        </td>
                        <td className="py-3 px-2.5 whitespace-nowrap">
                          <span className="font-bold text-slate-900 dark:text-white block">
                            ${curCap.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                          </span>
                          {initCap > 0 && (
                            <span
                              className={`text-[10px] ${
                                diff >= 0 ? 'text-emerald-600 dark:text-emerald-400' : 'text-rose-600'
                              }`}
                            >
                              {diff >= 0 ? `+$${diff.toFixed(2)}` : `-$${Math.abs(diff).toFixed(2)}`}
                            </span>
                          )}
                        </td>
                        <td className="py-3 px-2.5 text-slate-600 dark:text-slate-400 font-sans text-[11px] whitespace-nowrap">
                          {sub.lotSizingMode === 'PROPORTIONAL'
                            ? `${sub.lotMultiplier || 1}x Prop`
                            : `${sub.lotSize} Lots`}
                        </td>
                        <td className="py-3 pl-2.5 text-right font-bold text-emerald-600 dark:text-emerald-400 whitespace-nowrap">
                          +${sub.traderPayout.toFixed(2)}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>

        {/* Right 5 Cols: Live Verification Checklist & Drawdown Safety */}
        <div className="lg:col-span-5 rounded-2xl border border-alpha-border bg-alpha-white p-4 sm:p-6 flex flex-col justify-between space-y-4 shadow-xs">
          <div className="space-y-3">
            <h2 className="text-xs font-bold uppercase tracking-wider text-slate-900 dark:text-white flex items-center gap-2 border-b border-alpha-border pb-3">
              <ShieldCheck className="size-4 text-emerald-600 dark:text-emerald-400" />
              <span>Live Verification Status</span>
            </h2>

            <ul className="space-y-2 text-xs">
              {checklist.map((item) => (
                <li
                  key={item.label}
                  className="flex items-start gap-2.5 rounded-lg border border-alpha-border bg-alpha-border/15 p-2.5"
                >
                  <span
                    className={`mt-0.5 flex size-4 shrink-0 items-center justify-center rounded-full ${
                      item.done
                        ? 'bg-emerald-500 text-white'
                        : 'border border-alpha-border bg-white text-slate-400'
                    }`}
                  >
                    {item.done ? <Check className="size-2.5" strokeWidth={3} /> : <Clock className="size-2.5" />}
                  </span>
                  <span className="text-slate-700 dark:text-slate-300 font-medium leading-relaxed">
                    {item.label}
                  </span>
                </li>
              ))}
            </ul>
          </div>

          {/* Drawdown Safety Buffer */}
          <div className="rounded-xl border border-alpha-border bg-alpha-border/20 p-3.5 space-y-2 text-xs">
            <div className="flex items-center justify-between font-mono-nums">
              <span className="text-[11px] font-semibold text-slate-500 font-sans">
                Max Drawdown Safety Buffer
              </span>
              <span className="font-bold text-slate-900 dark:text-white">
                {drawdownPercent.toFixed(1)}% / 30.0% Max
              </span>
            </div>
            <div className="h-2 w-full rounded-full bg-alpha-border overflow-hidden">
              <div
                className={`h-full rounded-full ${
                  drawdownPercent < 20
                    ? 'bg-emerald-500'
                    : drawdownPercent < 28
                    ? 'bg-amber-500'
                    : 'bg-rose-500'
                }`}
                style={{ width: `${Math.min(100, (drawdownPercent / 30) * 100)}%` }}
              />
            </div>
            <p className="text-[10px] text-slate-500">
              Drawdown under 30% keeps your strategy actively published on Browse Traders.
            </p>
          </div>
        </div>
      </section>

      {/* ── 5. FILTERABLE AUDITED MT5 TRADE HISTORY ── */}
      <section className="rounded-2xl border border-alpha-border bg-alpha-white p-4 sm:p-6 space-y-4 shadow-xs">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-alpha-border pb-3">
          <h2 className="text-xs font-bold uppercase tracking-wider text-slate-900 dark:text-white flex items-center gap-2">
            <History className="size-4 text-slate-500 shrink-0" />
            <span>Trade History ({filteredTrades.length})</span>
          </h2>

          <div className="flex flex-wrap items-center gap-2">
            <div className="relative flex-1 sm:flex-initial min-w-[160px]">
              <Search className="size-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={symbolSearch}
                onChange={(e) => setSymbolSearch(e.target.value)}
                placeholder="Filter pair (e.g. XAUUSD)..."
                className="w-full pl-8 pr-3 py-1.5 sm:py-1 rounded-lg border border-alpha-border bg-alpha-white text-base sm:text-xs text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none focus:border-alpha-navy"
              />
            </div>

            <div className="inline-flex rounded-lg border border-alpha-border bg-alpha-border/30 p-0.5 text-[11px] font-semibold">
              {(['ALL', 'WINS', 'LOSSES'] as const).map((f) => (
                <button
                  key={f}
                  type="button"
                  onClick={() => setTradeFilter(f)}
                  className={`px-2.5 py-1 rounded-md transition-colors cursor-pointer ${
                    tradeFilter === f
                      ? 'bg-alpha-navy text-alpha-white shadow-xs'
                      : 'text-slate-600 dark:text-slate-400 hover:text-slate-900'
                  }`}
                >
                  {f === 'ALL' ? 'All' : f === 'WINS' ? 'Profits' : 'Losses'}
                </button>
              ))}
            </div>
          </div>
        </div>

        {filteredTrades.length > 0 ? (
          <div className="overflow-x-auto -mx-4 px-4 sm:mx-0 sm:px-0">
            <table className="w-full min-w-[640px] text-left text-xs font-mono-nums">
              <thead>
                <tr className="border-b border-alpha-border text-slate-500 text-[10px] uppercase font-sans">
                  <th className="pb-2 pr-3 whitespace-nowrap">Symbol</th>
                  <th className="pb-2 px-2.5 whitespace-nowrap">Side</th>
                  <th className="pb-2 px-2.5 whitespace-nowrap">Lots</th>
                  <th className="pb-2 px-2.5 whitespace-nowrap">Entry &rarr; Exit</th>
                  <th className="pb-2 px-2.5 whitespace-nowrap">Closed At</th>
                  <th className="pb-2 pl-2.5 text-right whitespace-nowrap">Realized PnL</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-alpha-border">
                {filteredTrades.slice(0, 15).map((trade) => {
                  const profit = trade.profit || 0;
                  const isBuy = trade.type === 'BUY';
                  return (
                    <tr key={trade.id} className="hover:bg-alpha-border/20 transition-colors">
                      <td className="py-2.5 pr-3 font-bold font-sans text-slate-900 dark:text-white whitespace-nowrap">
                        {trade.symbol}
                      </td>
                      <td className="py-2.5 px-2.5 whitespace-nowrap">
                        <span
                          className={`inline-block px-2 py-0.5 rounded text-[10px] font-bold font-sans ${
                            isBuy
                              ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                              : 'bg-rose-500/15 text-rose-700 dark:text-rose-300'
                          }`}
                        >
                          {trade.type}
                        </span>
                      </td>
                      <td className="py-2.5 px-2.5 text-slate-800 dark:text-slate-200 whitespace-nowrap">{trade.lots}</td>
                      <td className="py-2.5 px-2.5 text-slate-600 dark:text-slate-400 whitespace-nowrap">
                        {trade.openPrice} &rarr; {trade.closePrice}
                      </td>
                      <td className="py-2.5 px-2.5 text-slate-500 font-sans text-[11px] whitespace-nowrap">{trade.closeTime || '—'}</td>
                      <td className="py-2.5 pl-2.5 text-right font-bold whitespace-nowrap">
                        <span
                          className={
                            profit >= 0
                              ? 'text-emerald-600 dark:text-emerald-400'
                              : 'text-rose-600 dark:text-rose-400'
                          }
                        >
                          {profit >= 0
                            ? `+$${profit.toFixed(2)}`
                            : `-$${Math.abs(profit).toFixed(2)}`}
                        </span>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        ) : (
          <p className="py-8 text-center text-xs text-slate-500">
            No audited trades matching your filter.
          </p>
        )}
      </section>
    </div>
  );
}
