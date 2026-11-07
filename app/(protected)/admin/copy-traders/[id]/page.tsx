'use client';

import React, { useState, useEffect, useCallback, Suspense } from 'react';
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
} from 'lucide-react';

interface CopierPortfolioResponse {
  user: {
    id: string;
    name: string;
    email: string;
    role: string;
    isSuspended: boolean;
    walletBalance: number;
    escrowBalance: number;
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
    lotSize: number;
    lotSizingMode: string;
    lotMultiplier: number;
    monthlyPrice: number;
    platformFee: number;
    traderPayout: number;
    status: string;
    escrowStatus: string;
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
        fetchPortfolio();
      }
    }
  }, [user, isLoading, router, fetchPortfolio]);

  if (isLoading || !user || user.role !== 'ADMIN') {
    return (
      <div className="min-h-screen surface-base flex flex-col items-center justify-center gap-3 text-xs text-theme-muted">
        <Spinner size="lg" />
        <span>Verifying Admin authorization...</span>
      </div>
    );
  }

  const handleSettleEscrow = async (subId: string, didWin: boolean) => {
    setActionBusyId(subId);
    setFeedback(null);
    try {
      await settleSubscriptionGuaranteeCycle(
        subId,
        didWin,
        didWin
          ? 'Admin released 30-day escrow payout to Verified Trader'
          : 'Admin refunded 30-day escrow fee to Copy Trader Wallet'
      );
      setFeedback({
        type: 'success',
        text: didWin
          ? 'Escrow payout unlocked and credited to Real Trader Withdraw-Only Wallet.'
          : 'Escrow refunded 100% back to Copy Trader Subscription Wallet.',
      });
      await fetchPortfolio();
    } catch (err: unknown) {
      setFeedback({
        type: 'error',
        text: err instanceof Error ? err.message : 'Failed to settle escrow',
      });
    } finally {
      setActionBusyId(null);
    }
  };

  return (
    <div className="min-h-screen surface-base text-theme-primary font-sans flex flex-col lg:flex-row">
      <Suspense fallback={<div className="w-64 bg-[var(--bg-surface)] hidden lg:block" />}>
        <DashboardSidebar currentTab="subscribers" setCurrentTab={() => {}} />
      </Suspense>

      <main className="flex-1 lg:ml-64 pt-14 lg:pt-0 min-h-screen flex flex-col">
        <header className="border-b border-alpha-border bg-alpha-white px-4 sm:px-8 py-3.5 flex items-center justify-between sticky top-14 lg:top-0 z-20">
          <div className="flex items-center gap-2 text-xs">
            <Link
              href="/admin/copy-traders"
              className="text-alpha-navy/70 hover:text-alpha-black font-semibold flex items-center gap-1"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>Copy Traders</span>
            </Link>
            <span className="text-alpha-navy/50">/</span>
            <span className="font-bold text-alpha-black">
              {portfolio?.user.name || 'Portfolio'}
            </span>
          </div>

          {portfolio?.user && (
            <Badge variant={portfolio.user.isSuspended ? 'loss' : 'profit'} size="xs">
              {portfolio.user.isSuspended ? 'SUSPENDED' : 'ACTIVE COPIER'}
            </Badge>
          )}
        </header>

        <div className="flex-1 p-4 sm:p-6 lg:p-8 max-w-6xl w-full mx-auto space-y-6 pb-20">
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
              {/* Profile Header */}
              <div className="border-b border-alpha-border pb-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div>
                  <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-alpha-black">
                    {portfolio.user.name} &mdash; Copy Trader Portfolio
                  </h1>
                  <p className="text-xs text-alpha-navy/70 mt-1">
                    {portfolio.user.email} &bull; Joined{' '}
                    {new Date(portfolio.user.createdAt).toLocaleDateString()}
                  </p>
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

              {/* ── PORTFOLIO PERFORMANCE METRICS (PROFIT, LOSS, NET PNL, WALLET) ── */}
              <div className="grid grid-cols-2 sm:grid-cols-6 gap-3">
                <Card padding="md">
                  <span className="text-[10px] text-alpha-navy/70 font-semibold uppercase block">
                    Total Profit
                  </span>
                  <span className="text-xl font-bold font-mono-nums text-alpha-navy mt-1 block">
                    +${portfolio.summary.totalProfit.toFixed(2)}
                  </span>
                  <span className="text-[10px] text-alpha-navy/60 mt-0.5 block">
                    Win rate: {portfolio.summary.winRatePercent}%
                  </span>
                </Card>

                <Card padding="md">
                  <span className="text-[10px] text-alpha-navy/70 font-semibold uppercase block">
                    Total Loss
                  </span>
                  <span className="text-xl font-bold font-mono-nums text-alpha-black mt-1 block">
                    -${portfolio.summary.totalLoss.toFixed(2)}
                  </span>
                  <span className="text-[10px] text-alpha-navy/60 mt-0.5 block">
                    {portfolio.summary.totalClosedTrades} closed trades
                  </span>
                </Card>

                <Card padding="md">
                  <span className="text-[10px] text-alpha-navy/70 font-semibold uppercase block">
                    Net PnL
                  </span>
                  <span className="text-xl font-bold font-mono-nums text-alpha-navy mt-1 block">
                    {portfolio.summary.netPnl >= 0
                      ? `+$${portfolio.summary.netPnl.toFixed(2)}`
                      : `-$${Math.abs(portfolio.summary.netPnl).toFixed(2)}`}
                  </span>
                  <span className="text-[10px] text-alpha-navy/60 mt-0.5 block">
                    Realized PnL
                  </span>
                </Card>

                <Card padding="md">
                  <span className="text-[10px] text-alpha-navy/70 font-semibold uppercase block">
                    Wallet Balance
                  </span>
                  <span className="text-xl font-bold font-mono-nums text-alpha-navy mt-1 block">
                    ${portfolio.user.walletBalance.toFixed(2)}
                  </span>
                  <span className="text-[10px] text-alpha-navy/60 mt-0.5 block">
                    Fund-only credits
                  </span>
                </Card>

                <Card padding="md">
                  <span className="text-[10px] text-alpha-navy/70 font-semibold uppercase block">
                    30D Escrow
                  </span>
                  <span className="text-xl font-bold font-mono-nums text-alpha-black mt-1 block">
                    ${portfolio.user.escrowBalance.toFixed(2)}
                  </span>
                  <span className="text-[10px] text-alpha-navy/60 mt-0.5 block">
                    Protected fees
                  </span>
                </Card>

                <Card padding="md">
                  <span className="text-[10px] text-alpha-navy/70 font-semibold uppercase block">
                    Open Trades
                  </span>
                  <span className="text-xl font-bold font-mono-nums text-alpha-black mt-1 block">
                    {portfolio.summary.openPositionsCount}
                  </span>
                  <span className="text-[10px] text-alpha-navy/60 mt-0.5 block">
                    Live positions
                  </span>
                </Card>
              </div>

              {/* ── TRADERS CONNECTED TO COPY TRADES ── */}
              <Card className="p-5 space-y-4">
                <div className="flex items-center justify-between border-b border-alpha-border pb-3">
                  <div>
                    <h2 className="text-xs font-bold uppercase tracking-wider text-alpha-black flex items-center gap-2">
                      <Users className="w-4 h-4 text-alpha-navy" />
                      <span>
                        Real Traders Connected to Copy Trades ({portfolio.subscriptions.length})
                      </span>
                    </h2>
                    <p className="text-[11px] text-alpha-navy/70 mt-0.5">
                      Master strategies this Copy Trader is subscribed to, including lot sizing and 30-day escrow status.
                    </p>
                  </div>
                </div>

                {portfolio.subscriptions.length === 0 ? (
                  <div className="text-center py-8 text-xs text-alpha-navy/70">
                    This Copy Trader is not currently subscribed to any Real Trader.
                  </div>
                ) : (
                  <div className="space-y-3">
                    {portfolio.subscriptions.map((sub) => {
                      const isLocked =
                        sub.status === 'ACTIVE' &&
                        (!sub.escrowStatus || sub.escrowStatus === 'LOCKED');
                      return (
                        <div
                          key={sub.id}
                          className="p-4 rounded-xl border border-alpha-border bg-alpha-border/15 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs"
                        >
                          <div>
                            <div className="flex items-center gap-2 flex-wrap">
                              <Link
                                href={`/dashboard/traders/${sub.strategyId}`}
                                className="font-bold text-sm text-alpha-black hover:underline"
                              >
                                {sub.traderName} &mdash; {sub.strategyTitle}
                              </Link>
                              <Badge
                                variant={sub.status === 'ACTIVE' ? 'profit' : 'neutral'}
                                size="xs"
                              >
                                {sub.status}
                              </Badge>
                              <Badge
                                variant={
                                  sub.escrowStatus === 'RELEASED_TO_TRADER'
                                    ? 'profit'
                                    : sub.escrowStatus === 'REFUNDED_TO_COPIER'
                                    ? 'loss'
                                    : 'warning'
                                }
                                size="xs"
                              >
                                Escrow: {sub.escrowStatus}
                              </Badge>
                            </div>
                            <p className="text-[11px] text-alpha-navy/70 font-mono-nums mt-1">
                              MT5 Account: <strong>{sub.mt5Server} (#{sub.mt5Login})</strong> &bull; Sizing:{' '}
                              <strong>
                                {sub.lotSizingMode === 'PROPORTIONAL'
                                  ? `Proportional (${sub.lotMultiplier}x)`
                                  : `Fixed (${sub.lotSize} lots)`}
                              </strong>{' '}
                              &bull; Fee: <strong>${sub.monthlyPrice.toFixed(2)}/mo</strong> &bull; Expires:{' '}
                              {new Date(sub.expiryDate).toLocaleDateString()}
                            </p>
                          </div>

                          {isLocked && (
                            <div className="flex items-center gap-2 shrink-0">
                              <Button
                                variant="secondary"
                                size="xs"
                                isLoading={actionBusyId === sub.id}
                                onClick={() => handleSettleEscrow(sub.id, false)}
                              >
                                Refund Copier
                              </Button>
                              <Button
                                variant="primary"
                                size="xs"
                                isLoading={actionBusyId === sub.id}
                                onClick={() => handleSettleEscrow(sub.id, true)}
                              >
                                Release to Trader
                              </Button>
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}
              </Card>

              {/* ── CONNECTED MT5 ACCOUNTS ── */}
              <Card className="p-5 space-y-4">
                <h2 className="text-xs font-bold uppercase tracking-wider text-alpha-black flex items-center gap-2 border-b border-alpha-border pb-3">
                  <Server className="w-4 h-4 text-alpha-navy" />
                  <span>Connected MT5 Accounts ({portfolio.accounts.length})</span>
                </h2>

                {portfolio.accounts.length === 0 ? (
                  <div className="text-center py-6 text-xs text-alpha-navy/70">
                    No MT5 accounts linked yet.
                  </div>
                ) : (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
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
                          <span className="font-bold text-alpha-navy block">
                            Bal: ${acc.balance.toFixed(2)}
                          </span>
                          <span className="text-[11px] text-alpha-black block">
                            Eq: ${acc.equity.toFixed(2)}
                          </span>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </Card>

              {/* ── LIVE OPEN POSITIONS ── */}
              <Card className="p-5 space-y-4">
                <h2 className="text-xs font-bold uppercase tracking-wider text-alpha-black flex items-center gap-2 border-b border-alpha-border pb-3">
                  <CandlestickChart className="w-4 h-4 text-alpha-navy" />
                  <span>Open Positions ({portfolio.openPositions.length})</span>
                </h2>

                {portfolio.openPositions.length === 0 ? (
                  <div className="text-center py-6 text-xs text-alpha-navy/70">
                    No open positions currently active for this Copy Trader.
                  </div>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-xs font-mono-nums">
                      <thead>
                        <tr className="border-b border-alpha-border text-alpha-navy/70 text-[10px] uppercase font-sans">
                          <th className="pb-2">Ticket</th>
                          <th className="pb-2">Symbol</th>
                          <th className="pb-2">Type</th>
                          <th className="pb-2">Lots</th>
                          <th className="pb-2">Open Price</th>
                          <th className="pb-2">Copied From</th>
                          <th className="pb-2 text-right">Floating PnL</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-alpha-border">
                        {portfolio.openPositions.map((pos) => (
                          <tr key={pos.id}>
                            <td className="py-2.5 text-alpha-navy/70">#{pos.ticket}</td>
                            <td className="py-2.5 font-bold text-alpha-black">{pos.symbol}</td>
                            <td className="py-2.5 font-semibold text-alpha-navy">{pos.type}</td>
                            <td className="py-2.5 text-alpha-black">{pos.lots}</td>
                            <td className="py-2.5 text-alpha-black">{pos.openPrice}</td>
                            <td className="py-2.5 font-sans text-alpha-navy">{pos.traderName}</td>
                            <td className="py-2.5 text-right font-bold text-alpha-navy">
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

              {/* ── CLOSED TRADE HISTORY ── */}
              <Card className="p-5 space-y-4">
                <h2 className="text-xs font-bold uppercase tracking-wider text-alpha-black flex items-center gap-2 border-b border-alpha-border pb-3">
                  <History className="w-4 h-4 text-alpha-navy" />
                  <span>Closed Trade History ({portfolio.tradeHistory.length})</span>
                </h2>

                {portfolio.tradeHistory.length === 0 ? (
                  <div className="text-center py-8 text-xs text-alpha-navy/70">
                    No closed trades recorded for this Copy Trader yet.
                  </div>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-xs font-mono-nums">
                      <thead>
                        <tr className="border-b border-alpha-border text-alpha-navy/70 text-[10px] uppercase font-sans">
                          <th className="pb-2">Ticket</th>
                          <th className="pb-2">Symbol</th>
                          <th className="pb-2">Type</th>
                          <th className="pb-2">Lots</th>
                          <th className="pb-2">Open &rarr; Close</th>
                          <th className="pb-2">Copied Trader</th>
                          <th className="pb-2">Closed At</th>
                          <th className="pb-2 text-right">Realized PnL</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-alpha-border">
                        {portfolio.tradeHistory.map((trade) => (
                          <tr key={trade.id} className="hover:bg-alpha-border/20">
                            <td className="py-2.5 text-alpha-navy/70">#{trade.ticket}</td>
                            <td className="py-2.5 font-bold text-alpha-black">{trade.symbol}</td>
                            <td className="py-2.5 font-semibold text-alpha-navy">{trade.type}</td>
                            <td className="py-2.5 text-alpha-black">{trade.lots}</td>
                            <td className="py-2.5 text-alpha-black">
                              {trade.openPrice} &rarr; {trade.closePrice}
                            </td>
                            <td className="py-2.5 font-sans text-alpha-navy">{trade.traderName}</td>
                            <td className="py-2.5 text-alpha-navy/70">{trade.closeTime || '—'}</td>
                            <td className="py-2.5 text-right font-bold">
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
            </>
          )}
        </div>
      </main>
    </div>
  );
}

