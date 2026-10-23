'use client';

import React, { useState, useEffect, useCallback, Suspense } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useAuth } from '@/context/AuthContext';
import DashboardSidebar, { DashboardTab } from '@/components/dashboard/Sidebar';
import {
  Server,
  Wallet,
  TrendingUp,
  Plus,
  Zap,
  ArrowRight,
  ShieldCheck,
  CheckCircle2,
  AlertCircle,
  RefreshCw,
  Lock,
  Layers,
  Sparkles,
  ChevronRight,
  User,
  Activity,
  X,
} from 'lucide-react';

interface CopierAccountItem {
  id: string;
  accountName: string;
  server: string;
  login: string;
  balance: number;
  equity: number;
  marginFree: number;
  currency: string;
  leverage: number;
  connectedTraderName: string | null;
  connectedStrategyTitle: string | null;
  status: string;
  openPositionsCount: number;
  alphaSyncPositionsCount: number;
}

export default function MyMT5AccountsPage() {
  const router = useRouter();
  const { user } = useAuth();

  const [accounts, setAccounts] = useState<CopierAccountItem[]>([]);
  const [maxAllowed, setMaxAllowed] = useState(3);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  // Add new account modal state
  const [showAddModal, setShowAddModal] = useState(false);
  const [newServer, setNewServer] = useState('');
  const [newLogin, setNewLogin] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [newName, setNewName] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState('');
  const [formSuccess, setFormSuccess] = useState('');

  // Upgrade modal state
  const [showUpgradeModal, setShowUpgradeModal] = useState(false);

  const fetchAccounts = useCallback(async (isManual = false) => {
    if (isManual) setRefreshing(true);
    try {
      const res = await fetch(`/api/copier/accounts${isManual ? '?refresh=true' : ''}`);
      if (res.ok) {
        const data = await res.json();
        setAccounts(data.accounts || []);
        if (data.maxAllowed) setMaxAllowed(data.maxAllowed);
      }
    } catch (e) {
      console.error('Failed to load accounts', e);
    } finally {
      setLoading(false);
      if (isManual) setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    fetchAccounts();
    const interval = setInterval(() => {
      fetchAccounts();
    }, 5000);
    return () => clearInterval(interval);
  }, [fetchAccounts]);

  const handleCreateAccount = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError('');
    setFormSuccess('');

    if (!newServer.trim() || !newLogin.trim() || !newPassword.trim()) {
      setFormError('Please fill in server, login, and trading password.');
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch('/api/copier/accounts', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          mt5Server: newServer.trim(),
          mt5Login: newLogin.trim(),
          mt5MasterPassword: newPassword.trim(),
          accountName: newName.trim() || undefined,
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        if (data.upgradeRequired) {
          setShowAddModal(false);
          setShowUpgradeModal(true);
        }
        setFormError(data.error || 'Failed to connect MT5 account.');
        setSubmitting(false);
        return;
      }

      setFormSuccess(data.message || 'Account connected successfully!');
      setTimeout(() => {
        setShowAddModal(false);
        setNewServer('');
        setNewLogin('');
        setNewPassword('');
        setNewName('');
        setFormSuccess('');
        fetchAccounts(true);
      }, 1000);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Network error.';
      setFormError(msg);
    } finally {
      setSubmitting(false);
    }
  };

  const accountCount = accounts.length;
  const canAddMore = accountCount < maxAllowed;

  return (
    <div className="min-h-screen surface-base text-theme-primary font-sans flex flex-col lg:flex-row">
      {/* ── SIDEBAR ── */}
      <Suspense fallback={<div className="w-64 bg-[var(--bg-surface)] hidden lg:block" />}>
        <DashboardSidebar
          currentTab="copier-mt5"
          setCurrentTab={(tab) => {
            if (tab === 'copier-mt5') return;
            router.push('/dashboard');
          }}
        />
      </Suspense>

      {/* ── MAIN CONTENT ── */}
      <main className="flex-1 lg:ml-64 pt-14 lg:pt-0 min-h-screen flex flex-col">
        {/* Top Header */}
        <header className="border-b border-theme-subtle bg-[var(--bg-surface)]/80 backdrop-blur-md px-4 sm:px-8 py-3.5 flex items-center justify-between sticky top-14 lg:top-0 z-20">
          <div className="flex items-center gap-2.5">
            <Link
              href="/dashboard"
              className="text-xs text-theme-muted hover:text-theme-primary transition-colors flex items-center gap-1 font-semibold"
            >
              Dashboard
            </Link>
            <span className="text-theme-muted text-xs">/</span>
            <span className="text-xs font-bold text-theme-primary">My MT5 Accounts</span>
          </div>

          <div className="flex items-center gap-2.5">
            <button
              onClick={() => fetchAccounts(true)}
              disabled={refreshing}
              className="px-3 py-1.5 rounded-xl surface-elevated text-xs font-bold text-theme-primary hover:text-profit border border-theme-subtle flex items-center gap-1.5 transition-colors cursor-pointer"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${refreshing ? 'animate-spin text-profit' : ''}`} />
              <span className="hidden sm:inline">{refreshing ? 'Syncing...' : 'Refresh'}</span>
            </button>
          </div>
        </header>

        <div className="flex-1 p-4 sm:p-6 lg:p-8 max-w-6xl w-full mx-auto space-y-6">
          {/* ── HERO BANNER & CAPACITY ── */}
          <div className="surface-card rounded-2xl p-6 border border-theme-subtle flex flex-col md:flex-row md:items-center justify-between gap-6">
            <div>
              <div className="flex items-center gap-2.5">
                <div className="w-10 h-10 rounded-xl bg-profit/15 text-profit flex items-center justify-center font-black">
                  <Server className="w-5 h-5" />
                </div>
                <div>
                  <h1 className="text-2xl font-black tracking-tight text-theme-primary">
                    My MT5 Copier Accounts
                  </h1>
                  <p className="text-xs text-theme-muted mt-0.5">
                    Manage your connected trading accounts and view mirrored execution details.
                  </p>
                </div>
              </div>
            </div>

            {/* Account Slots & Upgrade CTA */}
            <div className="flex flex-col sm:flex-row items-start sm:items-center gap-4 border-t md:border-t-0 md:border-l border-theme-subtle pt-4 md:pt-0 md:pl-6">
              <div>
                <div className="flex items-center gap-2">
                  <span className="text-xs uppercase font-extrabold text-theme-muted">Account Slots</span>
                  <span className="px-2 py-0.5 rounded-full text-[10px] font-bold font-mono-nums bg-profit/15 text-profit border border-profit/30">
                    {accountCount} / {maxAllowed} Used
                  </span>
                </div>
                {/* Progress bar */}
                <div className="w-36 h-2 rounded-full bg-[var(--bg-elevated)] mt-1.5 overflow-hidden">
                  <div
                    className="h-full rounded-full bg-gradient-to-r from-profit to-cyan transition-all"
                    style={{ width: `${Math.min(100, (accountCount / maxAllowed) * 100)}%` }}
                  />
                </div>
              </div>

              <button
                onClick={() => setShowUpgradeModal(true)}
                className="px-3.5 py-2 rounded-xl surface-elevated text-xs font-bold text-cyan hover:bg-cyan/10 border border-cyan/30 transition-all flex items-center gap-1.5 cursor-pointer shrink-0"
              >
                <Sparkles className="w-3.5 h-3.5" />
                <span>Upgrade Limit</span>
              </button>
            </div>
          </div>

          {/* ── ACCOUNTS GRID ── */}
          {loading ? (
            <div className="surface-card rounded-2xl p-16 border border-theme-subtle text-center text-xs text-theme-muted flex items-center justify-center gap-3">
              <RefreshCw className="w-5 h-5 animate-spin text-profit" />
              <span>Loading your connected MT5 accounts...</span>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
              {/* Existing Account Cards */}
              {accounts.map((acc) => (
                <Link
                  key={acc.id}
                  href={`/my-mt5-accounts/${acc.id}`}
                  className="surface-card rounded-2xl p-5 border border-theme-subtle hover:border-[var(--profit)]/50 hover:shadow-lg transition-all flex flex-col justify-between group cursor-pointer block relative overflow-hidden"
                >
                  {/* Top Header */}
                  <div>
                    <div className="flex items-center justify-between gap-3 mb-3">
                      <div className="flex items-center gap-2">
                        <span className="w-2 h-2 rounded-full bg-profit animate-pulse" />
                        <span className="text-[11px] uppercase font-extrabold tracking-wider text-profit">
                          Online • Synced
                        </span>
                      </div>
                      <span className="text-[10px] font-mono-nums px-2 py-0.5 rounded-full surface-elevated text-theme-muted font-bold">
                        1:{acc.leverage || 500}
                      </span>
                    </div>

                    <h2 className="text-lg font-black text-theme-primary font-mono-nums group-hover:text-profit transition-colors">
                      #{acc.login}
                    </h2>
                    <p className="text-xs text-theme-muted font-mono-nums">
                      {acc.server}
                    </p>

                    {/* Connected Master Trader Badge */}
                    <div className="mt-3.5 p-2.5 rounded-xl bg-[var(--bg-elevated)] border border-theme-subtle flex items-center gap-2 text-xs">
                      <Zap className="w-3.5 h-3.5 text-profit shrink-0" />
                      <div className="truncate">
                        <span className="text-[10px] text-theme-muted block font-semibold uppercase">Connected Master</span>
                        <span className="font-bold text-theme-primary truncate block">
                          {acc.connectedTraderName || 'No Strategy Assigned'}
                        </span>
                      </div>
                    </div>

                    {/* Financial Metrics */}
                    <div className="grid grid-cols-2 gap-2 mt-4 pt-4 border-t border-theme-subtle">
                      <div>
                        <span className="text-[10px] uppercase font-bold text-theme-muted block">Balance</span>
                        <span className="text-base font-black font-mono-nums text-theme-primary">
                          ${acc.balance?.toFixed(2) || '0.00'}
                        </span>
                      </div>
                      <div>
                        <span className="text-[10px] uppercase font-bold text-theme-muted block">Live Equity</span>
                        <span
                          className={`text-base font-black font-mono-nums ${
                            (acc.equity || 0) >= (acc.balance || 0) ? 'text-profit' : 'text-loss'
                          }`}
                        >
                          ${acc.equity?.toFixed(2) || '0.00'}
                        </span>
                      </div>
                    </div>
                  </div>

                  {/* Card Bottom Link */}
                  <div className="mt-4 pt-3 border-t border-theme-subtle flex items-center justify-between text-xs font-bold text-profit">
                    <span>
                      {acc.openPositionsCount} Open Trade{acc.openPositionsCount !== 1 ? 's' : ''}
                    </span>
                    <span className="flex items-center gap-1 group-hover:translate-x-1 transition-transform">
                      View Account Details <ChevronRight className="w-3.5 h-3.5" />
                    </span>
                  </div>
                </Link>
              ))}

              {/* Add Account Card (Slot Available) */}
              {canAddMore && (
                <button
                  type="button"
                  onClick={() => setShowAddModal(true)}
                  className="surface-card rounded-2xl p-6 border-2 border-dashed border-theme-subtle hover:border-profit/50 text-center flex flex-col items-center justify-center gap-3 transition-all cursor-pointer min-h-[260px] group"
                >
                  <div className="w-12 h-12 rounded-2xl bg-profit/10 text-profit flex items-center justify-center group-hover:scale-110 transition-transform">
                    <Plus className="w-6 h-6" />
                  </div>
                  <div>
                    <h2 className="text-sm font-bold text-theme-primary">
                      Connect Another MT5 Account
                    </h2>
                    <p className="text-xs text-theme-muted mt-1 max-w-[200px] mx-auto">
                      Slot {accountCount + 1} of {maxAllowed} available. Link another account to copy a different trader.
                    </p>
                  </div>
                  <span className="text-xs font-extrabold text-profit mt-1">
                    + Connect Account
                  </span>
                </button>
              )}

              {/* Upgrade Slot Locked Card (If at max limit) */}
              {!canAddMore && (
                <div className="surface-card rounded-2xl p-6 border border-theme-subtle bg-[var(--bg-surface)]/60 text-center flex flex-col items-center justify-center gap-3 min-h-[260px]">
                  <div className="w-12 h-12 rounded-2xl bg-warning/10 text-warning flex items-center justify-center">
                    <Lock className="w-6 h-6" />
                  </div>
                  <div>
                    <h2 className="text-sm font-bold text-theme-primary">
                      Account Limit Reached (3/3)
                    </h2>
                    <p className="text-xs text-theme-muted mt-1 max-w-[220px] mx-auto">
                      You are using all 3 standard copier accounts. Upgrade to Pro to connect up to 10 accounts.
                    </p>
                  </div>
                  <button
                    onClick={() => setShowUpgradeModal(true)}
                    className="px-4 py-2 rounded-xl btn-cta text-xs font-bold cursor-pointer shadow-md inline-flex items-center gap-1.5"
                  >
                    <Sparkles className="w-3.5 h-3.5" />
                    Upgrade Account Limit ($15/mo)
                  </button>
                </div>
              )}
            </div>
          )}
        </div>
      </main>

      {/* ── MODAL: CONNECT NEW ACCOUNT ── */}
      {showAddModal && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4 animate-fade-in">
          <div className="surface-card w-full max-w-lg rounded-2xl p-6 border border-theme-subtle space-y-5 shadow-2xl">
            <div className="flex items-center justify-between pb-3 border-b border-theme-subtle">
              <div className="flex items-center gap-2">
                <Server className="w-5 h-5 text-profit" />
                <h3 className="text-base font-bold text-theme-primary">
                  Connect New MT5 Account ({accountCount + 1}/{maxAllowed})
                </h3>
              </div>
              <button
                onClick={() => setShowAddModal(false)}
                className="p-1 rounded-lg text-theme-muted hover:text-theme-primary cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {formError && (
              <div className="p-3.5 rounded-xl badge-loss text-xs font-semibold flex items-center gap-2">
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span>{formError}</span>
              </div>
            )}

            {formSuccess && (
              <div className="p-3.5 rounded-xl badge-profit text-xs font-semibold flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 shrink-0" />
                <span>{formSuccess}</span>
              </div>
            )}

            <form onSubmit={handleCreateAccount} className="space-y-4">
              <div>
                <label className="block text-[11px] uppercase tracking-wider font-semibold text-theme-muted mb-1.5">
                  Account Nickname (Optional)
                </label>
                <input
                  type="text"
                  value={newName}
                  onChange={(e) => setNewName(e.target.value)}
                  placeholder="e.g. Scalping Account 2"
                  className="w-full px-4 py-2.5 rounded-xl border border-theme-subtle bg-[var(--bg-elevated)] text-sm text-theme-primary focus:outline-none focus:border-profit"
                />
              </div>

              <div>
                <label className="block text-[11px] uppercase tracking-wider font-semibold text-theme-muted mb-1.5">
                  MT5 Broker Server
                </label>
                <input
                  type="text"
                  required
                  value={newServer}
                  onChange={(e) => setNewServer(e.target.value)}
                  placeholder="e.g. JustMarkets-Demo3 or Exness-Real14"
                  className="w-full px-4 py-2.5 rounded-xl border border-theme-subtle bg-[var(--bg-elevated)] text-sm font-mono-nums text-theme-primary focus:outline-none focus:border-profit"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div>
                  <label className="block text-[11px] uppercase tracking-wider font-semibold text-theme-muted mb-1.5">
                    Account Login ID
                  </label>
                  <input
                    type="text"
                    required
                    value={newLogin}
                    onChange={(e) => setNewLogin(e.target.value)}
                    placeholder="e.g. 1200488066"
                    className="w-full px-4 py-2.5 rounded-xl border border-theme-subtle bg-[var(--bg-elevated)] text-sm font-mono-nums text-theme-primary focus:outline-none focus:border-profit"
                  />
                </div>

                <div>
                  <label className="block text-[11px] uppercase tracking-wider font-semibold text-theme-muted mb-1.5">
                    Trading Password
                  </label>
                  <input
                    type="password"
                    required
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    placeholder="••••••••••••"
                    className="w-full px-4 py-2.5 rounded-xl border border-theme-subtle bg-[var(--bg-elevated)] text-sm text-theme-primary focus:outline-none focus:border-profit"
                  />
                </div>
              </div>

              <div className="p-3 rounded-xl surface-elevated text-xs text-theme-muted flex items-start gap-2">
                <Lock className="w-4 h-4 text-profit shrink-0 mt-0.5" />
                <span>Credentials are authenticated live on the broker and encrypted with 256-bit AES-GCM.</span>
              </div>

              <div className="flex items-center justify-end gap-2.5 pt-2">
                <button
                  type="button"
                  onClick={() => setShowAddModal(false)}
                  className="px-4 py-2 rounded-xl surface-elevated text-xs font-bold text-theme-muted hover:text-theme-primary cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="px-5 py-2.5 rounded-xl btn-cta text-xs font-bold flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                >
                  {submitting ? (
                    <>
                      <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                      Authenticating on Broker...
                    </>
                  ) : (
                    <>
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      Verify & Add Account
                    </>
                  )}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ── MODAL: UPGRADE LIMITS ── */}
      {showUpgradeModal && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4 animate-fade-in">
          <div className="surface-card w-full max-w-md rounded-2xl p-6 border border-theme-subtle space-y-5 text-center shadow-2xl">
            <div className="w-12 h-12 rounded-2xl bg-cyan-500/15 text-cyan-400 border border-cyan-500/30 flex items-center justify-center mx-auto">
              <Sparkles className="w-6 h-6" />
            </div>

            <div>
              <h3 className="text-xl font-black text-theme-primary">
                Upgrade to Pro Multi-Copier
              </h3>
              <p className="text-xs text-theme-muted mt-1.5 max-w-xs mx-auto">
                Connect and manage up to 10 MT5 accounts simultaneously across different brokers and strategies.
              </p>
            </div>

            <div className="p-4 rounded-xl surface-elevated border border-cyan-500/20 text-left space-y-2.5">
              <div className="flex items-center gap-2 text-xs text-theme-primary font-bold">
                <CheckCircle2 className="w-4 h-4 text-profit shrink-0" />
                <span>Up to 10 Simultaneous MT5 Accounts</span>
              </div>
              <div className="flex items-center gap-2 text-xs text-theme-primary font-bold">
                <CheckCircle2 className="w-4 h-4 text-profit shrink-0" />
                <span>Independent Risk Controls & Multipliers per Account</span>
              </div>
              <div className="flex items-center gap-2 text-xs text-theme-primary font-bold">
                <CheckCircle2 className="w-4 h-4 text-profit shrink-0" />
                <span>Ultra-Low Latency Cloud Execution (5–15ms)</span>
              </div>
            </div>

            <div className="py-2">
              <div className="flex items-baseline justify-center gap-1">
                <span className="text-3xl font-black text-theme-primary font-mono-nums">$15</span>
                <span className="text-xs text-theme-muted font-bold">/ month</span>
              </div>
              <span className="text-[10px] text-theme-muted block mt-0.5">Billed securely via Flutterwave. Cancel anytime.</span>
            </div>

            <div className="flex items-center justify-center gap-2.5">
              <button
                type="button"
                onClick={() => setShowUpgradeModal(false)}
                className="px-4 py-2.5 rounded-xl surface-elevated text-xs font-bold text-theme-muted hover:text-theme-primary cursor-pointer"
              >
                Maybe Later
              </button>
              <button
                type="button"
                onClick={() => {
                  alert('Redirecting to Flutterwave checkout for Pro Multi-Copier plan...');
                  setShowUpgradeModal(false);
                }}
                className="px-5 py-2.5 rounded-xl btn-cta text-xs font-bold shadow-md cursor-pointer flex items-center gap-1.5"
              >
                <Sparkles className="w-3.5 h-3.5" />
                Upgrade to Pro Plan ($15/mo)
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
