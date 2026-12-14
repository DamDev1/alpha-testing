'use client';

import React, { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { motion } from 'framer-motion';
import {
  AlertCircle,
  CheckCircle2,
  ChevronRight,
  Coins,
  ShieldCheck,
  Sliders,
  X,
} from 'lucide-react';
import AdminShell from '@/components/admin/AdminShell';
import { Spinner } from '@/components/ui';
import { PlatformSettingsConfig } from '@/types';

export default function AdminPlatformRulesPage() {
  const [settings, setSettings] = useState<PlatformSettingsConfig>({
    platformFeePercent: 10,
    maxCopiersPerTrader: 5,
    maxAllowedDrawdownPercent: 30,
    minProbationTrades: 3,
    minProbationGainPercent: 10,
    autoApproveAfterHours: 24,
    syncAgentMonthlyPrice: 10,
  });
  const [loadingSettings, setLoadingSettings] = useState(true);
  const [savingRules, setSavingRules] = useState(false);
  const [feedback, setFeedback] = useState<{
    type: 'success' | 'error';
    text: string;
  } | null>(null);

  const fetchSettings = useCallback(async () => {
    setLoadingSettings(true);
    try {
      const res = await fetch('/api/admin/overview');
      if (res.ok) {
        const data = await res.json();
        if (data.settings) setSettings(data.settings);
      }
    } catch {
      // ignore
    } finally {
      setLoadingSettings(false);
    }
  }, []);

  useEffect(() => {
    queueMicrotask(() => {
      void fetchSettings();
    });
  }, [fetchSettings]);

  const handleSaveRules = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingRules(true);
    setFeedback(null);
    try {
      const res = await fetch('/api/admin/overview', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'UPDATE_PLATFORM_SETTINGS',
          ...settings,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(data.error || 'Failed to save platform rules');
      }
      if (data.settings) setSettings(data.settings);
      setFeedback({
        type: 'success',
        text: data.message || 'Platform rules saved.',
      });
    } catch (err: unknown) {
      setFeedback({
        type: 'error',
        text:
          err instanceof Error ? err.message : 'Failed to save platform rules',
      });
    } finally {
      setSavingRules(false);
    }
  };

  return (
    <AdminShell maxWidthClass="max-w-4xl">
      <div className="space-y-6">
        {/* Breadcrumb & Header */}
        <div>
          <nav
            aria-label="Breadcrumb"
            className="flex items-center gap-1.5 text-xs font-semibold text-[#6B726D]"
          >
            <Link href="/admin" className="hover:text-[#0B5B37]">
              Admin
            </Link>
            <ChevronRight className="size-3.5" />
            <span className="font-bold text-[#111614]">Platform Rules</span>
          </nav>

          <h1 className="mt-2 font-display text-2xl font-extrabold tracking-tight text-[#111614] sm:text-3xl">
            Platform Rules &amp; Risk Thresholds
          </h1>
          <p className="mt-1 text-xs text-[#5F6862] sm:text-sm">
            Configure fee percentages, Sync Agent pricing, copier quotas, and
            live MT5 verification thresholds.
          </p>
        </div>

        {/* Feedback Banner */}
        {feedback && (
          <div
            className={`flex items-center justify-between gap-3 rounded-2xl border px-4 py-3 text-xs font-semibold ${
              feedback.type === 'success'
                ? 'border-[#D8E9DF] bg-[#E8F4ED] text-[#0B5B37]'
                : 'border-[#F5C6C2] bg-[#FDF1F1] text-[#C93B2B]'
            }`}
          >
            <div className="flex items-center gap-2">
              {feedback.type === 'success' ? (
                <CheckCircle2 className="size-4 shrink-0" />
              ) : (
                <AlertCircle className="size-4 shrink-0" />
              )}
              <span>{feedback.text}</span>
            </div>
            <button
              type="button"
              onClick={() => setFeedback(null)}
              aria-label="Dismiss"
              className="rounded-full p-1 hover:bg-black/5 cursor-pointer"
            >
              <X className="size-3.5" />
            </button>
          </div>
        )}

        {loadingSettings ? (
          <div className="flex flex-col items-center justify-center gap-3 rounded-3xl border border-[#E7E1D3] bg-white py-16 text-xs text-[#6B726D]">
            <Spinner size="md" />
            <span>Loading platform rules...</span>
          </div>
        ) : (
          <form onSubmit={handleSaveRules} className="space-y-5">
            {/* Group 1: Pricing & Fees */}
            <section className="rounded-3xl border border-[#E7E1D3] bg-white p-5 shadow-xs sm:p-6">
              <div className="flex items-center gap-2.5 border-b border-[#F1ECE1] pb-4">
                <span className="flex size-9 items-center justify-center rounded-xl bg-[#E5F4EC] text-[#0B5B37]">
                  <Coins className="size-4" />
                </span>
                <div>
                  <h2 className="font-display text-sm font-extrabold text-[#111614]">
                    Fees &amp; Sync Agent Pricing
                  </h2>
                  <p className="text-[11.5px] text-[#6B726D]">
                    Controls platform commission on Leader fees and monthly Sync
                    Agent pricing.
                  </p>
                </div>
              </div>

              <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label className="mb-1.5 block text-xs font-bold text-[#111614]">
                    Platform subscription fee cut (%)
                  </label>
                  <input
                    type="number"
                    min="0"
                    max="50"
                    required
                    value={settings.platformFeePercent}
                    onChange={(e) =>
                      setSettings((s) => ({
                        ...s,
                        platformFeePercent: Number(e.target.value),
                      }))
                    }
                    className="h-11 w-full rounded-2xl border border-[#DDD7C8] bg-[#FAF7F0] px-4 font-mono-nums text-sm font-bold text-[#111614] focus:border-[#0B5B37] focus:bg-white focus:outline-none sm:text-xs"
                  />
                  <p className="mt-1 text-[11px] text-[#6B726D]">
                    Leaders keep{' '}
                    <strong className="font-mono-nums text-[#0B5B37]">
                      {Math.max(0, 100 - settings.platformFeePercent)}%
                    </strong>{' '}
                    of each Copier payment.
                  </p>
                </div>

                <div>
                  <label className="mb-1.5 block text-xs font-bold text-[#111614]">
                    Sync Agent monthly price (USD)
                  </label>
                  <input
                    type="number"
                    min="1"
                    max="500"
                    step="0.5"
                    required
                    value={settings.syncAgentMonthlyPrice ?? 10}
                    onChange={(e) =>
                      setSettings((s) => ({
                        ...s,
                        syncAgentMonthlyPrice: Number(e.target.value),
                      }))
                    }
                    className="h-11 w-full rounded-2xl border border-[#DDD7C8] bg-[#FAF7F0] px-4 font-mono-nums text-sm font-bold text-[#111614] focus:border-[#0B5B37] focus:bg-white focus:outline-none sm:text-xs"
                  />
                  <p className="mt-1 text-[11px] text-[#6B726D]">
                    Charged per active Sync Agent every 30 days.
                  </p>
                </div>
              </div>
            </section>

            {/* Group 2: Risk & Capacity */}
            <section className="rounded-3xl border border-[#E7E1D3] bg-white p-5 shadow-xs sm:p-6">
              <div className="flex items-center gap-2.5 border-b border-[#F1ECE1] pb-4">
                <span className="flex size-9 items-center justify-center rounded-xl bg-[#FEF3C7] text-[#92610B]">
                  <Sliders className="size-4" />
                </span>
                <div>
                  <h2 className="font-display text-sm font-extrabold text-[#111614]">
                    Capacity &amp; Drawdown Limits
                  </h2>
                  <p className="text-[11.5px] text-[#6B726D]">
                    Protects copiers from overcrowded strategies and excessive
                    drawdown.
                  </p>
                </div>
              </div>

              <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label className="mb-1.5 block text-xs font-bold text-[#111614]">
                    Max active copiers per Leader
                  </label>
                  <input
                    type="number"
                    min="1"
                    max="10000"
                    required
                    value={settings.maxCopiersPerTrader}
                    onChange={(e) =>
                      setSettings((s) => ({
                        ...s,
                        maxCopiersPerTrader: Number(e.target.value),
                      }))
                    }
                    className="h-11 w-full rounded-2xl border border-[#DDD7C8] bg-[#FAF7F0] px-4 font-mono-nums text-sm font-bold text-[#111614] focus:border-[#0B5B37] focus:bg-white focus:outline-none sm:text-xs"
                  />
                </div>

                <div>
                  <label className="mb-1.5 block text-xs font-bold text-[#111614]">
                    Max allowed drawdown threshold (%)
                  </label>
                  <input
                    type="number"
                    min="5"
                    max="80"
                    required
                    value={settings.maxAllowedDrawdownPercent}
                    onChange={(e) =>
                      setSettings((s) => ({
                        ...s,
                        maxAllowedDrawdownPercent: Number(e.target.value),
                      }))
                    }
                    className="h-11 w-full rounded-2xl border border-[#DDD7C8] bg-[#FAF7F0] px-4 font-mono-nums text-sm font-bold text-[#111614] focus:border-[#0B5B37] focus:bg-white focus:outline-none sm:text-xs"
                  />
                </div>
              </div>
            </section>

            {/* Group 3: Live MT5 Verification */}
            <section className="rounded-3xl border border-[#E7E1D3] bg-white p-5 shadow-xs sm:p-6">
              <div className="flex items-center gap-2.5 border-b border-[#F1ECE1] pb-4">
                <span className="flex size-9 items-center justify-center rounded-xl bg-[#FAF7F0] text-[#0B5B37] border border-[#E7E1D3]">
                  <ShieldCheck className="size-4" />
                </span>
                <div>
                  <h2 className="font-display text-sm font-extrabold text-[#111614]">
                    Live MT5 Verification Thresholds
                  </h2>
                  <p className="text-[11.5px] text-[#6B726D]">
                    Requirements before a new Leader passes live verification
                    and auto-publishes.
                  </p>
                </div>
              </div>

              <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-3">
                <div>
                  <label className="mb-1.5 block text-xs font-bold text-[#111614]">
                    Min closed trades
                  </label>
                  <input
                    type="number"
                    min="1"
                    max="100"
                    required
                    value={settings.minProbationTrades ?? 3}
                    onChange={(e) =>
                      setSettings((s) => ({
                        ...s,
                        minProbationTrades: Number(e.target.value),
                      }))
                    }
                    className="h-11 w-full rounded-2xl border border-[#DDD7C8] bg-[#FAF7F0] px-4 font-mono-nums text-sm font-bold text-[#111614] focus:border-[#0B5B37] focus:bg-white focus:outline-none sm:text-xs"
                  />
                </div>

                <div>
                  <label className="mb-1.5 block text-xs font-bold text-[#111614]">
                    Min return target (%)
                  </label>
                  <input
                    type="number"
                    min="1"
                    max="500"
                    required
                    value={settings.minProbationGainPercent ?? 10}
                    onChange={(e) =>
                      setSettings((s) => ({
                        ...s,
                        minProbationGainPercent: Number(e.target.value),
                      }))
                    }
                    className="h-11 w-full rounded-2xl border border-[#DDD7C8] bg-[#FAF7F0] px-4 font-mono-nums text-sm font-bold text-[#111614] focus:border-[#0B5B37] focus:bg-white focus:outline-none sm:text-xs"
                  />
                </div>

                <div>
                  <label className="mb-1.5 block text-xs font-bold text-[#111614]">
                    Auto-publish window (hours)
                  </label>
                  <input
                    type="number"
                    min="1"
                    max="168"
                    required
                    value={settings.autoApproveAfterHours ?? 24}
                    onChange={(e) =>
                      setSettings((s) => ({
                        ...s,
                        autoApproveAfterHours: Number(e.target.value),
                      }))
                    }
                    className="h-11 w-full rounded-2xl border border-[#DDD7C8] bg-[#FAF7F0] px-4 font-mono-nums text-sm font-bold text-[#111614] focus:border-[#0B5B37] focus:bg-white focus:outline-none sm:text-xs"
                  />
                </div>
              </div>
            </section>

            <div className="flex justify-end">
              <motion.button
                type="submit"
                whileTap={!savingRules ? { scale: 0.98 } : undefined}
                disabled={savingRules}
                className="flex h-12 w-full items-center justify-center rounded-full bg-[#0B5B37] px-8 text-sm font-extrabold text-white shadow-xs transition-colors hover:bg-[#09472B] disabled:cursor-not-allowed disabled:bg-[#C6D1CA] sm:w-auto cursor-pointer"
              >
                {savingRules ? 'Saving...' : 'Save platform rules'}
              </motion.button>
            </div>
          </form>
        )}
      </div>
    </AdminShell>
  );
}
