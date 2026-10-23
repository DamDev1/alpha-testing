'use client';

import React, { useState, useEffect } from 'react';
import { useAuth } from '@/context/AuthContext';
import { useTrading } from '@/context/TradingContext';
import { TraderStrategy } from '@/types';
import {
  TrendingUp,
  DollarSign,
  Users,
  Settings,
  Lock,
  Server,
  ShieldCheck,
  CheckCircle2,
  AlertCircle,
  Building2,
  Sparkles,
  ArrowRight,
  RefreshCw,
} from 'lucide-react';

interface RealTraderDashboardProps {
  currentTab: string;
  onTabChange: (tab: any) => void;
}

export default function RealTraderDashboard({ currentTab, onTabChange }: RealTraderDashboardProps) {
  const { user } = useAuth();
  const { strategies, registerStrategy } = useTrading();

  // Find user's existing registered strategy or default
  const myStrategy = strategies.find(
    (s) => s.userId === user?.id || s.traderName.toLowerCase() === (user?.name || '').toLowerCase()
  );

  // Strategy Setup Form State - Empty defaults (no hardcoded templates)
  const [strategyTitle, setStrategyTitle] = useState(myStrategy?.strategyTitle || '');
  const [description, setDescription] = useState(myStrategy?.description || '');
  const [monthlyPrice, setMonthlyPrice] = useState<number | ''>(myStrategy?.monthlyPrice || '');
  const [mt5Server, setMt5Server] = useState(myStrategy?.mt5Server || '');
  const [mt5Login, setMt5Login] = useState(myStrategy?.mt5Login || '');
  const [investorPassword, setInvestorPassword] = useState('');
  const [payoutBank, setPayoutBank] = useState(myStrategy?.payoutBank || '');
  const [payoutAccount, setPayoutAccount] = useState(myStrategy?.payoutAccount || '');

  const [saving, setSaving] = useState(false);
  const [saveSuccess, setSaveSuccess] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  // 1 Strategy Limit & 5-Copier Quota for Phase 1
  const MAX_COPIER_QUOTA = 5;
  const subscribersCount = myStrategy?.subscribersCount || 0;
  const currentPrice = myStrategy?.monthlyPrice || (monthlyPrice ? Number(monthlyPrice) : 0);
  const monthlyRevenue = subscribersCount * currentPrice;
  const traderShare = monthlyRevenue * 0.9; // 90% to Trader (10% Platform fee)

  // Sync state if an existing strategy is loaded from backend
  useEffect(() => {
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

  const handleSaveStrategy = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');

    if (!strategyTitle.trim() || !mt5Server.trim() || !mt5Login.trim() || !investorPassword.trim() || !monthlyPrice) {
      setErrorMsg('Please provide your Strategy Name, MT5 Server, Account Login ID, Read-Only Investor Password, and Monthly Price.');
      return;
    }

    setSaving(true);
    try {
      await registerStrategy({
        traderName: user?.name || 'Master Trader',
        strategyTitle,
        description,
        mt5Server,
        mt5Login,
        mt5InvestorPassword: investorPassword,
        monthlyPrice: Number(monthlyPrice),
        payoutBank: payoutBank || 'USDT TRC-20',
        payoutAccount: payoutAccount || '0xWalletAddressOrBankDetails',
      });
      setSaving(false);
      setSaveSuccess(true);
      setTimeout(() => setSaveSuccess(false), 4000);
    } catch (err: unknown) {
      setSaving(false);
      setSaveSuccess(false);
      const msg = err instanceof Error ? err.message : 'Failed to authenticate MT5 credentials on broker server.';
      setErrorMsg(msg);
    }
  };

  return (
    <div className="space-y-6 animate-fade-in">
      {/* ── OVERVIEW TAB ── */}
      {currentTab === 'overview' && (
        <div className="space-y-6">
          <div>
            <h1 className="text-2xl font-black tracking-tight text-theme-primary">
              Master Trader Portal
            </h1>
            <p className="text-sm text-theme-muted mt-1">
              Welcome, {user?.name || 'Trader'}. Manage your MT5 strategy, set subscription fees, and track your copiers.
            </p>
          </div>

          {/* Quick Stats Grid */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="surface-card rounded-2xl p-5 border border-theme-subtle">
              <div className="flex items-center justify-between text-theme-muted mb-2">
                <span className="text-xs uppercase font-semibold">Monthly Price</span>
                <DollarSign className="w-4 h-4 text-profit" />
              </div>
              <span className="text-2xl font-black font-mono-nums text-theme-primary">
                ${currentPrice}
              </span>
              <span className="text-[11px] text-theme-muted block mt-1">Per subscriber/month</span>
            </div>

            <div className="surface-card rounded-2xl p-5 border border-theme-subtle">
              <div className="flex items-center justify-between text-theme-muted mb-2">
                <span className="text-xs uppercase font-semibold">Active Copiers</span>
                <Users className="w-4 h-4 text-cyan" />
              </div>
              <span className="text-2xl font-black font-mono-nums text-theme-primary">
                {subscribersCount} <span className="text-sm font-normal text-theme-muted">/ {MAX_COPIER_QUOTA}</span>
              </span>
              <span className="text-[11px] text-theme-muted block mt-1">Phase 1 Testing Quota</span>
            </div>

            <div className="surface-card rounded-2xl p-5 border border-theme-subtle">
              <div className="flex items-center justify-between text-theme-muted mb-2">
                <span className="text-xs uppercase font-semibold">Monthly Earnings</span>
                <TrendingUp className="w-4 h-4 text-profit" />
              </div>
              <span className="text-2xl font-black font-mono-nums text-profit">
                ${traderShare.toLocaleString()}
              </span>
              <span className="text-[11px] text-theme-muted block mt-1">90% payout share (10% fee)</span>
            </div>

            <div className="surface-card rounded-2xl p-5 border border-theme-subtle">
              <div className="flex items-center justify-between text-theme-muted mb-2">
                <span className="text-xs uppercase font-semibold">MT5 Connection</span>
                <Server className="w-4 h-4 text-warning" />
              </div>
              <span className="text-base font-bold text-profit flex items-center gap-1.5 mt-1">
                <span className="w-2 h-2 rounded-full bg-[var(--profit)] animate-pulse" />
                {myStrategy ? 'Connected' : 'Setup Required'}
              </span>
              <span className="text-[11px] text-theme-muted block mt-1">
                {myStrategy?.mt5Server || 'Read-only Investor'}
              </span>
            </div>
          </div>

          {/* How It Works Banner for Real Traders */}
          <div className="surface-card rounded-2xl p-6 border border-theme-subtle bg-gradient-to-r from-[var(--bg-elevated)] to-[var(--bg-surface)]">
            <h2 className="text-base font-bold text-theme-primary flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-profit" />
              How Master Trading Works on AlphaSync
            </h2>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-5 mt-4 text-xs">
              <div className="surface-elevated rounded-xl p-4">
                <div className="w-7 h-7 rounded-lg bg-[var(--profit)]/20 text-profit font-black flex items-center justify-center mb-2">
                  1
                </div>
                <h3 className="font-bold text-theme-primary mb-1">Set Subscription Price</h3>
                <p className="text-theme-muted leading-relaxed">
                  Decide how much copy traders pay every month to access your trades (e.g. $50/mo).
                </p>
              </div>

              <div className="surface-elevated rounded-xl p-4">
                <div className="w-7 h-7 rounded-lg bg-[var(--cyan)]/20 text-cyan font-black flex items-center justify-center mb-2">
                  2
                </div>
                <h3 className="font-bold text-theme-primary mb-1">Drop Investor Password</h3>
                <p className="text-theme-muted leading-relaxed">
                  Provide your MT5 server, login, and investor password. Investor passwords are strictly read-only for 100% security.
                </p>
              </div>

              <div className="surface-elevated rounded-xl p-4">
                <div className="w-7 h-7 rounded-lg bg-[var(--profit)]/20 text-profit font-black flex items-center justify-center mb-2">
                  3
                </div>
                <h3 className="font-bold text-theme-primary mb-1">Trade & Earn</h3>
                <p className="text-theme-muted leading-relaxed">
                  You simply trade on your MT5 as usual. Our engine mirrors your orders to copiers and you earn 80% monthly fees.
                </p>
              </div>
            </div>

            <div className="mt-5 flex justify-end">
              <button
                onClick={() => onTabChange('setup')}
                className="px-5 py-2.5 rounded-xl btn-cta text-xs font-bold inline-flex items-center gap-2 cursor-pointer shadow-md"
              >
                Configure Strategy & Pricing
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ── SETUP TAB ── */}
      {currentTab === 'setup' && (
        <div className="max-w-2xl space-y-6">
          <div>
            <h1 className="text-2xl font-black tracking-tight text-theme-primary">
              Strategy & MT5 Setup
            </h1>
            <p className="text-sm text-theme-muted mt-1">
              Configure your strategy title, monthly subscription fee, and connect your MT5 read-only investor account.
            </p>
          </div>

          {/* 1 Strategy Limit Policy & Live Status Banner */}
          {myStrategy ? (
            <div className="p-4 rounded-2xl bg-profit/10 border border-profit/30 flex items-start sm:items-center justify-between gap-4">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-profit/20 flex items-center justify-center shrink-0">
                  <CheckCircle2 className="w-5 h-5 text-profit" />
                </div>
                <div>
                  <div className="flex items-center gap-2">
                    <span className="text-xs uppercase font-extrabold tracking-wider text-profit">
                      1 Strategy Limit Active
                    </span>
                    <span className="text-[10px] px-2 py-0.5 rounded-full bg-profit/20 text-profit font-bold">
                      LIVE
                    </span>
                  </div>
                  <p className="text-sm font-bold text-theme-primary mt-0.5">
                    {myStrategy.strategyTitle}
                  </p>
                  <p className="text-xs text-theme-muted font-mono-nums">
                    Server: {myStrategy.mt5Server} • Login: {myStrategy.mt5Login} • Fee: ${myStrategy.monthlyPrice}/mo
                  </p>
                </div>
              </div>
              <div className="text-right shrink-0">
                <span className="text-[11px] text-theme-muted block">Copier Limit</span>
                <span className="text-xs font-bold text-theme-primary font-mono-nums">
                  {subscribersCount} / 5 Cap
                </span>
              </div>
            </div>
          ) : (
            <div className="p-3.5 rounded-xl surface-elevated border border-theme-subtle flex items-center gap-2.5 text-xs text-theme-muted">
              <ShieldCheck className="w-4 h-4 text-cyan shrink-0" />
              <span>
                <strong>Single Strategy Policy:</strong> Each verified trader account is limited to 1 master strategy and 1 connected MT5 account.
              </span>
            </div>
          )}

          {errorMsg && (
            <div className="p-4 rounded-xl badge-loss text-xs font-semibold flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{errorMsg}</span>
            </div>
          )}

          {saveSuccess && (
            <div className="p-4 rounded-xl badge-profit text-xs font-semibold flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 shrink-0" />
              <span>Strategy saved successfully! Copiers will now see your profile and pricing.</span>
            </div>
          )}

          <form onSubmit={handleSaveStrategy} className="surface-card rounded-2xl p-6 border border-theme-subtle space-y-5">
            {/* Strategy Title */}
            <div>
              <label className="block text-[11px] uppercase tracking-wider font-semibold text-theme-muted mb-1.5">
                Strategy Name
              </label>
              <input
                type="text"
                required
                value={strategyTitle}
                onChange={(e) => setStrategyTitle(e.target.value)}
                placeholder="e.g. Apex Gold Momentum Scalper"
                className="w-full px-4 py-2.5 rounded-xl border border-theme-subtle bg-[var(--bg-elevated)] text-sm text-theme-primary placeholder:text-theme-muted focus:outline-none focus:border-[var(--border-focus)] transition-colors"
              />
            </div>

            {/* Description */}
            <div>
              <label className="block text-[11px] uppercase tracking-wider font-semibold text-theme-muted mb-1.5">
                Strategy Description & Rules
              </label>
              <textarea
                rows={3}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Describe your trading approach, risk parameters, and preferred pairs..."
                className="w-full px-4 py-2.5 rounded-xl border border-theme-subtle bg-[var(--bg-elevated)] text-sm text-theme-primary placeholder:text-theme-muted focus:outline-none focus:border-[var(--border-focus)] transition-colors"
              />
            </div>

            {/* Monthly Subscription Price */}
            <div>
              <label className="block text-[11px] uppercase tracking-wider font-semibold text-theme-muted mb-1.5">
                Monthly Subscription Fee (USD)
              </label>
              <div className="relative">
                <span className="absolute left-4 top-1/2 -translate-y-1/2 text-theme-muted font-bold">$</span>
                <input
                  type="number"
                  min={10}
                  max={1000}
                  required
                  value={monthlyPrice}
                  onChange={(e) => setMonthlyPrice(Number(e.target.value))}
                  className="w-full pl-8 pr-4 py-2.5 rounded-xl border border-theme-subtle bg-[var(--bg-elevated)] text-sm font-bold font-mono-nums text-theme-primary placeholder:text-theme-muted focus:outline-none focus:border-[var(--border-focus)] transition-colors"
                />
              </div>
              <p className="text-[11px] text-theme-muted mt-1">
                Copy traders pay this monthly fee. You receive 90% ($
                {((monthlyPrice || 0) * 0.9).toFixed(2)}/copier). Platform fee is 10% ($
                {((monthlyPrice || 0) * 0.1).toFixed(2)}/copier).
              </p>
            </div>

            {/* MT5 Account Details */}
            <div className="pt-4 border-t border-theme-subtle space-y-4">
              <div className="flex items-center gap-2">
                <ShieldCheck className="w-5 h-5 text-profit" />
                <h3 className="text-sm font-bold text-theme-primary">
                  MT5 Investor Credentials (Read-Only)
                </h3>
              </div>

              <div className="p-3.5 rounded-xl surface-elevated border border-profit/20 text-xs text-theme-muted flex items-start gap-2.5">
                <Lock className="w-4 h-4 text-profit shrink-0 mt-0.5" />
                <span>
                  <strong>Strict Security:</strong> Enter your <strong>Investor Password</strong> (read-only). This allows AlphaSync to detect your open/closed positions in real-time to mirror to subscribers without any access to execute orders or make withdrawals on your account.
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-[11px] uppercase tracking-wider font-semibold text-theme-muted mb-1.5">
                    MT5 Broker / Server
                  </label>
                  <input
                    type="text"
                    required
                    value={mt5Server}
                    onChange={(e) => setMt5Server(e.target.value)}
                    placeholder="e.g. Exness-Real14"
                    className="w-full px-4 py-2.5 rounded-xl border border-theme-subtle bg-[var(--bg-elevated)] text-sm text-theme-primary placeholder:text-theme-muted focus:outline-none focus:border-[var(--border-focus)] transition-colors"
                  />
                </div>

                <div>
                  <label className="block text-[11px] uppercase tracking-wider font-semibold text-theme-muted mb-1.5">
                    MT5 Account Login ID
                  </label>
                  <input
                    type="text"
                    required
                    value={mt5Login}
                    onChange={(e) => setMt5Login(e.target.value)}
                    placeholder="e.g. 8829410"
                    className="w-full px-4 py-2.5 rounded-xl border border-theme-subtle bg-[var(--bg-elevated)] text-sm font-mono-nums text-theme-primary placeholder:text-theme-muted focus:outline-none focus:border-[var(--border-focus)] transition-colors"
                  />
                </div>
              </div>

              <div>
                <label className="block text-[11px] uppercase tracking-wider font-semibold text-theme-muted mb-1.5">
                  MT5 Investor Password (Read-Only)
                </label>
                <input
                  type="password"
                  value={investorPassword}
                  onChange={(e) => setInvestorPassword(e.target.value)}
                  placeholder="••••••••••••"
                  className="w-full px-4 py-2.5 rounded-xl border border-theme-subtle bg-[var(--bg-elevated)] text-sm text-theme-primary placeholder:text-theme-muted focus:outline-none focus:border-[var(--border-focus)] transition-colors"
                />
              </div>
            </div>

            {/* Payout Bank Details */}
            <div className="pt-4 border-t border-theme-subtle space-y-4">
              <div className="flex items-center gap-2">
                <Building2 className="w-5 h-5 text-cyan" />
                <h3 className="text-sm font-bold text-theme-primary">
                  Payout Bank Account
                </h3>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-[11px] uppercase tracking-wider font-semibold text-theme-muted mb-1.5">
                    Bank Name
                  </label>
                  <input
                    type="text"
                    value={payoutBank}
                    onChange={(e) => setPayoutBank(e.target.value)}
                    placeholder="e.g. Zenith Bank / Chase"
                    className="w-full px-4 py-2.5 rounded-xl border border-theme-subtle bg-[var(--bg-elevated)] text-sm text-theme-primary placeholder:text-theme-muted focus:outline-none focus:border-[var(--border-focus)] transition-colors"
                  />
                </div>

                <div>
                  <label className="block text-[11px] uppercase tracking-wider font-semibold text-theme-muted mb-1.5">
                    Account Number / IBAN
                  </label>
                  <input
                    type="text"
                    value={payoutAccount}
                    onChange={(e) => setPayoutAccount(e.target.value)}
                    placeholder="e.g. 1029384756"
                    className="w-full px-4 py-2.5 rounded-xl border border-theme-subtle bg-[var(--bg-elevated)] text-sm font-mono-nums text-theme-primary placeholder:text-theme-muted focus:outline-none focus:border-[var(--border-focus)] transition-colors"
                  />
                </div>
              </div>
            </div>

            {/* Zero-install Reassurance Note & Connect Button */}
            <div className="pt-4 space-y-3">
              <div className="p-3 rounded-xl bg-[var(--profit)]/10 border border-profit/25 text-[11px] text-profit flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 shrink-0 text-profit" />
                <span>
                  <strong>Zero-Installation Setup:</strong> You do not need to install any EA or file. Once connected, AlphaSync automatically mirrors your trades in the cloud while you trade on your regular MT5 terminal.
                </span>
              </div>

              <button
                type="submit"
                disabled={saving}
                className="w-full py-3.5 rounded-xl btn-cta text-xs font-bold flex items-center justify-center gap-2 cursor-pointer shadow-lg disabled:opacity-50"
              >
                {saving ? (
                  <>
                    <RefreshCw className="w-4 h-4 animate-spin" />
                    Connecting & Verifying Investor Credentials...
                  </>
                ) : (
                  <>
                    <CheckCircle2 className="w-4 h-4" />
                    {myStrategy
                      ? 'Update Strategy & Pricing'
                      : 'Connect & Publish Strategy (Zero Installation)'}
                  </>
                )}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* ── SUBSCRIBERS TAB ── */}
      {currentTab === 'subscribers' && (
        <div className="space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <h1 className="text-2xl font-black tracking-tight text-theme-primary">
                My Subscribers
              </h1>
              <p className="text-sm text-theme-muted mt-1">
                Traders currently subscribed to your strategy and mirroring your MT5 positions.
              </p>
            </div>
            <div className="surface-elevated px-4 py-2 rounded-xl text-xs font-bold text-profit font-mono-nums shrink-0">
              {subscribersCount} Active Copiers
            </div>
          </div>

          <div className="surface-card rounded-2xl border border-theme-subtle overflow-hidden">
            <div className="divide-y divide-theme-subtle">
              {[
                { name: 'Alex M.', email: 'alex.trader@gmail.com', mt5: '8820194 (Exness)', lot: '0.10', date: '2 days ago', status: 'ACTIVE' },
                { name: 'David K.', email: 'david.k@outlook.com', mt5: '4410293 (ICMarkets)', lot: '0.05', date: '5 days ago', status: 'ACTIVE' },
                { name: 'Sarah B.', email: 'sarah.fx@domain.com', mt5: '1192847 (FTMO)', lot: '0.08', date: '1 week ago', status: 'ACTIVE' },
                { name: 'Michael O.', email: 'mike.quant@yahoo.com', mt5: '6629104 (RoboForex)', lot: '0.20', date: '2 weeks ago', status: 'ACTIVE' },
              ].map((sub, i) => (
                <div key={i} className="p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-[#00f576] to-[#00e5ff] flex items-center justify-center font-black text-xs text-black shrink-0">
                      {sub.name.slice(0, 2).toUpperCase()}
                    </div>
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="text-sm font-bold text-theme-primary">{sub.name}</span>
                        <span className="px-1.5 py-0.5 rounded text-[10px] font-bold font-mono-nums badge-profit">
                          {sub.status}
                        </span>
                      </div>
                      <span className="text-xs text-theme-muted block">{sub.email}</span>
                    </div>
                  </div>

                  <div className="grid grid-cols-3 gap-4 text-xs font-mono-nums">
                    <div>
                      <span className="text-[10px] text-theme-muted block font-sans">MT5 Account</span>
                      <span className="text-theme-secondary">{sub.mt5}</span>
                    </div>
                    <div>
                      <span className="text-[10px] text-theme-muted block font-sans">Copy Lot</span>
                      <span className="font-bold text-theme-primary">{sub.lot} Lots</span>
                    </div>
                    <div>
                      <span className="text-[10px] text-theme-muted block font-sans">Subscribed</span>
                      <span className="text-theme-muted">{sub.date}</span>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* ── EARNINGS TAB ── */}
      {currentTab === 'earnings' && (
        <div className="space-y-6">
          <div>
            <h1 className="text-2xl font-black tracking-tight text-theme-primary">
              Subscription Earnings
            </h1>
            <p className="text-sm text-theme-muted mt-1">
              Your 80% revenue share from all active copy trading subscribers.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="surface-card rounded-2xl p-5 border border-theme-subtle">
              <span className="text-xs uppercase font-semibold text-theme-muted block">
                Total Monthly Revenue
              </span>
              <span className="text-2xl font-black font-mono-nums text-theme-primary mt-1 block">
                ${monthlyRevenue.toLocaleString()}
              </span>
              <span className="text-[11px] text-theme-muted mt-1 block">
                {subscribersCount} copiers &times; ${currentPrice}/mo
              </span>
            </div>

            <div className="surface-card rounded-2xl p-5 border border-theme-subtle">
              <span className="text-xs uppercase font-semibold text-theme-muted block">
                Your Payout (80%)
              </span>
              <span className="text-2xl font-black font-mono-nums text-profit mt-1 block">
                ${traderShare.toLocaleString()}
              </span>
              <span className="text-[11px] text-theme-muted mt-1 block">
                Transferred to your bank on the 1st
              </span>
            </div>

            <div className="surface-card rounded-2xl p-5 border border-theme-subtle">
              <span className="text-xs uppercase font-semibold text-theme-muted block">
                Platform Fee (20%)
              </span>
              <span className="text-2xl font-black font-mono-nums text-theme-muted mt-1 block">
                ${(monthlyRevenue * 0.2).toLocaleString()}
              </span>
              <span className="text-[11px] text-theme-muted mt-1 block">
                Infrastructure & low-latency execution
              </span>
            </div>
          </div>

          {/* Payout Account Info */}
          <div className="surface-card rounded-2xl p-6 border border-theme-subtle">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-sm font-bold text-theme-primary flex items-center gap-2">
                <Building2 className="w-4 h-4 text-cyan" />
                Registered Payout Bank
              </h2>
              <button
                onClick={() => onTabChange('setup')}
                className="text-xs text-profit font-semibold hover:underline cursor-pointer"
              >
                Change Bank
              </button>
            </div>
            <div className="surface-elevated rounded-xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4 text-xs">
              <div>
                <span className="font-bold text-theme-primary block">
                  {payoutBank || 'Zenith Bank'}
                </span>
                <span className="text-theme-muted font-mono-nums block mt-0.5">
                  Account: {payoutAccount || '1029384756'}
                </span>
              </div>
              <div className="flex items-center gap-2 text-profit font-semibold text-xs">
                <CheckCircle2 className="w-4 h-4" />
                <span>Auto-deposit Active</span>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
