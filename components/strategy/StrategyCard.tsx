'use client';

import React from 'react';
import Link from 'next/link';
import { Badge, Button } from '@/components/ui';
import { TraderStrategy } from '@/types';
import {
  AlertCircle,
  AlertTriangle,
  Clock,
  ExternalLink,
  LifeBuoy,
  Pencil,
  Server,
  ShieldCheck,
} from 'lucide-react';

interface StrategyCardProps {
  strategy: TraderStrategy;
  onEdit: (strategy: TraderStrategy) => void;
}

export function StrategyCard({ strategy, onEdit }: StrategyCardProps) {
  const st = strategy.verifiedStatus;
  const gain = strategy.gainPercent || 0;
  const dd = strategy.drawdownPercent || 0;

  return (
    <div className="surface-card rounded-2xl p-4 sm:p-5 border border-theme-subtle flex flex-col justify-between gap-4 min-w-0">
      <div className="space-y-3">
        <div className="flex items-start justify-between gap-2 flex-wrap">
          {st === 'VERIFIED' ? (
            <Badge variant="profit" size="xs" icon={<ShieldCheck className="w-3 h-3" />}>
              Live on Marketplace
            </Badge>
          ) : st === 'PAUSED' ? (
            <Badge variant="loss" size="xs" icon={<AlertTriangle className="w-3 h-3" />}>
              Paused
            </Badge>
          ) : st === 'REJECTED' ? (
            <Badge variant="loss" size="xs" icon={<AlertCircle className="w-3 h-3" />}>
              Declined
            </Badge>
          ) : (
            <Badge variant="warning" size="xs" icon={<Clock className="w-3 h-3" />}>
              Under Verification
            </Badge>
          )}

          <span className="text-xs font-black font-mono-nums text-theme-primary shrink-0">
            ${strategy.monthlyPrice}/mo
          </span>
        </div>

        <div className="min-w-0">
          <h2 className="text-base font-black text-theme-primary truncate">
            {strategy.strategyTitle}
          </h2>
          <p className="text-xs text-theme-muted mt-1 line-clamp-2 min-h-[32px]">
            {strategy.description || 'Automated MT5 trade mirroring strategy.'}
          </p>
        </div>

        <div className="p-2.5 rounded-xl bg-[var(--bg-elevated)] border border-theme-subtle flex items-center gap-2 text-xs font-mono-nums min-w-0">
          <Server className="w-3.5 h-3.5 text-cyan shrink-0" />
          <span className="truncate text-theme-secondary">
            {strategy.mt5Server} (#{strategy.mt5Login})
          </span>
        </div>

        <div className="grid grid-cols-3 gap-2 pt-2 border-t border-theme-subtle font-mono-nums">
          <div className="min-w-0">
            <span className="text-[10px] uppercase font-bold text-theme-muted font-sans block">
              Return
            </span>
            <span className={`text-xs sm:text-sm font-black ${gain >= 0 ? 'text-profit' : 'text-loss'}`}>
              {gain >= 0 ? `+${gain.toFixed(1)}%` : `${gain.toFixed(1)}%`}
            </span>
          </div>
          <div className="min-w-0">
            <span className="text-[10px] uppercase font-bold text-theme-muted font-sans block">
              Drawdown
            </span>
            <span className="text-xs sm:text-sm font-black text-theme-primary">
              {dd.toFixed(1)}%
            </span>
          </div>
          <div className="min-w-0">
            <span className="text-[10px] uppercase font-bold text-theme-muted font-sans block">
              Copiers
            </span>
            <span className="text-xs sm:text-sm font-black text-cyan">
              {strategy.subscribersCount || 0}
            </span>
          </div>
        </div>

        {st === 'PAUSED' && (
          <div className="p-3 rounded-xl bg-loss/10 border border-loss/25 text-[11px] text-theme-secondary space-y-1">
            <p className="font-bold text-loss">Strategy Paused</p>
            <p>
              {strategy.rejectionReason || 'Paused by risk controls.'} To resume this strategy,
              please reach out to our Support team. You can still submit a new strategy using the
              card beside this.
            </p>
          </div>
        )}

        {st === 'REJECTED' && (
          <div className="p-3 rounded-xl bg-amber-500/10 border border-amber-500/25 text-[11px] text-theme-secondary space-y-1">
            <p className="font-bold text-warning">Submission Declined</p>
            <p className="line-clamp-3">
              {strategy.rejectionReason ||
                'Did not meet live verification requirements. You can add a new strategy to try again.'}
            </p>
          </div>
        )}
      </div>

      <div className="pt-3 border-t border-theme-subtle flex flex-wrap items-center justify-between gap-2">
        {st === 'VERIFIED' || st === 'PENDING_REVIEW' ? (
          <>
            <Button
              type="button"
              variant="secondary"
              size="xs"
              onClick={() => onEdit(strategy)}
              leftIcon={<Pencil className="w-3 h-3" />}
            >
              Edit Settings
            </Button>
            <Link
              href={`/dashboard/traders/${strategy.id}`}
              className="text-xs font-bold text-cyan hover:underline flex items-center gap-1"
            >
              <span>Preview</span>
              <ExternalLink className="w-3 h-3" />
            </Link>
          </>
        ) : st === 'PAUSED' ? (
          <>
            <a
              href={`mailto:support@alphasync.io?subject=${encodeURIComponent(
                `Resume Paused Strategy: ${strategy.strategyTitle}`
              )}`}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-profit/15 text-profit text-xs font-bold hover:bg-profit/25 transition-colors"
            >
              <LifeBuoy className="w-3.5 h-3.5" />
              <span>Contact Support</span>
            </a>
            <Link
              href={`/dashboard/traders/${strategy.id}`}
              className="text-xs font-bold text-theme-muted hover:text-theme-primary flex items-center gap-1"
            >
              <span>Details</span>
              <ExternalLink className="w-3 h-3" />
            </Link>
          </>
        ) : (
          <>
            <span className="text-[11px] font-semibold text-theme-muted">Archived submission</span>
            <Link
              href={`/dashboard/traders/${strategy.id}`}
              className="text-xs font-bold text-theme-muted hover:text-theme-primary flex items-center gap-1"
            >
              <span>Details</span>
              <ExternalLink className="w-3 h-3" />
            </Link>
          </>
        )}
      </div>
    </div>
  );
}
