'use client';

import React, { useState, useEffect, Suspense } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useAuth } from '@/context/AuthContext';
import { useTrading } from '@/context/TradingContext';
import DashboardSidebar from '@/components/dashboard/Sidebar';
import { Badge, Button, Card, Spinner } from '@/components/ui';
import {
  ShieldCheck,
  Check,
  X,
  Trash2,
  AlertTriangle,
  ExternalLink,
  Server,
  Clock,
  CheckCircle2,
  AlertCircle,
  PauseCircle,
  RotateCcw,
  Star,
} from 'lucide-react';

export default function AdminTradersPage() {
  const router = useRouter();
  const { user, isLoading } = useAuth();
  const {
    strategies,
    approveStrategy,
    rejectStrategy,
    pauseStrategy,
    toggleFeatured,
    deleteStrategy,
  } = useTrading();

  const [rejectReasonMap, setRejectReasonMap] = useState<Record<string, string>>({});

  useEffect(() => {
    if (!isLoading) {
      if (!user) {
        router.replace('/admin/login');
      } else if (user.role !== 'ADMIN') {
        router.replace('/dashboard');
      }
    }
  }, [user, isLoading, router]);

  if (isLoading || !user || user.role !== 'ADMIN') {
    return (
      <div className="min-h-screen surface-base flex flex-col items-center justify-center gap-3 text-xs text-theme-muted">
        <Spinner size="lg" />
        <span>Verifying Admin authorization...</span>
      </div>
    );
  }

  const pending = strategies.filter((s) => s.verifiedStatus === 'PENDING_REVIEW');
  const verified = strategies.filter((s) => s.verifiedStatus === 'VERIFIED');
  const pausedOrRejected = strategies.filter(
    (s) => s.verifiedStatus === 'PAUSED' || s.verifiedStatus === 'REJECTED'
  );

  return (
    <div className="min-h-screen surface-base text-theme-primary font-sans flex flex-col lg:flex-row">
      <Suspense fallback={<div className="w-64 bg-[var(--bg-surface)] hidden lg:block" />}>
        <DashboardSidebar currentTab="setup" setCurrentTab={() => {}} />
      </Suspense>

      <main className="flex-1 lg:ml-64 pt-14 lg:pt-0 min-h-screen flex flex-col">
        <header className="border-b border-alpha-border bg-alpha-white px-4 sm:px-8 py-3.5 flex items-center justify-between sticky top-14 lg:top-0 z-20">
          <div className="flex items-center gap-2 text-xs">
            <Link href="/admin" className="text-alpha-navy/70 hover:text-alpha-black font-semibold">
              Admin
            </Link>
            <span className="text-alpha-navy/50">/</span>
            <span className="font-bold text-alpha-black">Real Traders</span>
          </div>

          <Badge variant="warning" size="xs" icon={<ShieldCheck className="w-3.5 h-3.5" />}>
            {pending.length} Pending &bull; {verified.length} Approved
          </Badge>
        </header>

        <div className="flex-1 p-4 sm:p-6 lg:p-8 max-w-6xl w-full mx-auto space-y-6 pb-20">
          {/* Page Header */}
          <div className="border-b border-alpha-border pb-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-alpha-black">
                Real Traders (Pending &amp; Approved)
              </h1>
              <p className="text-xs text-alpha-navy/70 mt-1">
                Review 90-day MT5 Investor Password audits waiting for approval, and manage approved traders on Browse Traders.
              </p>
            </div>
          </div>

          {/* ── 1. PENDING TRADERS WAITING TO BE APPROVED ── */}
          <Card className="p-5 space-y-4">
            <div className="flex items-center justify-between border-b border-alpha-border pb-3">
              <div>
                <h2 className="text-xs font-bold uppercase tracking-wider text-alpha-black flex items-center gap-2">
                  <Clock className="w-4 h-4 text-alpha-orange" />
                  <span>Pending Traders Waiting for Approval ({pending.length})</span>
                </h2>
                <p className="text-[11px] text-alpha-navy/70 mt-0.5">
                  Unlisted from public Marketplace until you review their 90-day MT5 track record and click Approve.
                </p>
              </div>
            </div>

            {pending.length === 0 ? (
              <div className="text-center py-10 text-xs text-alpha-navy/70 space-y-1">
                <CheckCircle2 className="w-7 h-7 text-alpha-navy mx-auto mb-2 opacity-60" />
                <p className="font-semibold text-alpha-black">No pending traders waiting for approval</p>
                <p>When a Real Trader connects their MT5 Investor Password, their 90-day audit scorecard appears here.</p>
              </div>
            ) : (
              <div className="space-y-4">
                {pending.map((strat) => {
                  const scorecard = strat.auditScorecard;
                  const isLive =
                    scorecard?.isLiveAccount ??
                    (!strat.mt5Server.toLowerCase().includes('demo') &&
                      !strat.mt5Server.toLowerCase().includes('contest'));
                  const trades90d = scorecard?.trades90d ?? strat.totalTrades ?? 0;
                  const dd90d = scorecard?.maxDrawdownPercent ?? strat.drawdownPercent ?? 0;
                  const winRate = scorecard?.winRatePercent ?? strat.winRatePercent ?? 0;
                  const profitFactor = scorecard?.profitFactor ?? (winRate >= 50 ? 1.6 : 1.0);
                  const flags = scorecard?.flags || [];

                  return (
                    <div
                      key={strat.id}
                      className="p-4 sm:p-5 rounded-xl border border-alpha-border bg-alpha-border/15 space-y-4 text-xs"
                    >
                      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
                        <div>
                          <div className="flex items-center gap-2 flex-wrap">
                            <h3 className="font-bold text-base text-alpha-black">
                              {strat.traderName} &mdash; {strat.strategyTitle}
                            </h3>
                            <Badge variant="warning" size="xs">
                              WAITING FOR APPROVAL
                            </Badge>
                          </div>
                          <p className="text-alpha-navy/70 mt-1 font-mono-nums flex items-center gap-2 flex-wrap">
                            <span className="flex items-center gap-1">
                              <Server className="w-3.5 h-3.5 text-alpha-navy" />
                              {strat.mt5Server} (#{strat.mt5Login})
                            </span>
                            <span>&bull;</span>
                            <span>Fee: ${strat.monthlyPrice}/mo</span>
                            <span>&bull;</span>
                            <span>Bank: {strat.payoutBank} ({strat.payoutAccount})</span>
                          </p>
                        </div>

                        <Link
                          href={`/admin/dashboard/traders/${strat.id}`}
                          className="px-3 py-1.5 rounded-lg border border-alpha-border bg-alpha-white text-xs font-semibold text-alpha-navy hover:bg-alpha-border/30 inline-flex items-center gap-1.5 shrink-0"
                        >
                          <span>Inspect Full Profile</span>
                          <ExternalLink className="w-3.5 h-3.5" />
                        </Link>
                      </div>

                      <div className="grid grid-cols-2 sm:grid-cols-6 gap-2.5 font-mono-nums">
                        <div className="bg-alpha-white p-3 rounded-lg border border-alpha-border">
                          <span className="text-[10px] uppercase font-semibold text-alpha-navy/70 block font-sans">
                            Connected With
                          </span>
                          <span className="text-sm font-bold text-alpha-black mt-0.5 block">
                            ${(strat.initialBalance ?? strat.balance ?? 0).toLocaleString()}
                          </span>
                        </div>

                        <div className="bg-alpha-white p-3 rounded-lg border border-alpha-border">
                          <span className="text-[10px] uppercase font-semibold text-alpha-navy/70 block font-sans">
                            Current Balance
                          </span>
                          <span className="text-sm font-bold text-alpha-navy mt-0.5 block">
                            ${(strat.equity ?? strat.balance ?? 0).toLocaleString()}
                          </span>
                        </div>

                        <div className="bg-alpha-white p-3 rounded-lg border border-alpha-border">
                          <span className="text-[10px] uppercase font-semibold text-alpha-navy/70 block font-sans">
                            Server Check
                          </span>
                          <span className="text-sm font-bold text-alpha-black mt-0.5 block">
                            {isLive ? 'PASS (LIVE)' : 'FAIL (DEMO)'}
                          </span>
                        </div>

                        <div className="bg-alpha-white p-3 rounded-lg border border-alpha-border">
                          <span className="text-[10px] uppercase font-semibold text-alpha-navy/70 block font-sans">
                            90-Day Trades
                          </span>
                          <span className="text-sm font-bold text-alpha-black mt-0.5 block">
                            {trades90d} Trades
                          </span>
                        </div>

                        <div className="bg-alpha-white p-3 rounded-lg border border-alpha-border">
                          <span className="text-[10px] uppercase font-semibold text-alpha-navy/70 block font-sans">
                            Max Drawdown
                          </span>
                          <span className="text-sm font-bold text-alpha-black mt-0.5 block">
                            {dd90d.toFixed(1)}%
                          </span>
                        </div>

                        <div className="bg-alpha-white p-3 rounded-lg border border-alpha-border">
                          <span className="text-[10px] uppercase font-semibold text-alpha-navy/70 block font-sans">
                            Win Rate &amp; Gain
                          </span>
                          <span className="text-sm font-bold text-alpha-navy mt-0.5 block">
                            {winRate.toFixed(0)}% (+{(strat.gainPercent || 0).toFixed(1)}%)
                          </span>
                        </div>
                      </div>

                      {flags.length > 0 && (
                        <div className="p-3 rounded-lg bg-alpha-orange/15 border border-alpha-orange text-alpha-black space-y-1">
                          <span className="text-[10px] uppercase font-bold flex items-center gap-1.5">
                            <AlertCircle className="w-3.5 h-3.5" />
                            Audit Warnings:
                          </span>
                          <ul className="list-disc list-inside text-[11px] space-y-0.5">
                            {flags.map((f, idx) => (
                              <li key={idx}>{f}</li>
                            ))}
                          </ul>
                        </div>
                      )}

                      <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 pt-2 border-t border-alpha-border">
                        <input
                          type="text"
                          value={rejectReasonMap[strat.id] || ''}
                          onChange={(e) =>
                            setRejectReasonMap((prev) => ({ ...prev, [strat.id]: e.target.value }))
                          }
                          placeholder="Optional rejection reason..."
                          className="flex-1 px-3 py-2 rounded-lg border border-alpha-border bg-alpha-white text-xs text-alpha-black placeholder:text-alpha-navy/50 focus:outline-none focus:border-alpha-navy"
                        />

                        <div className="flex items-center gap-2 shrink-0">
                          <Button
                            variant="secondary"
                            size="sm"
                            onClick={() => rejectStrategy(strat.id, rejectReasonMap[strat.id])}
                            leftIcon={<X className="w-3.5 h-3.5" />}
                          >
                            Decline
                          </Button>

                          <Button
                            variant="primary"
                            size="sm"
                            onClick={() => approveStrategy(strat.id)}
                            leftIcon={<Check className="w-3.5 h-3.5" />}
                          >
                            Approve &amp; Publish
                          </Button>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </Card>

          {/* ── 2. APPROVED TRADERS ── */}
          <Card className="p-5 space-y-4">
            <div className="flex items-center justify-between border-b border-alpha-border pb-3">
              <div>
                <h2 className="text-xs font-bold uppercase tracking-wider text-alpha-black">
                  Approved Real Traders ({verified.length})
                </h2>
                <p className="text-[11px] text-alpha-navy/70 mt-0.5">
                  Live on Browse Traders. Feature top performers or auto-pause &amp; refund copiers if risk limits are breached.
                </p>
              </div>
            </div>

            {verified.length === 0 ? (
              <div className="text-center py-8 text-xs text-alpha-navy/70">
                No approved traders currently published live.
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs font-mono-nums">
                  <thead>
                    <tr className="border-b border-alpha-border text-alpha-navy/70 text-[10px] uppercase font-sans">
                      <th className="pb-2.5">Trader</th>
                      <th className="pb-2.5">MT5 Server</th>
                      <th className="pb-2.5">Connected With</th>
                      <th className="pb-2.5">Current Balance</th>
                      <th className="pb-2.5">90D Gain</th>
                      <th className="pb-2.5">Drawdown</th>
                      <th className="pb-2.5">Copiers</th>
                      <th className="pb-2.5 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-alpha-border">
                    {verified.map((strat) => {
                      const initBal = strat.initialBalance ?? strat.balance ?? 0;
                      const currBal = strat.equity ?? strat.balance ?? 0;
                      return (
                      <tr key={strat.id} className="hover:bg-alpha-border/20 transition-colors">
                        <td className="py-3 font-sans">
                          <div className="flex items-center gap-1.5">
                            <Link
                              href={`/admin/dashboard/traders/${strat.id}`}
                              className="font-semibold text-alpha-black hover:underline"
                            >
                              {strat.traderName}
                            </Link>
                          </div>
                        </td>
                        <td className="py-3 text-alpha-navy/70">{strat.mt5Server} (#{strat.mt5Login})</td>
                        <td className="py-3 font-semibold text-alpha-black">
                          ${initBal.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                        </td>
                        <td className="py-3 font-bold text-alpha-navy">
                          ${currBal.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                        </td>
                        <td className="py-3 font-bold text-alpha-navy">+{(strat.gainPercent || 0).toFixed(1)}%</td>
                        <td className="py-3 text-alpha-black">{(strat.drawdownPercent || 0).toFixed(1)}%</td>
                        <td className="py-3 text-alpha-navy">{strat.subscribersCount || 0}</td>
                        <td className="py-3 text-right font-sans">
                          <div className="inline-flex items-center gap-2">
                            {/* <button
                              onClick={() => toggleFeatured(strat.id)}
                              className={`px-2.5 py-1 rounded-lg border text-[11px] font-semibold flex items-center gap-1 cursor-pointer transition-colors ${
                                strat.isFeatured
                                  ? 'bg-alpha-orange/25 border-alpha-orange text-alpha-black'
                                  : 'bg-alpha-white border-alpha-border text-alpha-navy hover:bg-alpha-border/30'
                              }`}
                            >
                              <Star className="w-3 h-3" />
                              <span>{strat.isFeatured ? 'Featured' : 'Feature'}</span>
                            </button> */}

                            {/* <button
                              onClick={() =>
                                pauseStrategy(
                                  strat.id,
                                  `Drawdown circuit breaker triggered — strategy auto-paused and copiers refunded`
                                )
                              }
                              className="px-2.5 py-1 rounded-lg bg-alpha-orange/20 border border-alpha-orange text-alpha-black text-[11px] font-semibold flex items-center gap-1 cursor-pointer hover:bg-alpha-orange/30 transition-colors"
                            >
                              <PauseCircle className="w-3.5 h-3.5" />
                              <span>Auto-Pause &amp; Refund</span>
                            </button> */}

                            <button
                              onClick={() => deleteStrategy(strat.id)}
                              className="p-1.5 rounded-lg border border-alpha-border text-alpha-navy/70 hover:text-alpha-black hover:bg-alpha-border/30 transition-colors cursor-pointer"
                              title="Delete Strategy"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </Card>

          {/* ── 3. AUTO-PAUSED OR DECLINED TRADERS ── */}
          {pausedOrRejected.length > 0 && (
            <Card className="p-5 space-y-4">
              <h2 className="text-xs font-bold uppercase tracking-wider text-alpha-black flex items-center gap-2">
                <AlertTriangle className="w-4 h-4 text-alpha-orange" />
                <span>Auto-Paused &amp; Declined Traders ({pausedOrRejected.length})</span>
              </h2>

              <div className="space-y-3">
                {pausedOrRejected.map((strat) => (
                  <div
                    key={strat.id}
                    className="p-4 rounded-xl border border-alpha-border bg-alpha-border/15 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs"
                  >
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="font-bold text-alpha-black">
                          {strat.traderName} &mdash; {strat.strategyTitle}
                        </span>
                        <Badge variant="loss" size="xs">
                          {strat.verifiedStatus === 'PAUSED' ? 'AUTO-PAUSED' : 'DECLINED'}
                        </Badge>
                      </div>
                      <p className="text-[11px] text-alpha-navy/70 mt-1">
                        {strat.rejectionReason || 'Hidden from Browse Traders.'}
                      </p>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      <Button
                        variant="secondary"
                        size="xs"
                        onClick={() => approveStrategy(strat.id)}
                        leftIcon={<RotateCcw className="w-3.5 h-3.5" />}
                      >
                        Re-Verify &amp; Publish
                      </Button>
                    </div>
                  </div>
                ))}
              </div>
            </Card>
          )}
        </div>
      </main>
    </div>
  );
}

