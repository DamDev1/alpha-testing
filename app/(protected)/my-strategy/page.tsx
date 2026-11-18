'use client';

import React, { useState, useEffect, Suspense } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useTrading } from '@/context/TradingContext';
import { useAuth } from '@/context/AuthContext';
import DashboardSidebar from '@/components/dashboard/Sidebar';
import { Button, Input, Card, Badge } from '@/components/ui';
import { PlatformSettingsConfig } from '@/types';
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
  Smartphone,
  Copy,
  RefreshCw,
} from 'lucide-react';

export default function MyStrategyPage() {
  const router = useRouter();
  const { user } = useAuth();
  const { strategies, registerStrategy, refreshData } = useTrading();

  useEffect(() => {
    if (user && user.role !== 'TRADER') {
      router.replace('/dashboard');
    }
  }, [user, router]);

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

  const [rules, setRules] = useState<PlatformSettingsConfig>({
    platformFeePercent: 10,
    maxCopiersPerTrader: 5,
    maxAllowedDrawdownPercent: 30,
    minProbationTrades: 3,
    minProbationGainPercent: 10,
    autoApproveAfterHours: 24,
  });

  useEffect(() => {
    let active = true;
    fetch('/api/platform-settings')
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (active && data?.settings) {
          setRules(data.settings);
        }
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (myStrategy) {
      queueMicrotask(() => {
        if (myStrategy.strategyTitle) setStrategyTitle(myStrategy.strategyTitle);
        if (myStrategy.description) setDescription(myStrategy.description);
        if (myStrategy.monthlyPrice) setMonthlyPrice(myStrategy.monthlyPrice);
        if (myStrategy.mt5Server) setMt5Server(myStrategy.mt5Server);
        if (myStrategy.mt5Login) setMt5Login(myStrategy.mt5Login);
        if (myStrategy.payoutBank) setPayoutBank(myStrategy.payoutBank);
        if (myStrategy.payoutAccount) setPayoutAccount(myStrategy.payoutAccount);
      });
    }
  }, [myStrategy]);

  const [saving, setSaving] = useState(false);
  const [ownershipBusy, setOwnershipBusy] = useState<'GENERATE' | 'VERIFY' | null>(null);
  const [syncingProgress, setSyncingProgress] = useState(false);
  const [copiedPrice, setCopiedPrice] = useState(false);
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
      setPassword('');
      setStatusMsg({
        type: 'success',
        text: 'Real MT5 account saved! Follow the verification steps above to go live on the Marketplace.',
      });
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Failed to connect MT5 account';
      setStatusMsg({ type: 'error', text: msg });
    } finally {
      setSaving(false);
    }
  };

  const handleOwnershipAction = async (action: 'GENERATE' | 'VERIFY') => {
    setOwnershipBusy(action);
    setStatusMsg(null);
    try {
      const res = await fetch('/api/strategies/ownership', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(data.error || 'Ownership verification step failed');
      }
      await refreshData();
      setStatusMsg({
        type: 'success',
        text:
          data.message ||
          (action === 'VERIFY'
            ? 'Ownership confirmed! Live probation tracking has started.'
            : 'Phone verification code generated.'),
      });
    } catch (err: unknown) {
      setStatusMsg({
        type: 'error',
        text: err instanceof Error ? err.message : 'Ownership check failed',
      });
    } finally {
      setOwnershipBusy(null);
    }
  };

  const handleSyncProbation = async () => {
    setSyncingProgress(true);
    setStatusMsg(null);
    try {
      const res = await fetch('/api/strategies/sync', { method: 'POST' });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(data.error || 'Could not sync MT5 progress');
      }
      await refreshData();
      setStatusMsg({
        type: 'success',
        text: 'Live MT5 probation metrics refreshed.',
      });
    } catch (err: unknown) {
      setStatusMsg({
        type: 'error',
        text: err instanceof Error ? err.message : 'Failed to sync MT5 metrics',
      });
    } finally {
      setSyncingProgress(false);
    }
  };

  const handleCopyPrice = async (priceValue: number) => {
    try {
      await navigator.clipboard.writeText(String(priceValue));
      setCopiedPrice(true);
      setTimeout(() => setCopiedPrice(false), 2000);
    } catch {
      // clipboard fallback omitted
    }
  };

  const status = myStrategy?.verifiedStatus;
  const ownershipVerified = Boolean(myStrategy?.ownershipVerified);
  const probationStatus =
    myStrategy?.probationStatus ||
    (status === 'VERIFIED' ? 'VERIFIED' : ownershipVerified ? 'MONITORING' : 'OWNERSHIP_PENDING');
  const tradesCount = myStrategy?.probationTradesCount ?? myStrategy?.totalTrades ?? 0;
  const baselineBal = myStrategy?.probationBaselineBalance ?? myStrategy?.initialBalance ?? myStrategy?.balance ?? 0;
  const liveGainPct = myStrategy?.probationGainPercent ?? myStrategy?.gainPercent ?? 0;
  const netProfitUsd = myStrategy?.probationNetProfit ?? 0;
  const ddPct = myStrategy?.drawdownPercent ?? 0;
  const challenge = myStrategy?.ownershipChallenge;

  const isLiveServer = myStrategy?.mt5Server
    ? !myStrategy.mt5Server.toLowerCase().includes('demo') &&
      !myStrategy.mt5Server.toLowerCase().includes('contest')
    : true;

  return (
    <div className="min-h-screen surface-base text-theme-primary font-sans flex flex-col lg:flex-row">
      <Suspense fallback={<div className="w-64 bg-[var(--bg-surface)] hidden lg:block" />}>
        <DashboardSidebar currentTab="setup" setCurrentTab={() => {}} />
      </Suspense>

      <main className="flex-1 lg:ml-64 pt-14 lg:pt-0 min-h-screen flex flex-col">
        <header className="border-b border-theme-subtle bg-[var(--bg-surface)]/80 backdrop-blur-md px-4 sm:px-8 py-3.5 flex items-center justify-between sticky top-14 lg:top-0 z-20">
          <div className="flex items-center gap-2.5">
            <Link
              href="/dashboard"
              className="text-xs text-theme-muted hover:text-theme-primary transition-colors flex items-center gap-1 font-semibold"
            >
              Dashboard
            </Link>
            <span className="text-theme-muted text-xs">/</span>
            <span className="text-xs font-bold text-theme-primary">My Strategy &amp; Verification</span>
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
                  Master Strategy (1 Account Per Trader)
                </h1>
                <p className="text-xs text-theme-muted mt-0.5">
                  Connect any Real MT5 account ($5+ balance; Demo rejected instantly), confirm phone ownership in 15 seconds, and complete live probation (&gt;{rules.minProbationGainPercent}% profit across {rules.minProbationTrades}+ trades) to go live.
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2">
              {status === 'VERIFIED' ? (
                <Badge variant="profit" icon={<ShieldCheck className="w-3.5 h-3.5" />}>
                  Live on Marketplace
                </Badge>
              ) : status === 'PAUSED' ? (
                <Badge variant="loss" icon={<AlertTriangle className="w-3.5 h-3.5" />}>
                  Auto-Paused (Drawdown &gt; {rules.maxAllowedDrawdownPercent}%)
                </Badge>
              ) : status === 'REJECTED' ? (
                <Badge variant="loss" icon={<AlertCircle className="w-3.5 h-3.5" />}>
                  Declined (Unlisted)
                </Badge>
              ) : myStrategy && !ownershipVerified ? (
                <Badge variant="warning" icon={<Smartphone className="w-3.5 h-3.5" />}>
                  Step 2: Phone Verification
                </Badge>
              ) : myStrategy && probationStatus === 'PASSED_WAITING_ADMIN' ? (
                <Badge variant="cyan" icon={<Clock className="w-3.5 h-3.5" />}>
                  Waiting Admin ({rules.autoApproveAfterHours}h Auto-Live)
                </Badge>
              ) : myStrategy ? (
                <Badge variant="warning" icon={<Clock className="w-3.5 h-3.5" />}>
                  Step 3: Live Probation
                </Badge>
              ) : (
                <Badge variant="cyan" icon={<Lock className="w-3.5 h-3.5" />}>
                  Investor Read-Only
                </Badge>
              )}
            </div>
          </Card>

          {/* ── 3-STEP VERIFICATION & PROBATION TRACKER ── */}
          {myStrategy && (
            <Card className="space-y-4 border border-theme-subtle">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-theme-subtle">
                <div>
                  <h3 className="text-sm font-bold text-theme-primary flex items-center gap-2">
                    <ShieldCheck className="w-4 h-4 text-profit" />
                    <span>Live Trader Verification Status</span>
                  </h3>
                  <p className="text-xs text-theme-muted mt-0.5">
                    {status === 'VERIFIED'
                      ? `Verified and visible on Marketplace. Keep max drawdown under ${rules.maxAllowedDrawdownPercent}% to protect copiers.`
                      : status === 'PAUSED'
                      ? `Auto-Paused: ${myStrategy.rejectionReason || 'Max drawdown exceeded the safety limit.'}`
                      : status === 'REJECTED'
                      ? `Verification Declined: ${myStrategy.rejectionReason || 'Did not pass live verification requirements.'}`
                      : !ownershipVerified
                      ? 'Step 2: Prove you own this Real MT5 account using the 15-second pending order check below.'
                      : probationStatus === 'PASSED_WAITING_ADMIN'
                      ? `Target achieved! Waiting for Admin approval — automatically publishes at ${myStrategy.autoApproveAt ? new Date(myStrategy.autoApproveAt).toLocaleString() : `within ${rules.autoApproveAfterHours}h`}.`
                      : `Step 3: Trade normally on your MT5. Reach >${rules.minProbationGainPercent}% profit across at least ${rules.minProbationTrades} closed trades from your $${baselineBal.toFixed(2)} starting balance to unlock Marketplace.`}
                  </p>
                </div>

                {ownershipVerified && status === 'PENDING_REVIEW' && (
                  <Button
                    type="button"
                    variant="secondary"
                    size="xs"
                    isLoading={syncingProgress}
                    onClick={handleSyncProbation}
                    leftIcon={!syncingProgress ? <RefreshCw className="w-3.5 h-3.5" /> : undefined}
                  >
                    Sync Live Progress
                  </Button>
                )}
              </div>

              {/* ── STEP 2: PHONE OWNERSHIP CHALLENGE BOX ── */}
              {!ownershipVerified && status !== 'VERIFIED' && (
                <div className="p-4 rounded-xl bg-amber-500/10 border border-amber-500/30 space-y-3 text-xs">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                    <div className="flex items-center gap-2 font-bold text-theme-primary">
                      <Smartphone className="w-4 h-4 text-warning" />
                      <span>15-Second MT5 Phone Ownership Check</span>
                    </div>
                    <Button
                      type="button"
                      variant="ghost"
                      size="xs"
                      isLoading={ownershipBusy === 'GENERATE'}
                      onClick={() => handleOwnershipAction('GENERATE')}
                      leftIcon={<RefreshCw className="w-3 h-3" />}
                    >
                      {challenge ? 'Generate New Price' : 'Generate Verification Code'}
                    </Button>
                  </div>

                  {challenge ? (
                    <>
                      <p className="text-theme-secondary">
                        Open MT5 on your phone (or desktop) and place this harmless pending order <strong>(it sits safely ~5% below market and will not fill)</strong>, then tap <strong>Verify Ownership Now</strong> and delete it from MT5:
                      </p>

                      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 font-mono-nums">
                        <div className="surface-card p-2.5 rounded-lg border border-theme-subtle">
                          <span className="text-[10px] text-theme-muted uppercase font-sans block">Symbol</span>
                          <span className="text-sm font-black text-theme-primary">{challenge.symbol}</span>
                        </div>
                        <div className="surface-card p-2.5 rounded-lg border border-theme-subtle">
                          <span className="text-[10px] text-theme-muted uppercase font-sans block">Order Type</span>
                          <span className="text-sm font-black text-cyan">Buy Limit</span>
                        </div>
                        <div className="surface-card p-2.5 rounded-lg border border-theme-subtle">
                          <span className="text-[10px] text-theme-muted uppercase font-sans block">Volume</span>
                          <span className="text-sm font-black text-theme-primary">{challenge.volume}</span>
                        </div>
                        <div className="surface-card p-2.5 rounded-lg border border-profit/40 flex items-center justify-between gap-2">
                          <div>
                            <span className="text-[10px] text-theme-muted uppercase font-sans block">Exact Price</span>
                            <span className="text-sm font-black text-profit">{challenge.targetPrice}</span>
                          </div>
                          <button
                            type="button"
                            onClick={() => handleCopyPrice(challenge.targetPrice)}
                            className="p-1.5 rounded-lg surface-elevated hover:text-profit text-theme-muted cursor-pointer"
                            title="Copy price"
                          >
                            {copiedPrice ? <CheckCircle2 className="w-4 h-4 text-profit" /> : <Copy className="w-4 h-4" />}
                          </button>
                        </div>
                      </div>

                      <div className="flex items-center justify-end pt-1">
                        <Button
                          type="button"
                          variant="primary"
                          size="sm"
                          isLoading={ownershipBusy === 'VERIFY'}
                          onClick={() => handleOwnershipAction('VERIFY')}
                          leftIcon={<CheckCircle2 className="w-3.5 h-3.5" />}
                        >
                          Verify Ownership Now
                        </Button>
                      </div>
                    </>
                  ) : (
                    <p className="text-theme-muted">
                      Click <strong>Generate Verification Code</strong> above when the market is open to get your one-time pending order price.
                    </p>
                  )}
                </div>
              )}

              {/* ── METRIC SCORECARD ── */}
              <div className="grid grid-cols-1 sm:grid-cols-4 gap-3 text-xs font-mono-nums">
                <div className="surface-elevated p-3 rounded-xl border border-theme-subtle">
                  <span className="text-[10px] uppercase font-bold text-theme-muted block font-sans">
                    1. Broker &amp; Ownership
                  </span>
                  <span className={`text-sm font-black block mt-1 ${isLiveServer && ownershipVerified ? 'text-profit' : 'text-warning'}`}>
                    {!isLiveServer ? 'DEMO REJECTED' : ownershipVerified ? 'VERIFIED REAL' : 'PHONE CHECK PENDING'}
                  </span>
                  <span className="text-[10px] text-theme-muted font-sans">
                    Starting Bal: ${baselineBal.toFixed(2)}
                  </span>
                </div>

                <div className="surface-elevated p-3 rounded-xl border border-theme-subtle">
                  <span className="text-[10px] uppercase font-bold text-theme-muted block font-sans">
                    2. Closed Trades (Live)
                  </span>
                  <span className={`text-sm font-black block mt-1 ${tradesCount >= rules.minProbationTrades ? 'text-profit' : 'text-warning'}`}>
                    {tradesCount} / {rules.minProbationTrades} Trades
                  </span>
                  <span className="text-[10px] text-theme-muted font-sans">
                    Tracked since joining
                  </span>
                </div>

                <div className="surface-elevated p-3 rounded-xl border border-theme-subtle">
                  <span className="text-[10px] uppercase font-bold text-theme-muted block font-sans">
                    3. Live Profit Growth
                  </span>
                  <span className={`text-sm font-black block mt-1 ${liveGainPct > rules.minProbationGainPercent ? 'text-profit' : 'text-cyan'}`}>
                    {liveGainPct >= 0 ? `+${liveGainPct.toFixed(1)}%` : `${liveGainPct.toFixed(1)}%`}
                  </span>
                  <span className="text-[10px] text-theme-muted font-sans">
                    Target: &gt;{rules.minProbationGainPercent}% (${netProfitUsd >= 0 ? `+${netProfitUsd.toFixed(2)}` : netProfitUsd.toFixed(2)})
                  </span>
                </div>

                <div className="surface-elevated p-3 rounded-xl border border-theme-subtle">
                  <span className="text-[10px] uppercase font-bold text-theme-muted block font-sans">
                    4. Max Drawdown
                  </span>
                  <span
                    className={`text-sm font-black block mt-1 ${
                      ddPct <= rules.maxAllowedDrawdownPercent - 5
                        ? 'text-profit'
                        : ddPct <= rules.maxAllowedDrawdownPercent
                        ? 'text-warning'
                        : 'text-loss'
                    }`}
                  >
                    {ddPct.toFixed(1)}%
                  </span>
                  <span className="text-[10px] text-theme-muted font-sans">
                    Max allowed: {rules.maxAllowedDrawdownPercent}%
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
                    Public Description &amp; Risk Approach
                  </label>
                  <textarea
                    rows={3}
                    value={description}
                    onChange={(e) => setDescription(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-theme-subtle bg-[var(--bg-elevated)] text-xs text-theme-primary focus:outline-none focus:border-[var(--profit)] resize-none"
                  />
                </div>
              </div>

              <div className="pt-4 border-t border-theme-subtle space-y-4">
                <div className="flex items-center justify-between">
                  <h2 className="text-sm font-bold text-theme-primary flex items-center gap-2">
                    <Server className="w-4 h-4 text-cyan" />
                    <span>Real MT5 Account (Read-Only Investor Credentials Only)</span>
                  </h2>
                  <Badge variant="cyan" size="xs" icon={<Lock className="w-3 h-3" />}>
                    Demo Rejected Instantly
                  </Badge>
                </div>

                <div className="p-3 rounded-xl surface-elevated border border-theme-subtle text-xs text-theme-secondary flex items-start gap-2.5">
                  <ShieldCheck className="w-4 h-4 text-profit shrink-0 mt-0.5" />
                  <span>
                    <strong>Any real balance ($5+) is welcome.</strong> Enter your{' '}
                    <strong>MT5 Investor (Read-Only) Password</strong> so AlphaSync can confirm your live broker server, verify ownership via pending order, and mirror your live trades to subscribers.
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

              <div className="pt-4 border-t border-theme-subtle space-y-4">
                <h2 className="text-sm font-bold text-theme-primary flex items-center gap-2">
                  <DollarSign className="w-4 h-4 text-profit" />
                  <span>Payout Bank Account</span>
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

              <div className="pt-4 border-t border-theme-subtle flex items-center justify-end gap-3">
                <Button
                  type="submit"
                  isLoading={saving}
                  leftIcon={<Save className="w-4 h-4" />}
                >
                  {myStrategy ? 'Save & Update Strategy' : 'Connect Real MT5 Account'}
                </Button>
              </div>
            </Card>
          </form>
        </div>
      </main>
    </div>
  );
}
