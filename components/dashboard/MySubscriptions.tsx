'use client';

import React from 'react';
import { useTrading } from '@/context/TradingContext';
import {
  DollarSign,
  Calendar,
  Server,
  Zap,
  CheckCircle2,
  Clock,
  ArrowRight,
  ShieldCheck,
  AlertTriangle,
} from 'lucide-react';

interface MySubscriptionsProps {
  onBrowseTraders: () => void;
}

export default function MySubscriptions({ onBrowseTraders }: MySubscriptionsProps) {
  const { subscriptions, simulateOptionACutOff } = useTrading();

  const activeSubs = subscriptions.filter((s) => s.status === 'ACTIVE');
  const pastSubs = subscriptions.filter((s) => s.status !== 'ACTIVE');

  return (
    <div className="space-y-6 animate-fade-in">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-black tracking-tight text-theme-primary">
            My Subscriptions
          </h1>
          <p className="text-sm text-theme-muted mt-1">
            Manage your active copy trading subscriptions and MT5 accounts.
          </p>
        </div>
        <button
          onClick={onBrowseTraders}
          className="px-4 py-2.5 rounded-xl btn-cta text-xs font-bold flex items-center justify-center gap-2 cursor-pointer shadow-md shrink-0"
        >
          <Zap className="w-4 h-4" />
          Browse More Traders
        </button>
      </div>

      {/* Active Subscriptions List */}
      <div className="space-y-4">
        <h2 className="text-sm font-bold text-theme-primary flex items-center gap-2">
          <span>Active Subscriptions</span>
          <span className="px-2 py-0.5 rounded-full text-xs font-bold font-mono-nums badge-profit">
            {activeSubs.length}
          </span>
        </h2>

        {activeSubs.length > 0 ? (
          <div className="grid grid-cols-1 gap-4">
            {activeSubs.map((sub) => (
              <div
                key={sub.id}
                className="surface-card rounded-2xl p-5 border border-theme-subtle hover:border-[var(--border-focus)] transition-all"
              >
                <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-4 border-b border-theme-subtle">
                  {/* Trader Info */}
                  <div className="flex items-center gap-3">
                    <div className="w-12 h-12 rounded-xl bg-gradient-to-br from-[#00f576] to-[#00e5ff] flex items-center justify-center font-black text-sm text-black shrink-0 shadow-md">
                      {sub.traderName.slice(0, 2).toUpperCase()}
                    </div>
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="text-base font-bold text-theme-primary">
                          {sub.traderName}
                        </span>
                        <span className="px-2 py-0.5 rounded-md text-[10px] font-bold font-mono-nums badge-profit">
                          ACTIVE
                        </span>
                      </div>
                      <span className="text-xs text-theme-muted block mt-0.5">
                        {sub.strategyTitle}
                      </span>
                    </div>
                  </div>

                  {/* Monthly Fee */}
                  <div className="text-left md:text-right">
                    <span className="text-xl font-black font-mono-nums text-theme-primary">
                      ${sub.monthlyPrice}
                    </span>
                    <span className="text-xs text-theme-muted block">Billed monthly</span>
                  </div>
                </div>

                {/* Subscription Details Grid */}
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 py-4 text-xs">
                  <div className="surface-elevated rounded-xl p-3">
                    <span className="text-[10px] uppercase font-semibold text-theme-muted flex items-center gap-1">
                      <Server className="w-3 h-3 text-cyan" />
                      MT5 Account
                    </span>
                    <span className="font-bold font-mono-nums text-theme-primary mt-1 block">
                      {sub.mt5Login}
                    </span>
                    <span className="text-[10px] text-theme-muted block truncate">
                      {sub.mt5Server}
                    </span>
                  </div>

                  <div className="surface-elevated rounded-xl p-3">
                    <span className="text-[10px] uppercase font-semibold text-theme-muted flex items-center gap-1">
                      <Zap className="w-3 h-3 text-profit" />
                      Copy Lot Size
                    </span>
                    <span className="font-bold font-mono-nums text-theme-primary mt-1 block">
                      {sub.lotSize} Lots
                    </span>
                    <span className="text-[10px] text-theme-muted block">Fixed per trade</span>
                  </div>

                  <div className="surface-elevated rounded-xl p-3">
                    <span className="text-[10px] uppercase font-semibold text-theme-muted flex items-center gap-1">
                      <Calendar className="w-3 h-3 text-warning" />
                      Next Renewal
                    </span>
                    <span className="font-bold font-mono-nums text-theme-primary mt-1 block">
                      {sub.expiryDate || 'In 30 days'}
                    </span>
                    <span className="text-[10px] text-theme-muted block">Auto-renews</span>
                  </div>

                  <div className="surface-elevated rounded-xl p-3">
                    <span className="text-[10px] uppercase font-semibold text-theme-muted flex items-center gap-1">
                      <ShieldCheck className="w-3 h-3 text-profit" />
                      Execution Status
                    </span>
                    <span className="font-bold font-mono-nums text-profit mt-1 block">
                      Auto Replicating
                    </span>
                    <span className="text-[10px] text-theme-muted block">Low latency</span>
                  </div>
                </div>

                {/* Actions Bar */}
                <div className="flex items-center justify-between pt-3 border-t border-theme-subtle text-xs">
                  <div className="text-[11px] text-theme-muted flex items-center gap-1.5">
                    <CheckCircle2 className="w-3.5 h-3.5 text-profit" />
                    <span>Trades copy automatically to your MT5 account</span>
                  </div>
                  <button
                    onClick={() => simulateOptionACutOff(sub.id)}
                    className="px-3 py-1.5 rounded-lg surface-elevated text-theme-muted hover:text-loss text-xs font-semibold transition-colors cursor-pointer"
                  >
                    Cancel Subscription
                  </button>
                </div>
              </div>
            ))}
          </div>
        ) : (
          <div className="text-center py-16 surface-card rounded-2xl border border-theme-subtle">
            <div className="w-12 h-12 rounded-2xl surface-elevated flex items-center justify-center mx-auto mb-3">
              <DollarSign className="w-6 h-6 text-theme-muted" />
            </div>
            <h3 className="text-base font-bold text-theme-primary">No active subscriptions yet</h3>
            <p className="text-xs text-theme-muted mt-1 max-w-sm mx-auto">
              Subscribe to verified MT5 traders to start copying their trades automatically to your account.
            </p>
            <button
              onClick={onBrowseTraders}
              className="mt-5 px-5 py-2.5 rounded-xl btn-cta text-xs font-bold inline-flex items-center gap-2 cursor-pointer shadow-md"
            >
              Browse Traders
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        )}
      </div>

      {/* Past Subscriptions */}
      {pastSubs.length > 0 && (
        <div className="space-y-4 pt-4">
          <h2 className="text-sm font-bold text-theme-muted">Past Subscriptions</h2>
          <div className="space-y-3">
            {pastSubs.map((sub) => (
              <div
                key={sub.id}
                className="surface-card rounded-xl p-4 flex items-center justify-between opacity-70"
              >
                <div className="flex items-center gap-3">
                  <div className="w-9 h-9 rounded-lg surface-elevated flex items-center justify-center font-bold text-xs text-theme-muted">
                    {sub.traderName.slice(0, 2).toUpperCase()}
                  </div>
                  <div>
                    <span className="text-sm font-bold text-theme-primary">{sub.traderName}</span>
                    <span className="text-xs text-theme-muted block">{sub.strategyTitle}</span>
                  </div>
                </div>
                <div className="text-right">
                  <span className="px-2 py-0.5 rounded-md text-[10px] font-bold font-mono-nums bg-[var(--bg-elevated)] text-theme-muted">
                    {sub.status}
                  </span>
                  <span className="text-[10px] text-theme-muted block mt-1">
                    Expired {sub.expiryDate}
                  </span>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
