'use client';

import React from 'react';
import { useTrading } from '@/context/TradingContext';
import { 
  ShieldCheck, 
  Check, 
  X, 
  Trash2
} from 'lucide-react';

export default function AdminPortalView() {
  const { 
    strategies, 
    subscriptions, 
    approveStrategy, 
    rejectStrategy, 
    deleteStrategy
  } = useTrading();

  const pending = strategies.filter((s) => s.verifiedStatus === 'PENDING_REVIEW');
  const verified = strategies.filter((s) => s.verifiedStatus === 'VERIFIED');

  const totalSubs = subscriptions.filter((s) => s.status === 'ACTIVE').length;
  const platformRevenue = subscriptions
    .filter((s) => s.status === 'ACTIVE')
    .reduce((sum, s) => sum + s.platformFee, 0);

  return (
    <div className="space-y-6 pb-20 md:pb-12 max-w-6xl mx-auto">
      
      {/* Admin Header */}
      <div className="border-b border-theme-subtle pb-5">
        <div className="flex items-center gap-2">
          <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-theme-primary">
            Admin Verification Center
          </h1>
          <span className="text-[10px] font-mono-nums uppercase font-bold px-2 py-0.5 rounded-full badge-warning">
            Option 1 Active
          </span>
        </div>
        <p className="text-xs text-theme-muted mt-1">
          Review and authorize MT5 strategies before they are published to copy traders on the marketplace.
        </p>
      </div>

      {/* Revenue & Overview Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <div className="p-4 rounded-xl surface-card">
          <span className="text-[11px] text-theme-muted font-semibold block">Pending Approvals</span>
          <span className="text-2xl font-bold font-mono-nums text-warning mt-1 block">
            {pending.length}
          </span>
          <span className="text-[10px] text-theme-muted mt-0.5 block">
            {pending.length > 0 ? 'Action required to list' : 'All applications reviewed'}
          </span>
        </div>

        <div className="p-4 rounded-xl surface-card">
          <span className="text-[11px] text-theme-muted font-semibold block">Active Marketplace Strategies</span>
          <span className="text-2xl font-bold font-mono-nums text-theme-primary mt-1 block">
            {verified.length}
          </span>
          <span className="text-[10px] text-theme-muted mt-0.5 block">
            Currently accessible to copiers
          </span>
        </div>

        <div className="p-4 rounded-xl surface-card">
          <span className="text-[11px] text-theme-muted font-semibold block">Platform Revenue Cut (20%)</span>
          <span className="text-2xl font-bold font-mono-nums text-profit mt-1 block">
            +${platformRevenue.toFixed(2)}
          </span>
          <span className="text-[10px] text-theme-muted mt-0.5 block">
            From {totalSubs} active copier subscriptions
          </span>
        </div>
      </div>

      {/* Pending Queue (Option 1 Core) */}
      <div className="p-5 rounded-2xl surface-card space-y-4">
        <div className="flex items-center justify-between border-b border-theme-subtle pb-3">
          <h2 className="text-xs font-bold uppercase tracking-wider text-theme-muted">
            Pending Strategy Review Queue ({pending.length})
          </h2>
        </div>

        {pending.length === 0 ? (
          <div className="text-center py-8 text-xs text-theme-muted">
            No strategies currently pending review. When real traders submit their MT5 details, they appear here.
          </div>
        ) : (
          <div className="space-y-3">
            {pending.map((strat) => (
              <div
                key={strat.id}
                className="p-4 rounded-xl badge-warning flex flex-col md:flex-row items-start md:items-center justify-between gap-4 text-xs"
              >
                <div>
                  <div className="flex items-center gap-2">
                    <h3 className="font-bold text-sm text-theme-primary">
                      {strat.strategyTitle}
                    </h3>
                    <span className="px-1.5 py-0.5 rounded text-[9px] font-mono-nums uppercase badge-warning">
                      PENDING REVIEW
                    </span>
                  </div>
                  <p className="text-theme-muted mt-0.5 font-mono-nums">
                    Trader: {strat.traderName} • Server: {strat.mt5Server} (#{strat.mt5Login})
                  </p>
                  <p className="text-theme-secondary mt-1">
                    Monthly Price: <strong className="text-theme-primary">${strat.monthlyPrice}/mo</strong> • Payout Bank: {strat.payoutBank} ({strat.payoutAccount})
                  </p>
                </div>

                {/* Performance stats provided */}
                <div className="flex items-center gap-3 font-mono-nums">
                  <div>
                    <span className="text-[10px] text-theme-muted block font-sans">Gain</span>
                    <span className="font-bold text-profit">+{strat.gainPercent}%</span>
                  </div>
                  <div>
                    <span className="text-[10px] text-theme-muted block font-sans">Drawdown</span>
                    <span className="font-bold text-loss">{strat.drawdownPercent}%</span>
                  </div>
                  <div>
                    <span className="text-[10px] text-theme-muted block font-sans">Win Rate</span>
                    <span className="font-bold text-theme-primary">{strat.winRatePercent}%</span>
                  </div>
                </div>

                {/* Option 1 Controls */}
                <div className="flex items-center gap-2 w-full md:w-auto">
                  <button
                    onClick={() => rejectStrategy(strat.id)}
                    className="flex-1 md:flex-initial px-3 py-1.5 rounded-lg border border-theme-subtle hover:bg-[var(--loss-tint)] text-loss font-semibold transition-colors flex items-center justify-center gap-1 cursor-pointer"
                  >
                    <X className="w-3.5 h-3.5" />
                    Reject
                  </button>
                  <button
                    onClick={() => approveStrategy(strat.id)}
                    className="flex-1 md:flex-initial px-3.5 py-1.5 rounded-lg badge-profit font-bold transition-colors flex items-center justify-center gap-1 cursor-pointer shadow-xs"
                  >
                    <Check className="w-3.5 h-3.5" />
                    Approve & List Live
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Verified Strategies List */}
      <div className="p-5 rounded-2xl surface-card space-y-4">
        <h2 className="text-xs font-bold uppercase tracking-wider text-theme-muted">
          Live Strategies on Marketplace ({verified.length})
        </h2>

        {verified.length === 0 ? (
          <div className="text-center py-6 text-xs text-theme-muted">
            No strategies currently published live.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs font-mono-nums">
              <thead>
                <tr className="border-b border-theme-subtle text-theme-muted text-[10px] uppercase">
                  <th className="pb-2.5">Strategy</th>
                  <th className="pb-2.5">Trader</th>
                  <th className="pb-2.5">MT5 Server</th>
                  <th className="pb-2.5">Monthly Fee</th>
                  <th className="pb-2.5">Subscribers</th>
                  <th className="pb-2.5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y border-theme-subtle">
                {verified.map((strat) => (
                  <tr key={strat.id} className="hover:bg-[var(--bg-elevated)]/50 transition-colors">
                    <td className="py-3 font-bold font-sans text-theme-primary">
                      {strat.strategyTitle}
                    </td>
                    <td className="py-3 font-sans text-theme-secondary">{strat.traderName}</td>
                    <td className="py-3 text-theme-muted">{strat.mt5Server}</td>
                    <td className="py-3 font-bold text-profit">${strat.monthlyPrice}</td>
                    <td className="py-3 text-theme-secondary">{strat.subscribersCount}</td>
                    <td className="py-3 text-right font-sans">
                      <button
                        onClick={() => deleteStrategy(strat.id)}
                        className="p-1 rounded hover:bg-[var(--loss-tint)] text-theme-muted hover:text-loss transition-colors cursor-pointer"
                        title="Delete Strategy"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

    </div>
  );
}
