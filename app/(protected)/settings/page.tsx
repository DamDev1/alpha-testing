'use client';

import React, { useState } from 'react';
import { AnimatePresence, MotionConfig, motion } from 'framer-motion';
import {
  AlertCircle,
  Bell,
  Building2,
  CheckCircle2,
  LogOut,
  Mail,
  Save,
  ShieldCheck,
  User,
} from 'lucide-react';
import { useAuth } from '@/context/AuthContext';
import { useTrading } from '@/context/TradingContext';
import CopierTopNav from '@/components/copier/CopierTopNav';
import NotificationDrawer from '@/components/dashboard/NotificationDrawer';
import { selectPrimaryTraderStrategy } from '@/lib/strategyHelpers';

function stripPlaceholder(val: string | undefined, isAccount: boolean): string {
  const cleaned = String(val || '').trim();
  if (!cleaned) return '';
  const lower = cleaned.toLowerCase();
  if (isAccount && (lower === '0000000000' || lower === 'pending account')) return '';
  if (!isAccount && (lower === 'pending bank' || lower === 'default bank')) return '';
  return cleaned;
}

function TogglePill({
  checked,
  onChange,
  label,
}: {
  checked: boolean;
  onChange: (next: boolean) => void;
  label: string;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      onClick={() => onChange(!checked)}
      className={`relative inline-flex h-7 w-12 shrink-0 items-center rounded-full p-1 transition-colors cursor-pointer ${
        checked ? 'bg-[#0B5B37]' : 'bg-[#DDD7C8]'
      }`}
    >
      <motion.span
        layout
        transition={{ type: 'spring', stiffness: 500, damping: 32 }}
        className={`size-5 rounded-full bg-white shadow-xs ${
          checked ? 'ml-auto' : 'mr-auto'
        }`}
      />
    </button>
  );
}

