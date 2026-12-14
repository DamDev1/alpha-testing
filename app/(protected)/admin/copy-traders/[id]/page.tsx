'use client';

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import {
  Activity,
  AlertCircle,
  ArrowLeft,
  Award,
  Ban,
  CandlestickChart,
  CheckCircle2,
  ChevronRight,
  ExternalLink,
  History,
  Search,
  Server,
  TrendingDown,
  TrendingUp,
  Users,
  Wallet,
  X,
} from 'lucide-react';
import { useTrading } from '@/context/TradingContext';
import AdminShell from '@/components/admin/AdminShell';
import { Spinner } from '@/components/ui';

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
  const { settleSubscriptionGuaranteeCycle } = useTrading();
  const copierId = String(params?.id || '');

  const [portfolio, setPortfolio] = useState<CopierPortfolioResponse | null>(
    null
  );
  const [loadingPortfolio, setLoadingPortfolio] = useState(true);
  const [actionBusyId, setActionBusyId] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{
    type: 'success' | 'error';
    text: string;
  } | null>(null);

  const [chartMode, setChartMode] = useState<'PNL' | 'EQUITY'>('PNL');
  const [hoverIdx, setHoverIdx] = useState<number | null>(null);
  const [tradeFilter, setTradeFilter] = useState<'ALL' | 'WINS' | 'LOSSES'>(
    'ALL'
  );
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
    queueMicrotask(() => {
      void fetchPortfolio();
    });
  }, [fetchPortfolio]);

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
        text:
          err instanceof Error
            ? err.message
            : 'Failed to refund subscription',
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
      return portfolio.accounts.reduce(
        (sum, a) => sum + (a.equity || a.balance || 0),
        0
      );
    }
    return (
      portfolio.user.mt5Account?.equity ||
      portfolio.user.mt5Account?.balance ||
      0
    );
  }, [portfolio]);

  const chartPoints = useMemo(() => {
    const trades = portfolio?.tradeHistory
      ? [...portfolio.tradeHistory].reverse()
      : [];
    const baseBalance = totalMt5Balance > 0 ? totalMt5Balance : 1000;

    if (trades.length === 0) {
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

  const analytics = useMemo(() => {
    const trades = portfolio?.tradeHistory || [];
    const wins = trades.filter((t) => t.profit > 0);
    const losses = trades.filter((t) => t.profit < 0);
    const avgWin =
      wins.length > 0
        ? Number(
            (wins.reduce((s, t) => s + t.profit, 0) / wins.length).toFixed(2)
          )
        : 0;
    const avgLoss =
      losses.length > 0
        ? Number(
            Math.abs(
              losses.reduce((s, t) => s + t.profit, 0) / losses.length
            ).toFixed(2)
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

  // SVG Chart geometry
  const svgW = 680;
  const svgH = 230;
  const padX = 24;
  const padY = 26;

  const values = chartPoints.map((p) =>
    chartMode === 'PNL' ? p.cumPnl : p.equity
  );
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
    <AdminShell>
      <div className="space-y-6">
        {/* Breadcrumb */}
        <div className="flex flex-wrap items-center justify-between gap-2">
          <nav
            aria-label="Breadcrumb"
            className="flex items-center gap-1.5 text-xs font-semibold text-[#6B726D]"
          >
            <Link
              href="/admin/copy-traders"
              className="inline-flex items-center gap-1 hover:text-[#0B5B37]"
            >
              <ArrowLeft className="size-3.5" />
              <span>Copy Traders</span>
            </Link>
            <ChevronRight className="size-3.5" />
            <span className="truncate font-bold text-[#111614]">
              {portfolio?.user.name || 'Portfolio'}
            </span>
          </nav>

          {portfolio?.user && (
            <span
              className={`rounded-full px-3 py-1 text-[11px] font-bold ${
                portfolio.user.isSuspended
                  ? 'bg-[#FDF1F1] text-[#C93B2B]'
                  : 'bg-[#E5F4EC] text-[#0B5B37]'
              }`}
            >
              {portfolio.user.isSuspended ? 'Suspended' : 'Active Copier'}
            </span>
          )}
        </div>

        {loadingPortfolio ? (
          <div className="flex flex-col items-center justify-center gap-3 rounded-3xl border border-[#E7E1D3] bg-white py-16 text-xs text-[#6B726D]">
            <Spinner size="md" />
            <span>Loading Copy Trader portfolio...</span>
          </div>
        ) : !portfolio ? (
          <div className="rounded-3xl border border-[#E7E1D3] bg-white p-12 text-center shadow-xs">
            <p className="font-display text-base font-extrabold text-[#111614]">
              Copy Trader not found
            </p>
            <Link
              href="/admin/copy-traders"
              className="mt-4 inline-flex h-10 items-center rounded-full bg-[#0B5B37] px-5 text-xs font-bold text-white hover:bg-[#09472B]"
            >
              Back to Copy Traders
            </Link>
          </div>
        ) : (
          <>
            {/* ── 1. HERO PROFILE BANNER ── */}
            <section className="rounded-3xl border border-[#E7E1D3] bg-white p-5 shadow-xs sm:p-6">
              <div className="flex flex-col justify-between gap-5 lg:flex-row lg:items-center">
                <div className="flex min-w-0 items-start gap-4 sm:items-center">
                  <span className="flex size-14 shrink-0 items-center justify-center rounded-2xl bg-[#F7C948] font-display text-lg font-extrabold text-[#111614] shadow-xs">
                    {portfolio.user.name.slice(0, 2).toUpperCase()}
                  </span>
                  <div className="min-w-0">
                    <h1 className="font-display text-xl font-extrabold tracking-tight text-[#111614] sm:text-2xl">
                      {portfolio.user.name}
                    </h1>
                    <p className="mt-1 break-all text-xs text-[#5F6862]">
                      {portfolio.user.email} · Joined{' '}
                      {new Date(portfolio.user.createdAt).toLocaleDateString(
                        'en-US',
                        {
                          month: 'short',
                          day: 'numeric',
                          year: 'numeric',
                        }
                      )}
                    </p>
                  </div>
                </div>

                {/* Quick Stats & Suspend Action */}
                <div className="flex flex-wrap items-center gap-2.5">
                  <div className="flex-1 rounded-2xl border border-[#E7E1D3] bg-[#FAF7F0] px-4 py-2.5 sm:flex-initial">
                    <span className="block text-[10.5px] font-semibold text-[#6B726D]">
                      MT5 Equity
                    </span>
                    <span className="font-display font-mono-nums text-base font-extrabold text-[#0B5B37]">
                      $
                      {totalMt5Equity.toLocaleString('en-US', {
                        minimumFractionDigits: 2,
                        maximumFractionDigits: 2,
                      })}
                    </span>
                  </div>

                  <div className="flex-1 rounded-2xl border border-[#E7E1D3] bg-[#FAF7F0] px-4 py-2.5 sm:flex-initial">
                    <span className="block text-[10.5px] font-semibold text-[#6B726D]">
                      Wallet balance
                    </span>
                    <span className="font-display font-mono-nums text-base font-extrabold text-[#111614]">
                      ${portfolio.user.walletBalance.toFixed(2)}
                    </span>
                  </div>

                  <button
                    type="button"
                    onClick={() => void handleToggleSuspend()}
                    disabled={actionBusyId === 'suspend'}
                    className={`inline-flex h-11 w-full items-center justify-center gap-1.5 rounded-full border px-4 text-xs font-extrabold transition-colors disabled:opacity-50 sm:w-auto cursor-pointer ${
                      portfolio.user.isSuspended
                        ? 'border-[#0B5B37] bg-[#0B5B37] text-white hover:bg-[#09472B]'
                        : 'border-[#F5C6C2] bg-[#FDF1F1] text-[#C93B2B] hover:bg-[#C93B2B] hover:text-white'
                    }`}
                  >
                    <Ban className="size-3.5" />
                    <span>
                      {portfolio.user.isSuspended
                        ? 'Unsuspend account'
                        : 'Suspend account'}
                    </span>
                  </button>
                </div>
              </div>
            </section>

            {/* Feedback Banner */}
            {feedback && (
              <div
                className={`flex items-center justify-between gap-3 rounded-2xl border px-4 py-3 text-xs font-semibold ${
                  feedback.type === 'success'
                    ? 'border-[#D8E9DF] bg-[#E8F4ED] text-[#0B5B37]'
                    : 'border-[#F5C6C2] bg-[#FDF1F1] text-[#C93B2B]'
                }`}
              >
                <div className="flex items-center gap-2">
                  {feedback.type === 'success' ? (
                    <CheckCircle2 className="size-4 shrink-0" />
                  ) : (
                    <AlertCircle className="size-4 shrink-0" />
                  )}
                  <span>{feedback.text}</span>
                </div>
                <button
                  type="button"
                  onClick={() => setFeedback(null)}
                  className="rounded-full p-1 hover:bg-black/5 cursor-pointer"
                >
                  <X className="size-3.5" />
                </button>
              </div>
            )}

            {/* ── 2. TOP 4 METRIC CARDS ── */}
            <div className="grid grid-cols-2 gap-3.5 lg:grid-cols-4">
              <div className="rounded-3xl border border-[#E7E1D3] bg-white p-4 shadow-xs sm:p-5">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[11px] font-semibold text-[#6B726D]">
                    Net realized P&amp;L
                  </span>
                  <Activity className="size-4 shrink-0 text-[#0B5B37]" />
                </div>
                <p
                  className={`mt-2 font-display font-mono-nums text-2xl font-extrabold ${
                    portfolio.summary.netPnl >= 0
                      ? 'text-[#0B5B37]'
                      : 'text-[#C93B2B]'
                  }`}
                >
                  {portfolio.summary.netPnl >= 0
                    ? `+$${portfolio.summary.netPnl.toFixed(2)}`
                    : `-$${Math.abs(portfolio.summary.netPnl).toFixed(2)}`}
                </p>
                <p className="mt-1 text-xs text-[#6B726D]">
                  Across {portfolio.summary.totalClosedTrades} closed trades
                </p>
              </div>

              <div className="rounded-3xl border border-[#E7E1D3] bg-white p-4 shadow-xs sm:p-5">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[11px] font-semibold text-[#6B726D]">
                    Gross profit
                  </span>
                  <TrendingUp className="size-4 shrink-0 text-[#0B5B37]" />
                </div>
                <p className="mt-2 font-display font-mono-nums text-2xl font-extrabold text-[#0B5B37]">
                  +${portfolio.summary.totalProfit.toFixed(2)}
                </p>
                <p className="mt-1 text-xs text-[#6B726D]">
                  {analytics.winsCount} wins (Avg +${analytics.avgWin.toFixed(2)})
                </p>
              </div>

              <div className="rounded-3xl border border-[#E7E1D3] bg-white p-4 shadow-xs sm:p-5">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[11px] font-semibold text-[#6B726D]">
                    Gross loss
                  </span>
                  <TrendingDown className="size-4 shrink-0 text-[#C93B2B]" />
                </div>
                <p className="mt-2 font-display font-mono-nums text-2xl font-extrabold text-[#C93B2B]">
                  -${portfolio.summary.totalLoss.toFixed(2)}
                </p>
                <p className="mt-1 text-xs text-[#6B726D]">
                  {analytics.lossesCount} losses (Avg -$
                  {analytics.avgLoss.toFixed(2)})
                </p>
              </div>

              <div className="rounded-3xl border border-[#E7E1D3] bg-white p-4 shadow-xs sm:p-5">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[11px] font-semibold text-[#6B726D]">
                    Profit factor
                  </span>
                  <Award className="size-4 shrink-0 text-[#9A6B16]" />
                </div>
                <p className="mt-2 font-display font-mono-nums text-2xl font-extrabold text-[#111614]">
                  {analytics.profitFactor.toFixed(2)}x
                </p>
                <p className="mt-1 text-xs text-[#6B726D]">
                  Best trade: +${analytics.bestTrade.toFixed(2)}
                </p>
              </div>
            </div>

            {/* ── 3. INTERACTIVE CHART & WIN/LOSS RING ── */}
            <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
              <div className="flex flex-col justify-between rounded-3xl border border-[#E7E1D3] bg-white p-5 shadow-xs sm:p-6 lg:col-span-8">
                <div className="flex flex-col justify-between gap-3 border-b border-[#F1ECE1] pb-4 sm:flex-row sm:items-center">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-display text-sm font-extrabold text-[#111614]">
                        {chartMode === 'PNL'
                          ? 'Cumulative Profit & Loss'
                          : 'Portfolio Equity Progression'}
                      </span>
                      <span className="rounded-full bg-[#E5F4EC] px-2.5 py-0.5 text-[10px] font-bold text-[#0B5B37]">
                        Interactive
                      </span>
                    </div>
                    <div className="mt-1.5 flex flex-wrap items-baseline gap-x-2.5 gap-y-0.5">
                      <span className="font-display font-mono-nums text-2xl font-extrabold text-[#0B5B37]">
                        {chartMode === 'PNL'
                          ? activePoint.cumPnl >= 0
                            ? `+$${activePoint.cumPnl.toFixed(2)}`
                            : `-$${Math.abs(activePoint.cumPnl).toFixed(2)}`
                          : `$${activePoint.equity.toLocaleString('en-US', {
                              minimumFractionDigits: 2,
                              maximumFractionDigits: 2,
                            })}`}
                      </span>
                      <span className="font-mono-nums text-xs text-[#6B726D]">
                        {activePoint.symbol} · {activePoint.label}
                      </span>
                    </div>
                  </div>

                  <div className="inline-flex self-start rounded-full bg-[#EDE7D7] p-1 sm:self-auto">
                    <button
                      type="button"
                      onClick={() => setChartMode('PNL')}
                      className={`rounded-full px-3.5 py-1 text-xs font-bold transition-colors cursor-pointer ${
                        chartMode === 'PNL'
                          ? 'bg-[#0B5B37] text-white'
                          : 'text-[#4B554F] hover:text-[#111614]'
                      }`}
                    >
                      Cumulative PnL
                    </button>
                    <button
                      type="button"
                      onClick={() => setChartMode('EQUITY')}
                      className={`rounded-full px-3.5 py-1 text-xs font-bold transition-colors cursor-pointer ${
                        chartMode === 'EQUITY'
                          ? 'bg-[#0B5B37] text-white'
                          : 'text-[#4B554F] hover:text-[#111614]'
                      }`}
                    >
                      Account Equity
                    </button>
                  </div>
                </div>

                {/* SVG Curve */}
                <div className="relative mt-4 w-full select-none">
                  <svg
                    viewBox={`0 0 ${svgW} ${svgH}`}
                    className="h-[175px] w-full overflow-visible sm:h-[230px]"
                    onMouseLeave={() => setHoverIdx(null)}
                  >
                    <defs>
                      <linearGradient
                        id="pholloAdminCopierFill"
                        x1="0"
                        y1="0"
                        x2="0"
                        y2="1"
                      >
                        <stop
                          offset="0%"
                          stopColor="#0B5B37"
                          stopOpacity="0.22"
                        />
                        <stop
                          offset="70%"
                          stopColor="#F7C948"
                          stopOpacity="0.06"
                        />
                        <stop
                          offset="100%"
                          stopColor="#0B5B37"
                          stopOpacity="0.0"
                        />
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
                            stroke="#E7E1D3"
                            strokeDasharray="4 4"
                            strokeWidth="1"
                          />
                          <text
                            x={svgW - padX}
                            y={y - 5}
                            textAnchor="end"
                            fill="#7A827D"
                            className="font-mono-nums text-[9px]"
                          >
                            ${labelVal.toFixed(0)}
                          </text>
                        </g>
                      );
                    })}

                    <path d={areaPath} fill="url(#pholloAdminCopierFill)" />
                    <path
                      d={linePath}
                      fill="none"
                      stroke="#0B5B37"
                      strokeWidth="2.5"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    />

                    {chartPoints.map((pt, i) => {
                      const val = chartMode === 'PNL' ? pt.cumPnl : pt.equity;
                      const isHovered = hoverIdx === i;
                      return (
                        <circle
                          key={i}
                          cx={getX(i)}
                          cy={getY(val)}
                          r={isHovered ? 5.5 : 3}
                          fill={isHovered ? '#F7C948' : '#0B5B37'}
                          stroke="#FFFFFF"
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
                        stroke="#F7C948"
                        strokeWidth="1.5"
                        strokeDasharray="3 3"
                      />
                    )}

                    {chartPoints.map((_, i) => {
                      const barWidth = svgW / chartPoints.length;
                      const x = Math.max(
                        0,
                        Math.min(svgW - barWidth, getX(i) - barWidth / 2)
                      );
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

                <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#F1ECE1] pt-3 text-[11px] text-[#6B726D]">
                  <span>
                    Hover or tap the curve to inspect trade-by-trade performance
                  </span>
                  <span className="font-mono-nums font-bold text-[#0B5B37]">
                    {portfolio.summary.totalClosedTrades} recorded trades
                  </span>
                </div>
              </div>

              {/* Win / Loss Donut */}
              <div className="flex flex-col justify-between space-y-5 rounded-3xl border border-[#E7E1D3] bg-white p-5 shadow-xs sm:p-6 lg:col-span-4">
                <div>
                  <h2 className="border-b border-[#F1ECE1] pb-3 font-display text-sm font-extrabold text-[#111614]">
                    Wins &amp; losses
                  </h2>

                  <div className="flex flex-wrap items-center justify-center gap-5 py-5">
                    <div className="relative flex size-28 items-center justify-center">
                      <svg
                        className="size-full -rotate-90"
                        viewBox="0 0 110 110"
                      >
                        <circle
                          cx="55"
                          cy="55"
                          r={ringRadius}
                          fill="none"
                          stroke="#F1ECE1"
                          strokeWidth="10"
                        />
                        <circle
                          cx="55"
                          cy="55"
                          r={ringRadius}
                          fill="none"
                          stroke="#0B5B37"
                          strokeWidth="10"
                          strokeDasharray={ringCircumference}
                          strokeDashoffset={ringOffset}
                          strokeLinecap="round"
                        />
                      </svg>
                      <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
                        <span className="font-display font-mono-nums text-lg font-extrabold text-[#0B5B37]">
                          {winRate.toFixed(0)}%
                        </span>
                        <span className="text-[10px] font-bold text-[#6B726D]">
                          Win rate
                        </span>
                      </div>
                    </div>

                    <div className="space-y-3 text-xs">
                      <div className="flex items-center gap-2">
                        <span className="inline-block size-3 rounded-full bg-[#0B5B37]" />
                        <div>
                          <span className="block font-extrabold text-[#111614]">
                            {analytics.winsCount} wins
                          </span>
                          <span className="font-mono-nums text-[10.5px] text-[#6B726D]">
                            Avg +${analytics.avgWin.toFixed(2)}
                          </span>
                        </div>
                      </div>
                      <div className="flex items-center gap-2">
                        <span className="inline-block size-3 rounded-full bg-[#C93B2B]" />
                        <div>
                          <span className="block font-extrabold text-[#111614]">
                            {analytics.lossesCount} losses
                          </span>
                          <span className="font-mono-nums text-[10.5px] text-[#6B726D]">
                            Avg -${analytics.avgLoss.toFixed(2)}
                          </span>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>

                <div className="space-y-3 border-t border-[#F1ECE1] pt-4 text-xs">
                  <div>
                    <div className="mb-1 flex justify-between font-mono-nums">
                      <span className="font-sans text-[11px] font-semibold text-[#6B726D]">
                        Money won
                      </span>
                      <span className="font-extrabold text-[#0B5B37]">
                        +${portfolio.summary.totalProfit.toFixed(2)}
                      </span>
                    </div>
                    <div className="h-2 w-full overflow-hidden rounded-full bg-[#F1ECE1]">
                      <div
                        className="h-full rounded-full bg-[#0B5B37]"
                        style={{
                          width: `${Math.min(
                            100,
                            (portfolio.summary.totalProfit /
                              Math.max(
                                1,
                                portfolio.summary.totalProfit +
                                  portfolio.summary.totalLoss
                              )) *
                              100
                          )}%`,
                        }}
                      />
                    </div>
                  </div>

                  <div>
                    <div className="mb-1 flex justify-between font-mono-nums">
                      <span className="font-sans text-[11px] font-semibold text-[#6B726D]">
                        Money lost
                      </span>
                      <span className="font-extrabold text-[#C93B2B]">
                        -${portfolio.summary.totalLoss.toFixed(2)}
                      </span>
                    </div>
                    <div className="h-2 w-full overflow-hidden rounded-full bg-[#F1ECE1]">
                      <div
                        className="h-full rounded-full bg-[#C93B2B]"
                        style={{
                          width: `${Math.min(
                            100,
                            (portfolio.summary.totalLoss /
                              Math.max(
                                1,
                                portfolio.summary.totalProfit +
                                  portfolio.summary.totalLoss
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

            {/* ── 4. CONNECTED LEADERS ── */}
            <section className="rounded-3xl border border-[#E7E1D3] bg-white p-5 shadow-xs sm:p-6">
              <div className="border-b border-[#F1ECE1] pb-4">
                <h2 className="flex items-center gap-2 font-display text-base font-extrabold text-[#111614]">
                  <Users className="size-4 text-[#0B5B37]" />
                  <span>
                    Connected Leaders ({portfolio.subscriptions.length})
                  </span>
                </h2>
                <p className="mt-0.5 text-xs text-[#6B726D]">
                  Strategies this Copy Trader is copying. Refunding returns 100%
                  of the subscription fee back to their Wallet.
                </p>
              </div>

              {portfolio.subscriptions.length === 0 ? (
                <div className="py-10 text-center text-xs text-[#6B726D]">
                  This Copy Trader is not currently subscribed to any Leader.
                </div>
              ) : (
                <div className="mt-4 grid grid-cols-1 gap-4 md:grid-cols-2">
                  {portfolio.subscriptions.map((sub) => (
                    <div
                      key={sub.id}
                      className="flex flex-col justify-between gap-4 rounded-2xl border border-[#E7E1D3] bg-[#FAF7F0] p-4 text-xs"
                    >
                      <div className="flex items-start justify-between gap-3">
                        <div className="flex items-center gap-3">
                          <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-[#0B5B37] font-display text-xs font-extrabold text-white">
                            {sub.traderName.slice(0, 2).toUpperCase()}
                          </span>
                          <div>
                            <div className="flex flex-wrap items-center gap-2">
                              <Link
                                href={`/admin/traders/${sub.strategyId}`}
                                className="font-display text-sm font-extrabold text-[#111614] hover:text-[#0B5B37] hover:underline"
                              >
                                {sub.traderName}
                              </Link>
                              <span
                                className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold ${
                                  sub.status === 'ACTIVE'
                                    ? 'bg-[#E5F4EC] text-[#0B5B37]'
                                    : sub.status === 'REFUNDED'
                                      ? 'bg-[#FEF3C7] text-[#92610B]'
                                      : 'bg-[#EDE7D7] text-[#5F6862]'
                                }`}
                              >
                                {sub.status}
                              </span>
                            </div>
                            <p className="mt-0.5 text-[11px] text-[#6B726D]">
                              {sub.strategyTitle}
                            </p>
                          </div>
                        </div>

                        <span className="font-mono-nums text-sm font-extrabold text-[#0B5B37]">
                          ${sub.monthlyPrice.toFixed(2)}/mo
                        </span>
                      </div>

                      <div className="grid grid-cols-2 gap-2 rounded-2xl border border-[#E7E1D3] bg-white p-3 font-mono-nums text-[11px] sm:grid-cols-4">
                        <div>
                          <span className="block font-sans text-[10px] text-[#6B726D]">
                            Connected with
                          </span>
                          <span className="font-bold text-[#111614]">
                            $
                            {(
                              sub.initialBalance ||
                              sub.currentBalance ||
                              0
                            ).toLocaleString('en-US', {
                              minimumFractionDigits: 2,
                              maximumFractionDigits: 2,
                            })}
                          </span>
                        </div>
                        <div>
                          <span className="block font-sans text-[10px] text-[#6B726D]">
                            Current
                          </span>
                          <span className="font-extrabold text-[#0B5B37]">
                            $
                            {(
                              sub.currentEquity ||
                              sub.currentBalance ||
                              sub.initialBalance ||
                              0
                            ).toLocaleString('en-US', {
                              minimumFractionDigits: 2,
                              maximumFractionDigits: 2,
                            })}
                          </span>
                        </div>
                        <div>
                          <span className="block font-sans text-[10px] text-[#6B726D]">
                            MT5
                          </span>
                          <span className="font-semibold text-[#111614]">
                            #{sub.mt5Login}
                          </span>
                        </div>
                        <div>
                          <span className="block font-sans text-[10px] text-[#6B726D]">
                            Lot sizing
                          </span>
                          <span className="font-bold text-[#0B5B37]">
                            {sub.lotSizingMode === 'PROPORTIONAL'
                              ? `${sub.lotMultiplier}x Prop`
                              : `${sub.lotSize} lots`}
                          </span>
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#E7E1D3] pt-3">
                        <span className="text-[11px] text-[#6B726D]">
                          Expires{' '}
                          {new Date(sub.expiryDate).toLocaleDateString()}
                        </span>

                        <div className="flex items-center gap-2">
                          <Link
                            href={`/admin/traders/${sub.strategyId}`}
                            className="inline-flex h-8 items-center gap-1 rounded-full border border-[#DDD7C8] bg-white px-3 text-[11px] font-bold text-[#111614] hover:border-[#0B5B37]/40 hover:text-[#0B5B37]"
                          >
                            <span>View Leader</span>
                            <ExternalLink className="size-3" />
                          </Link>
                          {sub.status === 'ACTIVE' && (
                            <button
                              type="button"
                              disabled={actionBusyId === sub.id}
                              onClick={() => void handleRefundToWallet(sub.id)}
                              className="inline-flex h-8 items-center rounded-full border border-[#F5C6C2] bg-[#FDF1F1] px-3 text-[11px] font-bold text-[#C93B2B] hover:bg-[#C93B2B] hover:text-white disabled:opacity-50 cursor-pointer"
                            >
                              {actionBusyId === sub.id
                                ? 'Refunding...'
                                : 'Refund to Wallet'}
                            </button>
                          )}
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </section>

            {/* ── 5. MT5 ACCOUNTS & OPEN POSITIONS ── */}
            <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
              <section className="rounded-3xl border border-[#E7E1D3] bg-white p-5 shadow-xs sm:p-6 lg:col-span-5">
                <h2 className="flex items-center gap-2 border-b border-[#F1ECE1] pb-4 font-display text-base font-extrabold text-[#111614]">
                  <Server className="size-4 text-[#0B5B37]" />
                  <span>MT5 Accounts ({portfolio.accounts.length})</span>
                </h2>

                {portfolio.accounts.length === 0 ? (
                  <div className="py-10 text-center text-xs text-[#6B726D]">
                    No MT5 accounts linked yet.
                  </div>
                ) : (
                  <div className="mt-4 space-y-3">
                    {portfolio.accounts.map((acc) => (
                      <div
                        key={acc.id}
                        className="flex items-center justify-between gap-3 rounded-2xl border border-[#E7E1D3] bg-[#FAF7F0] p-4 text-xs"
                      >
                        <div className="min-w-0">
                          <span className="block truncate font-extrabold text-[#111614]">
                            {acc.accountName} (#{acc.login})
                          </span>
                          <span className="mt-0.5 block truncate font-mono-nums text-[11px] text-[#6B726D]">
                            {acc.server} · Copying:{' '}
                            {acc.connectedTraderName || 'None'}
                          </span>
                        </div>
                        <div className="shrink-0 text-right font-mono-nums">
                          <span className="block text-[10.5px] text-[#6B726D]">
                            Start: $
                            {(acc.initialBalance || acc.balance || 0).toFixed(2)}
                          </span>
                          <span className="block font-extrabold text-[#0B5B37]">
                            Now: ${(acc.equity || acc.balance || 0).toFixed(2)}
                          </span>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </section>

              <section className="rounded-3xl border border-[#E7E1D3] bg-white p-5 shadow-xs sm:p-6 lg:col-span-7">
                <h2 className="flex items-center gap-2 border-b border-[#F1ECE1] pb-4 font-display text-base font-extrabold text-[#111614]">
                  <CandlestickChart className="size-4 text-[#0B5B37]" />
                  <span>
                    Live Open Positions ({portfolio.openPositions.length})
                  </span>
                </h2>

                {portfolio.openPositions.length === 0 ? (
                  <div className="py-10 text-center text-xs text-[#6B726D]">
                    No open positions currently active for this Copy Trader.
                  </div>
                ) : (
                  <div className="mt-4 overflow-x-auto">
                    <table className="w-full min-w-[540px] text-left font-mono-nums text-xs">
                      <thead>
                        <tr className="border-b border-[#F1ECE1] font-sans text-[11px] font-bold text-[#6B726D]">
                          <th className="pb-2.5 pr-3">Symbol</th>
                          <th className="px-2.5 pb-2.5">Side</th>
                          <th className="px-2.5 pb-2.5">Lots</th>
                          <th className="px-2.5 pb-2.5">Open</th>
                          <th className="px-2.5 pb-2.5">Leader</th>
                          <th className="pb-2.5 pl-2.5 text-right">
                            Floating PnL
                          </th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#F1ECE1]">
                        {portfolio.openPositions.map((pos) => (
                          <tr key={pos.id}>
                            <td className="whitespace-nowrap py-2.5 pr-3 font-extrabold text-[#111614]">
                              {pos.symbol}
                            </td>
                            <td className="whitespace-nowrap px-2.5 py-2.5">
                              <span
                                className={`rounded-full px-2 py-0.5 text-[10px] font-extrabold ${
                                  pos.type === 'BUY'
                                    ? 'bg-[#E5F4EC] text-[#0B5B37]'
                                    : 'bg-[#FDF1F1] text-[#C93B2B]'
                                }`}
                              >
                                {pos.type}
                              </span>
                            </td>
                            <td className="whitespace-nowrap px-2.5 py-2.5 text-[#111614]">
                              {pos.lots}
                            </td>
                            <td className="whitespace-nowrap px-2.5 py-2.5 text-[#5F6862]">
                              {pos.openPrice}
                            </td>
                            <td className="whitespace-nowrap px-2.5 py-2.5 font-sans font-semibold text-[#0B5B37]">
                              {pos.traderName}
                            </td>
                            <td
                              className={`whitespace-nowrap py-2.5 pl-2.5 text-right font-extrabold ${
                                pos.floatingProfit >= 0
                                  ? 'text-[#0B5B37]'
                                  : 'text-[#C93B2B]'
                              }`}
                            >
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
              </section>
            </div>

            {/* ── 6. CLOSED TRADE HISTORY ── */}
            <section className="rounded-3xl border border-[#E7E1D3] bg-white p-5 shadow-xs sm:p-6">
              <div className="flex flex-col justify-between gap-3 border-b border-[#F1ECE1] pb-4 sm:flex-row sm:items-center">
                <h2 className="flex items-center gap-2 font-display text-base font-extrabold text-[#111614]">
                  <History className="size-4 text-[#0B5B37]" />
                  <span>Closed Trade History ({filteredTrades.length})</span>
                </h2>

                <div className="flex flex-wrap items-center gap-2">
                  <div className="relative min-w-[160px] flex-1 sm:flex-initial">
                    <Search className="pointer-events-none absolute left-3 top-1/2 size-3.5 -translate-y-1/2 text-[#6B726D]" />
                    <input
                      type="text"
                      value={symbolSearch}
                      onChange={(e) => setSymbolSearch(e.target.value)}
                      placeholder="Filter pair or leader..."
                      className="h-9 w-full rounded-full border border-[#DDD7C8] bg-[#FAF7F0] pl-8 pr-3 text-xs text-[#111614] placeholder:text-[#8A928C] focus:border-[#0B5B37] focus:bg-white focus:outline-none"
                    />
                  </div>

                  <div className="inline-flex rounded-full bg-[#EDE7D7] p-0.5 text-[11px] font-bold">
                    {(['ALL', 'WINS', 'LOSSES'] as const).map((f) => (
                      <button
                        key={f}
                        type="button"
                        onClick={() => setTradeFilter(f)}
                        className={`rounded-full px-3 py-1 transition-colors cursor-pointer ${
                          tradeFilter === f
                            ? 'bg-[#0B5B37] text-white'
                            : 'text-[#4B554F] hover:text-[#111614]'
                        }`}
                      >
                        {f === 'ALL'
                          ? 'All'
                          : f === 'WINS'
                            ? 'Profits'
                            : 'Losses'}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              {filteredTrades.length === 0 ? (
                <div className="py-10 text-center text-xs text-[#6B726D]">
                  No closed trades matching your filter.
                </div>
              ) : (
                <div className="mt-4 overflow-x-auto">
                  <table className="w-full min-w-[740px] text-left font-mono-nums text-xs">
                    <thead>
                      <tr className="border-b border-[#F1ECE1] font-sans text-[11px] font-bold text-[#6B726D]">
                        <th className="pb-2.5 pr-3">Ticket</th>
                        <th className="px-2.5 pb-2.5">Symbol</th>
                        <th className="px-2.5 pb-2.5">Side</th>
                        <th className="px-2.5 pb-2.5">Lots</th>
                        <th className="px-2.5 pb-2.5">Entry → Exit</th>
                        <th className="px-2.5 pb-2.5">Copied Leader</th>
                        <th className="px-2.5 pb-2.5">Closed</th>
                        <th className="pb-2.5 pl-2.5 text-right">
                          Realized PnL
                        </th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#F1ECE1]">
                      {filteredTrades.map((trade) => (
                        <tr
                          key={trade.id}
                          className="transition-colors hover:bg-[#FAF7F0]"
                        >
                          <td className="whitespace-nowrap py-2.5 pr-3 text-[#6B726D]">
                            #{trade.ticket}
                          </td>
                          <td className="whitespace-nowrap px-2.5 py-2.5 font-extrabold text-[#111614]">
                            {trade.symbol}
                          </td>
                          <td className="whitespace-nowrap px-2.5 py-2.5">
                            <span
                              className={`rounded-full px-2.5 py-0.5 text-[10px] font-extrabold ${
                                trade.type === 'BUY'
                                  ? 'bg-[#E5F4EC] text-[#0B5B37]'
                                  : 'bg-[#FDF1F1] text-[#C93B2B]'
                              }`}
                            >
                              {trade.type}
                            </span>
                          </td>
                          <td className="whitespace-nowrap px-2.5 py-2.5 text-[#111614]">
                            {trade.lots}
                          </td>
                          <td className="whitespace-nowrap px-2.5 py-2.5 text-[#5F6862]">
                            {trade.openPrice} → {trade.closePrice}
                          </td>
                          <td className="whitespace-nowrap px-2.5 py-2.5 font-sans font-semibold text-[#0B5B37]">
                            {trade.traderName}
                          </td>
                          <td className="whitespace-nowrap px-2.5 py-2.5 text-[#6B726D]">
                            {trade.closeTime || '—'}
                          </td>
                          <td className="whitespace-nowrap py-2.5 pl-2.5 text-right font-extrabold">
                            <span
                              className={
                                trade.profit >= 0
                                  ? 'text-[#0B5B37]'
                                  : 'text-[#C93B2B]'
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
            </section>

            {/* ── 7. WALLET HISTORY ── */}
            <section className="rounded-3xl border border-[#E7E1D3] bg-white p-5 shadow-xs sm:p-6">
              <div className="border-b border-[#F1ECE1] pb-4">
                <h2 className="flex items-center gap-2 font-display text-base font-extrabold text-[#111614]">
                  <Wallet className="size-4 text-[#0B5B37]" />
                  <span>
                    Wallet History ({(portfolio.walletHistory || []).length})
                  </span>
                </h2>
                <p className="mt-0.5 text-xs text-[#6B726D]">
                  All deposits, Sync Agent payments, Leader fees, and refunds.
                </p>
              </div>

              {!portfolio.walletHistory ||
              portfolio.walletHistory.length === 0 ? (
                <div className="py-10 text-center text-xs text-[#6B726D]">
                  No wallet transactions recorded for this Copy Trader yet.
                </div>
              ) : (
                <div className="mt-4 overflow-x-auto">
                  <table className="w-full min-w-[600px] text-left font-mono-nums text-xs">
                    <thead>
                      <tr className="border-b border-[#F1ECE1] font-sans text-[11px] font-bold text-[#6B726D]">
                        <th className="pb-2.5 pr-3">Date</th>
                        <th className="px-2.5 pb-2.5">Type</th>
                        <th className="px-2.5 pb-2.5">Description</th>
                        <th className="px-2.5 pb-2.5">Status</th>
                        <th className="pb-2.5 pl-2.5 text-right">Amount</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#F1ECE1]">
                      {portfolio.walletHistory.map((tx) => (
                        <tr
                          key={tx.id}
                          className="transition-colors hover:bg-[#FAF7F0]"
                        >
                          <td className="whitespace-nowrap py-2.5 pr-3 text-[#6B726D]">
                            {new Date(tx.createdAt).toLocaleDateString()}
                          </td>
                          <td className="whitespace-nowrap px-2.5 py-2.5 font-sans">
                            <span
                              className={`rounded-full px-2.5 py-0.5 text-[10.5px] font-bold ${
                                tx.type === 'DEPOSIT' || tx.type === 'REFUND'
                                  ? 'bg-[#E5F4EC] text-[#0B5B37]'
                                  : 'bg-[#F1ECE1] text-[#5F6862]'
                              }`}
                            >
                              {tx.type}
                            </span>
                          </td>
                          <td className="min-w-[180px] px-2.5 py-2.5 font-sans text-[#111614]">
                            {tx.description}
                          </td>
                          <td className="whitespace-nowrap px-2.5 py-2.5 font-sans">
                            <span className="rounded-full bg-[#E5F4EC] px-2.5 py-0.5 text-[10.5px] font-bold text-[#0B5B37]">
                              {tx.status}
                            </span>
                          </td>
                          <td
                            className={`whitespace-nowrap py-2.5 pl-2.5 text-right font-extrabold ${
                              tx.direction === 'CREDIT'
                                ? 'text-[#0B5B37]'
                                : 'text-[#111614]'
                            }`}
                          >
                            {tx.direction === 'CREDIT' ? '+' : '-'}$
                            {tx.amount.toFixed(2)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </section>
          </>
        )}
      </div>
    </AdminShell>
  );
}
