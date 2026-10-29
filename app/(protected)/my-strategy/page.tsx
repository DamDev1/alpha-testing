'use client';

import React, { useState, Suspense } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useTrading } from '@/context/TradingContext';
import { useAuth } from '@/context/AuthContext';
import DashboardSidebar from '@/components/dashboard/Sidebar';
import {
  Settings,
  Server,
  Zap,
  TrendingUp,
  ShieldCheck,
  CheckCircle2,
  AlertCircle,
  Lock,
  DollarSign,
  Users,
  Save,
  ArrowRight,
  ExternalLink,
} from 'lucide-react';

export default function MyStrategyPage() {
  const router = useRouter();
  const { user } = useAuth();
  const { strategies, registerStrategy } = useTrading();

  React.useEffect(() => {
    if (user && user.role !== 'TRADER') {
      router.replace('/dashboard');
    }
  }, [user, router]);

  // Find user's strategy (do not fallback to another trader's strategy)
  const myStrategy = strategies.find(
    (s) => (s as any).userId === user?.id || s.traderName.toLowerCase() === (user?.name || '').toLowerCase()
  );

  const [strategyTitle, setStrategyTitle] = useState(myStrategy?.strategyTitle || '');
  const [description, setDescription] = useState(myStrategy?.description || '');
  const [monthlyPrice, setMonthlyPrice] = useState<number | ''>(myStrategy?.monthlyPrice || 49);
  const [mt5Server, setMt5Server] = useState(myStrategy?.mt5Server || '');
  const [mt5Login, setMt5Login] = useState(myStrategy?.mt5Login || '');
  const [password, setPassword] = useState('');
  const [payoutBank, setPayoutBank] = useState(myStrategy?.payoutBank || '');
  const [payoutAccount, setPayoutAccount] = useState(myStrategy?.payoutAccount || '');

  React.useEffect(() => {
    if (myStrategy) {
      if (myStrategy.strategyTitle) setStrategyTitle(myStrategy.strategyTitle);
      if (myStrategy.description) setDescription(myStrategy.description);
      if (myStrategy.monthlyPrice) setMonthlyPrice(myStrategy.monthlyPrice);
      if (myStrategy.mt5Server) setMt5Server(myStrategy.mt5Server);
      if (myStrategy.mt5Login) setMt5Login(myStrategy.mt5Login);
      if (myStrategy.payoutBank) setPayoutBank(myStrategy.payoutBank);
      if (myStrategy.payoutAccount) setPayoutAccount(myStrategy.payoutAccount);
    }
  }, [myStrategy]);

  const [saving, setSaving] = useState(false);
  const [statusMsg, setStatusMsg] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setStatusMsg(null);
    try {
      await registerStrategy({
        traderName: user?.name || 'Master Trader',
        strategyTitle,
        description,
        mt5Server,
        mt5Login,
        mt5InvestorPassword: password || undefined,
        monthlyPrice: Number(monthlyPrice),
        payoutBank,
        payoutAccount,
      });
      setStatusMsg({ type: 'success', text: 'Strategy and MT5 broadcast settings saved successfully!' });
    } catch (err: any) {
      setStatusMsg({ type: 'error', text: err?.message || 'Failed to update strategy credentials' });
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="min-h-screen surface-base text-theme-primary font-sans flex flex-col lg:flex-row">
      {/* ── SIDEBAR NAVIGATION ── */}
      <Suspense fallback={<div className="w-64 bg-[var(--bg-surface)] hidden lg:block" />}>
        <DashboardSidebar
          currentTab="setup"
          setCurrentTab={() => {}}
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
            <span className="text-xs font-bold text-theme-primary">My Strategy & MT5</span>
          </div>

          <div className="flex items-center gap-2.5">
            <Link
              href="/my-subscribers"
              className="px-3.5 py-1.5 rounded-xl surface-elevated text-xs font-bold text-theme-primary hover:text-profit border border-theme-subtle flex items-center gap-1.5 transition-colors"
            >
              <Users className="w-3.5 h-3.5 text-profit" />
              <span>View Subscribers</span>
            </Link>
          </div>
        </header>

        <div className="flex-1 p-4 sm:p-6 lg:p-8 max-w-4xl w-full mx-auto space-y-6">
          {/* ── HERO BANNER ── */}
          <div className="surface-card rounded-2xl p-6 border border-theme-subtle flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-center gap-3.5">
              <div className="w-10 h-10 rounded-xl bg-profit/15 text-profit flex items-center justify-center font-black">
                <Settings className="w-5 h-5" />
              </div>
              <div>
                <h1 className="text-2xl font-black tracking-tight text-theme-primary">
                  Master Strategy Broadcast
                </h1>
                <p className="text-xs text-theme-muted mt-0.5">
                  Configure your MT5 account to broadcast live orders to paying subscribers worldwide.
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2">
              <span className="badge-profit px-2.5 py-1 rounded-full text-xs font-bold flex items-center gap-1.5">
                <ShieldCheck className="w-3.5 h-3.5" />
                Verified Provider
              </span>
            </div>
          </div>

          {statusMsg && (
            <div
              className={`p-4 rounded-xl border text-xs font-bold flex items-center gap-2.5 ${
                statusMsg.type === 'success'
                  ? 'bg-profit/10 border-profit/30 text-profit'
                  : 'bg-loss/10 border-loss/30 text-loss'
              }`}
            >
              {statusMsg.type === 'success' ? <CheckCircle2 className="w-4 h-4" /> : <AlertCircle className="w-4 h-4" />}
              <span>{statusMsg.text}</span>
            </div>
          )}

          {/* ── FORM ── */}
          <form onSubmit={handleSave} className="surface-card rounded-2xl p-6 border border-theme-subtle space-y-6">
            <div className="space-y-4">
              <h2 className="text-sm font-bold text-theme-primary flex items-center gap-2">
                <Zap className="w-4 h-4 text-profit" />
                <span>Strategy Information</span>
              </h2>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <label className="text-xs font-bold text-theme-muted">Strategy Display Title</label>
                  <input
                    type="text"
                    value={strategyTitle}
                    onChange={(e) => setStrategyTitle(e.target.value)}
                    required
                    className="w-full px-3.5 py-2.5 rounded-xl border border-theme-subtle bg-[var(--bg-elevated)] text-xs text-theme-primary focus:outline-none focus:border-[var(--profit)]"
                  />
                </div>

                <div className="space-y-1.5">
                  <label className="text-xs font-bold text-theme-muted">Monthly Copier Fee ($ USD)</label>
                  <input
                    type="number"
                    min="0"
                    step="5"
                    value={monthlyPrice}
                    onChange={(e) => setMonthlyPrice(parseFloat(e.target.value) || 0)}
                    required
                    className="w-full px-3.5 py-2.5 rounded-xl border border-theme-subtle bg-[var(--bg-elevated)] text-xs font-mono-nums text-theme-primary focus:outline-none focus:border-[var(--profit)]"
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-bold text-theme-muted">Public Description</label>
                <textarea
                  rows={3}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-theme-subtle bg-[var(--bg-elevated)] text-xs text-theme-primary focus:outline-none focus:border-[var(--profit)] resize-none"
                />
              </div>
            </div>

            {/* MT5 Broadcast Terminal Details */}
            <div className="pt-4 border-t border-theme-subtle space-y-4">
              <h2 className="text-sm font-bold text-theme-primary flex items-center gap-2">
                <Server className="w-4 h-4 text-cyan" />
                <span>Master MT5 Account Broadcast</span>
              </h2>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div className="space-y-1.5">
                  <label className="text-xs font-bold text-theme-muted">Broker Server Name</label>
                  <input
                    type="text"
                    value={mt5Server}
                    onChange={(e) => setMt5Server(e.target.value)}
                    required
                    placeholder="e.g. JustMarkets-Demo3"
                    className="w-full px-3.5 py-2.5 rounded-xl border border-theme-subtle bg-[var(--bg-elevated)] text-xs text-theme-primary focus:outline-none focus:border-[var(--profit)]"
                  />
                </div>

                <div className="space-y-1.5">
                  <label className="text-xs font-bold text-theme-muted">MT5 Account Number</label>
                  <input
                    type="text"
                    value={mt5Login}
                    onChange={(e) => setMt5Login(e.target.value)}
                    required
                    placeholder="e.g. 1200488067"
                    className="w-full px-3.5 py-2.5 rounded-xl border border-theme-subtle bg-[var(--bg-elevated)] text-xs font-mono-nums text-theme-primary focus:outline-none focus:border-[var(--profit)]"
                  />
                </div>

                <div className="space-y-1.5">
                  <label className="text-xs font-bold text-theme-muted">Investor/Master Password</label>
                  <input
                    type="password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Leave blank to keep current"
                    className="w-full px-3.5 py-2.5 rounded-xl border border-theme-subtle bg-[var(--bg-elevated)] text-xs text-theme-primary focus:outline-none focus:border-[var(--profit)]"
                  />
                </div>
              </div>
            </div>

            {/* Payout Settings */}
            <div className="pt-4 border-t border-theme-subtle space-y-4">
              <h2 className="text-sm font-bold text-theme-primary flex items-center gap-2">
                <DollarSign className="w-4 h-4 text-profit" />
                <span>Subscription Revenue Payout Bank</span>
              </h2>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <label className="text-xs font-bold text-theme-muted">Bank Name</label>
                  <input
                    type="text"
                    value={payoutBank}
                    onChange={(e) => setPayoutBank(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-theme-subtle bg-[var(--bg-elevated)] text-xs text-theme-primary focus:outline-none focus:border-[var(--profit)]"
                  />
                </div>

                <div className="space-y-1.5">
                  <label className="text-xs font-bold text-theme-muted">Account Number</label>
                  <input
                    type="text"
                    value={payoutAccount}
                    onChange={(e) => setPayoutAccount(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-theme-subtle bg-[var(--bg-elevated)] text-xs font-mono-nums text-theme-primary focus:outline-none focus:border-[var(--profit)]"
                  />
                </div>
              </div>
            </div>

            {/* Actions */}
            <div className="pt-4 border-t border-theme-subtle flex items-center justify-end gap-3">
              <button
                type="submit"
                disabled={saving}
                className="btn-cta px-6 py-2.5 rounded-xl text-xs font-bold flex items-center gap-2 shadow-md cursor-pointer"
              >
                <Save className="w-4 h-4" />
                <span>{saving ? 'Updating Broadcast...' : 'Save Strategy Settings'}</span>
              </button>
            </div>
          </form>
        </div>
      </main>
    </div>
  );
}
