'use client';

import React, { useState, useEffect, useCallback, useMemo, Suspense } from 'react';
import Link from 'next/link';
import { useParams, useRouter } from 'next/navigation';
import { useAuth } from '@/context/AuthContext';
import { useTrading } from '@/context/TradingContext';
import DashboardSidebar from '@/components/dashboard/Sidebar';
import { Badge, Button, Card, Spinner } from '@/components/ui';
import {
  ArrowLeft,
  Server,
  History,
  CandlestickChart,
  Users,
  CheckCircle2,
  AlertCircle,
  X,
  TrendingUp,
  TrendingDown,
  Wallet,
  Ban,
  ExternalLink,
  Search,
  Award,
  Activity,
} from 'lucide-react';

interface CopierPortfolioResponse {
  user: {
    id: string;
    name: string;
    email: string;
    role: string;
    isSuspended: boolean;
    walletBalance: number;
    createdAt: string;
    mt5Account?: {
      server: string;
      login: string;
      balance: number;
      equity: number;
    };
  };
  accounts: Array<{
    id: string;
    accountName: string;
    server: string;
    login: string;
    initialBalance?: number;
    balance: number;
    equity: number;
    currency: string;
    leverage: number;
    connectedStrategyId?: string;
    connectedStrategyTitle?: string;
    connectedTraderName?: string;
    status: string;
  }>;
  subscriptions: Array<{
    id: string;
    strategyId: string;
    strategyTitle: string;
    traderName: string;
    mt5Server: string;
    mt5Login: string;
    initialBalance?: number;
    currentBalance?: number;
    currentEquity?: number;
    lotSize: number;
    lotSizingMode: string;
    lotMultiplier: number;
    monthlyPrice: number;
    platformFee: number;
    traderPayout: number;
    status: string;
    startDate: string;
    expiryDate: string;
  }>;
  openPositions: Array<{
    id: string;
    ticket: number;
    traderName: string;
    strategyTitle: string;
    symbol: string;
    type: 'BUY' | 'SELL';
    lots: number;
    openPrice: number;
    currentPrice: number;
    floatingProfit: number;
    openTime: string;
  }>;
  tradeHistory: Array<{
    id: string;
    ticket: number;
    traderName: string;
    strategyTitle: string;
    symbol: string;
    type: 'BUY' | 'SELL';
    lots: number;
    openPrice: number;
    closePrice: number;
    profit: number;
    openTime: string;
    closeTime: string;
  }>;
  summary: {
    totalProfit: number;
    totalLoss: number;
    netPnl: number;
    winRatePercent: number;
    totalClosedTrades: number;
    openPositionsCount: number;
  };
  walletHistory?: Array<{
    id: string;
    type: string;
    direction: 'CREDIT' | 'DEBIT';
    amount: number;
    description: string;
    status: string;
    createdAt: string;
  }>;
}

