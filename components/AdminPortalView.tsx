'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { useTrading } from '@/context/TradingContext';
import { Badge, Button, Card } from '@/components/ui';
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
} from 'lucide-react';

export default function AdminPortalView() {
  const {
    strategies,
    subscriptions,
    approveStrategy,
    rejectStrategy,
    pauseStrategy,
    deleteStrategy,
  } = useTrading();

  const [rejectReasonMap, setRejectReasonMap] = useState<Record<string, string>>({});

  const pending = strategies.filter((s) => s.verifiedStatus === 'PENDING_REVIEW');
  const verified = strategies.filter((s) => s.verifiedStatus === 'VERIFIED');
  const pausedOrRejected = strategies.filter(
    (s) => s.verifiedStatus === 'PAUSED' || s.verifiedStatus === 'REJECTED'
  );

  const activeSubs = subscriptions.filter((s) => s.status === 'ACTIVE');
  const refundedSubs = subscriptions.filter((s) => s.status === 'REFUNDED');
  const platformRevenue = activeSubs.reduce((sum, s) => sum + s.platformFee, 0);

  return (
    <div className="space-y-6 pb-20 md:pb-12 max-w-6xl mx-auto">
      {/* Admin Header */}
      <div className="border-b border-theme-subtle pb-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2.5 flex-wrap">
            <h1 className="text-xl sm:text-2xl font-black tracking-tight text-theme-primary">
              Admin Real Trader Verification Center
            </h1>
            <Badge variant="warning" size="xs" icon={<ShieldCheck className="w-3 h-3" />}>
              Option 1: 90-Day Audit + Admin Sign-Off
            </Badge>
          </div>
          <p className="text-xs text-theme-muted mt-1">
            Audit each applicant&apos;s past 3 months (90 days) of read-only MT5 trade history before publishing them to Browse Traders.
          </p>
        </div>

        <Link
          href="/browse-traders"
          className="px-3.5 py-2 rounded-xl surface-elevated border border-theme-subtle text-xs font-bold text-theme-primary hover:text-profit inline-flex items-center gap-1.5 shrink-0"
        >
          <span>View Public Browse Traders</span>
          <ExternalLink className="w-3.5 h-3.5" />
        </Link>
      </div>

      {/* Overview Metrics */}
      <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
        <Card padding="md">
          <span className="text-[11px] text-theme-muted font-semibold uppercase block">
            Pending 90-Day Audits
          </span>
          <span className="text-2xl font-black font-mono-nums text-warning mt-1 block">
            {pending.length}
          </span>
          <span className="text-[10px] text-theme-muted mt-0.5 block">
            Unlisted on website until approved
          </span>
        </Card>

        <Card padding="md">
          <span className="text-[11px] text-theme-muted font-semibold uppercase block">
            Verified Public Traders
          </span>
          <span className="text-2xl font-black font-mono-nums text-profit mt-1 block">
            {verified.length}
          </span>
          <span className="text-[10px] text-theme-muted mt-0.5 block">
            Live on Browse Traders directory
          </span>
        </Card>

        <Card padding="md">
          <span className="text-[11px] text-theme-muted font-semibold uppercase block">
            30-Day Guarantee Refunds
          </span>
          <span className="text-2xl font-black font-mono-nums text-cyan mt-1 block">
            {refundedSubs.length}
          </span>
          <span className="text-[10px] text-theme-muted mt-0.5 block">
            Credited back to Copy Trader Wallets
          </span>
        </Card>

        <Card padding="md">
          <span className="text-[11px] text-theme-muted font-semibold uppercase block">
            Platform Revenue Cut
          </span>
          <span className="text-2xl font-black font-mono-nums text-profit mt-1 block">
            +${platformRevenue.toFixed(2)}
          </span>
          <span className="text-[10px] text-theme-muted mt-0.5 block">
            From {activeSubs.length} active subscriptions
          </span>
        </Card>
      </div>

      {/* ── PENDING 90-DAY AUDIT QUEUE (OPTION 1 CORE) ── */}
      <Card className="p-5 space-y-4">
        <div className="flex items-center justify-between border-b border-theme-subtle pb-3">
          <div>
            <h2 className="text-xs font-bold uppercase tracking-wider text-theme-primary flex items-center gap-2">
              <Clock className="w-4 h-4 text-warning" />
              <span>Pending Real Trader Verification Queue ({pending.length})</span>
            </h2>
            <p className="text-[11px] text-theme-muted mt-0.5">
              Requirements: Read-Only Investor Password &bull; Live Broker Server &bull; Min 20–30 Closed Trades in 90 Days &bull; Max Drawdown &le; 25%–30%
            </p>
          </div>
        </div>

        {pending.length === 0 ? (
          <div className="text-center py-10 text-xs text-theme-muted space-y-1">
            <CheckCircle2 className="w-8 h-8 text-profit mx-auto mb-2 opacity-60" />
            <p className="font-bold text-theme-primary">All Real Trader applications have been reviewed</p>
            <p>When a trader connects their MT5 Investor Password, their 90-day audit scorecard will appear here.</p>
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

              const passTrades = trades90d >= 20;
              const passDrawdown = dd90d <= 30;
              const cautionDrawdown = dd90d > 25 && dd90d <= 30;

              return (
                <div
                  key={strat.id}
                  className="p-4 sm:p-5 rounded-2xl surface-elevated border border-warning/40 space-y-4 text-xs"
                >
                  {/* Top Info Row */}
                  <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
                    <div>
                      <div className="flex items-center gap-2 flex-wrap">
                        <h3 className="font-black text-base text-theme-primary">
                          {strat.traderName} &mdash; {strat.strategyTitle}
                        </h3>
                        <Badge variant="warning" size="xs">
                          UNLISTED &bull; PENDING 90-DAY REVIEW
                        </Badge>
                      </div>
                      <p className="text-theme-muted mt-1 font-mono-nums flex items-center gap-2 flex-wrap">
                        <span className="flex items-center gap-1">
                          <Server className="w-3.5 h-3.5 text-cyan" />
                          {strat.mt5Server} (#{strat.mt5Login})
                        </span>
                        <span>&bull;</span>
                        <span>Fee: ${strat.monthlyPrice}/mo</span>
                        <span>&bull;</span>
                        <span>Payout Bank: {strat.payoutBank} ({strat.payoutAccount})</span>
                      </p>
                    </div>

                    <Link
                      href={`/dashboard/traders/${strat.id}`}
                      className="px-3 py-1.5 rounded-xl surface-card border border-theme-subtle text-xs font-bold text-cyan hover:text-profit inline-flex items-center gap-1.5 shrink-0"
                    >
                      <span>Inspect Unlisted Profile</span>
                      <ExternalLink className="w-3.5 h-3.5" />
                    </Link>
                  </div>

                  {/* 90-Day Automated Audit Scorecard Grid */}
                  <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5 font-mono-nums">
                    <div className="surface-card p-3 rounded-xl border border-theme-subtle">
                      <span className="text-[10px] uppercase font-bold text-theme-muted block font-sans">
                        Server Check
                      </span>
                      <span className={`text-sm font-black mt-0.5 block ${isLive ? 'text-profit' : 'text-loss'}`}>
                        {isLive ? 'PASS (LIVE)' : 'FAIL (DEMO)'}
                      </span>
                      <span className="text-[10px] text-theme-muted font-sans">Read-Only Investor</span>
                    </div>

                    <div className="surface-card p-3 rounded-xl border border-theme-subtle">
                      <span className="text-[10px] uppercase font-bold text-theme-muted block font-sans">
                        90-Day Trades
                      </span>
                      <span className={`text-sm font-black mt-0.5 block ${passTrades ? 'text-profit' : 'text-loss'}`}>
                        {trades90d} Trades
                      </span>
                      <span className="text-[10px] text-theme-muted font-sans">
                        {passTrades ? 'Pass (>= 20–30)' : 'Below 20–30 min'}
                      </span>
                    </div>

                    <div className="surface-card p-3 rounded-xl border border-theme-subtle">
                      <span className="text-[10px] uppercase font-bold text-theme-muted block font-sans">
                        90D Max Drawdown
                      </span>
                      <span
                        className={`text-sm font-black mt-0.5 block ${
                          !passDrawdown ? 'text-loss' : cautionDrawdown ? 'text-warning' : 'text-profit'
                        }`}
                      >
                        {dd90d.toFixed(1)}%
                      </span>
                      <span className="text-[10px] text-theme-muted font-sans">
                        {!passDrawdown ? 'Exceeds 30% limit' : cautionDrawdown ? 'Caution (25-30%)' : 'Safe (<= 25%)'}
                      </span>
                    </div>

                    <div className="surface-card p-3 rounded-xl border border-theme-subtle">
                      <span className="text-[10px] uppercase font-bold text-theme-muted block font-sans">
                        90D Win Rate
                      </span>
                      <span className="text-sm font-black text-profit mt-0.5 block">
                        {winRate.toFixed(1)}%
                      </span>
                      <span className="text-[10px] text-theme-muted font-sans">
                        PF: {profitFactor}
                      </span>
                    </div>

                    <div className="surface-card p-3 rounded-xl border border-theme-subtle">
                      <span className="text-[10px] uppercase font-bold text-theme-muted block font-sans">
                        Net Gain (90D)
                      </span>
                      <span className="text-sm font-black text-cyan mt-0.5 block">
                        +{(strat.gainPercent || 0).toFixed(1)}%
                      </span>
                      <span className="text-[10px] text-theme-muted font-sans">
                        Eq: ${(strat.equity || 0).toLocaleString()}
                      </span>
                    </div>
                  </div>

                  {/* Automated Red Flags if any */}
                  {flags.length > 0 && (
                    <div className="p-3 rounded-xl badge-loss border border-loss/30 space-y-1">
                      <span className="text-[10px] uppercase font-black flex items-center gap-1.5">
                        <AlertCircle className="w-3.5 h-3.5" />
                        Automated 90-Day Audit Warnings:
                      </span>
                      <ul className="list-disc list-inside text-[11px] space-y-0.5">
                        {flags.map((f, idx) => (
                          <li key={idx}>{f}</li>
                        ))}
                      </ul>
                    </div>
                  )}

                  {/* Admin Decision Bar */}
                  <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 pt-2 border-t border-theme-subtle">
                    <input
                      type="text"
                      value={rejectReasonMap[strat.id] || ''}
                      onChange={(e) =>
                        setRejectReasonMap((prev) => ({ ...prev, [strat.id]: e.target.value }))
                      }
                      placeholder="Optional rejection reason (sent via In-App & Email notification if declined)..."
                      className="flex-1 px-3 py-2 rounded-xl border border-theme-subtle bg-[var(--bg-surface)] text-xs text-theme-primary placeholder:text-theme-muted focus:outline-none focus:border-[var(--profit)]"
                    />

                    <div className="flex items-center gap-2 shrink-0">
                      <Button
                        variant="secondary"
                        size="sm"
                        onClick={() => rejectStrategy(strat.id, rejectReasonMap[strat.id])}
                        leftIcon={<X className="w-3.5 h-3.5 text-loss" />}
                      >
                        Decline
                      </Button>

                      <Button
                        variant="primary"
                        size="sm"
                        onClick={() => approveStrategy(strat.id)}
                        leftIcon={<Check className="w-3.5 h-3.5" />}
                      >
                        Approve &amp; List Publicly
                      </Button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </Card>

      {/* ── LIVE VERIFIED STRATEGIES & CIRCUIT BREAKER CONTROLS ── */}
      <Card className="p-5 space-y-4">
        <div className="flex items-center justify-between border-b border-theme-subtle pb-3">
          <div>
            <h2 className="text-xs font-bold uppercase tracking-wider text-theme-primary">
              Verified Public Strategies on Browse Traders ({verified.length})
            </h2>
            <p className="text-[11px] text-theme-muted mt-0.5">
              If a live trader&apos;s drawdown exceeds 25%–30% or they fail their 1-month guarantee, auto-pause hides them from Browse Traders and refunds active copiers.
            </p>
          </div>
        </div>

        {verified.length === 0 ? (
          <div className="text-center py-6 text-xs text-theme-muted">
            No strategies currently published live.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs font-mono-nums">
              <thead>
                <tr className="border-b border-theme-subtle text-theme-muted text-[10px] uppercase font-sans">
                  <th className="pb-2.5">Strategy &amp; Trader</th>
                  <th className="pb-2.5">MT5 Server</th>
                  <th className="pb-2.5">90D Trades</th>
                  <th className="pb-2.5">Max Drawdown</th>
                  <th className="pb-2.5">Monthly Fee</th>
                  <th className="pb-2.5">Subscribers</th>
                  <th className="pb-2.5 text-right">Risk &amp; Circuit Breaker</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-theme-subtle">
                {verified.map((strat) => (
                  <tr key={strat.id} className="hover:bg-[var(--bg-elevated)]/50 transition-colors">
                    <td className="py-3 font-sans">
                      <span className="font-bold text-theme-primary block">{strat.strategyTitle}</span>
                      <span className="text-[11px] text-theme-muted">{strat.traderName}</span>
                    </td>
                    <td className="py-3 text-theme-muted">{strat.mt5Server}</td>
                    <td className="py-3 text-theme-primary">{strat.totalTrades || 0}</td>
                    <td className="py-3">
                      <span
                        className={`font-bold ${
                          (strat.drawdownPercent || 0) > 25 ? 'text-loss' : 'text-profit'
                        }`}
                      >
                        {(strat.drawdownPercent || 0).toFixed(1)}%
                      </span>
                    </td>
                    <td className="py-3 font-bold text-profit">${strat.monthlyPrice}</td>
                    <td className="py-3 text-theme-secondary">{strat.subscribersCount}</td>
                    <td className="py-3 text-right font-sans">
                      <div className="inline-flex items-center gap-2">
                        <button
                          onClick={() =>
                            pauseStrategy(
                              strat.id,
                              `Drawdown circuit breaker triggered (>30% max drawdown limit) — strategy auto-paused and copiers refunded`
                            )
                          }
                          className="px-2.5 py-1 rounded-lg badge-loss text-[11px] font-bold flex items-center gap-1 cursor-pointer hover:opacity-90 transition-opacity"
                          title="Auto-Pause Trader & Refund Active Copiers"
                        >
                          <PauseCircle className="w-3.5 h-3.5" />
                          <span>Auto-Pause &amp; Refund Copiers</span>
                        </button>

                        <button
                          onClick={() => deleteStrategy(strat.id)}
                          className="p-1.5 rounded-lg hover:bg-[var(--loss-tint)] text-theme-muted hover:text-loss transition-colors cursor-pointer"
                          title="Delete Strategy"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      {/* ── PAUSED OR DECLINED STRATEGIES ── */}
      {pausedOrRejected.length > 0 && (
        <Card className="p-5 space-y-4">
          <h2 className="text-xs font-bold uppercase tracking-wider text-loss flex items-center gap-2">
            <AlertTriangle className="w-4 h-4" />
            <span>Auto-Paused &amp; Declined Unlisted Strategies ({pausedOrRejected.length})</span>
          </h2>

          <div className="space-y-3">
            {pausedOrRejected.map((strat) => (
              <div
                key={strat.id}
                className="p-4 rounded-xl surface-elevated border border-loss/30 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs"
              >
                <div>
                  <div className="flex items-center gap-2">
                    <span className="font-bold text-theme-primary">
                      {strat.traderName} &mdash; {strat.strategyTitle}
                    </span>
                    <Badge variant="loss" size="xs">
                      {strat.verifiedStatus === 'PAUSED' ? 'AUTO-PAUSED (HIDDEN)' : 'DECLINED (UNLISTED)'}
                    </Badge>
                  </div>
                  <p className="text-[11px] text-theme-muted mt-1">
                    {strat.rejectionReason || 'Hidden from Browse Traders.'}
                  </p>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <Button
                    variant="secondary"
                    size="xs"
                    onClick={() => approveStrategy(strat.id)}
                    leftIcon={<RotateCcw className="w-3.5 h-3.5 text-profit" />}
                  >
                    Re-Verify &amp; List Publicly
                  </Button>
                </div>
              </div>
            ))}
          </div>
        </Card>
      )}
    </div>
  );
}
