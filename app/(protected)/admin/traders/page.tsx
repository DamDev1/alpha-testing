'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { motion } from 'framer-motion';
import {
  AlertCircle,
  AlertTriangle,
  Check,
  CheckCircle2,
  ChevronRight,
  Clock,
  ExternalLink,
  RefreshCw,
  RotateCcw,
  Server,
  ShieldCheck,
  Trash2,
  X,
} from 'lucide-react';
import { useTrading } from '@/context/TradingContext';
import AdminShell from '@/components/admin/AdminShell';

export default function AdminTradersPage() {
  const {
    strategies,
    approveStrategy,
    rejectStrategy,
    deleteStrategy,
    refreshData,
  } = useTrading();

  const [rejectReasonMap, setRejectReasonMap] = useState<Record<string, string>>(
    {}
  );
  const [isRefreshing, setIsRefreshing] = useState(false);

  const handleRefresh = async () => {
    setIsRefreshing(true);
    try {
      await refreshData();
    } finally {
      setIsRefreshing(false);
    }
  };

  useEffect(() => {
    void refreshData();
  }, [refreshData]);

  const pending = strategies.filter(
    (s) => s.verifiedStatus === 'PENDING_REVIEW'
  );
  const verified = strategies.filter((s) => s.verifiedStatus === 'VERIFIED');
  const pausedOrRejected = strategies.filter(
    (s) => s.verifiedStatus === 'PAUSED' || s.verifiedStatus === 'REJECTED'
  );

  return (
    <AdminShell>
      <div className="space-y-6">
        {/* Header */}
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
          <div>
            <nav
              aria-label="Breadcrumb"
              className="flex items-center gap-1.5 text-xs font-semibold text-[#6B726D]"
            >
              <Link href="/admin" className="hover:text-[#0B5B37]">
                Admin
              </Link>
              <ChevronRight className="size-3.5" />
              <span className="font-bold text-[#111614]">Leaders</span>
            </nav>

            <h1 className="mt-2 font-display text-2xl font-extrabold tracking-tight text-[#111614] sm:text-3xl">
              Leaders (Pending &amp; Approved)
            </h1>
            <p className="mt-1 text-xs text-[#5F6862] sm:text-sm">
              Review live MT5 accounts in ownership or live verification and
              manage approved Leaders on Marketplace.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-[#FEF3C7] px-3 py-1.5 font-mono-nums text-xs font-bold text-[#92610B]">
              <Clock className="size-3.5" />
              <span>{pending.length} pending</span>
            </span>
            <span className="inline-flex items-center gap-1.5 rounded-full bg-[#E5F4EC] px-3 py-1.5 font-mono-nums text-xs font-bold text-[#0B5B37]">
              <ShieldCheck className="size-3.5" />
              <span>{verified.length} approved</span>
            </span>
            <button
              type="button"
              onClick={() => void handleRefresh()}
              disabled={isRefreshing}
              className="inline-flex h-9 items-center gap-1.5 rounded-full border border-[#DDD7C8] bg-white px-4 text-xs font-bold text-[#111614] transition-colors hover:border-[#0B5B37]/40 hover:text-[#0B5B37] disabled:opacity-50 cursor-pointer"
            >
              <RefreshCw
                className={`size-3.5 ${isRefreshing ? 'animate-spin' : ''}`}
              />
              <span>{isRefreshing ? 'Syncing...' : 'Refresh queue'}</span>
            </button>
          </div>
        </div>

        {/* ── 1. PENDING LEADERS ── */}
        <section className="rounded-3xl border border-[#E7E1D3] bg-white p-5 shadow-xs sm:p-6">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#F1ECE1] pb-4">
            <div>
              <h2 className="flex items-center gap-2 font-display text-base font-extrabold text-[#111614]">
                <Clock className="size-4 text-[#9A6B16]" />
                <span>Pending Approval ({pending.length})</span>
              </h2>
              <p className="mt-0.5 text-xs text-[#6B726D]">
                Unlisted from Marketplace until approved (or auto-published
                after passing live verification).
              </p>
            </div>
          </div>

          {pending.length === 0 ? (
            <div className="py-12 text-center">
              <span className="mx-auto flex size-12 items-center justify-center rounded-full bg-[#E5F4EC] text-[#0B5B37]">
                <CheckCircle2 className="size-6" />
              </span>
              <p className="mt-3 font-display text-sm font-extrabold text-[#111614]">
                No pending Leaders right now
              </p>
              <p className="mt-1 text-xs text-[#6B726D]">
                New live MT5 accounts awaiting ownership or verification review
                appear here.
              </p>
            </div>
          ) : (
            <div className="mt-4 space-y-4">
              {pending.map((strat) => {
                const scorecard = strat.auditScorecard;
                const isLive =
                  scorecard?.isLiveAccount ??
                  (!strat.mt5Server.toLowerCase().includes('demo') &&
                    !strat.mt5Server.toLowerCase().includes('contest'));
                const tradesLive =
                  strat.probationTradesCount ?? strat.totalTrades ?? 0;
                const ddLive =
                  strat.drawdownPercent ?? scorecard?.maxDrawdownPercent ?? 0;
                const gainLive =
                  strat.probationGainPercent ?? strat.gainPercent ?? 0;
                const winRate =
                  strat.winRatePercent ?? scorecard?.winRatePercent ?? 0;
                const flags = scorecard?.flags || [];
                const probStage =
                  strat.probationStatus === 'PASSED_WAITING_ADMIN'
                    ? 'Ready for approval'
                    : strat.probationStatus === 'MONITORING'
                      ? 'Live verification'
                      : 'Ownership pending';

                return (
                  <div
                    key={strat.id}
                    className="space-y-4 rounded-2xl border border-[#E7E1D3] bg-[#FAF7F0] p-4 sm:p-5"
                  >
                    <div className="flex flex-col justify-between gap-3 md:flex-row md:items-start">
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <h3 className="font-display text-base font-extrabold text-[#111614]">
                            {strat.traderName} — {strat.strategyTitle}
                          </h3>
                          <span
                            className={`rounded-full px-2.5 py-0.5 text-[10.5px] font-bold ${
                              strat.probationStatus === 'PASSED_WAITING_ADMIN'
                                ? 'bg-[#E5F4EC] text-[#0B5B37]'
                                : 'bg-[#FEF3C7] text-[#92610B]'
                            }`}
                          >
                            {probStage}
                          </span>
                        </div>
                        <p className="mt-1.5 flex flex-wrap items-center gap-x-2.5 gap-y-1 font-mono-nums text-xs text-[#5F6862]">
                          <span className="inline-flex items-center gap-1">
                            <Server className="size-3.5 text-[#0B5B37]" />
                            {strat.mt5Server} (#{strat.mt5Login})
                          </span>
                          <span>·</span>
                          <span>Fee: ${strat.monthlyPrice}/mo</span>
                          <span>·</span>
                          <span>
                            Bank: {strat.payoutBank} ({strat.payoutAccount})
                          </span>
                          {strat.autoApproveAt && (
                            <>
                              <span>·</span>
                              <span>
                                Auto-publishes:{' '}
                                {new Date(strat.autoApproveAt).toLocaleString()}
                              </span>
                            </>
                          )}
                        </p>
                      </div>

                      <Link
                        href={`/admin/traders/${strat.id}`}
                        className="inline-flex h-9 shrink-0 items-center justify-center gap-1.5 rounded-full border border-[#DDD7C8] bg-white px-4 text-xs font-bold text-[#111614] transition-colors hover:border-[#0B5B37]/40 hover:text-[#0B5B37]"
                      >
                        <span>Inspect profile</span>
                        <ExternalLink className="size-3.5" />
                      </Link>
                    </div>

                    {/* 6 Verification Metrics */}
                    <div className="grid grid-cols-2 gap-2.5 font-mono-nums sm:grid-cols-3 lg:grid-cols-6">
                      <div className="rounded-2xl border border-[#E7E1D3] bg-white p-3">
                        <span className="block font-sans text-[10.5px] font-semibold text-[#6B726D]">
                          Connected with
                        </span>
                        <span className="mt-0.5 block text-sm font-extrabold text-[#111614]">
                          $
                          {(
                            strat.probationBaselineBalance ??
                            strat.initialBalance ??
                            strat.balance ??
                            0
                          ).toLocaleString()}
                        </span>
                      </div>

                      <div className="rounded-2xl border border-[#E7E1D3] bg-white p-3">
                        <span className="block font-sans text-[10.5px] font-semibold text-[#6B726D]">
                          Current balance
                        </span>
                        <span className="mt-0.5 block text-sm font-extrabold text-[#0B5B37]">
                          ${(strat.equity ?? strat.balance ?? 0).toLocaleString()}
                        </span>
                      </div>

                      <div className="rounded-2xl border border-[#E7E1D3] bg-white p-3">
                        <span className="block font-sans text-[10.5px] font-semibold text-[#6B726D]">
                          Ownership &amp; server
                        </span>
                        <span
                          className={`mt-0.5 block font-sans text-xs font-extrabold ${
                            !isLive
                              ? 'text-[#C93B2B]'
                              : strat.ownershipVerified
                                ? 'text-[#0B5B37]'
                                : 'text-[#9A6B16]'
                          }`}
                        >
                          {isLive
                            ? strat.ownershipVerified
                              ? 'Verified live'
                              : 'Awaiting proof'
                            : 'Fail (Demo)'}
                        </span>
                      </div>

                      <div className="rounded-2xl border border-[#E7E1D3] bg-white p-3">
                        <span className="block font-sans text-[10.5px] font-semibold text-[#6B726D]">
                          Verified trades
                        </span>
                        <span className="mt-0.5 block text-sm font-extrabold text-[#111614]">
                          {tradesLive}
                        </span>
                      </div>

                      <div className="rounded-2xl border border-[#E7E1D3] bg-white p-3">
                        <span className="block font-sans text-[10.5px] font-semibold text-[#6B726D]">
                          Drawdown
                        </span>
                        <span className="mt-0.5 block text-sm font-extrabold text-[#111614]">
                          {ddLive.toFixed(1)}%
                        </span>
                      </div>

                      <div className="rounded-2xl border border-[#E7E1D3] bg-white p-3">
                        <span className="block font-sans text-[10.5px] font-semibold text-[#6B726D]">
                          Win rate &amp; gain
                        </span>
                        <span
                          className={`mt-0.5 block text-sm font-extrabold ${
                            gainLive >= 0 ? 'text-[#0B5B37]' : 'text-[#C93B2B]'
                          }`}
                        >
                          {winRate.toFixed(0)}% (
                          {gainLive >= 0
                            ? `+${gainLive.toFixed(1)}`
                            : gainLive.toFixed(1)}
                          %)
                        </span>
                      </div>
                    </div>

                    {flags.length > 0 && (
                      <div className="space-y-1 rounded-2xl border border-[#F3D56A] bg-[#FEF9E3] p-3.5 text-xs text-[#5E521C]">
                        <span className="flex items-center gap-1.5 font-extrabold text-[#111614]">
                          <AlertCircle className="size-3.5 text-[#9A6B16]" />
                          <span>Audit warnings</span>
                        </span>
                        <ul className="list-disc space-y-0.5 pl-5 text-[11.5px]">
                          {flags.map((f, idx) => (
                            <li key={idx}>{f}</li>
                          ))}
                        </ul>
                      </div>
                    )}

                    {/* Review Controls */}
                    <div className="flex flex-col items-stretch justify-between gap-2.5 border-t border-[#E7E1D3] pt-3.5 sm:flex-row sm:items-center">
                      <input
                        type="text"
                        value={rejectReasonMap[strat.id] || ''}
                        onChange={(e) =>
                          setRejectReasonMap((prev) => ({
                            ...prev,
                            [strat.id]: e.target.value,
                          }))
                        }
                        placeholder="Optional decline reason..."
                        className="h-10 flex-1 rounded-full border border-[#DDD7C8] bg-white px-4 text-xs text-[#111614] placeholder:text-[#8A928C] focus:border-[#0B5B37] focus:outline-none"
                      />

                      <div className="flex shrink-0 items-center gap-2">
                        <button
                          type="button"
                          onClick={() =>
                            rejectStrategy(strat.id, rejectReasonMap[strat.id])
                          }
                          className="inline-flex h-10 flex-1 items-center justify-center gap-1.5 rounded-full border border-[#F5C6C2] bg-white px-4 text-xs font-bold text-[#C93B2B] transition-colors hover:bg-[#FDF1F1] sm:flex-initial cursor-pointer"
                        >
                          <X className="size-3.5" />
                          <span>Decline</span>
                        </button>

                        <motion.button
                          type="button"
                          whileTap={{ scale: 0.97 }}
                          onClick={() => approveStrategy(strat.id)}
                          className="inline-flex h-10 flex-1 items-center justify-center gap-1.5 rounded-full bg-[#0B5B37] px-5 text-xs font-extrabold text-white shadow-xs transition-colors hover:bg-[#09472B] sm:flex-initial cursor-pointer"
                        >
                          <Check className="size-3.5" />
                          <span>Approve &amp; publish</span>
                        </motion.button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>

        {/* ── 2. APPROVED LEADERS ── */}
        <section className="rounded-3xl border border-[#E7E1D3] bg-white p-5 shadow-xs sm:p-6">
          <div className="border-b border-[#F1ECE1] pb-4">
            <h2 className="font-display text-base font-extrabold text-[#111614]">
              Approved Leaders ({verified.length})
            </h2>
            <p className="mt-0.5 text-xs text-[#6B726D]">
              Published live on Marketplace. Click any Leader to inspect trades,
              connected copiers, and earnings.
            </p>
          </div>

          {verified.length === 0 ? (
            <div className="py-10 text-center text-xs text-[#6B726D]">
              No approved Leaders currently published live.
            </div>
          ) : (
            <div className="mt-4 overflow-x-auto">
              <table className="w-full min-w-[780px] text-left font-mono-nums text-xs">
                <thead>
                  <tr className="border-b border-[#F1ECE1] font-sans text-[11px] font-bold text-[#6B726D]">
                    <th className="pb-3 pr-3">Leader</th>
                    <th className="px-2.5 pb-3">MT5 Server</th>
                    <th className="px-2.5 pb-3">Connected with</th>
                    <th className="px-2.5 pb-3">Current balance</th>
                    <th className="px-2.5 pb-3">Return</th>
                    <th className="px-2.5 pb-3">Drawdown</th>
                    <th className="px-2.5 pb-3">Copiers</th>
                    <th className="pb-3 pl-2.5 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#F1ECE1]">
                  {verified.map((strat) => {
                    const initBal = strat.initialBalance ?? strat.balance ?? 0;
                    const currBal = strat.equity ?? strat.balance ?? 0;
                    const gain = strat.gainPercent || 0;
                    return (
                      <tr
                        key={strat.id}
                        className="transition-colors hover:bg-[#FAF7F0]"
                      >
                        <td className="whitespace-nowrap py-3.5 pr-3 font-sans">
                          <Link
                            href={`/admin/traders/${strat.id}`}
                            className="font-extrabold text-[#111614] hover:text-[#0B5B37] hover:underline"
                          >
                            {strat.traderName}
                          </Link>
                          <span className="block text-[11px] text-[#6B726D]">
                            {strat.strategyTitle}
                          </span>
                        </td>
                        <td className="whitespace-nowrap px-2.5 py-3.5 text-[#5F6862]">
                          {strat.mt5Server} (#{strat.mt5Login})
                        </td>
                        <td className="whitespace-nowrap px-2.5 py-3.5 font-semibold text-[#111614]">
                          $
                          {initBal.toLocaleString('en-US', {
                            minimumFractionDigits: 2,
                            maximumFractionDigits: 2,
                          })}
                        </td>
                        <td className="whitespace-nowrap px-2.5 py-3.5 font-extrabold text-[#0B5B37]">
                          $
                          {currBal.toLocaleString('en-US', {
                            minimumFractionDigits: 2,
                            maximumFractionDigits: 2,
                          })}
                        </td>
                        <td
                          className={`whitespace-nowrap px-2.5 py-3.5 font-extrabold ${
                            gain >= 0 ? 'text-[#0B5B37]' : 'text-[#C93B2B]'
                          }`}
                        >
                          {gain >= 0
                            ? `+${gain.toFixed(1)}%`
                            : `${gain.toFixed(1)}%`}
                        </td>
                        <td className="whitespace-nowrap px-2.5 py-3.5 font-semibold text-[#111614]">
                          {(strat.drawdownPercent || 0).toFixed(1)}%
                        </td>
                        <td className="whitespace-nowrap px-2.5 py-3.5 font-bold text-[#111614]">
                          {strat.subscribersCount || 0}
                        </td>
                        <td className="whitespace-nowrap py-3.5 pl-2.5 text-right font-sans">
                          <div className="inline-flex items-center gap-2">
                            <Link
                              href={`/admin/traders/${strat.id}`}
                              className="inline-flex h-8 items-center gap-1 rounded-full border border-[#DDD7C8] bg-white px-3 text-[11px] font-bold text-[#111614] transition-colors hover:border-[#0B5B37]/40 hover:text-[#0B5B37]"
                            >
                              <span>Inspect</span>
                              <ExternalLink className="size-3" />
                            </Link>
                            <button
                              type="button"
                              onClick={() => deleteStrategy(strat.id)}
                              className="inline-flex size-8 items-center justify-center rounded-full border border-[#F5C6C2] bg-white text-[#C93B2B] transition-colors hover:bg-[#FDF1F1] cursor-pointer"
                              title="Delete strategy"
                              aria-label={`Delete ${strat.traderName}`}
                            >
                              <Trash2 className="size-3.5" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </section>

        {/* ── 3. AUTO-PAUSED OR DECLINED LEADERS ── */}
        {pausedOrRejected.length > 0 && (
          <section className="rounded-3xl border border-[#E7E1D3] bg-white p-5 shadow-xs sm:p-6">
            <h2 className="flex items-center gap-2 border-b border-[#F1ECE1] pb-4 font-display text-base font-extrabold text-[#111614]">
              <AlertTriangle className="size-4 shrink-0 text-[#C93B2B]" />
              <span>
                Auto-Paused &amp; Declined Leaders ({pausedOrRejected.length})
              </span>
            </h2>

            <div className="mt-4 space-y-3">
              {pausedOrRejected.map((strat) => (
                <div
                  key={strat.id}
                  className="flex flex-col justify-between gap-3 rounded-2xl border border-[#E7E1D3] bg-[#FAF7F0] p-4 sm:flex-row sm:items-center"
                >
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <Link
                        href={`/admin/traders/${strat.id}`}
                        className="font-display text-sm font-extrabold text-[#111614] hover:text-[#0B5B37] hover:underline"
                      >
                        {strat.traderName} — {strat.strategyTitle}
                      </Link>
                      <span className="rounded-full bg-[#FDF1F1] px-2.5 py-0.5 text-[10.5px] font-bold text-[#C93B2B]">
                        {strat.verifiedStatus === 'PAUSED'
                          ? 'Auto-paused'
                          : 'Declined'}
                      </span>
                    </div>
                    <p className="mt-1 text-xs text-[#5F6862]">
                      {strat.rejectionReason || 'Hidden from Marketplace.'}
                    </p>
                  </div>

                  <button
                    type="button"
                    onClick={() => approveStrategy(strat.id)}
                    className="inline-flex h-9 shrink-0 items-center justify-center gap-1.5 rounded-full border border-[#0B5B37]/30 bg-white px-4 text-xs font-bold text-[#0B5B37] transition-colors hover:bg-[#E5F4EC] cursor-pointer"
                  >
                    <RotateCcw className="size-3.5" />
                    <span>Re-verify &amp; publish</span>
                  </button>
                </div>
              ))}
            </div>
          </section>
        )}
      </div>
    </AdminShell>
  );
}