export default function SettingsPage() {
  const { user, updateUserProfile, logout } = useAuth();
  const { strategies, refreshData } = useTrading();

  const myStrategy = selectPrimaryTraderStrategy(strategies, user);

  const initialBank =
    stripPlaceholder(user?.payoutBank, false) ||
    stripPlaceholder(myStrategy?.payoutBank, false);
  const initialAccount =
    stripPlaceholder(user?.payoutAccount, true) ||
    stripPlaceholder(myStrategy?.payoutAccount, true);

  const [nameDraft, setNameDraft] = useState<string | null>(null);
  const [payoutBankDraft, setPayoutBankDraft] = useState<string | null>(null);
  const [payoutAccountDraft, setPayoutAccountDraft] = useState<string | null>(null);
  const [emailNotifications, setEmailNotifications] = useState(true);
  const [tradeExecutionToasts, setTradeExecutionToasts] = useState(true);
  const [saving, setSaving] = useState(false);
  const [isNotificationOpen, setIsNotificationOpen] = useState(false);
  const [feedback, setFeedback] = useState<{
    type: 'success' | 'error';
    text: string;
  } | null>(null);

  const name = nameDraft ?? (user?.name || '');
  const payoutBank = payoutBankDraft ?? initialBank;
  const payoutAccount = payoutAccountDraft ?? initialAccount;
  const userInitial = (name || user?.email || 'U').trim().charAt(0).toUpperCase();

  const roleLabel =
    user?.role === 'ADMIN'
      ? 'Administrator'
      : user?.role === 'TRADER'
        ? 'Real Trader'
        : 'Copy Trader';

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

      setFeedback({
        type: 'success',
        text: data.message || 'Settings saved!',
      });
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
    <MotionConfig reducedMotion="user">
      <div className="min-h-screen bg-[#FAF7F0] text-[#111614] antialiased selection:bg-[#FACC15]/40 selection:text-[#111614]">
        <CopierTopNav onOpenNotifications={() => setIsNotificationOpen(true)} />

        <main className="mx-auto w-full max-w-3xl px-4 pb-28 pt-6 sm:px-6 sm:pt-8 md:pb-16 lg:px-8">
          {/* Header Row */}
          <div className="flex items-center justify-between gap-4">
            <div>
              <h1 className="text-3xl font-extrabold tracking-tight text-[#111614] sm:text-4xl">
                Account settings
              </h1>
              <p className="mt-1 text-sm text-[#5F6862]">
                {user?.role === 'TRADER'
                  ? 'Manage your profile, payout bank account, and alerts.'
                  : 'Manage your profile and notification preferences.'}
              </p>
            </div>

            <div className="hidden items-center gap-3 rounded-full border border-[#E7E1D3] bg-white py-1.5 pl-1.5 pr-4 shadow-xs sm:flex">
              <span className="flex size-9 items-center justify-center rounded-full bg-[#F7C948] text-xs font-extrabold text-[#111614]">
                {userInitial}
              </span>
              <div className="text-left">
                <span className="block max-w-[140px] truncate text-xs font-extrabold text-[#111614]">
                  {name || 'User'}
                </span>
                <span className="block text-[10.5px] font-bold text-[#0B5B37]">
                  {roleLabel}
                </span>
              </div>
            </div>
          </div>

          {/* Feedback Banner */}
          <AnimatePresence initial={false}>
            {feedback && (
              <motion.div
                initial={{ opacity: 0, y: -6 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -6 }}
                className={`mt-5 flex items-center gap-2.5 rounded-2xl border px-4 py-3.5 text-xs font-bold ${
                  feedback.type === 'success'
                    ? 'border-[#BFE3CE] bg-[#E5F4EC] text-[#0B5B37]'
                    : 'border-[#F5C6C2] bg-[#FDF1F1] text-[#C93B2B]'
                }`}
              >
                {feedback.type === 'success' ? (
                  <CheckCircle2 className="size-4 shrink-0" />
                ) : (
                  <AlertCircle className="size-4 shrink-0" />
                )}
                <span>{feedback.text}</span>
              </motion.div>
            )}
          </AnimatePresence>

          <form onSubmit={handleSave} className="mt-6 space-y-5">
            {/* Profile Information Card */}
            <section className="rounded-3xl border border-[#E7E1D3] bg-white p-5 shadow-xs sm:p-6">
              <div className="flex items-center gap-2.5 border-b border-[#EFEAE0] pb-4">
                <span className="flex size-9 items-center justify-center rounded-2xl bg-[#E5F4EC] text-[#0B5B37]">
                  <User className="size-4" />
                </span>
                <div>
                  <h2 className="text-base font-extrabold text-[#111614]">
                    Profile
                  </h2>
                  <p className="text-xs text-[#6B726D]">
                    Your personal details on AlphaSync
                  </p>
                </div>
              </div>

              <div className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <label
                    htmlFor="settings-full-name"
                    className="block text-xs font-bold text-[#111614]"
                  >
                    Full name
                  </label>
                  <input
                    id="settings-full-name"
                    type="text"
                    required
                    value={name}
                    onChange={(e) => setNameDraft(e.target.value)}
                    placeholder="Your name"
                    className="h-11 w-full rounded-2xl border border-[#DDD7C8] bg-[#FAF7F0] px-4 text-sm font-medium text-[#111614] focus:border-[#0B5B37] focus:bg-white focus:outline-none sm:text-xs"
                  />
                </div>

                <div className="space-y-1.5">
                  <label
                    htmlFor="settings-email"
                    className="flex items-center justify-between text-xs font-bold text-[#111614]"
                  >
                    <span>Email address</span>
                    <span className="inline-flex items-center gap-1 text-[10.5px] font-bold text-[#0B5B37]">
                      <ShieldCheck className="size-3" />
                      Verified
                    </span>
                  </label>
                  <div className="relative">
                    <Mail
                      aria-hidden="true"
                      className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-[#8A928C]"
                    />
                    <input
                      id="settings-email"
                      type="email"
                      value={user?.email || ''}
                      disabled
                      className="h-11 w-full cursor-not-allowed rounded-2xl border border-[#E7E1D3] bg-[#F4EFE4] pl-10 pr-4 text-sm text-[#6B726D] sm:text-xs"
                    />
                  </div>
                </div>
              </div>
            </section>

            {/* Real Trader Payout Bank Card */}
            {user?.role === 'TRADER' && (
              <section className="rounded-3xl border border-[#E7E1D3] bg-white p-5 shadow-xs sm:p-6">
                <div className="flex items-center gap-2.5 border-b border-[#EFEAE0] pb-4">
                  <span className="flex size-9 items-center justify-center rounded-2xl bg-[#FBF1CC] text-[#6F5C16]">
                    <Building2 className="size-4" />
                  </span>
                  <div>
                    <h2 className="text-base font-extrabold text-[#111614]">
                      Payout bank account
                    </h2>
                    <p className="text-xs text-[#6B726D]">
                      Where your subscriber earnings are sent when you withdraw
                    </p>
                  </div>
                </div>

                <div className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <div className="space-y-1.5">
                    <label
                      htmlFor="settings-bank"
                      className="block text-xs font-bold text-[#111614]"
                    >
                      Bank name
                    </label>
                    <input
                      id="settings-bank"
                      type="text"
                      value={payoutBank}
                      onChange={(e) => setPayoutBankDraft(e.target.value)}
                      placeholder="e.g. Access Bank, Zenith Bank, Chase"
                      className="h-11 w-full rounded-2xl border border-[#DDD7C8] bg-[#FAF7F0] px-4 text-sm font-medium text-[#111614] placeholder:text-[#8A928C] focus:border-[#0B5B37] focus:bg-white focus:outline-none sm:text-xs"
                    />
                  </div>

                  <div className="space-y-1.5">
                    <label
                      htmlFor="settings-account"
                      className="block text-xs font-bold text-[#111614]"
                    >
                      Account number
                    </label>
                    <input
                      id="settings-account"
                      type="text"
                      value={payoutAccount}
                      onChange={(e) => setPayoutAccountDraft(e.target.value)}
                      placeholder="Enter payout account number"
                      className="h-11 w-full rounded-2xl border border-[#DDD7C8] bg-[#FAF7F0] px-4 font-mono-nums text-sm font-medium text-[#111614] placeholder:text-[#8A928C] focus:border-[#0B5B37] focus:bg-white focus:outline-none sm:text-xs"
                    />
                  </div>
                </div>
              </section>
            )}

            {/* Notifications Card */}
            <section className="rounded-3xl border border-[#E7E1D3] bg-white p-5 shadow-xs sm:p-6">
              <div className="flex items-center gap-2.5 border-b border-[#EFEAE0] pb-4">
                <span className="flex size-9 items-center justify-center rounded-2xl bg-[#E5F4EC] text-[#0B5B37]">
                  <Bell className="size-4" />
                </span>
                <div>
                  <h2 className="text-base font-extrabold text-[#111614]">
                    Notifications
                  </h2>
                  <p className="text-xs text-[#6B726D]">
                    Choose what alerts you want to see
                  </p>
                </div>
              </div>

              <div className="mt-4 divide-y divide-[#F1ECE1]">
                <div className="flex items-center justify-between gap-4 py-3.5 first:pt-1">
                  <div className="min-w-0">
                    <p className="text-sm font-bold text-[#111614]">
                      Live trade popups
                    </p>
                    <p className="mt-0.5 text-xs text-[#6B726D]">
                      Show a quick alert whenever your agent opens or closes a trade
                    </p>
                  </div>
                  <TogglePill
                    checked={tradeExecutionToasts}
                    onChange={setTradeExecutionToasts}
                    label="Toggle live trade popups"
                  />
                </div>

                <div className="flex items-center justify-between gap-4 py-3.5 last:pb-1">
                  <div className="min-w-0">
                    <p className="text-sm font-bold text-[#111614]">
                      Email reminders
                    </p>
                    <p className="mt-0.5 text-xs text-[#6B726D]">
                      Get notified before an agent or subscription renews
                    </p>
                  </div>
                  <TogglePill
                    checked={emailNotifications}
                    onChange={setEmailNotifications}
                    label="Toggle email reminders"
                  />
                </div>
              </div>
            </section>

            {/* Action Bar */}
            <div className="flex flex-col-reverse items-stretch justify-between gap-3 pt-1 sm:flex-row sm:items-center">
              <button
                type="button"
                onClick={logout}
                className="inline-flex h-11 items-center justify-center gap-2 rounded-full border border-[#F5C6C2] bg-[#FDF1F1] px-5 text-xs font-extrabold text-[#C93B2B] transition-colors hover:bg-[#FBE2E2] cursor-pointer"
              >
                <LogOut className="size-4" />
                <span>Log out</span>
              </button>

              <motion.button
                type="submit"
                whileTap={{ scale: 0.98 }}
                disabled={saving}
                className="inline-flex h-12 items-center justify-center gap-2 rounded-full bg-[#0B5B37] px-7 text-sm font-extrabold text-white shadow-xs transition-colors hover:bg-[#09472B] disabled:opacity-60 cursor-pointer"
              >
                <Save className="size-4" />
                <span>{saving ? 'Saving...' : 'Save changes'}</span>
              </motion.button>
            </div>
          </form>
        </main>

        <NotificationDrawer
          isOpen={isNotificationOpen}
          onClose={() => setIsNotificationOpen(false)}
        />
      </div>
    </MotionConfig>
  );
}
