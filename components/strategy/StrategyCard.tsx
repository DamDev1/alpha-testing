'use client';

import React from 'react';
import Link from 'next/link';
import { motion } from 'framer-motion';
import {
  AlertCircle,
  AlertTriangle,
  Clock,
  ExternalLink,
  LifeBuoy,
  Pencil,
  Server,
} from 'lucide-react';
import { TraderStrategy } from '@/types';

interface StrategyCardProps {
  strategy: TraderStrategy;
  onEdit: (strategy: TraderStrategy) => void;
}

export function StrategyCard({ strategy, onEdit }: StrategyCardProps) {
  const st = strategy.verifiedStatus;
  const gain = strategy.gainPercent || 0;
  const dd = strategy.drawdownPercent || 0;

  return (
    <motion.article
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
      className={`flex min-w-0 flex-col justify-between gap-4 rounded-3xl bg-white p-5 shadow-xs sm:p-6 ${
        st === 'VERIFIED'
          ? 'border-[1.5px] border-[#0B5B37]'
          : 'border border-[#E7E1D3]'
      }`}
    >
      <div className="space-y-4">
        {/* Top Row: Status Pill & Price */}
        <div className="flex flex-wrap items-center justify-between gap-2">
          {st === 'VERIFIED' ? (
            <span className="inline-flex items-center gap-1.5 rounded-full bg-[#E5F4EC] px-3 py-1 text-[11px] font-bold text-[#0B5B37]">
              <span className="size-2 rounded-full bg-[#16A34A]" />
              Live on marketplace
            </span>
          ) : st === 'PAUSED' ? (
            <span className="inline-flex items-center gap-1.5 rounded-full bg-[#FDF1F1] px-3 py-1 text-[11px] font-bold text-[#C93B2B]">
              <AlertTriangle className="size-3" />
              Paused
            </span>
          ) : st === 'REJECTED' ? (
            <span className="inline-flex items-center gap-1.5 rounded-full bg-[#FDF1F1] px-3 py-1 text-[11px] font-bold text-[#C93B2B]">
              <AlertCircle className="size-3" />
              Declined
            </span>
          ) : (
            <span className="inline-flex items-center gap-1.5 rounded-full bg-[#FEF3C7] px-3 py-1 text-[11px] font-bold text-[#92610B]">
              <Clock className="size-3" />
              Under verification
            </span>
          )}

          <span className="shrink-0 font-mono-nums text-sm font-extrabold text-[#111614]">
            ${strategy.monthlyPrice}
            <span className="text-xs font-medium text-[#6B726D]">/mo</span>
          </span>
        </div>

        {/* Title & Bio */}
        <div className="min-w-0">
          <h2 className="truncate font-display text-lg font-extrabold text-[#111614]">
            {strategy.strategyTitle}
          </h2>
          <p className="mt-1 line-clamp-2 min-h-[34px] text-xs leading-relaxed text-[#5F6862]">
            {strategy.description || 'Verified MT5 strategy with automatic trade copying.'}
          </p>
        </div>

        {/* MT5 Account Strip */}
        <div className="flex min-w-0 items-center justify-between gap-2 rounded-2xl bg-[#FAF7F0] px-3.5 py-2.5 text-xs">
          <div className="flex min-w-0 items-center gap-2">
            <Server className="size-3.5 shrink-0 text-[#0B5B37]" />
            <span className="truncate font-mono-nums font-bold text-[#111614]">
              {strategy.mt5Server} · #{strategy.mt5Login}
            </span>
          </div>
          <span className="shrink-0 rounded-full bg-white px-2 py-0.5 text-[10px] font-bold text-[#5F6862]">
            View only
          </span>
        </div>

        {/* 3 Key Metrics */}
        <div className="grid grid-cols-3 gap-2 font-mono-nums">
          <div className="rounded-2xl bg-[#FAF7F0] p-2.5 text-center">
            <span className="block font-sans text-[10px] font-semibold text-[#6B726D]">
              Return
            </span>
            <span
              className={`mt-0.5 block text-sm font-extrabold ${
                gain >= 0 ? 'text-[#0B5B37]' : 'text-[#C93B2B]'
              }`}
            >
              {gain >= 0 ? `+${gain.toFixed(1)}%` : `${gain.toFixed(1)}%`}
            </span>
          </div>

          <div className="rounded-2xl bg-[#FAF7F0] p-2.5 text-center">
            <span className="block font-sans text-[10px] font-semibold text-[#6B726D]">
              Drawdown
            </span>
            <span className="mt-0.5 block text-sm font-extrabold text-[#111614]">
              {dd.toFixed(1)}%
            </span>
          </div>

          <div className="rounded-2xl bg-[#FAF7F0] p-2.5 text-center">
            <span className="block font-sans text-[10px] font-semibold text-[#6B726D]">
              Copiers
            </span>
            <span className="mt-0.5 block text-sm font-extrabold text-[#111614]">
              {strategy.subscribersCount || 0}
            </span>
          </div>
        </div>

        {st === 'PAUSED' && (
          <div className="space-y-1 rounded-2xl border border-[#F5C6C2] bg-[#FDF1F1] p-3.5 text-xs text-[#5F6862]">
            <p className="font-extrabold text-[#C93B2B]">Strategy paused</p>
            <p className="leading-relaxed">
              {strategy.rejectionReason || 'Paused by risk controls.'} Contact Support to resume it, or submit a new strategy instead.
            </p>
          </div>
        )}

        {st === 'REJECTED' && (
          <div className="space-y-1 rounded-2xl border border-[#F3D56A] bg-[#FEF9E3] p-3.5 text-xs text-[#5F6862]">
            <p className="font-extrabold text-[#92610B]">Submission declined</p>
            <p className="line-clamp-3 leading-relaxed">
              {strategy.rejectionReason ||
                'Did not meet live verification requirements. You can add a new strategy to try again.'}
            </p>
          </div>
        )}
      </div>

      {/* Footer Actions */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#EFEAE0] pt-4">
        {st === 'VERIFIED' || st === 'PENDING_REVIEW' ? (
          <>
            <button
              type="button"
              onClick={() => onEdit(strategy)}
              className="inline-flex h-9 items-center gap-1.5 rounded-full border-[1.5px] border-[#111614] bg-white px-4 text-xs font-extrabold text-[#111614] transition-colors hover:bg-[#FAF7F0] cursor-pointer"
            >
              <Pencil className="size-3" />
              <span>Edit settings</span>
            </button>
            <Link
              href={`/dashboard/traders/${strategy.id}`}
              className="inline-flex items-center gap-1 text-xs font-bold text-[#0B5B37] hover:underline"
            >
              <span>Public page</span>
              <ExternalLink className="size-3.5" />
            </Link>
          </>
        ) : st === 'PAUSED' ? (
          <>
            <a
              href={`mailto:support@phollo.io?subject=${encodeURIComponent(
                `Resume Paused Strategy: ${strategy.strategyTitle}`
              )}`}
              className="inline-flex h-9 items-center gap-1.5 rounded-full bg-[#0B5B37] px-4 text-xs font-bold text-white transition-colors hover:bg-[#09472B]"
            >
              <LifeBuoy className="size-3.5" />
              <span>Contact support</span>
            </a>
            <Link
              href={`/dashboard/traders/${strategy.id}`}
              className="inline-flex items-center gap-1 text-xs font-bold text-[#5F6862] hover:text-[#111614]"
            >
              <span>Details</span>
              <ExternalLink className="size-3" />
            </Link>
          </>
        ) : (
          <>
            <span className="text-[11px] font-semibold text-[#7A827D]">
              Archived submission
            </span>
            <Link
              href={`/dashboard/traders/${strategy.id}`}
              className="inline-flex items-center gap-1 text-xs font-bold text-[#5F6862] hover:text-[#111614]"
            >
              <span>Details</span>
              <ExternalLink className="size-3" />
            </Link>
          </>
        )}
      </div>
    </motion.article>
  );
}
