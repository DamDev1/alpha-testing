'use client';

import React, { useMemo, useState } from 'react';
import Link from 'next/link';
import {
  Activity,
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
  TrendingDown,
  TrendingUp,
  UsersRound,
  Wallet,
} from 'lucide-react';
import { useAuth } from '@/context/AuthContext';
import { useTrading } from '@/context/TradingContext';
import { DashboardTab } from '@/components/dashboard/Sidebar';
import { Badge } from '@/components/ui';

interface RealTraderDashboardProps {
  currentTab?: DashboardTab;
  onTabChange?: (tab: DashboardTab) => void;
}

export default function RealTraderDashboard({
  currentTab: _currentTab = 'overview',
}: RealTraderDashboardProps) {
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

  const myStrategy = strategies.find(
    (s) =>
      s.userId === user?.id ||
      s.traderName.toLowerCase() === (user?.name || '').toLowerCase()
  );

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
  const recentTrades = useMemo(() => myStrategy?.recentTrades || [], [myStrategy]);

  // Active subscribers copying this Real Trader
  const myActiveSubscribers = useMemo(
    () => subscriptions.filter((s) => s.status === 'ACTIVE'),
    [subscriptions]
  );

  const totalCopierCurrentCapital = useMemo(
    () =>
      myActiveSubscribers.reduce(
        (sum, s) => sum + (s.currentEquity || s.currentBalance || s.initialBalance || 0),
        0
      ),
    [myActiveSubscribers]
  );

  // Build interactive chart points strictly from real audited trades & connected balance (zero demo fallbacks)
  const chartPoints = useMemo(() => {
    const baseCap = initialBalance > 0 ? initialBalance : currentEquity > 0 ? currentEquity : 0;
    const chronological = [...recentTrades].reverse();

    if (chronological.length === 0) {
      const steps = 6;
      const totalDiff = currentEquity - baseCap;
      return Array.from({ length: steps }, (_, idx) => {
        const progress = idx / (steps - 1);
        const curPnl = Number((totalDiff * progress).toFixed(2));
        return {
          step: idx,
          label: idx === 0 ? 'Connected' : idx === steps - 1 ? 'Current' : `Point ${idx}`,
          symbol: myStrategy ? myStrategy.strategyTitle : 'Not Connected',
          tradeProfit: 0,
          cumPnl: curPnl,
          equity: Number((baseCap + curPnl).toFixed(2)),
        };
      });
    }

    const pts = [
      {
        step: 0,
        label: 'Connected',
        symbol: 'Initial Capital',
        tradeProfit: 0,
        cumPnl: 0,
        equity: baseCap,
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
        equity: Number((baseCap + runningPnl).toFixed(2)),
      });
    });

    return pts;
  }, [recentTrades, initialBalance, currentEquity, myStrategy]);

  // Trade analytics breakdown
  const tradeStats = useMemo(() => {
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
        : myStrategy?.auditScorecard?.profitFactor || 0;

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
  }, [recentTrades, myStrategy]);

  const filteredTrades = useMemo(() => {
    return recentTrades.filter((t) => {
      const p = t.profit || 0;
      if (tradeFilter === 'WINS' && p <= 0) return false;
      if (tradeFilter === 'LOSSES' && p >= 0) return false;
      if (symbolSearch.trim()) {
        return t.symbol.toLowerCase().includes(symbolSearch.toLowerCase());
      }
      return true;
    });
  }, [recentTrades, tradeFilter, symbolSearch]);

  const checklist = [
    {
      label: 'Connect read-only MT5 investor credentials',
      done: Boolean(myStrategy?.mt5Login && myStrategy?.mt5Server),
    },
    {
      label: '90-day track record audit (min 20 trades, max 30% drawdown)',
      done: totalTrades >= 20 && drawdownPercent <= 30,
    },
    {
      label: 'Admin verification & public marketplace listing',
      done: status === 'VERIFIED',
    },
  ];

  const statusBadgeLabel =
    status === 'VERIFIED'
      ? 'VERIFIED & PUBLIC'
      : status === 'PAUSED'
      ? 'AUTO-PAUSED (>30% DD)'
      : status === 'REJECTED'
      ? 'DECLINED (UNLISTED)'
      : myStrategy
      ? 'PENDING ADMIN APPROVAL'
      : 'NOT CONNECTED';

  // SVG Chart Geometry
  const svgW = 680;
  const svgH = 230;
  const padX = 24;
  const padY = 26;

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
    <div className="space-y-6 pb-12">
      {/* ── 1. HERO COMMAND BANNER ── */}
      <div className="rounded-2xl border border-alpha-border bg-alpha-white p-5 sm:p-6 shadow-xs">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-6">
          <div className="flex items-start sm:items-center gap-4">
            <div className="w-14 h-14 rounded-2xl bg-alpha-navy text-alpha-orange flex items-center justify-center font-bold text-lg shrink-0">
              {(myStrategy?.traderName || user?.name || 'TR').slice(0, 2).toUpperCase()}
            </div>
            <div>
              <div className="flex items-center gap-2.5 flex-wrap">
                <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-alpha-black">
                  {myStrategy?.strategyTitle || `${user?.name || 'Real Trader'}'s Strategy`}
                </h1>
                <Badge
                  variant={
                    status === 'VERIFIED'
                      ? 'profit'
                      : status === 'PAUSED' || status === 'REJECTED'
                      ? 'loss'
                      : 'warning'
                  }
                  size="xs"
                >
                  {statusBadgeLabel}
                </Badge>
              </div>
              <div className="flex flex-wrap items-center gap-3 mt-1.5 text-xs text-alpha-navy/70 font-mono-nums">
                <span className="flex items-center gap-1">
                  <Server className="w-3.5 h-3.5 text-alpha-navy" />
                  {myStrategy
                    ? `${myStrategy.mt5Server} (#${myStrategy.mt5Login})`
                    : 'No MT5 Investor Account Connected'}
                </span>
                <span>&bull;</span>
                <span>Subscription Fee: ${myStrategy?.monthlyPrice || 0}/mo</span>
                {myStrategy?.payoutBank && (
                  <>
                    <span>&bull;</span>
                    <span className="flex items-center gap-1 font-sans">
                      <Landmark className="w-3.5 h-3.5 text-alpha-navy" />
                      {myStrategy.payoutBank}
                    </span>
                  </>
                )}
              </div>
            </div>
          </div>

          {/* Connected Capital vs Current Balance + Quick Actions */}
          <div className="flex flex-wrap items-center gap-3">
            <div className="rounded-xl border border-alpha-border bg-alpha-border/20 px-3.5 py-2">
              <span className="text-[10px] uppercase font-semibold text-alpha-navy/70 block">
                Connected Balance
              </span>
              <span className="text-sm font-bold font-mono-nums text-alpha-black">
                ${initialBalance.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
              </span>
            </div>

            <div className="rounded-xl border border-alpha-border bg-alpha-border/20 px-3.5 py-2">
              <span className="text-[10px] uppercase font-semibold text-alpha-navy/70 block">
                Current Live Equity
              </span>
              <div className="flex items-baseline gap-1.5">
                <span className="text-sm font-bold font-mono-nums text-alpha-navy">
                  ${currentEquity.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                </span>
                {myStrategy && (
                  <span className="text-[10px] font-mono-nums font-semibold text-profit">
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
                  className="inline-flex h-10 items-center justify-center gap-1.5 rounded-xl border border-alpha-border bg-alpha-white px-3.5 text-xs font-semibold text-alpha-navy transition hover:bg-alpha-border/30 cursor-pointer disabled:opacity-50"
                >
                  <RefreshCw className={`size-3.5 ${syncingMt5 ? 'animate-spin' : ''}`} />
                  <span>{syncingMt5 ? 'Syncing MT5...' : 'Sync Live MT5'}</span>
                </button>
                <Link
                  href={`/dashboard/traders/${myStrategy.id}`}
                  className="inline-flex h-10 items-center justify-center gap-1.5 rounded-xl border border-alpha-border bg-alpha-white px-3.5 text-xs font-semibold text-alpha-navy transition hover:bg-alpha-border/30"
                >
                  <span>Public Profile</span>
                  <ExternalLink className="size-3.5" />
                </Link>
              </>
            )}

            <Link
              href="/my-strategy"
              className="inline-flex h-10 items-center justify-center gap-1.5 rounded-xl bg-alpha-orange px-4 text-xs font-semibold text-alpha-navy transition hover:bg-alpha-orange/85"
            >
              <span>{myStrategy ? 'Strategy Settings' : 'Connect MT5'}</span>
              <ArrowRight className="size-3.5" />
            </Link>
          </div>
        </div>
      </div>

      {/* ── 2. TOP 4 INSTITUTIONAL KPI CARDS ── */}
      <section className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="rounded-xl border border-alpha-border bg-alpha-white p-5">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-alpha-navy/70">
              90-Day Audited Return
            </span>
            <TrendingUp className="w-4 h-4 text-alpha-navy" />
          </div>
          <p className="text-2xl font-bold font-mono-nums text-alpha-navy mt-2">
            {gainPercent >= 0 ? `+${gainPercent.toFixed(1)}%` : `${gainPercent.toFixed(1)}%`}
          </p>
          <p className="text-xs text-alpha-navy/65 mt-1">
            Max Drawdown: {drawdownPercent.toFixed(1)}% (Limit 30%)
          </p>
        </div>

        <Link
          href="/my-subscribers"
          className="rounded-xl border border-alpha-border bg-alpha-white p-5 transition-colors hover:border-alpha-navy"
        >
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-alpha-navy/70">
              Active Copy Traders
            </span>
            <UsersRound className="w-4 h-4 text-alpha-navy" />
          </div>
          <p className="text-2xl font-bold font-mono-nums text-alpha-navy mt-2">
            {subscribersCount} Copiers
          </p>
          <p className="text-xs text-alpha-navy/65 mt-1 font-mono-nums">
            Copying Capital: ${totalCopierCurrentCapital.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
          </p>
        </Link>

        <Link
          href="/earnings"
          className="rounded-xl border border-alpha-border bg-alpha-white p-5 transition-colors hover:border-alpha-navy"
        >
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-alpha-navy/70">
              Withdraw-Only Wallet
            </span>
            <Wallet className="w-4 h-4 text-alpha-navy" />
          </div>
          <p className="text-2xl font-bold font-mono-nums text-alpha-navy mt-2">
            ${walletBalance.toFixed(2)}
          </p>
          <p className="text-xs text-alpha-navy/65 mt-1 font-mono-nums">
            Total Withdrawn: ${totalWithdrawn.toFixed(2)}
          </p>
        </Link>

        <div className="rounded-xl border border-alpha-border bg-alpha-white p-5">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-alpha-navy/70">
              Profit Factor &amp; Trades
            </span>
            <Award className="w-4 h-4 text-alpha-orange" />
          </div>
          <p className="text-2xl font-bold font-mono-nums text-alpha-navy mt-2">
            {tradeStats.profitFactor.toFixed(2)}x
          </p>
          <p className="text-xs text-alpha-navy/65 mt-1">
            {totalTrades} audited trades ({winRatePercent.toFixed(1)}% win rate)
          </p>
        </div>
      </section>

      {/* ── 3. INTERACTIVE PERFORMANCE CHART & WIN/LOSS GAUGE ── */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Left 8 Cols: Interactive Equity / Cumulative PnL Chart */}
        <div className="lg:col-span-8 rounded-2xl border border-alpha-border bg-alpha-white p-5 sm:p-6 flex flex-col justify-between">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-alpha-border">
            <div>
              <div className="flex items-center gap-2">
                <span className="text-xs font-bold uppercase tracking-wider text-alpha-black">
                  {chartMode === 'EQUITY'
                    ? 'MT5 Account Equity Progression'
                    : 'Cumulative Audited Profit & Loss'}
                </span>
                <span className="rounded-full bg-alpha-border/60 px-2 py-0.5 text-[10px] font-semibold text-alpha-navy">
                  Live MT5 Feed
                </span>
              </div>
              <div className="flex items-baseline gap-2.5 mt-1.5">
                <span className="text-2xl font-bold font-mono-nums text-alpha-navy">
                  {chartMode === 'EQUITY'
                    ? `$${activePoint.equity.toLocaleString('en-US', {
                        minimumFractionDigits: 2,
                        maximumFractionDigits: 2,
                      })}`
                    : activePoint.cumPnl >= 0
                    ? `+$${activePoint.cumPnl.toFixed(2)}`
                    : `-$${Math.abs(activePoint.cumPnl).toFixed(2)}`}
                </span>
                <span className="text-xs text-alpha-navy/70 font-mono-nums">
                  {activePoint.symbol} &bull; {activePoint.label}
                </span>
              </div>
            </div>

            <div className="inline-flex rounded-lg border border-alpha-border bg-alpha-border/30 p-1 self-start sm:self-auto">
              <button
                type="button"
                onClick={() => setChartMode('EQUITY')}
                className={`px-3 py-1 rounded-md text-xs font-semibold transition-colors cursor-pointer ${
                  chartMode === 'EQUITY'
                    ? 'bg-alpha-navy text-alpha-white'
                    : 'text-alpha-navy/70 hover:text-alpha-navy'
                }`}
              >
                Account Equity
              </button>
              <button
                type="button"
                onClick={() => setChartMode('PNL')}
                className={`px-3 py-1 rounded-md text-xs font-semibold transition-colors cursor-pointer ${
                  chartMode === 'PNL'
                    ? 'bg-alpha-navy text-alpha-white'
                    : 'text-alpha-navy/70 hover:text-alpha-navy'
                }`}
              >
                Cumulative PnL
              </button>
            </div>
          </div>

          {/* Interactive SVG Curve */}
          <div className="relative w-full h-[230px] mt-4 select-none">
            <svg
              viewBox={`0 0 ${svgW} ${svgH}`}
              className="w-full h-full overflow-visible"
              onMouseLeave={() => setHoverIdx(null)}
            >
              <defs>
                <linearGradient id="traderEquityFill" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="var(--color-alpha-navy)" stopOpacity="0.22" />
                  <stop offset="70%" stopColor="#fca311" stopOpacity="0.06" />
                  <stop offset="100%" stopColor="var(--color-alpha-navy)" stopOpacity="0.0" />
                </linearGradient>
              </defs>

              {[0.2, 0.5, 0.8].map((ratio) => {
                const y = svgH - padY - ratio * (svgH - padY * 2);
                const labelVal = minVal + ratio * range;
                return (
                  <g key={ratio}>
                    <line
                      x1={padX}
                      y1={y}
                      x2={svgW - padX}
                      y2={y}
                      stroke="var(--color-alpha-border)"
                      strokeDasharray="4 4"
                      strokeWidth="1"
                    />
                    <text
                      x={svgW - padX}
                      y={y - 5}
                      textAnchor="end"
                      fill="var(--text-muted)"
                      className="text-[9px] font-mono"
                    >
                      ${labelVal.toFixed(0)}
                    </text>
                  </g>
                );
              })}

              <path d={areaPath} fill="url(#traderEquityFill)" />

              <path
                d={linePath}
                fill="none"
                stroke="var(--color-alpha-navy)"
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
                    r={isHovered ? 5.5 : 3}
                    fill={isHovered ? '#fca311' : 'var(--color-alpha-navy)'}
                    stroke="var(--color-alpha-white)"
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
                  strokeWidth="1.5"
                  strokeDasharray="3 3"
                />
              )}

              {chartPoints.map((_, i) => (
                <rect
                  key={i}
                  x={getX(i) - svgW / chartPoints.length / 2}
                  y={0}
                  width={svgW / chartPoints.length}
                  height={svgH}
                  fill="transparent"
                  className="cursor-crosshair"
                  onMouseEnter={() => setHoverIdx(i)}
                />
              ))}
            </svg>
          </div>

          <div className="flex items-center justify-between pt-3 border-t border-alpha-border text-[11px] text-alpha-navy/70">
            <span>
              Connected with ${initialBalance.toLocaleString()} &rarr; Current ${currentEquity.toLocaleString()}
            </span>
            <span className="font-mono-nums font-semibold text-alpha-navy">
              {totalTrades} Audited Trades
            </span>
          </div>
        </div>

        {/* Right 4 Cols: Win Rate Ring Gauge & Profit vs Loss Distribution */}
        <div className="lg:col-span-4 rounded-2xl border border-alpha-border bg-alpha-white p-5 sm:p-6 flex flex-col justify-between space-y-5">
          <div>
            <h2 className="text-xs font-bold uppercase tracking-wider text-alpha-black border-b border-alpha-border pb-3">
              90-Day Win / Loss Analytics
            </h2>

            <div className="flex items-center justify-center gap-6 py-5">
              <div className="relative w-28 h-28 flex items-center justify-center">
                <svg className="w-full h-full -rotate-90" viewBox="0 0 110 110">
                  <circle
                    cx="55"
                    cy="55"
                    r={ringRadius}
                    fill="none"
                    stroke="var(--color-alpha-border)"
                    strokeWidth="10"
                  />
                  <circle
                    cx="55"
                    cy="55"
                    r={ringRadius}
                    fill="none"
                    stroke="var(--color-alpha-navy)"
                    strokeWidth="10"
                    strokeDasharray={ringCircumference}
                    strokeDashoffset={ringOffset}
                    strokeLinecap="round"
                  />
                </svg>
                <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
                  <span className="text-lg font-bold font-mono-nums text-alpha-navy">
                    {winRatePercent.toFixed(0)}%
                  </span>
                  <span className="text-[9px] uppercase font-semibold text-alpha-navy/65">
                    Win Rate
                  </span>
                </div>
              </div>

              <div className="space-y-2.5 text-xs">
                <div className="flex items-center gap-2">
                  <span className="w-3 h-3 rounded-xs bg-alpha-navy inline-block" />
                  <div>
                    <span className="font-bold text-alpha-black block">
                      {tradeStats.winsCount} Wins
                    </span>
                    <span className="text-[10px] text-alpha-navy/65">
                      Avg +${tradeStats.avgWin.toFixed(2)}
                    </span>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <span className="w-3 h-3 rounded-xs bg-alpha-orange inline-block" />
                  <div>
                    <span className="font-bold text-alpha-black block">
                      {tradeStats.lossesCount} Losses
                    </span>
                    <span className="text-[10px] text-alpha-navy/65">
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
                <span className="text-[11px] font-semibold text-alpha-navy/75">
                  Gross Profit
                </span>
                <span className="font-bold text-alpha-navy">
                  +${tradeStats.grossProfit.toFixed(2)}
                </span>
              </div>
              <div className="h-2 w-full rounded-full bg-alpha-border overflow-hidden">
                <div
                  className="h-full rounded-full bg-alpha-navy"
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
                <span className="text-[11px] font-semibold text-alpha-navy/75">
                  Gross Loss
                </span>
                <span className="font-bold text-alpha-black">
                  -${tradeStats.grossLoss.toFixed(2)}
                </span>
              </div>
              <div className="h-2 w-full rounded-full bg-alpha-border overflow-hidden">
                <div
                  className="h-full rounded-full bg-alpha-orange"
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

      {/* ── 4. CONNECTED COPY TRADERS & VERIFICATION SCORECARD ── */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Left 7 Cols: Active Copy Traders & Their Capital */}
        <div className="lg:col-span-7 rounded-2xl border border-alpha-border bg-alpha-white p-5 sm:p-6 space-y-4">
          <div className="flex items-center justify-between border-b border-alpha-border pb-3">
            <div>
              <h2 className="text-xs font-bold uppercase tracking-wider text-alpha-black flex items-center gap-2">
                <UsersRound className="w-4 h-4 text-alpha-navy" />
                <span>Copy Traders Connected to Your Strategy ({myActiveSubscribers.length})</span>
              </h2>
              <p className="text-[11px] text-alpha-navy/70 mt-0.5">
                See how much capital each Copy Trader connected with and how much they currently have.
              </p>
            </div>
            <Link
              href="/my-subscribers"
              className="text-xs font-semibold text-alpha-navy hover:underline"
            >
              View All &rarr;
            </Link>
          </div>

          {myActiveSubscribers.length === 0 ? (
            <div className="text-center py-8 text-xs text-alpha-navy/70">
              No active Copy Traders connected yet. Once your strategy is verified on Browse Traders, subscribers appear here automatically.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs font-mono-nums">
                <thead>
                  <tr className="border-b border-alpha-border text-alpha-navy/70 text-[10px] uppercase font-sans">
                    <th className="pb-2">Copier MT5</th>
                    <th className="pb-2">Connected With</th>
                    <th className="pb-2">Current Balance</th>
                    <th className="pb-2">Sizing</th>
                    <th className="pb-2 text-right">Your Payout</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-alpha-border">
                  {myActiveSubscribers.slice(0, 5).map((sub) => {
                    const initCap = sub.initialBalance || sub.currentBalance || 0;
                    const curCap = sub.currentEquity || sub.currentBalance || initCap;
                    const diff = Number((curCap - initCap).toFixed(2));
                    return (
                      <tr key={sub.id} className="hover:bg-alpha-border/20">
                        <td className="py-3 font-sans">
                          <span className="font-bold text-alpha-black block">
                            {sub.mt5Server} (#{sub.mt5Login})
                          </span>
                          <span className="text-[10px] text-alpha-navy/65">
                            Expires {new Date(sub.expiryDate).toLocaleDateString()}
                          </span>
                        </td>
                        <td className="py-3 font-semibold text-alpha-black">
                          ${initCap.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                        </td>
                        <td className="py-3">
                          <span className="font-bold text-alpha-navy block">
                            ${curCap.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                          </span>
                          {initCap > 0 && (
                            <span className="text-[10px] text-profit">
                              {diff >= 0 ? `+$${diff.toFixed(2)}` : `-$${Math.abs(diff).toFixed(2)}`}
                            </span>
                          )}
                        </td>
                        <td className="py-3 text-alpha-navy">
                          {sub.lotSizingMode === 'PROPORTIONAL'
                            ? `${sub.lotMultiplier || 1}x Prop`
                            : `${sub.lotSize} Lots`}
                        </td>
                        <td className="py-3 text-right font-bold text-alpha-navy">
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

        {/* Right 5 Cols: 90-Day Verification Checklist & Risk Gauge */}
        <div className="lg:col-span-5 rounded-2xl border border-alpha-border bg-alpha-white p-5 sm:p-6 flex flex-col justify-between space-y-4">
          <div className="space-y-3">
            <h2 className="text-xs font-bold uppercase tracking-wider text-alpha-black flex items-center gap-2 border-b border-alpha-border pb-3">
              <ShieldCheck className="w-4 h-4 text-alpha-navy" />
              <span>90-Day MT5 Verification Status</span>
            </h2>

            <ul className="space-y-2.5 text-xs">
              {checklist.map((item) => (
                <li
                  key={item.label}
                  className="flex items-start gap-2.5 rounded-xl border border-alpha-border bg-alpha-border/15 p-3"
                >
                  <span
                    className={`mt-0.5 flex size-4 shrink-0 items-center justify-center rounded-full ${
                      item.done
                        ? 'bg-alpha-navy text-alpha-white'
                        : 'border border-alpha-border bg-alpha-white text-alpha-navy/40'
                    }`}
                  >
                    {item.done ? <Check className="size-2.5" strokeWidth={3} /> : <Clock className="size-2.5" />}
                  </span>
                  <span className="text-alpha-navy font-medium leading-relaxed">{item.label}</span>
                </li>
              ))}
            </ul>
          </div>

          {/* Drawdown Safety Gauge */}
          <div className="rounded-xl border border-alpha-border bg-alpha-border/20 p-3.5 space-y-2 text-xs">
            <div className="flex items-center justify-between font-mono-nums">
              <span className="text-[11px] font-semibold text-alpha-navy/75 font-sans">
                Max Drawdown Safety Buffer
              </span>
              <span className="font-bold text-alpha-navy">
                {drawdownPercent.toFixed(1)}% / 30.0% Max
              </span>
            </div>
            <div className="h-2 w-full rounded-full bg-alpha-border overflow-hidden">
              <div
                className="h-full rounded-full bg-alpha-navy"
                style={{ width: `${Math.min(100, (drawdownPercent / 30) * 100)}%` }}
              />
            </div>
            <p className="text-[10px] text-alpha-navy/65">
              Keeping drawdown below 30% keeps your strategy published live on Browse Traders.
            </p>
          </div>
        </div>
      </section>

      {/* ── 5. FILTERABLE AUDITED MT5 TRADE HISTORY ── */}
      <section className="rounded-2xl border border-alpha-border bg-alpha-white p-5 sm:p-6 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-alpha-border pb-3">
          <h2 className="text-xs font-bold uppercase tracking-wider text-alpha-black flex items-center gap-2">
            <History className="w-4 h-4 text-alpha-navy" />
            <span>Audited MT5 Trade History ({filteredTrades.length})</span>
          </h2>

          <div className="flex flex-wrap items-center gap-2">
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-alpha-navy/50 absolute left-2.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={symbolSearch}
                onChange={(e) => setSymbolSearch(e.target.value)}
                placeholder="Filter pair..."
                className="pl-8 pr-3 py-1 rounded-lg border border-alpha-border bg-alpha-white text-xs text-alpha-black placeholder:text-alpha-navy/50 focus:outline-none focus:border-alpha-navy"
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
                      ? 'bg-alpha-navy text-alpha-white'
                      : 'text-alpha-navy/70 hover:text-alpha-navy'
                  }`}
                >
                  {f === 'ALL' ? 'All' : f === 'WINS' ? 'Profits' : 'Losses'}
                </button>
              ))}
            </div>
          </div>
        </div>

        {filteredTrades.length > 0 ? (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs font-mono-nums">
              <thead>
                <tr className="border-b border-alpha-border text-alpha-navy/70 text-[10px] uppercase font-sans">
                  <th className="pb-2">Symbol</th>
                  <th className="pb-2">Side</th>
                  <th className="pb-2">Lots</th>
                  <th className="pb-2">Entry &rarr; Exit</th>
                  <th className="pb-2">Closed At</th>
                  <th className="pb-2 text-right">Realized PnL</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-alpha-border">
                {filteredTrades.slice(0, 15).map((trade) => {
                  const profit = trade.profit || 0;
                  return (
                    <tr key={trade.id} className="hover:bg-alpha-border/20">
                      <td className="py-2.5 font-bold text-alpha-black">{trade.symbol}</td>
                      <td className="py-2.5">
                        <span
                          className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                            trade.type === 'BUY'
                              ? 'bg-alpha-orange/25 text-alpha-navy'
                              : 'bg-alpha-border text-alpha-navy'
                          }`}
                        >
                          {trade.type}
                        </span>
                      </td>
                      <td className="py-2.5 text-alpha-black">{trade.lots}</td>
                      <td className="py-2.5 text-alpha-black">
                        {trade.openPrice} &rarr; {trade.closePrice}
                      </td>
                      <td className="py-2.5 text-alpha-navy/70">{trade.closeTime || '—'}</td>
                      <td className="py-2.5 text-right font-bold">
                        <span className={profit >= 0 ? 'text-profit' : 'text-loss'}>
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
          <p className="py-8 text-center text-xs text-alpha-navy/70">
            No audited trades matching your filter. Connect your read-only MT5 investor credentials in Strategy Settings to pull your 90-day trade history.
          </p>
        )}
      </section>
    </div>
  );
}
