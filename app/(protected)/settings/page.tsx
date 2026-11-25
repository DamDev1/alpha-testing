'use client';

import React, { useState, Suspense } from 'react';
import Link from 'next/link';
import { useAuth } from '@/context/AuthContext';
import { useTrading } from '@/context/TradingContext';
import { Button, Input, Card } from '@/components/ui';
import ThemeToggle from '@/components/ui/ThemeToggle';
import DashboardSidebar from '@/components/dashboard/Sidebar';
import { selectPrimaryTraderStrategy } from '@/lib/strategyHelpers';
import {
  Settings,
  User,
  Bell,
  Save,
  CheckCircle2,
  Mail,
  DollarSign,
  AlertCircle,
  Moon,
} from 'lucide-react';

function stripPlaceholder(val: string | undefined, isAccount: boolean): string {
  const cleaned = String(val || '').trim();
  if (!cleaned) return '';
  const lower = cleaned.toLowerCase();
  if (isAccount && (lower === '0000000000' || lower === 'pending account')) return '';
  if (!isAccount && (lower === 'pending bank' || lower === 'default bank')) return '';
  return cleaned;
}

export default function SettingsPage() {
  const { user, updateUserProfile } = useAuth();
  const { strategies, refreshData } = useTrading();

  const myStrategy = selectPrimaryTraderStrategy(strategies, user);

  const initialBank =
    stripPlaceholder(user?.payoutBank, false) ||
    stripPlaceholder(myStrategy?.payoutBank, false);
  const initialAccount =
    stripPlaceholder(user?.payoutAccount, true) ||
    stripPlaceholder(myStrategy?.payoutAccount, true);

  const [nameDraft, setNameDraft] = useState<string | null>(null);
  const [email] = useState(user?.email || '');
  const [payoutBankDraft, setPayoutBankDraft] = useState<string | null>(null);
  const [payoutAccountDraft, setPayoutAccountDraft] = useState<string | null>(null);
  const [emailNotifications, setEmailNotifications] = useState(true);
  const [tradeExecutionToasts, setTradeExecutionToasts] = useState(true);
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  const name = nameDraft ?? (user?.name || '');
  const payoutBank = payoutBankDraft ?? initialBank;
  const payoutAccount = payoutAccountDraft ?? initialAccount;

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setFeedback(null);

    try {
      const res = await fetch('/api/user/settings', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name,
          ...(user?.role === 'TRADER' ? { payoutBank, payoutAccount } : {}),
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(data.error || 'Failed to save settings.');
      }

      updateUserProfile({
        name: data.user?.name || name.trim(),
        ...(user?.role === 'TRADER'
          ? {
              payoutBank: data.user?.payoutBank ?? payoutBank.trim(),
              payoutAccount: data.user?.payoutAccount ?? payoutAccount.trim(),
            }
          : {}),
      });
      if (user?.role === 'TRADER') {
        await refreshData();
      }

      setFeedback({ type: 'success', text: data.message || 'Settings updated successfully!' });
    } catch (err: unknown) {
      setFeedback({
        type: 'error',
        text: err instanceof Error ? err.message : 'Failed to update settings.',
      });
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="min-h-screen surface-base text-theme-primary font-sans flex flex-col lg:flex-row">
      {/* ── SIDEBAR NAVIGATION ── */}
      <Suspense fallback={<div className="w-64 bg-[var(--bg-surface)] hidden lg:block" />}>
        <DashboardSidebar
          currentTab="overview"
          setCurrentTab={() => {}}
        />
      </Suspense>

      {/* ── MAIN CONTENT ── */}
      <main className="flex-1 min-w-0 overflow-x-clip lg:ml-64 pt-14 lg:pt-0 min-h-screen flex flex-col">
        {/* Top Header */}
        <header className="border-b border-theme-subtle bg-[var(--bg-surface)]/80 backdrop-blur-md px-4 sm:px-8 py-3 flex flex-wrap items-center justify-between gap-2 sticky top-14 lg:top-0 z-20">
          <div className="flex min-w-0 items-center gap-2">
            <Link
              href="/dashboard"
              className="text-xs text-theme-muted hover:text-theme-primary transition-colors flex items-center gap-1 font-semibold shrink-0"
            >
              Dashboard
            </Link>
            <span className="text-theme-muted text-xs shrink-0">/</span>
            <span className="text-xs font-bold text-theme-primary truncate">Settings</span>
          </div>
        </header>

        <div className="flex-1 p-4 sm:p-6 lg:p-8 max-w-4xl w-full mx-auto space-y-6">
          {/* ── HERO BANNER ── */}
          <Card variant="default" padding="md" className="flex items-start sm:items-center gap-3.5">
            <div className="w-10 h-10 shrink-0 rounded-xl bg-profit/15 text-profit flex items-center justify-center font-black">
              <Settings className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <h1 className="text-xl sm:text-2xl font-black tracking-tight text-theme-primary">
                Account &amp; Preferences
              </h1>
              <p className="text-xs text-theme-muted mt-0.5">
                {user?.role === 'TRADER'
                  ? 'Manage your trader profile, payout bank account, and notification settings.'
                  : 'Manage your user profile, copier notifications, and security settings.'}
              </p>
            </div>
          </Card>

          {feedback && (
            <div
              className={`p-4 rounded-xl border text-xs font-bold flex items-center gap-2 ${
                feedback.type === 'success'
                  ? 'border-profit/30 bg-profit/10 text-profit'
                  : 'border-loss/30 bg-loss/10 text-loss'
              }`}
            >
              {feedback.type === 'success' ? (
                <CheckCircle2 className="w-4 h-4 shrink-0" />
              ) : (
                <AlertCircle className="w-4 h-4 shrink-0" />
              )}
              <span>{feedback.text}</span>
            </div>
          )}

          {/* ── FORM ── */}
          <Card variant="default" padding="lg">
            <form onSubmit={handleSave} className="space-y-6">
              <div className="space-y-4">
                <h2 className="text-sm font-bold text-theme-primary flex items-center gap-2">
                  <User className="w-4 h-4 text-profit" />
                  <span>Profile Information</span>
                </h2>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <Input
                    label="Full Name"
                    type="text"
                    value={name}
                    onChange={(e) => setNameDraft(e.target.value)}
                    leftIcon={<User className="w-4 h-4" />}
                  />

                  <Input
                    label="Email Address"
                    type="email"
                    value={email || user?.email || ''}
                    disabled
                    leftIcon={<Mail className="w-4 h-4" />}
                    helperText="Email cannot be changed once verified."
                  />
                </div>
              </div>

              {user?.role === 'TRADER' && (
                <div className="pt-4 border-t border-theme-subtle space-y-4">
                  <div>
                    <h2 className="text-sm font-bold text-theme-primary flex items-center gap-2">
                      <DollarSign className="w-4 h-4 text-profit" />
                      <span>Payout Bank Account</span>
                    </h2>
                    <p className="text-[11px] text-theme-muted mt-0.5">
                      Subscriber earnings released from escrow are transferred to this bank account when you request a withdrawal.
                    </p>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <Input
                      label="Bank Name"
                      type="text"
                      value={payoutBank}
                      onChange={(e) => setPayoutBankDraft(e.target.value)}
                      placeholder="e.g. Access Bank, Zenith Bank, Chase"
                    />

                    <Input
                      label="Account Number"
                      type="text"
                      value={payoutAccount}
                      onChange={(e) => setPayoutAccountDraft(e.target.value)}
                      placeholder="Enter payout account number"
                    />
                  </div>
                </div>
              )}

              {/* Appearance */}
              <div className="pt-4 border-t border-theme-subtle space-y-4">
                <h2 className="text-sm font-bold text-theme-primary flex items-center gap-2">
                  <Moon className="w-4 h-4 text-profit" />
                  <span>Appearance</span>
                </h2>

                <div className="flex flex-wrap items-center justify-between gap-3 p-3.5 surface-elevated rounded-xl border border-theme-subtle">
                  <div className="min-w-0">
                    <span className="text-xs font-bold text-theme-primary block">
                      Theme Mode
                    </span>
                    <span className="text-[11px] text-theme-muted">
                      Switch between Light Mode and Dark Mode across the dashboard
                    </span>
                  </div>
                  <ThemeToggle showLabel className="shrink-0" />
                </div>
              </div>

              {/* Notification Toggles */}
              <div className="pt-4 border-t border-theme-subtle space-y-4">
                <h2 className="text-sm font-bold text-theme-primary flex items-center gap-2">
                  <Bell className="w-4 h-4 text-cyan" />
                  <span>Notification Preferences</span>
                </h2>

                <div className="space-y-3">
                  <label className="flex items-center justify-between gap-3 p-3 surface-elevated rounded-xl border border-theme-subtle cursor-pointer hover:border-theme-medium transition-colors">
                    <div className="min-w-0">
                      <span className="text-xs font-bold text-theme-primary block">Real-time Trade Toasts</span>
                      <span className="text-[11px] text-theme-muted">Display floating toast when a trade is mirrored</span>
                    </div>
                    <input
                      type="checkbox"
                      checked={tradeExecutionToasts}
                      onChange={(e) => setTradeExecutionToasts(e.target.checked)}
                      className="shrink-0 accent-[var(--profit)] w-4 h-4 cursor-pointer"
                    />
                  </label>

                  <label className="flex items-center justify-between gap-3 p-3 surface-elevated rounded-xl border border-theme-subtle cursor-pointer hover:border-theme-medium transition-colors">
                    <div className="min-w-0">
                      <span className="text-xs font-bold text-theme-primary block">Email Subscription Alerts</span>
                      <span className="text-[11px] text-theme-muted">Receive email notification when your subscription renews</span>
                    </div>
                    <input
                      type="checkbox"
                      checked={emailNotifications}
                      onChange={(e) => setEmailNotifications(e.target.checked)}
                      className="shrink-0 accent-[var(--profit)] w-4 h-4 cursor-pointer"
                    />
                  </label>
                </div>
              </div>

              <div className="pt-4 border-t border-theme-subtle flex items-center justify-end">
                <Button
                  type="submit"
                  size="md"
                  isLoading={saving}
                  leftIcon={<Save className="w-4 h-4" />}
                  className="w-full sm:w-auto"
                >
                  Save Changes
                </Button>
              </div>
            </form>
          </Card>
        </div>
      </main>
    </div>
  );
}
