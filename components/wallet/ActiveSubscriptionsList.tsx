'use client';

import React from 'react';
import Link from 'next/link';
import { Badge, Button, Card } from '@/components/ui';
import { Subscription } from '@/types';
import {
  Calendar,
  CheckCircle2,
  Clock,
  ExternalLink,
  Percent,
  RotateCcw,
  Server,
  Sliders,
  UserCheck,
  Zap,
} from 'lucide-react';

interface ActiveSubscriptionsListProps {
  subscriptions: Subscription[];
  walletBalance: number;
  claimingSubId: string | null;
  onClaimRefund: (sub: Subscription) => void;
  onEditRisk: (sub: Subscription) => void;
}

export function ActiveSubscriptionsList({
  subscriptions,
  walletBalance,
  claimingSubId,
  onClaimRefund,
  onEditRisk,
}: ActiveSubscriptionsListProps) {
  return (
    <div className="space-y-3.5">
      <div className="flex items-center justify-between gap-2">
        <h2 className="text-sm sm:text-base font-bold text-theme-primary flex items-center gap-2">
          <span>Active Master Copiers</span>
          <Badge variant="profit" size="xs">
            {subscriptions.length}
          </Badge>
        </h2>
      </div>

      {subscriptions.length > 0 ? (
        <div className="grid grid-cols-1 gap-3.5">
          {subscriptions.map((sub) => {
            const isProportional = sub.lotSizingMode !== 'FIXED';
            const isEscrowLocked = !sub.escrowStatus || sub.escrowStatus === 'LOCKED';

            return (
              <Card key={sub.id} hoverable padding="sm" className="sm:p-5 shadow-sm space-y-3.5">
                {/* Trader Identity Header */}
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="w-10 h-10 sm:w-11 sm:h-11 rounded-xl bg-gradient-to-br from-[#00f576] to-[#00e5ff] flex items-center justify-center font-black text-xs sm:text-sm text-black shrink-0 shadow-sm">
                      {sub.traderName?.slice(0, 2).toUpperCase() || 'TR'}
                    </div>
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <h3 className="font-extrabold text-sm sm:text-base text-theme-primary truncate">
                          {sub.traderName}
                        </h3>
                        <Badge variant="profit" size="xs" icon={<CheckCircle2 className="w-3 h-3" />}>
                          Active
                        </Badge>
                      </div>
                      <p className="text-xs text-theme-muted truncate mt-0.5">{sub.strategyTitle}</p>
                    </div>
                  </div>

                  <span className="shrink-0 rounded-lg surface-elevated border border-theme-subtle px-2 py-1 text-[11px] font-black font-mono-nums text-theme-primary">
                    ${sub.monthlyPrice}/mo
                  </span>
                </div>

                {/* Uniform Metadata Grid */}
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 text-xs font-mono-nums">
                  <div className="col-span-2 sm:col-span-1 surface-elevated px-3 py-2 rounded-xl border border-theme-subtle min-w-0">
                    <span className="text-[10px] uppercase font-bold text-theme-muted block font-sans">
                      Copying To
                    </span>
                    <span className="font-bold text-theme-primary flex items-center gap-1.5 mt-0.5 truncate">
                      <Server className="w-3.5 h-3.5 text-profit shrink-0" />
                      <span className="truncate">
                        {sub.mt5Server} • #{sub.mt5Login}
                      </span>
                    </span>
                  </div>

                  <div className="surface-elevated px-3 py-2 rounded-xl border border-theme-subtle min-w-0">
                    <span className="text-[10px] uppercase font-bold text-theme-muted block font-sans">
                      Risk Sizing
                    </span>
                    <span className="font-bold text-cyan flex items-center gap-1 mt-0.5 truncate">
                      {isProportional ? (
                        <>
                          <Percent className="w-3.5 h-3.5 shrink-0" />
                          <span className="truncate">Prop ({sub.lotMultiplier || 1.0}x)</span>
                        </>
                      ) : (
                        <>
                          <Sliders className="w-3.5 h-3.5 shrink-0" />
                          <span className="truncate">Fixed ({sub.lotSize})</span>
                        </>
                      )}
                    </span>
                  </div>

                  <div className="surface-elevated px-3 py-2 rounded-xl border border-theme-subtle min-w-0">
                    <span className="text-[10px] uppercase font-bold text-theme-muted block font-sans">
                      Equity Floor
                    </span>
                    <span className="font-bold text-theme-primary mt-0.5 block truncate">
                      ${sub.emergencyStopEquity || 500}
                    </span>
                  </div>
                </div>

                {/* Dates + Controls */}
                <div className="pt-3 border-t border-theme-subtle flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
                  <div className="grid grid-cols-2 sm:flex sm:items-center gap-2 sm:gap-4 text-[11px] text-theme-muted">
                    <span className="flex items-center gap-1.5 truncate">
                      <Calendar className="w-3.5 h-3.5 text-theme-muted shrink-0" />
                      <span className="truncate">
                        Start: {sub.startDate ? new Date(sub.startDate).toLocaleDateString() : 'N/A'}
                      </span>
                    </span>
                    <span className="flex items-center gap-1.5 font-mono-nums truncate">
                      <Clock className="w-3.5 h-3.5 text-theme-muted shrink-0" />
                      <span className="truncate">
                        Ends: {sub.expiryDate ? new Date(sub.expiryDate).toLocaleDateString() : '30D'}
                      </span>
                    </span>
                  </div>

                  <div className="grid grid-cols-2 sm:flex sm:flex-wrap sm:items-center gap-2">
                    <Button
                      variant="secondary"
                      size="xs"
                      onClick={() => onEditRisk(sub)}
                      leftIcon={<Sliders className="w-3.5 h-3.5" />}
                      className="justify-center"
                    >
                      Risk Controls
                    </Button>

                    <Link
                      href={`/dashboard/traders/${sub.strategyId}`}
                      className="px-3 py-1.5 rounded-xl surface-elevated text-theme-secondary hover:text-theme-primary border border-theme-subtle text-xs font-bold transition-colors flex items-center justify-center gap-1"
                    >
                      <span>Inspect</span>
                      <ExternalLink className="w-3 h-3 shrink-0" />
                    </Link>

                    {isEscrowLocked && (
                      <Button
                        variant="secondary"
                        size="xs"
                        isLoading={claimingSubId === sub.id}
                        onClick={() => onClaimRefund(sub)}
                        leftIcon={<RotateCcw className="w-3.5 h-3.5 text-warning" />}
                        className="col-span-2 sm:col-span-1 justify-center"
                      >
                        <span className="sm:hidden">Claim Refund (${sub.monthlyPrice})</span>
                        <span className="hidden sm:inline">
                          Trader Didn&apos;t Win (Refund ${sub.monthlyPrice} to Wallet)
                        </span>
                      </Button>
                    )}
                  </div>
                </div>
              </Card>
            );
          })}
        </div>
      ) : (
        <Card padding="md" className="text-center space-y-3.5 py-8">
          <div className="w-12 h-12 rounded-2xl surface-elevated text-theme-muted flex items-center justify-center mx-auto">
            <UserCheck className="w-6 h-6" />
          </div>
          <div className="space-y-1">
            <h3 className="text-sm sm:text-base font-bold text-theme-primary">
              No Active Subscriptions
            </h3>
            <p className="text-xs text-theme-muted max-w-md mx-auto">
              {walletBalance > 0
                ? `You have $${walletBalance.toFixed(2)} in your wallet. Pick a verified trader to start copying.`
                : 'Browse verified traders and start copying with 30-day win-guarantee protection.'}
            </p>
          </div>
          <Link
            href="/browse-traders"
            className="btn-cta px-5 py-2.5 rounded-xl text-xs font-bold inline-flex items-center gap-2 shadow-md"
          >
            <Zap className="w-4 h-4" />
            <span>Browse Verified Traders</span>
          </Link>
        </Card>
      )}
    </div>
  );
}