export default function AdminCopierPortfolioPage() {
  const params = useParams();
  const router = useRouter();
  const { user, isLoading } = useAuth();
  const { settleSubscriptionGuaranteeCycle } = useTrading();
  const copierId = String(params?.id || '');

  const [portfolio, setPortfolio] = useState<CopierPortfolioResponse | null>(null);
  const [loadingPortfolio, setLoadingPortfolio] = useState(true);
  const [actionBusyId, setActionBusyId] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  // Interactive Chart & Trade Table states
  const [chartMode, setChartMode] = useState<'PNL' | 'EQUITY'>('PNL');
  const [hoverIdx, setHoverIdx] = useState<number | null>(null);
  const [tradeFilter, setTradeFilter] = useState<'ALL' | 'WINS' | 'LOSSES'>('ALL');
  const [symbolSearch, setSymbolSearch] = useState('');

  const fetchPortfolio = useCallback(async () => {
    if (!copierId) return;
    setLoadingPortfolio(true);
    try {
      const res = await fetch(`/api/admin/copy-traders/${copierId}`);
      if (res.ok) {
        const data = await res.json();
        setPortfolio(data);
      }
    } catch {
      // ignore
    } finally {
      setLoadingPortfolio(false);
    }
  }, [copierId]);

  useEffect(() => {
    if (!isLoading) {
      if (!user) {
        router.replace('/admin/login');
      } else if (user.role !== 'ADMIN') {
        router.replace('/dashboard');
      } else {
        queueMicrotask(() => {
          void fetchPortfolio();
        });
      }
    }
  }, [user, isLoading, router, fetchPortfolio]);

  const handleRefundToWallet = async (subId: string) => {
    setActionBusyId(subId);
    setFeedback(null);
    try {
      await settleSubscriptionGuaranteeCycle(
        subId,
        false,
        'Subscription fee refunded back to Copy Trader Wallet'
      );
      setFeedback({
        type: 'success',
        text: 'Subscription fee refunded 100% back to the Copy Trader Wallet.',
      });
      await fetchPortfolio();
    } catch (err: unknown) {
      setFeedback({
        type: 'error',
        text: err instanceof Error ? err.message : 'Failed to refund subscription',
      });
    } finally {
      setActionBusyId(null);
    }
  };

  const handleToggleSuspend = async () => {
    if (!portfolio?.user) return;
    setActionBusyId('suspend');
    setFeedback(null);
    try {
      const res = await fetch('/api/admin/overview', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'TOGGLE_SUSPEND_USER',
          targetUserId: portfolio.user.id,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || 'Failed to update status');
      setFeedback({ type: 'success', text: data.message });
      await fetchPortfolio();
    } catch (err: unknown) {
      setFeedback({
        type: 'error',
        text: err instanceof Error ? err.message : 'Failed to update status',
      });
    } finally {
      setActionBusyId(null);
    }
  };

  // Compute MT5 total balance & equity
  const totalMt5Balance = useMemo(() => {
    if (!portfolio) return 0;
    if (portfolio.accounts.length > 0) {
      return portfolio.accounts.reduce((sum, a) => sum + (a.balance || 0), 0);
    }
    return portfolio.user.mt5Account?.balance || 0;
  }, [portfolio]);

  const totalMt5Equity = useMemo(() => {
    if (!portfolio) return 0;
    if (portfolio.accounts.length > 0) {
      return portfolio.accounts.reduce((sum, a) => sum + (a.equity || a.balance || 0), 0);
    }
    return portfolio.user.mt5Account?.equity || portfolio.user.mt5Account?.balance || 0;
  }, [portfolio]);

  // Build cumulative chart points from real tradeHistory (chronological order)
  const chartPoints = useMemo(() => {
    const trades = portfolio?.tradeHistory ? [...portfolio.tradeHistory].reverse() : [];
    const baseBalance = totalMt5Balance > 0 ? totalMt5Balance : 1000;

    if (trades.length === 0) {
      // Flat baseline points when no closed trades yet
      return Array.from({ length: 8 }, (_, idx) => ({
        step: idx,
        label: idx === 0 ? 'Start' : `Day ${idx}`,
        symbol: 'Baseline',
        tradeProfit: 0,
        cumPnl: 0,
        equity: baseBalance,
      }));
    }

    const pts = [
      {
        step: 0,
        label: 'Initial',
        symbol: 'Start',
        tradeProfit: 0,
        cumPnl: 0,
        equity: baseBalance,
      },
    ];

    let runningPnl = 0;
    trades.forEach((t, idx) => {
      runningPnl = Number((runningPnl + t.profit).toFixed(2));
      pts.push({
        step: idx + 1,
        label: t.closeTime ? t.closeTime.slice(5, 16) : `Trade #${idx + 1}`,
        symbol: `${t.type} ${t.symbol}`,
        tradeProfit: t.profit,
        cumPnl: runningPnl,
        equity: Number((baseBalance + runningPnl).toFixed(2)),
      });
    });

    return pts;
  }, [portfolio, totalMt5Balance]);

  // Additional analytics
  const analytics = useMemo(() => {
    const trades = portfolio?.tradeHistory || [];
    const wins = trades.filter((t) => t.profit > 0);
    const losses = trades.filter((t) => t.profit < 0);
    const avgWin =
      wins.length > 0
        ? Number((wins.reduce((s, t) => s + t.profit, 0) / wins.length).toFixed(2))
        : 0;
    const avgLoss =
      losses.length > 0
        ? Number(
            Math.abs(losses.reduce((s, t) => s + t.profit, 0) / losses.length).toFixed(2)
          )
        : 0;
    const bestTrade =
      trades.length > 0 ? Math.max(...trades.map((t) => t.profit), 0) : 0;
    const totalProfit = portfolio?.summary.totalProfit || 0;
    const totalLoss = portfolio?.summary.totalLoss || 0;
    const profitFactor =
      totalLoss > 0
        ? Number((totalProfit / totalLoss).toFixed(2))
        : totalProfit > 0
        ? 9.99
        : 0;

    return {
      winsCount: wins.length,
      lossesCount: losses.length,
      avgWin,
      avgLoss,
      bestTrade,
      profitFactor,
    };
  }, [portfolio]);

  const filteredTrades = useMemo(() => {
    const list = portfolio?.tradeHistory || [];
    return list.filter((t) => {
      if (tradeFilter === 'WINS' && t.profit <= 0) return false;
      if (tradeFilter === 'LOSSES' && t.profit >= 0) return false;
      if (symbolSearch.trim()) {
        const q = symbolSearch.toLowerCase();
        return (
          t.symbol.toLowerCase().includes(q) ||
          t.traderName.toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [portfolio, tradeFilter, symbolSearch]);

  if (isLoading || !user || user.role !== 'ADMIN') {
    return (
      <div className="min-h-screen surface-base flex flex-col items-center justify-center gap-3 text-xs text-theme-muted">
        <Spinner size="lg" />
        <span>Verifying Admin authorization...</span>
      </div>
    );
  }

  // SVG Chart geometry
  const svgW = 680;
  const svgH = 230;
  const padX = 24;
  const padY = 26;

  const values = chartPoints.map((p) => (chartMode === 'PNL' ? p.cumPnl : p.equity));
  const minVal = Math.min(...values, chartMode === 'PNL' ? 0 : totalMt5Balance);
  const maxVal = Math.max(...values, minVal + 10);
  const range = maxVal - minVal || 1;

  const getX = (i: number) =>
    padX + (i / Math.max(1, chartPoints.length - 1)) * (svgW - padX * 2);
  const getY = (val: number) =>
    svgH - padY - ((val - minVal) / range) * (svgH - padY * 2);

  const linePath = chartPoints
    .map((p, i) => {
      const v = chartMode === 'PNL' ? p.cumPnl : p.equity;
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

  const winRate = portfolio?.summary.winRatePercent || 0;
  const ringRadius = 46;
  const ringCircumference = 2 * Math.PI * ringRadius;
  const ringOffset = ringCircumference - (winRate / 100) * ringCircumference;

  return (
    <div className="min-h-screen surface-base text-theme-primary font-sans flex flex-col lg:flex-row">
      <Suspense fallback={<div className="w-64 bg-[var(--bg-surface)] hidden lg:block" />}>
        <DashboardSidebar currentTab="subscribers" setCurrentTab={() => {}} />
      </Suspense>

      <main className="flex-1 min-w-0 overflow-x-clip lg:ml-64 pt-14 lg:pt-0 min-h-screen flex flex-col">
        <header className="border-b border-alpha-border bg-alpha-white px-4 sm:px-8 py-3 flex flex-wrap items-center justify-between gap-2 sticky top-14 lg:top-0 z-20">
          <div className="flex min-w-0 items-center gap-2 text-xs">
            <Link
              href="/admin/copy-traders"
              className="text-alpha-navy/70 hover:text-alpha-black font-semibold flex items-center gap-1 shrink-0"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>Copy Traders</span>
            </Link>
            <span className="text-alpha-navy/50 shrink-0">/</span>
            <span className="font-bold text-alpha-black truncate">
              {portfolio?.user.name || 'Portfolio'}
            </span>
          </div>

          {portfolio?.user && (
            <Badge variant={portfolio.user.isSuspended ? 'loss' : 'profit'} size="xs" className="shrink-0">
              {portfolio.user.isSuspended ? 'SUSPENDED' : 'ACTIVE COPIER'}
            </Badge>
          )}
        </header>

        <div className="flex-1 p-4 sm:p-6 lg:p-8 max-w-6xl w-full mx-auto space-y-6 pb-24 sm:pb-24 lg:pb-8">
          {loadingPortfolio ? (
            <Card className="p-12 text-center text-xs text-alpha-navy/70">
              Loading Copy Trader portfolio...
            </Card>
          ) : !portfolio ? (
            <Card className="p-12 text-center text-xs text-alpha-navy/70">
              Copy Trader not found.
            </Card>
          ) : (
            <>
              {/* ── 1. HERO PROFILE BANNER ── */}
              <div className="rounded-2xl border border-alpha-border bg-alpha-white p-4 sm:p-6 shadow-xs">
                <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-5 sm:gap-6">
                  <div className="flex items-start sm:items-center gap-3.5 sm:gap-4 min-w-0">
                    <div className="w-12 h-12 sm:w-14 sm:h-14 rounded-2xl bg-alpha-navy text-alpha-orange flex items-center justify-center font-bold text-base sm:text-lg shrink-0">
                      {portfolio.user.name.slice(0, 2).toUpperCase()}
                    </div>
                    <div className="min-w-0">
                      <div className="flex items-center gap-2.5 flex-wrap">
                        <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-alpha-black">
                          {portfolio.user.name}
                        </h1>
                        <Badge
                          variant={portfolio.user.isSuspended ? 'loss' : 'profit'}
                          size="xs"
                        >
                          {portfolio.user.isSuspended ? 'SUSPENDED' : 'VERIFIED COPIER'}
                        </Badge>
                      </div>
                      <p className="text-xs text-alpha-navy/70 mt-1 break-all">
                        {portfolio.user.email} &bull; Joined{' '}
                        {new Date(portfolio.user.createdAt).toLocaleDateString('en-US', {
                          month: 'short',
                          day: 'numeric',
                          year: 'numeric',
                        })}
                      </p>
                    </div>
                  </div>

                  {/* Hero Quick Stats & Action */}
                  <div className="flex flex-wrap items-center gap-2.5 sm:gap-3">
                    <div className="rounded-xl border border-alpha-border bg-alpha-border/20 px-4 py-2.5 flex-1 sm:flex-initial">
                      <span className="text-[10px] uppercase font-semibold text-alpha-navy/70 block">
                        MT5 Equity
                      </span>
                      <span className="text-base font-bold font-mono-nums text-alpha-navy">
                        ${totalMt5Equity.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                      </span>
                    </div>

                    <div className="rounded-xl border border-alpha-border bg-alpha-border/20 px-4 py-2.5 flex-1 sm:flex-initial">
                      <span className="text-[10px] uppercase font-semibold text-alpha-navy/70 block">
                        Wallet Credits
                      </span>
                      <span className="text-base font-bold font-mono-nums text-alpha-black">
                        ${portfolio.user.walletBalance.toFixed(2)}
                      </span>
                    </div>

                    <button
                      onClick={handleToggleSuspend}
                      disabled={actionBusyId === 'suspend'}
                      className={`w-full sm:w-auto justify-center px-3.5 py-2.5 rounded-xl border text-xs font-semibold flex items-center gap-1.5 cursor-pointer transition-colors ${
                        portfolio.user.isSuspended
                          ? 'bg-alpha-navy text-alpha-white border-alpha-navy'
                          : 'bg-alpha-orange/20 border-alpha-orange text-alpha-black hover:bg-alpha-orange/30'
                      }`}
                    >
                      <Ban className="w-3.5 h-3.5" />
                      <span>
                        {portfolio.user.isSuspended ? 'Unsuspend Account' : 'Suspend Account'}
                      </span>
                    </button>
                  </div>
                </div>
              </div>

              {feedback && (
                <div
                  className={`p-3.5 rounded-lg border text-xs font-semibold flex items-center justify-between gap-2 ${
                    feedback.type === 'success'
                      ? 'bg-alpha-navy/5 border-alpha-navy/30 text-alpha-navy'
                      : 'bg-alpha-orange/15 border-alpha-orange text-alpha-black'
                  }`}
                >
                  <div className="flex items-center gap-2">
                    {feedback.type === 'success' ? (
                      <CheckCircle2 className="w-4 h-4 shrink-0" />
                    ) : (
                      <AlertCircle className="w-4 h-4 shrink-0" />
                    )}
                    <span>{feedback.text}</span>
                  </div>
                  <button
                    onClick={() => setFeedback(null)}
                    className="text-alpha-navy/60 hover:text-alpha-black cursor-pointer"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>
              )}

              {/* ── 2. TOP 4 PERFORMANCE METRIC CARDS ── */}
              <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
                <div className="rounded-xl border border-alpha-border bg-alpha-white p-3.5 sm:p-5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[11px] font-semibold uppercase tracking-wider text-alpha-navy/70">
                      Net Realized P&amp;L
                    </span>
                    <Activity className="w-4 h-4 shrink-0 text-alpha-navy" />
                  </div>
                  <p className="text-xl sm:text-2xl font-bold font-mono-nums text-alpha-navy mt-2">
                    {portfolio.summary.netPnl >= 0
                      ? `+$${portfolio.summary.netPnl.toFixed(2)}`
                      : `-$${Math.abs(portfolio.summary.netPnl).toFixed(2)}`}
                  </p>
                  <p className="text-xs text-alpha-navy/65 mt-1">
                    Across {portfolio.summary.totalClosedTrades} closed trades
                  </p>
                </div>

                <div className="rounded-xl border border-alpha-border bg-alpha-white p-3.5 sm:p-5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[11px] font-semibold uppercase tracking-wider text-alpha-navy/70">
                      Gross Profit
                    </span>
                    <TrendingUp className="w-4 h-4 shrink-0 text-alpha-navy" />
                  </div>
                  <p className="text-xl sm:text-2xl font-bold font-mono-nums text-alpha-navy mt-2">
                    +${portfolio.summary.totalProfit.toFixed(2)}
                  </p>
                  <p className="text-xs text-alpha-navy/65 mt-1">
                    {analytics.winsCount} winning trades (Avg +${analytics.avgWin.toFixed(2)})
                  </p>
                </div>

                <div className="rounded-xl border border-alpha-border bg-alpha-white p-3.5 sm:p-5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[11px] font-semibold uppercase tracking-wider text-alpha-navy/70">
                      Gross Loss
                    </span>
                    <TrendingDown className="w-4 h-4 shrink-0 text-alpha-orange" />
                  </div>
                  <p className="text-xl sm:text-2xl font-bold font-mono-nums text-alpha-black mt-2">
                    -${portfolio.summary.totalLoss.toFixed(2)}
                  </p>
                  <p className="text-xs text-alpha-navy/65 mt-1">
                    {analytics.lossesCount} losing trades (Avg -${analytics.avgLoss.toFixed(2)})
                  </p>
                </div>

                <div className="rounded-xl border border-alpha-border bg-alpha-white p-3.5 sm:p-5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[11px] font-semibold uppercase tracking-wider text-alpha-navy/70">
                      Profit Factor
                    </span>
                    <Award className="w-4 h-4 shrink-0 text-alpha-orange" />
                  </div>
                  <p className="text-xl sm:text-2xl font-bold font-mono-nums text-alpha-navy mt-2">
                    {analytics.profitFactor.toFixed(2)}x
                  </p>
                  <p className="text-xs text-alpha-navy/65 mt-1">
                    Best trade: +${analytics.bestTrade.toFixed(2)}
                  </p>
                </div>
              </div>

              {/* ── 3. INTERACTIVE PORTFOLIO CHART & WIN/LOSS ANALYTICS ── */}
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
                {/* Left 8 Cols: Interactive Cumulative PnL / Equity Growth Chart */}
                <div className="lg:col-span-8 rounded-2xl border border-alpha-border bg-alpha-white p-4 sm:p-6 flex flex-col justify-between">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-alpha-border">
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-xs font-bold uppercase tracking-wider text-alpha-black">
                          {chartMode === 'PNL'
                            ? 'Cumulative Profit & Loss Curve'
                            : 'Portfolio Equity Progression'}
                        </span>
                        <span className="rounded-full bg-alpha-border/60 px-2 py-0.5 text-[10px] font-semibold text-alpha-navy">
                          Interactive
                        </span>
                      </div>
                      <div className="flex flex-wrap items-baseline gap-x-2.5 gap-y-0.5 mt-1.5">
                        <span className="text-2xl font-bold font-mono-nums text-alpha-navy">
                          {chartMode === 'PNL'
                            ? activePoint.cumPnl >= 0
                              ? `+$${activePoint.cumPnl.toFixed(2)}`
                              : `-$${Math.abs(activePoint.cumPnl).toFixed(2)}`
                            : `$${activePoint.equity.toLocaleString('en-US', {
                                minimumFractionDigits: 2,
                                maximumFractionDigits: 2,
                              })}`}
                        </span>
                        <span className="text-xs text-alpha-navy/70 font-mono-nums">
                          {activePoint.symbol} &bull; {activePoint.label}
                        </span>
                      </div>
                    </div>

                    <div className="inline-flex rounded-lg border border-alpha-border bg-alpha-border/30 p-1 self-start sm:self-auto">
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
                    </div>
                  </div>

                  {/* SVG Curve */}
                  <div className="relative w-full mt-4 select-none">
                    <svg
                      viewBox={`0 0 ${svgW} ${svgH}`}
                      className="w-full h-[170px] sm:h-[230px] overflow-visible"
                      onMouseLeave={() => setHoverIdx(null)}
                    >
                      <defs>
                        <linearGradient id="copierChartFill" x1="0" y1="0" x2="0" y2="1">
                          <stop offset="0%" stopColor="var(--color-alpha-navy)" stopOpacity="0.22" />
                          <stop offset="70%" stopColor="#fca311" stopOpacity="0.06" />
                          <stop offset="100%" stopColor="var(--color-alpha-navy)" stopOpacity="0.0" />
                        </linearGradient>
                      </defs>

                      {/* Horizontal Grid Lines */}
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

                      {/* Area Fill */}
                      <path d={areaPath} fill="url(#copierChartFill)" />

                      {/* Main Curve Line */}
                      <path
                        d={linePath}
                        fill="none"
                        stroke="var(--color-alpha-navy)"
                        strokeWidth="2.5"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                      />

                      {/* Data Dots */}
                      {chartPoints.map((pt, i) => {
                        const val = chartMode === 'PNL' ? pt.cumPnl : pt.equity;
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

                      {/* Hover Vertical Crosshair */}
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

                      {/* Invisible Hover Columns */}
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

                  <div className="flex flex-wrap items-center justify-between gap-2 pt-3 border-t border-alpha-border text-[11px] text-alpha-navy/70">
                    <span>Hover or tap the curve to inspect trade-by-trade performance</span>
                    <span className="font-mono-nums font-semibold text-alpha-navy">
                      {portfolio.summary.totalClosedTrades} Recorded Trades
                    </span>
                  </div>
                </div>

                {/* Right 4 Cols: Win Rate Ring Gauge & Profit vs Loss Distribution */}
                <div className="lg:col-span-4 rounded-2xl border border-alpha-border bg-alpha-white p-4 sm:p-6 flex flex-col justify-between space-y-5">
                  <div>
                    <h2 className="text-xs font-bold uppercase tracking-wider text-alpha-black border-b border-alpha-border pb-3">
                      Win / Loss Breakdown
                    </h2>

                    {/* SVG Ring Gauge */}
                    <div className="flex flex-wrap items-center justify-center gap-4 sm:gap-6 py-5">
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
                            {winRate.toFixed(0)}%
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
                              {analytics.winsCount} Wins
                            </span>
                            <span className="text-[10px] text-alpha-navy/65">
                              Avg +${analytics.avgWin.toFixed(2)}
                            </span>
                          </div>
                        </div>
                        <div className="flex items-center gap-2">
                          <span className="w-3 h-3 rounded-xs bg-alpha-orange inline-block" />
                          <div>
                            <span className="font-bold text-alpha-black block">
                              {analytics.lossesCount} Losses
                            </span>
                            <span className="text-[10px] text-alpha-navy/65">
                              Avg -${analytics.avgLoss.toFixed(2)}
                            </span>
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* Profit vs Loss Horizontal Bar Comparison */}
                  <div className="space-y-3 border-t border-alpha-border pt-4 text-xs">
                    <div>
                      <div className="flex justify-between font-mono-nums mb-1">
                        <span className="text-[11px] font-semibold text-alpha-navy/75">
                          Gross Profit
                        </span>
                        <span className="font-bold text-alpha-navy">
                          +${portfolio.summary.totalProfit.toFixed(2)}
                        </span>
                      </div>
                      <div className="h-2 w-full rounded-full bg-alpha-border overflow-hidden">
                        <div
                          className="h-full rounded-full bg-alpha-navy"
                          style={{
                            width: `${Math.min(
                              100,
                              (portfolio.summary.totalProfit /
                                Math.max(
                                  1,
                                  portfolio.summary.totalProfit + portfolio.summary.totalLoss
                                )) *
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
                          -${portfolio.summary.totalLoss.toFixed(2)}
                        </span>
                      </div>
                      <div className="h-2 w-full rounded-full bg-alpha-border overflow-hidden">
                        <div
                          className="h-full rounded-full bg-alpha-orange"
                          style={{
                            width: `${Math.min(
                              100,
                              (portfolio.summary.totalLoss /
                                Math.max(
                                  1,
                                  portfolio.summary.totalProfit + portfolio.summary.totalLoss
                                )) *
                                100
                            )}%`,
                          }}
                        />
                      </div>
                    </div>
                  </div>
                </div>
              </div>

              {/* ── 4. REAL TRADERS CONNECTED TO COPY TRADES ── */}
              <Card className="p-5 sm:p-6 space-y-4">
                <div className="flex items-center justify-between border-b border-alpha-border pb-3">
                  <div>
                    <h2 className="text-xs font-bold uppercase tracking-wider text-alpha-black flex items-center gap-2">
                      <Users className="w-4 h-4 text-alpha-navy" />
                      <span>
                        Real Traders Connected to Copy Trades ({portfolio.subscriptions.length})
                      </span>
                    </h2>
                    <p className="text-[11px] text-alpha-navy/70 mt-0.5">
                      Master strategies this Copy Trader is copying. Refunding returns 100% of the subscription fee directly to their Wallet.
                    </p>
                  </div>
                </div>

                {portfolio.subscriptions.length === 0 ? (
                  <div className="text-center py-8 text-xs text-alpha-navy/70">
                    This Copy Trader is not currently subscribed to any Real Trader.
                  </div>
                ) : (
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    {portfolio.subscriptions.map((sub) => (
                      <div
                        key={sub.id}
                        className="p-4 rounded-xl border border-alpha-border bg-alpha-border/15 flex flex-col justify-between gap-4 text-xs"
                      >
                        <div className="flex items-start justify-between gap-3">
                          <div className="flex items-center gap-3">
                            <div className="w-10 h-10 rounded-lg bg-alpha-navy text-alpha-white flex items-center justify-center font-bold text-xs shrink-0">
                              {sub.traderName.slice(0, 2).toUpperCase()}
                            </div>
                            <div>
                              <div className="flex items-center gap-2 flex-wrap">
                                <Link
                                  href={`/admin/traders/${sub.strategyId}`}
                                  className="font-bold text-sm text-alpha-black hover:underline"
                                >
                                  {sub.traderName}
                                </Link>
                                <Badge
                                  variant={
                                    sub.status === 'ACTIVE'
                                      ? 'profit'
                                      : sub.status === 'REFUNDED'
                                      ? 'warning'
                                      : 'neutral'
                                  }
                                  size="xs"
                                >
                                  {sub.status}
                                </Badge>
                              </div>
                              <p className="text-[11px] text-alpha-navy/70 mt-0.5">
                                {sub.strategyTitle}
                              </p>
                            </div>
                          </div>

                          <span className="font-bold font-mono-nums text-sm text-alpha-navy">
                            ${sub.monthlyPrice.toFixed(2)}/mo
                          </span>
                        </div>

                        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 rounded-lg border border-alpha-border bg-alpha-white p-2.5 font-mono-nums text-[11px]">
                          <div>
                            <span className="text-[9px] uppercase text-alpha-navy/60 block font-sans">
                              Connected With
                            </span>
                            <span className="font-semibold text-alpha-black">
                              ${(sub.initialBalance || sub.currentBalance || 0).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                            </span>
                          </div>
                          <div>
                            <span className="text-[9px] uppercase text-alpha-navy/60 block font-sans">
                              Current Balance
                            </span>
                            <span className="font-bold text-alpha-navy">
                              ${(sub.currentEquity || sub.currentBalance || sub.initialBalance || 0).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                            </span>
                          </div>
                          <div>
                            <span className="text-[9px] uppercase text-alpha-navy/60 block font-sans">
                              Target MT5
                            </span>
                            <span className="font-semibold text-alpha-black">
                              {sub.mt5Server} #{sub.mt5Login}
                            </span>
                          </div>
                          <div>
                            <span className="text-[9px] uppercase text-alpha-navy/60 block font-sans">
                              Lot Sizing
                            </span>
                            <span className="font-semibold text-alpha-navy">
                              {sub.lotSizingMode === 'PROPORTIONAL'
                                ? `Proportional (${sub.lotMultiplier}x)`
                                : `Fixed (${sub.lotSize} lots)`}
                            </span>
                          </div>
                        </div>

                        <div className="flex items-center justify-between pt-2 border-t border-alpha-border">
                          <span className="text-[11px] text-alpha-navy/70">
                            Expires {new Date(sub.expiryDate).toLocaleDateString()}
                          </span>

                          <div className="flex items-center gap-2">
                            <Link
                              href={`/admin/traders/${sub.strategyId}`}
                              className="px-2.5 py-1 rounded-lg border border-alpha-border bg-alpha-white text-[11px] font-semibold text-alpha-navy hover:bg-alpha-border/30 inline-flex items-center gap-1"
                            >
                              <span>View Trader</span>
                              <ExternalLink className="w-3 h-3" />
                            </Link>
                            {sub.status === 'ACTIVE' && (
                              <Button
                                variant="secondary"
                                size="xs"
                                isLoading={actionBusyId === sub.id}
                                onClick={() => handleRefundToWallet(sub.id)}
                              >
                                Refund to Wallet
                              </Button>
                            )}
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </Card>

              {/* ── 5. CONNECTED MT5 ACCOUNTS & LIVE OPEN POSITIONS ── */}
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
                <Card className="lg:col-span-5 p-5 space-y-4">
                  <h2 className="text-xs font-bold uppercase tracking-wider text-alpha-black flex items-center gap-2 border-b border-alpha-border pb-3">
                    <Server className="w-4 h-4 text-alpha-navy" />
                    <span>Connected MT5 Accounts ({portfolio.accounts.length})</span>
                  </h2>

                  {portfolio.accounts.length === 0 ? (
                    <div className="text-center py-8 text-xs text-alpha-navy/70">
                      No MT5 accounts linked yet.
                    </div>
                  ) : (
                    <div className="space-y-3">
                      {portfolio.accounts.map((acc) => (
                        <div
                          key={acc.id}
                          className="p-4 rounded-xl border border-alpha-border bg-alpha-border/15 flex items-center justify-between text-xs"
                        >
                          <div>
                            <span className="font-bold text-alpha-black block">
                              {acc.accountName} ({acc.server} #{acc.login})
                            </span>
                            <span className="text-[11px] text-alpha-navy/70 block mt-0.5">
                              Copying: {acc.connectedTraderName || 'None'}
                            </span>
                          </div>
                          <div className="text-right font-mono-nums">
                            <span className="text-[10px] text-alpha-navy/70 block">
                              Connected: ${(acc.initialBalance || acc.balance || 0).toFixed(2)}
                            </span>
                            <span className="font-bold text-alpha-navy block">
                              Current: ${(acc.equity || acc.balance || 0).toFixed(2)}
                            </span>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </Card>

                <Card className="lg:col-span-7 p-5 space-y-4">
                  <h2 className="text-xs font-bold uppercase tracking-wider text-alpha-black flex items-center gap-2 border-b border-alpha-border pb-3">
                    <CandlestickChart className="w-4 h-4 text-alpha-navy" />
                    <span>Live Open Positions ({portfolio.openPositions.length})</span>
                  </h2>

                  {portfolio.openPositions.length === 0 ? (
                    <div className="text-center py-8 text-xs text-alpha-navy/70">
                      No open positions currently active for this Copy Trader.
                    </div>
                  ) : (
                    <div className="overflow-x-auto -mx-4 px-4 sm:mx-0 sm:px-0">
                      <table className="w-full min-w-[580px] text-left text-xs font-mono-nums">
                        <thead>
                          <tr className="border-b border-alpha-border text-alpha-navy/70 text-[10px] uppercase font-sans">
                            <th className="pb-2 pr-3 whitespace-nowrap">Symbol</th>
                            <th className="pb-2 px-2.5 whitespace-nowrap">Type</th>
                            <th className="pb-2 px-2.5 whitespace-nowrap">Lots</th>
                            <th className="pb-2 px-2.5 whitespace-nowrap">Open</th>
                            <th className="pb-2 px-2.5 whitespace-nowrap">Trader</th>
                            <th className="pb-2 pl-2.5 text-right whitespace-nowrap">Floating PnL</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-alpha-border">
                          {portfolio.openPositions.map((pos) => (
                            <tr key={pos.id}>
                              <td className="py-2.5 pr-3 font-bold text-alpha-black whitespace-nowrap">{pos.symbol}</td>
                              <td className="py-2.5 px-2.5 font-semibold text-alpha-navy whitespace-nowrap">{pos.type}</td>
                              <td className="py-2.5 px-2.5 text-alpha-black whitespace-nowrap">{pos.lots}</td>
                              <td className="py-2.5 px-2.5 text-alpha-black whitespace-nowrap">{pos.openPrice}</td>
                              <td className="py-2.5 px-2.5 font-sans text-alpha-navy whitespace-nowrap">{pos.traderName}</td>
                              <td className="py-2.5 pl-2.5 text-right font-bold text-alpha-navy whitespace-nowrap">
                                {pos.floatingProfit >= 0
                                  ? `+$${pos.floatingProfit.toFixed(2)}`
                                  : `-$${Math.abs(pos.floatingProfit).toFixed(2)}`}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </Card>
              </div>

              {/* ── 6. CLOSED TRADE HISTORY LEDGER WITH FILTERS ── */}
              <Card className="space-y-4">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-alpha-border pb-3">
                  <h2 className="text-xs font-bold uppercase tracking-wider text-alpha-black flex items-center gap-2">
                    <History className="w-4 h-4 shrink-0 text-alpha-navy" />
                    <span>Closed Trade History ({filteredTrades.length})</span>
                  </h2>

                  <div className="flex flex-wrap items-center gap-2">
                    <div className="relative flex-1 sm:flex-initial min-w-[160px]">
                      <Search className="w-3.5 h-3.5 text-alpha-navy/50 absolute left-2.5 top-1/2 -translate-y-1/2" />
                      <input
                        type="text"
                        value={symbolSearch}
                        onChange={(e) => setSymbolSearch(e.target.value)}
                        placeholder="Filter pair or trader..."
                        className="w-full pl-8 pr-3 py-1.5 sm:py-1 rounded-lg border border-alpha-border bg-alpha-white text-base sm:text-xs text-alpha-black placeholder:text-alpha-navy/50 focus:outline-none focus:border-alpha-navy"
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

                {filteredTrades.length === 0 ? (
                  <div className="text-center py-8 text-xs text-alpha-navy/70">
                    No closed trades matching your filter.
                  </div>
                ) : (
                  <div className="overflow-x-auto -mx-4 px-4 sm:mx-0 sm:px-0">
                    <table className="w-full min-w-[740px] text-left text-xs font-mono-nums">
                      <thead>
                        <tr className="border-b border-alpha-border text-alpha-navy/70 text-[10px] uppercase font-sans">
                          <th className="pb-2 pr-3 whitespace-nowrap">Ticket</th>
                          <th className="pb-2 px-2.5 whitespace-nowrap">Symbol</th>
                          <th className="pb-2 px-2.5 whitespace-nowrap">Side</th>
                          <th className="pb-2 px-2.5 whitespace-nowrap">Lots</th>
                          <th className="pb-2 px-2.5 whitespace-nowrap">Entry &rarr; Exit</th>
                          <th className="pb-2 px-2.5 whitespace-nowrap">Copied Trader</th>
                          <th className="pb-2 px-2.5 whitespace-nowrap">Closed At</th>
                          <th className="pb-2 pl-2.5 text-right whitespace-nowrap">Realized PnL</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-alpha-border">
                        {filteredTrades.map((trade) => (
                          <tr key={trade.id} className="hover:bg-alpha-border/20">
                            <td className="py-2.5 pr-3 text-alpha-navy/70 whitespace-nowrap">#{trade.ticket}</td>
                            <td className="py-2.5 px-2.5 font-bold text-alpha-black whitespace-nowrap">{trade.symbol}</td>
                            <td className="py-2.5 px-2.5 whitespace-nowrap">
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
                            <td className="py-2.5 px-2.5 text-alpha-black whitespace-nowrap">{trade.lots}</td>
                            <td className="py-2.5 px-2.5 text-alpha-black whitespace-nowrap">
                              {trade.openPrice} &rarr; {trade.closePrice}
                            </td>
                            <td className="py-2.5 px-2.5 font-sans text-alpha-navy font-medium whitespace-nowrap">
                              {trade.traderName}
                            </td>
                            <td className="py-2.5 px-2.5 text-alpha-navy/70 whitespace-nowrap">{trade.closeTime || '—'}</td>
                            <td className="py-2.5 pl-2.5 text-right font-bold whitespace-nowrap">
                              <span
                                className={
                                  trade.profit >= 0 ? 'text-alpha-navy' : 'text-alpha-black'
                                }
                              >
                                {trade.profit >= 0
                                  ? `+$${trade.profit.toFixed(2)}`
                                  : `-$${Math.abs(trade.profit).toFixed(2)}`}
                              </span>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </Card>

              {/* ── 7. COPY TRADER WALLET HISTORY ── */}
              <Card className="space-y-4">
                <div className="flex items-center justify-between border-b border-alpha-border pb-3">
                  <div className="min-w-0">
                    <h2 className="text-xs font-bold uppercase tracking-wider text-alpha-black flex items-center gap-2">
                      <Wallet className="w-4 h-4 shrink-0 text-alpha-navy" />
                      <span>
                        Copy Trader Wallet History ({(portfolio.walletHistory || []).length})
                      </span>
                    </h2>
                    <p className="text-[11px] text-alpha-navy/70 mt-0.5">
                      Subscription Wallet: shows all deposits, strategy subscription fees paid, and refunds.
                    </p>
                  </div>
                </div>

                {!portfolio.walletHistory || portfolio.walletHistory.length === 0 ? (
                  <div className="text-center py-8 text-xs text-alpha-navy/70">
                    No wallet transactions recorded for this Copy Trader yet.
                  </div>
                ) : (
                  <div className="overflow-x-auto -mx-4 px-4 sm:mx-0 sm:px-0">
                    <table className="w-full min-w-[600px] text-left text-xs font-mono-nums">
                      <thead>
                        <tr className="border-b border-alpha-border text-alpha-navy/70 text-[10px] uppercase font-sans">
                          <th className="pb-2 pr-3 whitespace-nowrap">Date</th>
                          <th className="pb-2 px-2.5 whitespace-nowrap">Type</th>
                          <th className="pb-2 px-2.5 whitespace-nowrap">Description</th>
                          <th className="pb-2 px-2.5 whitespace-nowrap">Status</th>
                          <th className="pb-2 pl-2.5 text-right whitespace-nowrap">Amount</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-alpha-border">
                        {portfolio.walletHistory.map((tx) => (
                          <tr key={tx.id} className="hover:bg-alpha-border/20">
                            <td className="py-2.5 pr-3 text-alpha-navy/70 whitespace-nowrap">
                              {new Date(tx.createdAt).toLocaleDateString()}
                            </td>
                            <td className="py-2.5 px-2.5 font-sans whitespace-nowrap">
                              <Badge
                                variant={
                                  tx.type === 'DEPOSIT' || tx.type === 'REFUND'
                                    ? 'profit'
                                    : 'neutral'
                                }
                                size="xs"
                              >
                                {tx.type}
                              </Badge>
                            </td>
                            <td className="py-2.5 px-2.5 font-sans text-alpha-black min-w-[180px]">{tx.description}</td>
                            <td className="py-2.5 px-2.5 font-sans whitespace-nowrap">
                              <Badge variant="profit" size="xs">
                                {tx.status}
                              </Badge>
                            </td>
                            <td className="py-2.5 pl-2.5 text-right font-bold text-alpha-navy whitespace-nowrap">
                              {tx.direction === 'CREDIT' ? '+' : '-'}${tx.amount.toFixed(2)}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </Card>
            </>
          )}
        </div>
      </main>
    </div>
  );
}
