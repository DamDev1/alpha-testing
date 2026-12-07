'use client';

import React, { useState, useEffect, useCallback, Suspense } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useAuth } from '@/context/AuthContext';
import DashboardSidebar from '@/components/dashboard/Sidebar';
import { Badge, Button, Card, Input, Spinner } from '@/components/ui';
import { PlatformSettingsConfig } from '@/types';
import {
  Settings,
  CheckCircle2,
  AlertCircle,
  X,
} from 'lucide-react';

export default function AdminPlatformRulesPage() {
  const router = useRouter();
  const { user, isLoading } = useAuth();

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
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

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
    if (!isLoading) {
      if (!user) {
        router.replace('/admin/login');
      } else if (user.role !== 'ADMIN') {
        router.replace('/dashboard');
      } else {
        queueMicrotask(() => {
          void fetchSettings();
        });
      }
    }
  }, [user, isLoading, router, fetchSettings]);

  if (isLoading || !user || user.role !== 'ADMIN') {
    return (
      <div className="min-h-screen surface-base flex flex-col items-center justify-center gap-3 text-xs text-theme-muted">
        <Spinner size="lg" />
        <span>Verifying Admin authorization...</span>
      </div>
    );
  }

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
      setFeedback({ type: 'success', text: data.message || 'Platform rules saved.' });
    } catch (err: unknown) {
      setFeedback({
        type: 'error',
        text: err instanceof Error ? err.message : 'Failed to save platform rules',
      });
    } finally {
      setSavingRules(false);
    }
  };

  return (
    <div className="min-h-screen surface-base text-theme-primary font-sans flex flex-col lg:flex-row">
      <Suspense fallback={<div className="w-64 bg-[var(--bg-surface)] hidden lg:block" />}>
        <DashboardSidebar currentTab="overview" setCurrentTab={() => {}} />
      </Suspense>

      <main className="flex-1 min-w-0 overflow-x-clip lg:ml-64 pt-14 lg:pt-0 min-h-screen flex flex-col">
        <header className="border-b border-alpha-border bg-alpha-white px-4 sm:px-8 py-3 flex flex-wrap items-center justify-between gap-2 sticky top-14 lg:top-0 z-20">
          <div className="flex min-w-0 items-center gap-2 text-xs">
            <Link href="/admin" className="text-alpha-navy/70 hover:text-alpha-black font-semibold shrink-0">
              Admin
            </Link>
            <span className="text-alpha-navy/50 shrink-0">/</span>
            <span className="font-bold text-alpha-black truncate">Platform Rules</span>
          </div>

          <Badge variant="neutral" size="xs" icon={<Settings className="w-3.5 h-3.5 shrink-0" />} className="shrink-0">
            Global Configuration
          </Badge>
        </header>

        <div className="flex-1 p-4 sm:p-6 lg:p-8 max-w-4xl w-full mx-auto space-y-6 pb-24 sm:pb-24 lg:pb-8">
          <div className="border-b border-alpha-border pb-4">
            <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-alpha-black">
              Platform Rules &amp; Risk Thresholds
            </h1>
            <p className="text-xs text-alpha-navy/70 mt-1">
              Configure fee percentages, copier quotas, and live MT5 verification thresholds (auto-publishes after review timeout).
            </p>
          </div>

          {feedback && (
            <div
              className={`p-3.5 rounded-lg border text-xs font-semibold flex items-center justify-between gap-2 ${
                feedback.type === 'success'
                  ? 'bg-alpha-navy/5 border-alpha-navy/30 text-alpha-navy'
                  : 'bg-alpha-orange/15 border-alpha-orange text-alpha-black'
              }`}
            >
              <div className="flex items-center gap-2">
                {feedback.type === 'success' ? (
                  <CheckCircle2 className="w-4 h-4 shrink-0" />
                ) : (
                  <AlertCircle className="w-4 h-4 shrink-0" />
                )}
                <span>{feedback.text}</span>
              </div>
              <button
                onClick={() => setFeedback(null)}
                className="text-alpha-navy/60 hover:text-alpha-black cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          )}

          <Card className="p-6 space-y-5">
            {loadingSettings ? (
              <div className="text-center py-8 text-xs text-alpha-navy/70">
                Loading platform rules...
              </div>
            ) : (
              <form onSubmit={handleSaveRules} className="space-y-5 text-xs">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
                  <Input
                    label="Platform Subscription Fee Cut (%)"
                    type="number"
                    min="0"
                    max="50"
                    required
                    value={String(settings.platformFeePercent)}
                    onChange={(e) =>
                      setSettings((s) => ({ ...s, platformFeePercent: Number(e.target.value) }))
                    }
                  />

                  <Input
                    label="Max Active Copiers Per Trader"
                    type="number"
                    min="1"
                    max="10000"
                    required
                    value={String(settings.maxCopiersPerTrader)}
                    onChange={(e) =>
                      setSettings((s) => ({ ...s, maxCopiersPerTrader: Number(e.target.value) }))
                    }
                  />

                  <Input
                    label="Max Allowed Drawdown Threshold (%)"
                    type="number"
                    min="5"
                    max="80"
                    required
                    value={String(settings.maxAllowedDrawdownPercent)}
                    onChange={(e) =>
                      setSettings((s) => ({
                        ...s,
                        maxAllowedDrawdownPercent: Number(e.target.value),
                      }))
                    }
                  />

                  <Input
                    label="Min Closed Trades Required (Live Verification)"
                    type="number"
                    min="1"
                    max="100"
                    required
                    value={String(settings.minProbationTrades ?? 3)}
                    onChange={(e) =>
                      setSettings((s) => ({ ...s, minProbationTrades: Number(e.target.value) }))
                    }
                  />

                  <Input
                    label="Min Return Target (Live Verification %)"
                    type="number"
                    min="1"
                    max="500"
                    required
                    value={String(settings.minProbationGainPercent ?? 10)}
                    onChange={(e) =>
                      setSettings((s) => ({
                        ...s,
                        minProbationGainPercent: Number(e.target.value),
                      }))
                    }
                  />

                  <Input
                    label="Auto-Publish Review Window (Hours)"
                    type="number"
                    min="1"
                    max="168"
                    required
                    value={String(settings.autoApproveAfterHours ?? 24)}
                    onChange={(e) =>
                      setSettings((s) => ({
                        ...s,
                        autoApproveAfterHours: Number(e.target.value),
                      }))
                    }
                  />

                  <Input
                    label="Sync Agent Monthly Price ($)"
                    type="number"
                    min="1"
                    max="500"
                    step="0.5"
                    required
                    value={String(settings.syncAgentMonthlyPrice ?? 10)}
                    onChange={(e) =>
                      setSettings((s) => ({
                        ...s,
                        syncAgentMonthlyPrice: Number(e.target.value),
                      }))
                    }
                  />
                </div>

                <div className="pt-3 border-t border-alpha-border flex justify-end">
                  <Button type="submit" variant="primary" size="sm" isLoading={savingRules} className="w-full sm:w-auto">
                    Save Platform Rules
                  </Button>
                </div>
              </form>
            )}
          </Card>
        </div>
      </main>
    </div>
  );
}

