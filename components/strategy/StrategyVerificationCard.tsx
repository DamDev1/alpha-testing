'use client';

import React, { useState } from 'react';
import { Button, Card } from '@/components/ui';
import { PlatformSettingsConfig, TraderStrategy } from '@/types';
import { CheckCircle2, Copy, RefreshCw, ShieldCheck, Smartphone } from 'lucide-react';

interface StrategyVerificationCardProps {
  strategy: TraderStrategy;
  rules: PlatformSettingsConfig;
  ownershipBusy: 'GENERATE' | 'VERIFY' | null;
  syncingProgress: boolean;
  onOwnershipAction: (action: 'GENERATE' | 'VERIFY') => void;
  onSyncProgress: () => void;
}

export function StrategyVerificationCard({
  strategy,
  rules,
  ownershipBusy,
  syncingProgress,
  onOwnershipAction,
  onSyncProgress,
}: StrategyVerificationCardProps) {
  const [copiedPrice, setCopiedPrice] = useState(false);

  const pendingOwnershipVerified = Boolean(strategy.ownershipVerified);
  const pendingStage =
    strategy.probationStatus || (pendingOwnershipVerified ? 'MONITORING' : 'OWNERSHIP_PENDING');
  const pendingTradesCount = strategy.probationTradesCount ?? strategy.totalTrades ?? 0;
  const pendingBaselineBal =
    strategy.probationBaselineBalance ?? strategy.initialBalance ?? strategy.balance ?? 0;
  const pendingGainPct = strategy.probationGainPercent ?? strategy.gainPercent ?? 0;
  const pendingNetProfitUsd = strategy.probationNetProfit ?? 0;
  const pendingDdPct = strategy.drawdownPercent ?? 0;
  const pendingChallenge = strategy.ownershipChallenge;

  const handleCopyPrice = async (priceValue: number) => {
    try {
      await navigator.clipboard.writeText(String(priceValue));
      setCopiedPrice(true);
      setTimeout(() => setCopiedPrice(false), 2000);
    } catch {
      // clipboard fallback omitted
    }
  };

  return (
    <Card className="space-y-4 border border-theme-subtle">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-theme-subtle">
        <div className="min-w-0">
          <h3 className="text-sm font-bold text-theme-primary flex items-center gap-2">
            <ShieldCheck className="w-4 h-4 text-profit shrink-0" />
            <span className="break-words">
              Live Verification Status &mdash; {strategy.strategyTitle}
            </span>
          </h3>
          <p className="text-xs text-theme-muted mt-0.5">
            {!pendingOwnershipVerified
              ? 'Step 2: Confirm you control this MT5 account using the quick pending order check below.'
              : pendingStage === 'PASSED_WAITING_ADMIN'
              ? 'Verification milestone reached! Your profile is in final review and will be listed on the Marketplace shortly.'
              : `Step 3: Trade normally on your MT5 account. Reach >${rules.minProbationGainPercent}% return across at least ${rules.minProbationTrades} closed trades from your $${pendingBaselineBal.toFixed(2)} starting balance to complete verification.`}
          </p>
        </div>

        {pendingOwnershipVerified && (
          <Button
            type="button"
            variant="secondary"
            size="xs"
            isLoading={syncingProgress}
            onClick={onSyncProgress}
            className="w-full sm:w-auto shrink-0"
            leftIcon={!syncingProgress ? <RefreshCw className="w-3.5 h-3.5" /> : undefined}
          >
            Sync Live Progress
          </Button>
        )}
      </div>

      {!pendingOwnershipVerified && (
        <div className="p-3 sm:p-4 rounded-xl bg-amber-500/10 border border-amber-500/30 space-y-3 text-xs">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div className="flex items-center gap-2 font-bold text-theme-primary">
              <Smartphone className="w-4 h-4 text-warning shrink-0" />
              <span>Quick MT5 Ownership Check</span>
            </div>
            <Button
              type="button"
              variant="ghost"
              size="xs"
              isLoading={ownershipBusy === 'GENERATE'}
              onClick={() => onOwnershipAction('GENERATE')}
              className="self-start sm:self-auto"
              leftIcon={<RefreshCw className="w-3 h-3" />}
            >
              {pendingChallenge ? 'Generate New Price' : 'Generate Verification Code'}
            </Button>
          </div>

          {pendingChallenge ? (
            <>
              <p className="text-theme-secondary">
                Open MT5 on mobile or desktop and place a pending Buy Limit order with the details
                below <strong>(placed ~5% below market so it does not execute)</strong>. Tap{' '}
                <strong>Verify Ownership Now</strong>, then delete the pending order in MT5:
              </p>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 sm:gap-2.5 font-mono-nums">
                <div className="surface-card p-2.5 rounded-lg border border-theme-subtle min-w-0">
                  <span className="text-[10px] text-theme-muted uppercase font-sans block">
                    Symbol
                  </span>
                  <span className="text-xs sm:text-sm font-black text-theme-primary break-all">
                    {pendingChallenge.symbol}
                  </span>
                </div>
                <div className="surface-card p-2.5 rounded-lg border border-theme-subtle min-w-0">
                  <span className="text-[10px] text-theme-muted uppercase font-sans block">
                    Order Type
                  </span>
                  <span className="text-xs sm:text-sm font-black text-cyan">Buy Limit</span>
                </div>
                <div className="surface-card p-2.5 rounded-lg border border-theme-subtle min-w-0">
                  <span className="text-[10px] text-theme-muted uppercase font-sans block">
                    Volume
                  </span>
                  <span className="text-xs sm:text-sm font-black text-theme-primary">
                    {pendingChallenge.volume}
                  </span>
                </div>
                <div className="surface-card p-2.5 rounded-lg border border-profit/40 flex items-center justify-between gap-2 min-w-0">
                  <div className="min-w-0">
                    <span className="text-[10px] text-theme-muted uppercase font-sans block">
                      Exact Price
                    </span>
                    <span className="text-xs sm:text-sm font-black text-profit break-all">
                      {pendingChallenge.targetPrice}
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleCopyPrice(pendingChallenge.targetPrice)}
                    className="p-1.5 rounded-lg surface-elevated hover:text-profit text-theme-muted cursor-pointer shrink-0"
                    title="Copy price"
                  >
                    {copiedPrice ? (
                      <CheckCircle2 className="w-4 h-4 text-profit" />
                    ) : (
                      <Copy className="w-4 h-4" />
                    )}
                  </button>
                </div>
              </div>

              <div className="flex flex-col sm:flex-row sm:items-center sm:justify-end pt-1">
                <Button
                  type="button"
                  variant="primary"
                  size="sm"
                  isLoading={ownershipBusy === 'VERIFY'}
                  onClick={() => onOwnershipAction('VERIFY')}
                  className="w-full sm:w-auto"
                  leftIcon={<CheckCircle2 className="w-3.5 h-3.5" />}
                >
                  Verify Ownership Now
                </Button>
              </div>
            </>
          ) : (
            <p className="text-theme-muted">
              Click <strong>Generate Verification Code</strong> above when the market is open to get
              your one-time pending order price.
            </p>
          )}
        </div>
      )}

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5 sm:gap-3 text-xs font-mono-nums">
        <div className="surface-elevated p-3 rounded-xl border border-theme-subtle min-w-0">
          <span className="text-[10px] uppercase font-bold text-theme-muted block font-sans">
            1. Broker &amp; Ownership
          </span>
          <span
            className={`text-xs sm:text-sm font-black block mt-1 break-words ${
              pendingOwnershipVerified ? 'text-profit' : 'text-warning'
            }`}
          >
            {pendingOwnershipVerified ? 'OWNERSHIP VERIFIED' : 'OWNERSHIP PENDING'}
          </span>
          <span className="text-[10px] text-theme-muted font-sans block">
            Starting Bal: ${pendingBaselineBal.toFixed(2)}
          </span>
        </div>

        <div className="surface-elevated p-3 rounded-xl border border-theme-subtle min-w-0">
          <span className="text-[10px] uppercase font-bold text-theme-muted block font-sans">
            2. Closed Trades (Live)
          </span>
          <span
            className={`text-xs sm:text-sm font-black block mt-1 break-words ${
              pendingTradesCount >= rules.minProbationTrades ? 'text-profit' : 'text-warning'
            }`}
          >
            {pendingTradesCount} / {rules.minProbationTrades} Trades
          </span>
          <span className="text-[10px] text-theme-muted font-sans block">
            Tracked since joining
          </span>
        </div>

        <div className="surface-elevated p-3 rounded-xl border border-theme-subtle min-w-0">
          <span className="text-[10px] uppercase font-bold text-theme-muted block font-sans">
            3. Live Profit Growth
          </span>
          <span
            className={`text-xs sm:text-sm font-black block mt-1 break-words ${
              pendingGainPct > rules.minProbationGainPercent ? 'text-profit' : 'text-cyan'
            }`}
          >
            {pendingGainPct >= 0
              ? `+${pendingGainPct.toFixed(1)}%`
              : `${pendingGainPct.toFixed(1)}%`}
          </span>
          <span className="text-[10px] text-theme-muted font-sans block">
            Target: &gt;{rules.minProbationGainPercent}% ($
            {pendingNetProfitUsd >= 0
              ? `+${pendingNetProfitUsd.toFixed(2)}`
              : pendingNetProfitUsd.toFixed(2)}
            )
          </span>
        </div>

        <div className="surface-elevated p-3 rounded-xl border border-theme-subtle min-w-0">
          <span className="text-[10px] uppercase font-bold text-theme-muted block font-sans">
            4. Max Drawdown
          </span>
          <span
            className={`text-xs sm:text-sm font-black block mt-1 break-words ${
              pendingDdPct <= rules.maxAllowedDrawdownPercent - 5
                ? 'text-profit'
                : pendingDdPct <= rules.maxAllowedDrawdownPercent
                ? 'text-warning'
                : 'text-loss'
            }`}
          >
            {pendingDdPct.toFixed(1)}%
          </span>
          <span className="text-[10px] text-theme-muted font-sans block">
            Max allowed: {rules.maxAllowedDrawdownPercent}%
          </span>
        </div>
      </div>
    </Card>
  );
}
