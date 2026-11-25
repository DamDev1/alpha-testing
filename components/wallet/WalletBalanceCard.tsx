'use client';

import React from 'react';
import Link from 'next/link';
import { Badge, Button, Card } from '@/components/ui';
import { Lock, PlusCircle, Wallet, Zap } from 'lucide-react';

interface WalletBalanceCardProps {
  walletBalance: number;
  activeCount: number;
  onFundClick: () => void;
}

export function WalletBalanceCard({
  walletBalance,
  activeCount,
  onFundClick,
}: WalletBalanceCardProps) {
  return (
    <Card className="space-y-4 border border-profit/30 bg-gradient-to-br from-[var(--bg-elevated)] to-[var(--bg-surface)]">
      <div className="flex items-start gap-3">
        <div className="w-10 h-10 sm:w-12 sm:h-12 rounded-xl sm:rounded-2xl bg-profit/15 text-profit flex items-center justify-center shrink-0">
          <Wallet className="w-5 h-5 sm:w-6 sm:h-6" />
        </div>
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2 flex-wrap">
            <h1 className="text-base sm:text-xl font-black tracking-tight text-theme-primary">
              Subscription Wallet
            </h1>
            <Badge variant="cyan" size="xs" icon={<Lock className="w-3 h-3" />}>
              Subscriptions only
            </Badge>
          </div>
          <p className="text-xs text-theme-muted mt-1 leading-relaxed">
            Fund your wallet to copy verified traders with 30-day win-guarantee protection.
          </p>
        </div>
      </div>

      {/* Compact 2-column stat row even on narrow phones */}
      <div className="grid grid-cols-2 gap-2.5 sm:gap-3 text-xs font-mono-nums">
        <div className="surface-card p-3 sm:p-4 rounded-xl border border-theme-subtle min-w-0">
          <span className="text-[10px] uppercase font-bold text-theme-muted block font-sans truncate">
            Available Balance
          </span>
          <span className="text-xl sm:text-2xl font-black text-profit block mt-1 truncate">
            ${walletBalance.toFixed(2)}
          </span>
          <span className="text-[10px] text-theme-muted font-sans block mt-0.5 truncate">
            Subscription credits
          </span>
        </div>

        <div className="surface-card p-3 sm:p-4 rounded-xl border border-theme-subtle min-w-0">
          <span className="text-[10px] uppercase font-bold text-theme-muted block font-sans truncate">
            Active Plans
          </span>
          <span className="text-xl sm:text-2xl font-black text-theme-primary block mt-1 truncate">
            {activeCount} {activeCount === 1 ? 'Trader' : 'Traders'}
          </span>
          <span className="text-[10px] text-profit font-sans font-semibold block mt-0.5 truncate">
            30D win guarantee
          </span>
        </div>
      </div>

      {/* Side-by-side primary actions on mobile */}
      <div className="grid grid-cols-2 sm:flex sm:items-center gap-2.5 pt-1">
        <Button
          variant="primary"
          size="sm"
          onClick={onFundClick}
          leftIcon={<PlusCircle className="w-4 h-4" />}
          className="w-full sm:w-auto justify-center"
        >
          <span>Fund Wallet</span>
        </Button>

        <Link
          href="/browse-traders"
          className="px-3.5 py-2 rounded-xl surface-card border border-theme-subtle hover:border-[var(--profit)] text-xs font-bold text-theme-primary hover:text-profit flex items-center justify-center gap-1.5 transition-colors whitespace-nowrap"
        >
          <Zap className="w-3.5 h-3.5 text-profit shrink-0" />
          <span>Browse Traders</span>
        </Link>
      </div>
    </Card>
  );
}
