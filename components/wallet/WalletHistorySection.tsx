'use client';

import React from 'react';
import { Badge, Card } from '@/components/ui';
import { Subscription, WalletTransactionItem } from '@/types';
import { Wallet } from 'lucide-react';

interface WalletHistorySectionProps {
  walletHistory: WalletTransactionItem[];
  pastSubscriptions: Subscription[];
}

function getTxBadgeProps(tx: WalletTransactionItem): {
  variant: 'profit' | 'cyan' | 'neutral';
  label: string;
} {
  if (tx.type === 'DEPOSIT') {
    return { variant: 'profit', label: 'WALLET FUNDED' };
  }
  if (tx.type === 'REFUND') {
    return { variant: 'cyan', label: 'REFUND CREDIT' };
  }
  if (tx.type === 'AGENT_PURCHASE') {
    return { variant: 'cyan', label: 'SYNC AGENT' };
  }
  return { variant: 'neutral', label: 'SUBSCRIPTION FEE' };
}

export function WalletHistorySection({
  walletHistory,
  pastSubscriptions,
}: WalletHistorySectionProps) {
  return (
    <>
      {/* Transaction History */}
      <Card padding="sm" className="sm:p-6 space-y-3">
        <div className="flex items-center justify-between pb-3 border-b border-theme-subtle">
          <div>
            <h3 className="text-sm font-bold text-theme-primary flex items-center gap-2">
              <Wallet className="w-4 h-4 text-profit" />
              <span>Wallet History ({walletHistory.length})</span>
            </h3>
            <p className="text-[11px] text-theme-muted mt-0.5">
              Deposits, subscription payments, Sync Agent fees, and refunds.
            </p>
          </div>
        </div>

        {walletHistory.length === 0 ? (
          <div className="text-center py-8 text-xs text-theme-muted">
            No wallet transactions yet. Tap &ldquo;Fund Wallet&rdquo; above to add credits.
          </div>
        ) : (
          <>
            {/* Mobile Stacked Transaction List (No Horizontal Overflow) */}
            <div className="md:hidden divide-y divide-theme-subtle">
              {walletHistory.map((tx) => {
                const badge = getTxBadgeProps(tx);
                return (
                  <div key={tx.id} className="py-3 first:pt-1 last:pb-1 space-y-1.5">
                    <div className="flex items-center justify-between gap-2">
                      <Badge variant={badge.variant} size="xs">
                        {badge.label}
                      </Badge>
                      <span
                        className={`text-sm font-mono-nums font-black ${
                          tx.direction === 'CREDIT' ? 'text-profit' : 'text-theme-primary'
                        }`}
                      >
                        {tx.direction === 'CREDIT' ? '+' : '-'}${tx.amount.toFixed(2)}
                      </span>
                    </div>
                    <p className="text-xs font-medium text-theme-primary leading-snug">
                      {tx.description}
                    </p>
                    <div className="flex items-center justify-between text-[11px] text-theme-muted font-mono-nums">
                      <span>
                        {new Date(tx.createdAt).toLocaleDateString('en-US', {
                          month: 'short',
                          day: 'numeric',
                          year: 'numeric',
                        })}
                      </span>
                      <span className="text-profit font-semibold uppercase">{tx.status}</span>
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Desktop Table */}
            <div className="hidden md:block overflow-x-auto">
              <table className="w-full text-left text-xs font-sans">
                <thead>
                  <tr className="border-b border-theme-subtle text-theme-muted text-[10px] uppercase tracking-wider">
                    <th className="py-2.5 px-2.5 font-bold whitespace-nowrap">Date</th>
                    <th className="py-2.5 px-2.5 font-bold whitespace-nowrap">Type</th>
                    <th className="py-2.5 px-2.5 font-bold">Description</th>
                    <th className="py-2.5 px-2.5 font-bold whitespace-nowrap">Status</th>
                    <th className="py-2.5 px-2.5 font-bold text-right whitespace-nowrap">Amount</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-theme-subtle">
                  {walletHistory.map((tx) => {
                    const badge = getTxBadgeProps(tx);
                    return (
                      <tr key={tx.id} className="hover:bg-[var(--bg-elevated)] transition-colors">
                        <td className="py-3 px-2.5 text-theme-muted font-mono-nums whitespace-nowrap">
                          {new Date(tx.createdAt).toLocaleDateString('en-US', {
                            month: 'short',
                            day: 'numeric',
                            year: 'numeric',
                          })}
                        </td>
                        <td className="py-3 px-2.5 whitespace-nowrap">
                          <Badge variant={badge.variant} size="xs">
                            {badge.label}
                          </Badge>
                        </td>
                        <td className="py-3 px-2.5 font-medium text-theme-primary min-w-[180px]">
                          {tx.description}
                        </td>
                        <td className="py-3 px-2.5 whitespace-nowrap">
                          <Badge variant="profit" size="xs">
                            {tx.status}
                          </Badge>
                        </td>
                        <td className="py-3 px-2.5 text-right font-mono-nums font-bold whitespace-nowrap">
                          <span
                            className={
                              tx.direction === 'CREDIT' ? 'text-profit' : 'text-theme-primary'
                            }
                          >
                            {tx.direction === 'CREDIT' ? '+' : '-'}${tx.amount.toFixed(2)}
                          </span>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </>
        )}
      </Card>

      {/* Past & Refunded Subscriptions */}
      {pastSubscriptions.length > 0 && (
        <Card padding="sm" className="sm:p-6 space-y-3">
          <h3 className="text-sm font-bold text-theme-primary">
            Past &amp; Refunded Subscriptions
          </h3>

          {/* Mobile Stacked Past Subscriptions */}
          <div className="md:hidden divide-y divide-theme-subtle">
            {pastSubscriptions.map((ps) => (
              <div key={ps.id} className="py-3 first:pt-1 last:pb-1 space-y-1.5">
                <div className="flex items-center justify-between gap-2">
                  <div className="min-w-0">
                    <span className="text-xs font-bold text-theme-primary block truncate">
                      {ps.traderName}
                    </span>
                    <span className="text-[11px] text-theme-muted block truncate">
                      {ps.strategyTitle}
                    </span>
                  </div>
                  <span className="text-xs font-mono-nums font-bold text-theme-primary shrink-0">
                    ${ps.monthlyPrice}
                  </span>
                </div>
                <div className="flex items-center justify-between gap-2 text-[11px]">
                  <span className="text-theme-muted font-mono-nums">
                    {ps.startDate ? new Date(ps.startDate).toLocaleDateString() : 'N/A'}
                  </span>
                  {ps.status === 'REFUNDED' ? (
                    <Badge variant="profit" size="xs">
                      REFUNDED (+${ps.monthlyPrice})
                    </Badge>
                  ) : (
                    <span className="px-2 py-0.5 rounded text-[10px] font-bold surface-elevated text-theme-muted">
                      {ps.status}
                    </span>
                  )}
                </div>
              </div>
            ))}
          </div>

          {/* Desktop Table */}
          <div className="hidden md:block overflow-x-auto">
            <table className="w-full text-left text-xs font-sans">
              <thead>
                <tr className="border-b border-theme-subtle text-theme-muted text-[10px] uppercase tracking-wider">
                  <th className="py-2.5 px-2.5 font-bold whitespace-nowrap">Trader</th>
                  <th className="py-2.5 px-2.5 font-bold whitespace-nowrap">Strategy</th>
                  <th className="py-2.5 px-2.5 font-bold whitespace-nowrap">Fee</th>
                  <th className="py-2.5 px-2.5 font-bold whitespace-nowrap">Subscribed Date</th>
                  <th className="py-2.5 px-2.5 font-bold whitespace-nowrap">Outcome</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-theme-subtle">
                {pastSubscriptions.map((ps) => (
                  <tr key={ps.id} className="hover:bg-[var(--bg-elevated)] transition-colors">
                    <td className="py-3 px-2.5 font-bold text-theme-primary whitespace-nowrap">
                      {ps.traderName}
                    </td>
                    <td className="py-3 px-2.5 text-theme-secondary whitespace-nowrap">
                      {ps.strategyTitle}
                    </td>
                    <td className="py-3 px-2.5 font-mono-nums text-theme-primary whitespace-nowrap">
                      ${ps.monthlyPrice}
                    </td>
                    <td className="py-3 px-2.5 text-theme-muted whitespace-nowrap">
                      {ps.startDate ? new Date(ps.startDate).toLocaleDateString() : 'N/A'}
                    </td>
                    <td className="py-3 px-2.5 whitespace-nowrap">
                      {ps.status === 'REFUNDED' ? (
                        <Badge variant="profit" size="xs">
                          REFUNDED TO WALLET (+${ps.monthlyPrice})
                        </Badge>
                      ) : (
                        <span className="px-2 py-0.5 rounded text-[10px] font-bold surface-elevated text-theme-muted">
                          {ps.status}
                        </span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      )}
    </>
  );
}
