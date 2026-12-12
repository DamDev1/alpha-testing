'use client';

import React, { useState } from 'react';
import { motion } from 'framer-motion';
import {
  CheckCircle2,
  Copy,
  RefreshCw,
  ShieldCheck,
  Smartphone,
} from 'lucide-react';
import { PlatformSettingsConfig, TraderStrategy } from '@/types';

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
    strategy.probationStatus ||
    (pendingOwnershipVerified ? 'MONITORING' : 'OWNERSHIP_PENDING');
  const pendingTradesCount =
    strategy.probationTradesCount ?? strategy.totalTrades ?? 0;
  const pendingBaselineBal =
    strategy.probationBaselineBalance ??
    strategy.initialBalance ??
    strategy.balance ??
    0;
  const pendingGainPct =
    strategy.probationGainPercent ?? strategy.gainPercent ?? 0;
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
    <section className="space-y-5 rounded-3xl border-[1.5px] border-[#0B5B37]/40 bg-white p-5 shadow-xs sm:p-6">
      {/* Header */}
      <div className="flex flex-col justify-between gap-3 border-b border-[#EFEAE0] pb-4 sm:flex-row sm:items-center">
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <span className="flex size-8 shrink-0 items-center justify-center rounded-2xl bg-[#E5F4EC] text-[#0B5B37]">
              <ShieldCheck className="size-4" />
            </span>
            <h3 className="truncate font-display text-base font-extrabold text-[#111614]">
              Verification — {strategy.strategyTitle}
            </h3>
          </div>
          <p className="mt-1.5 text-xs leading-relaxed text-[#5F6862]">
            {!pendingOwnershipVerified
              ? 'Step 2: Confirm you control this MT5 account using the quick pending order check below.'
              : pendingStage === 'PASSED_WAITING_ADMIN'
                ? 'Verification milestone reached! Your profile is in final review and will publish to the Marketplace shortly.'
                : `Step 3: Trade normally on your MT5. Reach >${rules.minProbationGainPercent}% return across at least ${rules.minProbationTrades} closed trades from your $${pendingBaselineBal.toFixed(2)} starting balance.`}
          </p>
        </div>

        {pendingOwnershipVerified && (
          <motion.button
            type="button"
            whileTap={{ scale: 0.97 }}
            disabled={syncingProgress}
            onClick={onSyncProgress}
            className="inline-flex h-10 shrink-0 items-center justify-center gap-1.5 rounded-full border border-[#DDD7C8] bg-[#FAF7F0] px-4 text-xs font-extrabold text-[#111614] transition-colors hover:border-[#0B5B37]/45 hover:text-[#0B5B37] disabled:opacity-60 cursor-pointer"
          >
            <RefreshCw className={`size-3.5 ${syncingProgress ? 'animate-spin' : ''}`} />
            <span>{syncingProgress ? 'Syncing...' : 'Sync live progress'}</span>
          </motion.button>
        )}
      </div>

      {/* Ownership Verification Challenge Box */}
      {!pendingOwnershipVerified && (
        <div className="space-y-4 rounded-2xl border border-[#F3D56A] bg-[#FEF9E3] p-4 text-xs">
          <div className="flex flex-col justify-between gap-2 sm:flex-row sm:items-center">
            <div className="flex items-center gap-2 font-extrabold text-[#111614]">
              <Smartphone className="size-4 shrink-0 text-[#9A6B16]" />
              <span>Quick MT5 ownership check</span>
            </div>

            <button
              type="button"
              disabled={ownershipBusy === 'GENERATE'}
              onClick={() => onOwnershipAction('GENERATE')}
              className="inline-flex h-8 items-center gap-1.5 self-start rounded-full border border-[#E7D8A1] bg-white px-3.5 text-xs font-bold text-[#111614] transition-colors hover:border-[#0B5B37]/40 disabled:opacity-60 sm:self-auto cursor-pointer"
            >
              <RefreshCw
                className={`size-3 ${ownershipBusy === 'GENERATE' ? 'animate-spin' : ''}`}
              />
              <span>
                {pendingChallenge ? 'Generate new price' : 'Generate verification code'}
              </span>
            </button>
          </div>

          {pendingChallenge ? (
            <>
              <p className="leading-relaxed text-[#525B56]">
                Open MT5 and place a pending <strong>Buy Limit</strong> order using the exact values below{' '}
                <strong>(~5% below market so it won&apos;t fill)</strong>. Tap{' '}
                <strong>Verify ownership now</strong>, then delete the pending order in MT5:
              </p>

              <div className="grid grid-cols-2 gap-2.5 font-mono-nums sm:grid-cols-4">
                <div className="rounded-2xl border border-[#E7E1D3] bg-white p-3">
                  <span className="block font-sans text-[10px] font-semibold text-[#6B726D]">
                    Symbol
                  </span>
                  <span className="mt-0.5 block break-all text-sm font-extrabold text-[#111614]">
                    {pendingChallenge.symbol}
                  </span>
                </div>

                <div className="rounded-2xl border border-[#E7E1D3] bg-white p-3">
                  <span className="block font-sans text-[10px] font-semibold text-[#6B726D]">
                    Order type
                  </span>
                  <span className="mt-0.5 block text-sm font-extrabold text-[#0B5B37]">
                    Buy Limit
                  </span>
                </div>

                <div className="rounded-2xl border border-[#E7E1D3] bg-white p-3">
                  <span className="block font-sans text-[10px] font-semibold text-[#6B726D]">
                    Volume
                  </span>
                  <span className="mt-0.5 block text-sm font-extrabold text-[#111614]">
                    {pendingChallenge.volume}
                  </span>
                </div>

                <div className="flex items-center justify-between gap-2 rounded-2xl border-[1.5px] border-[#0B5B37] bg-white p-3">
                  <div className="min-w-0">
                    <span className="block font-sans text-[10px] font-semibold text-[#6B726D]">
                      Exact price
                    </span>
                    <span className="mt-0.5 block break-all text-sm font-extrabold text-[#0B5B37]">
                      {pendingChallenge.targetPrice}
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => void handleCopyPrice(pendingChallenge.targetPrice)}
                    title="Copy price"
                    className="flex size-8 shrink-0 items-center justify-center rounded-full bg-[#FAF7F0] text-[#5F6862] hover:bg-[#E5F4EC] hover:text-[#0B5B37] cursor-pointer"
                  >
                    {copiedPrice ? (
                      <CheckCircle2 className="size-4 text-[#0B5B37]" />
                    ) : (
                      <Copy className="size-4" />
                    )}
                  </button>
                </div>
              </div>

              <div className="flex justify-end pt-1">
                <motion.button
                  type="button"
                  whileTap={{ scale: 0.97 }}
                  disabled={ownershipBusy === 'VERIFY'}
                  onClick={() => onOwnershipAction('VERIFY')}
                  className="inline-flex h-10 w-full items-center justify-center gap-1.5 rounded-full bg-[#0B5B37] px-5 text-xs font-extrabold text-white shadow-xs transition-colors hover:bg-[#09472B] disabled:opacity-60 sm:w-auto cursor-pointer"
                >
                  <CheckCircle2 className="size-4" />
                  <span>
                    {ownershipBusy === 'VERIFY'
                      ? 'Checking MT5...'
                      : 'Verify ownership now'}
                  </span>
                </motion.button>
              </div>
            </>
          ) : (
            <p className="text-[#6F5C16]">
              Tap <strong>Generate verification code</strong> above while the market is open to get your one-time pending order price.
            </p>
          )}
        </div>
      )}

      {/* 4 Verification Milestones */}
      <div className="grid grid-cols-2 gap-3 text-xs font-mono-nums lg:grid-cols-4">
        <div className="rounded-2xl bg-[#FAF7F0] p-3.5">
          <span className="block font-sans text-[11px] font-semibold text-[#6B726D]">
            1. Ownership
          </span>
          <span
            className={`mt-1 block font-sans text-sm font-extrabold ${
              pendingOwnershipVerified ? 'text-[#0B5B37]' : 'text-[#92610B]'
            }`}
          >
            {pendingOwnershipVerified ? 'Verified' : 'Pending'}
          </span>
          <span className="mt-0.5 block font-sans text-[11px] text-[#7A827D]">
            Start: ${pendingBaselineBal.toFixed(2)}
          </span>
        </div>

        <div className="rounded-2xl bg-[#FAF7F0] p-3.5">
          <span className="block font-sans text-[11px] font-semibold text-[#6B726D]">
            2. Closed trades
          </span>
          <span
            className={`mt-1 block text-sm font-extrabold ${
              pendingTradesCount >= rules.minProbationTrades
                ? 'text-[#0B5B37]'
                : 'text-[#111614]'
            }`}
          >
            {pendingTradesCount} / {rules.minProbationTrades}
          </span>
          <span className="mt-0.5 block font-sans text-[11px] text-[#7A827D]">
            Tracked since joining
          </span>
        </div>

        <div className="rounded-2xl bg-[#FAF7F0] p-3.5">
          <span className="block font-sans text-[11px] font-semibold text-[#6B726D]">
            3. Live return
          </span>
          <span
            className={`mt-1 block text-sm font-extrabold ${
              pendingGainPct >= 0 ? 'text-[#0B5B37]' : 'text-[#C93B2B]'
            }`}
          >
            {pendingGainPct >= 0
              ? `+${pendingGainPct.toFixed(1)}%`
              : `${pendingGainPct.toFixed(1)}%`}
          </span>
          <span className="mt-0.5 block font-sans text-[11px] text-[#7A827D]">
            Target: &gt;{rules.minProbationGainPercent}% (
            {pendingNetProfitUsd >= 0
              ? `+$${pendingNetProfitUsd.toFixed(2)}`
              : `-$${Math.abs(pendingNetProfitUsd).toFixed(2)}`}
            )
          </span>
        </div>

        <div className="rounded-2xl bg-[#FAF7F0] p-3.5">
          <span className="block font-sans text-[11px] font-semibold text-[#6B726D]">
            4. Drawdown
          </span>
          <span
            className={`mt-1 block text-sm font-extrabold ${
              pendingDdPct <= rules.maxAllowedDrawdownPercent - 5
                ? 'text-[#0B5B37]'
                : pendingDdPct <= rules.maxAllowedDrawdownPercent
                  ? 'text-[#92610B]'
                  : 'text-[#C93B2B]'
            }`}
          >
            {pendingDdPct.toFixed(1)}%
          </span>
          <span className="mt-0.5 block font-sans text-[11px] text-[#7A827D]">
            Max allowed: {rules.maxAllowedDrawdownPercent}%
          </span>
        </div>
      </div>
    </section>
  );
}
