'use client';

import React, { useState, Suspense } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useTrading } from '@/context/TradingContext';
import { useAuth } from '@/context/AuthContext';
import DashboardSidebar from '@/components/dashboard/Sidebar';
import { Button, Input, Card, Badge } from '@/components/ui';
import {
  Settings,
  Server,
  Zap,
  ShieldCheck,
  CheckCircle2,
  AlertCircle,
  Lock,
  DollarSign,
  Users,
  Save,
  ExternalLink,
  Clock,
  AlertTriangle,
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
    (s) => s.userId === user?.id || s.traderName.toLowerCase() === (user?.name || '').toLowerCase()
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
      setStatusMsg({
        type: 'success',
        text: 'MT5 Read-Only Investor Account synced! Your past 3 months (90 days) of trade history have been audited and submitted for Admin Verification.',
      });
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Failed to update strategy credentials';
      setStatusMsg({ type: 'error', text: msg });
    } finally {
      setSaving(false);
    }
  };

  const status = myStrategy?.verifiedStatus;
  const scorecard = myStrategy?.auditScorecard;
  const trades90d = scorecard?.trades90d ?? myStrategy?.totalTrades ?? 0;
  const dd90d = scorecard?.maxDrawdownPercent ?? myStrategy?.drawdownPercent ?? 0;
  const isLiveServer =
    scorecard?.isLiveAccount ??
    (myStrategy?.mt5Server ? !myStrategy.mt5Server.toLowerCase().includes('demo') : true);

  return (
    <div className="min-h-screen surface-base text-theme-primary font-sans flex flex-col lg:flex-row">
      {/* ── SIDEBAR NAVIGATION ── */}
      <Suspense fallback={<div className="w-64 bg-[var(--bg-surface)] hidden lg:block" />}>
        <DashboardSidebar currentTab="setup" setCurrentTab={() => {}} />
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
            <span className="text-xs font-bold text-theme-primary">My Strategy & MT5 Verification</span>
          </div>

          <div className="flex items-center gap-2.5">
            {myStrategy && (
              <Link
                href={`/dashboard/traders/${myStrategy.id}`}
                className="px-3.5 py-1.5 rounded-xl surface-elevated text-xs font-bold text-cyan border border-theme-subtle flex items-center gap-1.5 transition-colors"
              >
                <ExternalLink className="w-3.5 h-3.5" />
                <span>Preview Profile</span>
              </Link>
            )}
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
          <Card className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-center gap-3.5">
              <div className="w-10 h-10 rounded-xl bg-profit/15 text-profit flex items-center justify-center font-black">
                <Settings className="w-5 h-5" />
              </div>
              <div>
                <h1 className="text-2xl font-black tracking-tight text-theme-primary">
                  Master Strategy & 90-Day Verification
                </h1>
                <p className="text-xs text-theme-muted mt-0.5">
                  Connect with your Read-Only MT5 Investor Password. We audit your past 3 months of trade history before listing you publicly.
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2">
              {status === 'VERIFIED' ? (
                <Badge variant="profit" icon={<ShieldCheck className="w-3.5 h-3.5" />}>
                  Verified & Public
                </Badge>
              ) : status === 'PAUSED' ? (
                <Badge variant="loss" icon={<AlertTriangle className="w-3.5 h-3.5" />}>
                  Auto-Paused (Drawdown &gt; 30%)
                </Badge>
              ) : status === 'REJECTED' ? (
                <Badge variant="loss" icon={<AlertCircle className="w-3.5 h-3.5" />}>
                  Declined (Unlisted)
                </Badge>
              ) : myStrategy ? (
                <Badge variant="warning" icon={<Clock className="w-3.5 h-3.5" />}>
                  Pending 90-Day Review (Unlisted)
                </Badge>
              ) : (
                <Badge variant="cyan" icon={<Lock className="w-3.5 h-3.5" />}>
                  Investor Read-Only
                </Badge>
              )}
            </div>
          </Card>

          {/* ── VERIFICATION LIFECYCLE & 90-DAY AUDIT SCORECARD ── */}
          {myStrategy && (
            <Card className="space-y-4 border border-theme-subtle">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-theme-subtle">
                <div>
                  <h3 className="text-sm font-bold text-theme-primary flex items-center gap-2">
                    <ShieldCheck className="w-4 h-4 text-profit" />
                    <span>3-Month (90-Day) Real Trader Verification Report Card</span>
                  </h3>
                  <p className="text-xs text-theme-muted mt-0.5">
                    {status === 'VERIFIED'
                      ? 'Your strategy is verified and visible on Browse Traders. If live drawdown exceeds 30%, your account will auto-pause and active copiers will be refunded.'
                      : status === 'PAUSED'
                      ? `Auto-Paused: ${myStrategy.rejectionReason || 'Max drawdown exceeded 30% safety limit. Active copiers in their 1-month window were refunded.'}`
                      : status === 'REJECTED'
                      ? `Verification Declined: ${myStrategy.rejectionReason || 'Did not meet 90-day audit requirements.'}`
                      : 'Your profile is live on the website in Unlisted mode. Once Admin approves your 90-day audit below, you will appear on Browse Traders and receive an In-App + Email notification.'}
                  </p>
                </div>
                <Link
                  href={`/dashboard/traders/${myStrategy.id}`}
                  className="px-3 py-1.5 rounded-xl surface-elevated text-xs font-bold text-profit border border-profit/30 shrink-0 inline-flex items-center gap-1.5"
                >
                  <span>View Unlisted Profile</span>
                  <ExternalLink className="w-3.5 h-3.5" />
                </Link>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-4 gap-3 text-xs font-mono-nums">
                <div className="surface-elevated p-3 rounded-xl border border-theme-subtle">
                  <span className="text-[10px] uppercase font-bold text-theme-muted block font-sans">
                    1. Broker Server Type
                  </span>
                  <span className={`text-sm font-black block mt-1 ${isLiveServer ? 'text-profit' : 'text-loss'}`}>
                    {isLiveServer ? 'LIVE ACCOUNT' : 'DEMO DETECTED'}
                  </span>
                  <span className="text-[10px] text-theme-muted font-sans">Must be Real/Live</span>
                </div>

                <div className="surface-elevated p-3 rounded-xl border border-theme-subtle">
                  <span className="text-[10px] uppercase font-bold text-theme-muted block font-sans">
                    2. 90-Day Trade Count
                  </span>
                  <span className={`text-sm font-black block mt-1 ${trades90d >= 20 ? 'text-profit' : 'text-warning'}`}>
                    {trades90d} Trades
                  </span>
                  <span className="text-[10px] text-theme-muted font-sans">Min 20–30 required</span>
                </div>

                <div className="surface-elevated p-3 rounded-xl border border-theme-subtle">
                  <span className="text-[10px] uppercase font-bold text-theme-muted block font-sans">
                    3. Max Drawdown (90D)
                  </span>
                  <span
                    className={`text-sm font-black block mt-1 ${
                      dd90d <= 25 ? 'text-profit' : dd90d <= 30 ? 'text-warning' : 'text-loss'
                    }`}
                  >
                    {dd90d.toFixed(1)}%
                  </span>
                  <span className="text-[10px] text-theme-muted font-sans">Max allowed: 25%–30%</span>
                </div>

                <div className="surface-elevated p-3 rounded-xl border border-theme-subtle">
                  <span className="text-[10px] uppercase font-bold text-theme-muted block font-sans">
                    4. 90-Day Win Rate
                  </span>
                  <span className="text-sm font-black text-cyan block mt-1">
                    {(myStrategy.winRatePercent || 0).toFixed(1)}%
                  </span>
                  <span className="text-[10px] text-theme-muted font-sans">
                    Gain: +{(myStrategy.gainPercent || 0).toFixed(1)}%
                  </span>
                </div>
              </div>
            </Card>
          )}

          {statusMsg && (
            <div
              className={`p-4 rounded-xl border text-xs font-bold flex items-center gap-2.5 ${
                statusMsg.type === 'success'
                  ? 'bg-profit/10 border-profit/30 text-profit'
                  : 'bg-loss/10 border-loss/30 text-loss'
              }`}
            >
              {statusMsg.type === 'success' ? <CheckCircle2 className="w-4 h-4 shrink-0" /> : <AlertCircle className="w-4 h-4 shrink-0" />}
              <span>{statusMsg.text}</span>
            </div>
          )}

          {/* ── FORM ── */}
          <form onSubmit={handleSave}>
            <Card className="space-y-6">
              <div className="space-y-4">
                <h2 className="text-sm font-bold text-theme-primary flex items-center gap-2">
                  <Zap className="w-4 h-4 text-profit" />
                  <span>Strategy Information</span>
                </h2>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <Input
                    label="Strategy Display Title"
                    type="text"
                    value={strategyTitle}
                    onChange={(e) => setStrategyTitle(e.target.value)}
                    required
                  />

                  <Input
                    label="Monthly Subscriber Fee ($ USD)"
                    type="number"
                    min="0"
                    step="5"
                    value={monthlyPrice}
                    onChange={(e) => setMonthlyPrice(parseFloat(e.target.value) || 0)}
                    required
                  />
                </div>

                <div className="space-y-1.5">
                  <label className="text-[11px] uppercase tracking-wider font-semibold text-theme-muted">
                    Public Description & Risk Approach
                  </label>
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
                <div className="flex items-center justify-between">
                  <h2 className="text-sm font-bold text-theme-primary flex items-center gap-2">
                    <Server className="w-4 h-4 text-cyan" />
                    <span>Real MT5 Account (Read-Only Investor Credentials Only)</span>
                  </h2>
                  <Badge variant="cyan" size="xs" icon={<Lock className="w-3 h-3" />}>
                    100% Read-Only
                  </Badge>
                </div>

                <div className="p-3 rounded-xl surface-elevated border border-theme-subtle text-xs text-theme-secondary flex items-start gap-2.5">
                  <ShieldCheck className="w-4 h-4 text-profit shrink-0 mt-0.5" />
                  <span>
                    <strong>We never ask for your Master Trading Password.</strong> Enter only your{' '}
                    <strong>MT5 Investor (Read-Only) Password</strong> so our engine can inspect your past 3 months of closed trades and mirror live positions safely.
                  </span>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  <Input
                    label="Live Broker Server Name"
                    type="text"
                    value={mt5Server}
                    onChange={(e) => setMt5Server(e.target.value)}
                    required
                    placeholder="e.g. Exness-Real14 or ICMarkets-Live02"
                  />

                  <Input
                    label="MT5 Account Login ID"
                    type="text"
                    value={mt5Login}
                    onChange={(e) => setMt5Login(e.target.value)}
                    required
                    placeholder="e.g. 1200488067"
                  />

                  <Input
                    label="Read-Only Investor Password"
                    type="password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder={myStrategy ? 'Leave blank to keep current' : 'Enter Investor Password'}
                  />
                </div>
              </div>

              {/* Payout Settings */}
              <div className="pt-4 border-t border-theme-subtle space-y-4">
                <h2 className="text-sm font-bold text-theme-primary flex items-center gap-2">
                  <DollarSign className="w-4 h-4 text-profit" />
                  <span>Trader Withdrawal Payout Bank (Withdraw-Only Wallet)</span>
                </h2>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <Input
                    label="Bank Name"
                    type="text"
                    value={payoutBank}
                    onChange={(e) => setPayoutBank(e.target.value)}
                  />

                  <Input
                    label="Account Number"
                    type="text"
                    value={payoutAccount}
                    onChange={(e) => setPayoutAccount(e.target.value)}
                  />
                </div>
              </div>

              {/* Actions */}
              <div className="pt-4 border-t border-theme-subtle flex items-center justify-end gap-3">
                <Button
                  type="submit"
                  isLoading={saving}
                  leftIcon={<Save className="w-4 h-4" />}
                >
                  {myStrategy ? 'Sync 90-Day History & Save Settings' : 'Connect Investor Account & Submit for 90-Day Audit'}
                </Button>
              </div>
            </Card>
          </form>
        </div>
      </main>
    </div>
  );
}
