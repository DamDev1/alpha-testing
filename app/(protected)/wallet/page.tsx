'use client';

import React, { useState, useEffect, Suspense } from 'react';
import Link from 'next/link';
import { useAuth } from '@/context/AuthContext';
import { useTrading } from '@/context/TradingContext';
import DashboardSidebar from '@/components/dashboard/Sidebar';
import SubscribeDrawer from '@/components/dashboard/SubscribeDrawer';
import { Button, Card, Badge, Modal, ModalFooter, Input } from '@/components/ui';
import { Subscription, LotSizingMode, TraderStrategy } from '@/types';
import {
  Calendar,
  Server,
  Zap,
  CheckCircle2,
  Clock,
  Sliders,
  Percent,
  RefreshCw,
  ExternalLink,
  UserCheck,
  Wallet,
  ShieldCheck,
  Lock,
  PlusCircle,
  RotateCcw,
  Globe,
  Building2,
  CreditCard,
  AlertCircle,
} from 'lucide-react';

export default function WalletPage() {
  const { user } = useAuth();
  const {
    subscriptions,
    walletBalance,
    walletHistory,
    fundCopierWallet,
    settleSubscriptionGuaranteeCycle,
    updateSubscriptionRiskSettings,
    refreshData,
  } = useTrading();

  const [refreshing, setRefreshing] = useState(false);
  const [selectedStrategyForSubscribe, setSelectedStrategyForSubscribe] = useState<TraderStrategy | null>(null);
  const [isSubscribeDrawerOpen, setIsSubscribeDrawerOpen] = useState(false);

  // Fund Copy Trader Wallet modal (Fund-Only, Non-Withdrawable)
  const [isFundModalOpen, setIsFundModalOpen] = useState(false);
  const [fundAmount, setFundAmount] = useState<number>(100);
  const [funding, setFunding] = useState(false);
  const [fundCurrency, setFundCurrency] = useState<'USD' | 'NGN'>('USD');
  const [fundError, setFundError] = useState('');
  const USD_TO_NGN_RATE = 1600;

  // Dynamic Flutterwave v3 checkout script injection
  useEffect(() => {
    if (typeof window !== 'undefined') {
      const scriptId = 'flutterwave-checkout-v3-script';
      if (!document.getElementById(scriptId)) {
        const script = document.createElement('script');
        script.id = scriptId;
        script.src = 'https://checkout.flutterwave.com/v3.js';
        script.async = true;
        document.body.appendChild(script);
      }
    }
  }, []);

  // Settle / Claim 30-day guarantee refund state
  const [claimingSubId, setClaimingSubId] = useState<string | null>(null);

  // Edit risk settings modal
  const [editingSub, setEditingSub] = useState<Subscription | null>(null);
  const [editMode, setEditMode] = useState<LotSizingMode>('PROPORTIONAL');
  const [editMultiplier, setEditMultiplier] = useState<number>(1.0);
  const [editFixedLot, setEditFixedLot] = useState<number>(0.05);
  const [editEquityStop, setEditEquityStop] = useState<number>(500);
  const [editMaxTrades, setEditMaxTrades] = useState<number>(3);
  const [saveSuccess, setSaveSuccess] = useState(false);

  const activeSubs = subscriptions.filter((s) => s.status === 'ACTIVE');
  const pastSubs = subscriptions.filter((s) => s.status !== 'ACTIVE');

  const handleRefresh = async () => {
    setRefreshing(true);
    try {
      await refreshData();
    } finally {
      setTimeout(() => setRefreshing(false), 500);
    }
  };

  const handleFundWallet = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (!fundAmount || fundAmount < 5) {
      setFundError('Minimum deposit is $5 USD');
      return;
    }
    setFundError('');
    setFunding(true);

    const publicKey = process.env.NEXT_PUBLIC_FLUTTERWAVE_PUBLIC_KEY;
    const isNgn = fundCurrency === 'NGN';
    const chargedAmount = isNgn ? Math.round(fundAmount * USD_TO_NGN_RATE) : fundAmount;
    const txRef = `ALPHASYNC-FUND-${Date.now()}-${Math.floor(1000 + Math.random() * 9000)}`;

    const flwWindow =
      typeof window !== 'undefined'
        ? (window as unknown as {
            FlutterwaveCheckout?: (opts: Record<string, unknown>) => void;
          })
        : null;

    if (
      flwWindow &&
      typeof flwWindow.FlutterwaveCheckout === 'function' &&
      publicKey &&
      publicKey.trim().length > 0
    ) {
      try {
        flwWindow.FlutterwaveCheckout({
          public_key: publicKey.trim(),
          tx_ref: txRef,
          amount: chargedAmount,
          currency: fundCurrency,
          payment_options: isNgn ? 'banktransfer, card, ussd' : 'card, applepay, googlepay',
          customer: {
            email: user?.email || 'copier@alphasync.io',
            name: user?.name || 'AlphaSync Copier',
          },
          customizations: {
            title: 'Fund Subscription Wallet',
            description: `Deposit $${fundAmount} USD into AlphaSync Wallet (${isNgn ? `₦${chargedAmount.toLocaleString()} NGN` : `$${fundAmount} USD`})`,
            logo: 'https://alphasync.io/favicon.ico',
          },
          callback: async function (response: { transaction_id?: string | number; tx_ref?: string }) {
            try {
              await fundCopierWallet(fundAmount, {
                transaction_id:
                  response.transaction_id !== undefined
                    ? String(response.transaction_id)
                    : undefined,
                tx_ref: response.tx_ref || txRef,
                paymentRef: `FLW-${response.transaction_id || txRef}`,
                currency: fundCurrency,
                paidAmount: chargedAmount,
              });
              setIsFundModalOpen(false);
            } catch (err: unknown) {
              const msg = err instanceof Error ? err.message : 'Failed to credit wallet';
              setFundError(msg);
            } finally {
              setFunding(false);
            }
          },
          onclose: function () {
            setFunding(false);
          },
        });
        return;
      } catch (err) {
        console.warn('Flutterwave modal launch error, falling back to sandbox', err);
      }
    }

    // Sandbox / Test fallback if Flutterwave keys are not yet configured in .env.local
    setTimeout(async () => {
      try {
        await fundCopierWallet(fundAmount, {
          paymentRef: `SANDBOX-${txRef}`,
          currency: fundCurrency,
          paidAmount: chargedAmount,
        });
        setIsFundModalOpen(false);
      } catch (err: unknown) {
        const msg = err instanceof Error ? err.message : 'Failed to fund wallet';
        setFundError(msg);
      } finally {
        setFunding(false);
      }
    }, 1200);
  };

  const handleClaimNoWinRefund = async (sub: Subscription) => {
    setClaimingSubId(sub.id);
    try {
      await settleSubscriptionGuaranteeCycle(
        sub.id,
        false,
        `${sub.traderName} did not win during the 30-day guarantee period — fully refunded to your wallet`
      );
    } catch {
      // handled by context alert
    } finally {
      setClaimingSubId(null);
    }
  };

  const openEditModal = (sub: Subscription) => {
    setEditingSub(sub);
    setEditMode(sub.lotSizingMode || 'PROPORTIONAL');
    setEditMultiplier(sub.lotMultiplier || 1.0);
    setEditFixedLot(sub.lotSize || 0.05);
    setEditEquityStop(sub.emergencyStopEquity || 500);
    setEditMaxTrades(sub.maxOpenTrades || 3);
    setSaveSuccess(false);
  };

  const handleSaveRisk = () => {
    if (!editingSub) return;
    updateSubscriptionRiskSettings(editingSub.id, {
      lotSizingMode: editMode,
      lotSize: editMode === 'FIXED' ? editFixedLot : 0.05,
      lotMultiplier: editMultiplier,
      emergencyStopEquity: editEquityStop,
      maxOpenTrades: editMaxTrades,
    });
    setSaveSuccess(true);
    setTimeout(() => {
      setEditingSub(null);
      setSaveSuccess(false);
    }, 600);
  };

  return (
    <div className="min-h-screen surface-base text-theme-primary font-sans flex flex-col lg:flex-row">
      {/* ── SIDEBAR NAVIGATION ── */}
      <Suspense fallback={<div className="w-64 bg-[var(--bg-surface)] hidden lg:block" />}>
        <DashboardSidebar currentTab="wallet" setCurrentTab={() => {}} />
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
            <span className="text-xs font-bold text-theme-primary truncate">Wallet &amp; Subscriptions</span>
          </div>

          <div className="flex flex-wrap shrink-0 items-center gap-2">
            <Button
              variant="secondary"
              size="xs"
              onClick={handleRefresh}
              isLoading={refreshing}
              leftIcon={<RefreshCw className={`w-3.5 h-3.5 ${refreshing ? 'animate-spin text-profit' : ''}`} />}
            >
              <span className="hidden sm:inline">Refresh</span>
            </Button>
            <Button
              variant="secondary"
              size="xs"
              onClick={() => setIsFundModalOpen(true)}
              leftIcon={<PlusCircle className="w-3.5 h-3.5 text-profit" />}
            >
              <span className="sm:hidden">Fund (${walletBalance.toFixed(2)})</span>
              <span className="hidden sm:inline">Fund Wallet (${walletBalance.toFixed(2)})</span>
            </Button>
            <Link
              href="/browse-traders"
              className="btn-cta px-3 sm:px-3.5 py-1.5 rounded-xl text-xs font-bold flex items-center gap-1.5 shadow-sm whitespace-nowrap"
            >
              <Zap className="w-3.5 h-3.5 shrink-0" />
              <span className="sm:hidden">Traders</span>
              <span className="hidden sm:inline">Browse Traders</span>
            </Link>
          </div>
        </header>

        <div className="flex-1 p-4 sm:p-6 lg:p-8 max-w-6xl w-full mx-auto space-y-6">
          {/* ── COPY TRADER SUBSCRIPTION WALLET & 30-DAY WIN-GUARANTEE CARD ── */}
          <Card className="space-y-4 border border-profit/30 bg-gradient-to-r from-[var(--bg-elevated)] to-[var(--bg-surface)]">
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-4 border-b border-theme-subtle">
              <div className="flex items-start sm:items-center gap-3.5 min-w-0">
                <div className="w-12 h-12 rounded-2xl bg-profit/15 text-profit flex items-center justify-center font-black shrink-0">
                  <Wallet className="w-6 h-6" />
                </div>
                <div className="min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <h1 className="text-lg sm:text-xl font-black tracking-tight text-theme-primary">
                      Subscription Wallet
                    </h1>
                    <Badge variant="cyan" size="xs" icon={<Lock className="w-3 h-3" />}>
                      For subscriptions only
                    </Badge>
                  </div>
                  <p className="text-xs text-theme-muted mt-0.5">
                    Fund your wallet to subscribe to Verified Real Traders. If a trader does not win in 1 month, your money is refunded here so you can subscribe to another trader.
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-2.5 shrink-0 w-full md:w-auto">
                <Button
                  variant="primary"
                  size="sm"
                  onClick={() => setIsFundModalOpen(true)}
                  leftIcon={<PlusCircle className="w-4 h-4" />}
                  className="w-full md:w-auto"
                >
                  Fund Subscription Wallet
                </Button>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs font-mono-nums">
              <div className="surface-card p-3.5 rounded-xl border border-theme-subtle">
                <span className="text-[10px] uppercase font-bold text-theme-muted block font-sans">
                  Available Wallet Balance
                </span>
                <span className="text-2xl font-black text-profit block mt-1">
                  ${walletBalance.toFixed(2)}
                </span>
                <span className="text-[10px] text-theme-muted font-sans">
                  Ready to subscribe to any Verified Trader (refunds are credited here)
                </span>
              </div>

              <div className="surface-card p-3.5 rounded-xl border border-theme-subtle">
                <span className="text-[10px] uppercase font-bold text-theme-muted block font-sans">
                  Active Verified Providers
                </span>
                <span className="text-2xl font-black text-theme-primary block mt-1">
                  {activeSubs.length} Subscribed
                </span>
                <span className="text-[10px] text-profit font-sans font-semibold">
                  100% refunded to your wallet if trader doesn&apos;t win
                </span>
              </div>
            </div>
          </Card>

          {/* ── ACTIVE SUBSCRIPTIONS LIST ── */}
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-base font-bold text-theme-primary flex items-center gap-2">
                <span>Active Master Copiers</span>
                <Badge variant="profit" size="xs">
                  {activeSubs.length}
                </Badge>
              </h2>
            </div>

            {activeSubs.length > 0 ? (
              <div className="grid grid-cols-1 gap-4">
                {activeSubs.map((sub) => {
                  const isProportional = sub.lotSizingMode !== 'FIXED';
                  const isEscrowLocked = !sub.escrowStatus || sub.escrowStatus === 'LOCKED';

                  return (
                    <Card key={sub.id} hoverable padding="md" className="shadow-sm">
                      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 pb-4 border-b border-theme-subtle">
                        {/* Trader Info */}
                        <div className="flex items-center gap-3.5">
                          <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-[#00f576] to-[#00e5ff] flex items-center justify-center font-black text-base text-black shrink-0 shadow-md">
                            {sub.traderName?.slice(0, 2).toUpperCase() || 'TR'}
                          </div>
                          <div>
                            <div className="flex items-center gap-2 flex-wrap">
                              <h3 className="font-extrabold text-base text-theme-primary">
                                {sub.traderName}
                              </h3>
                              <Badge variant="profit" icon={<CheckCircle2 className="w-3 h-3" />}>
                                Active
                              </Badge>
                            </div>
                            <p className="text-xs text-theme-muted mt-0.5">{sub.strategyTitle}</p>
                          </div>
                        </div>

                        {/* MT5 Account Target */}
                        <div className="flex flex-wrap items-center gap-4 text-xs font-mono-nums">
                          <div className="surface-elevated px-3 py-1.5 rounded-xl border border-theme-subtle">
                            <span className="text-[10px] uppercase font-bold text-theme-muted block">Copying To</span>
                            <span className="font-bold text-theme-primary flex items-center gap-1.5 mt-0.5">
                              <Server className="w-3.5 h-3.5 text-profit" />
                              {sub.mt5Server} • #{sub.mt5Login}
                            </span>
                          </div>

                          <div className="surface-elevated px-3 py-1.5 rounded-xl border border-theme-subtle">
                            <span className="text-[10px] uppercase font-bold text-theme-muted block">Risk Sizing</span>
                            <span className="font-bold text-cyan flex items-center gap-1.5 mt-0.5">
                              {isProportional ? (
                                <>
                                  <Percent className="w-3.5 h-3.5" />
                                  Proportional ({sub.lotMultiplier || 1.0}x)
                                </>
                              ) : (
                                <>
                                  <Sliders className="w-3.5 h-3.5" />
                                  Fixed ({sub.lotSize} Lots)
                                </>
                              )}
                            </span>
                          </div>

                          <div className="surface-elevated px-3 py-1.5 rounded-xl border border-theme-subtle">
                            <span className="text-[10px] uppercase font-bold text-theme-muted block">Emergency Floor</span>
                            <span className="font-bold text-theme-primary mt-0.5 block">
                              ${sub.emergencyStopEquity || 500}
                            </span>
                          </div>
                        </div>
                      </div>

                      {/* Bottom Controls Bar */}
                      <div className="pt-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
                        <div className="flex items-center gap-4 text-theme-muted flex-wrap">
                          <span className="flex items-center gap-1.5">
                            <Calendar className="w-3.5 h-3.5 text-theme-muted" />
                            Subscribed: {sub.startDate ? new Date(sub.startDate).toLocaleDateString() : 'N/A'}
                          </span>
                          <span className="flex items-center gap-1.5 font-mono-nums">
                            <Clock className="w-3.5 h-3.5 text-theme-muted" />
                            30D Win-Guarantee Ends: {sub.expiryDate ? new Date(sub.expiryDate).toLocaleDateString() : '30 Days'}
                          </span>
                        </div>

                        <div className="flex items-center gap-2 flex-wrap">
                          {isEscrowLocked && (
                            <Button
                              variant="secondary"
                              size="xs"
                              isLoading={claimingSubId === sub.id}
                              onClick={() => handleClaimNoWinRefund(sub)}
                              leftIcon={<RotateCcw className="w-3.5 h-3.5 text-warning" />}
                            >
                              Trader Didn&apos;t Win (Refund ${sub.monthlyPrice} to Wallet)
                            </Button>
                          )}

                          <Link
                            href={`/dashboard/traders/${sub.strategyId}`}
                            className="px-3 py-1.5 rounded-xl surface-elevated text-theme-secondary hover:text-theme-primary text-xs font-bold transition-colors flex items-center gap-1"
                          >
                            <span>Inspect Trader</span>
                            <ExternalLink className="w-3 h-3" />
                          </Link>

                          <Button
                            variant="secondary"
                            size="xs"
                            onClick={() => openEditModal(sub)}
                            leftIcon={<Sliders className="w-3.5 h-3.5" />}
                          >
                            Risk Controls
                          </Button>
                        </div>
                      </div>
                    </Card>
                  );
                })}
              </div>
            ) : (
              <Card padding="lg" className="text-center space-y-4">
                <div className="w-14 h-14 rounded-2xl surface-elevated text-theme-muted flex items-center justify-center mx-auto">
                  <UserCheck className="w-7 h-7" />
                </div>
                <h3 className="text-base font-bold text-theme-primary">No Active Subscriptions</h3>
                <p className="text-xs text-theme-muted max-w-md mx-auto">
                  {walletBalance > 0
                    ? `You have $${walletBalance.toFixed(2)} in your wallet. Pick a verified trader to start copying, backed by our 30-day win guarantee.`
                    : 'Browse verified traders and start copying, backed by our 30-day win guarantee.'}
                </p>
                <Link
                  href="/browse-traders"
                  className="btn-cta px-5 py-2.5 rounded-xl text-xs font-bold inline-flex items-center gap-2 shadow-md"
                >
                  <Zap className="w-4 h-4" />
                  <span>Browse Verified Traders</span>
                </Link>
              </Card>
            )}
          </div>

          {/* ── COPY TRADER WALLET TRANSACTION HISTORY ── */}
          <Card className="space-y-3">
            <div className="flex items-center justify-between pb-3 border-b border-theme-subtle">
              <div>
                <h3 className="text-sm font-bold text-theme-primary flex items-center gap-2">
                  <Wallet className="w-4 h-4 text-profit" />
                  <span>Copy Trader Wallet History ({walletHistory.length})</span>
                </h3>
                <p className="text-[11px] text-theme-muted mt-0.5">
                  Your deposits, subscription payments and refunds.
                </p>
              </div>
            </div>

            {walletHistory.length === 0 ? (
              <div className="text-center py-8 text-xs text-theme-muted">
                No wallet transactions yet. Click &ldquo;Fund Subscription Wallet&rdquo; above to add credits.
              </div>
            ) : (
              <div className="overflow-x-auto -mx-4 px-4 sm:mx-0 sm:px-0">
                <table className="w-full min-w-[600px] text-left text-xs font-sans">
                  <thead>
                    <tr className="border-b border-theme-subtle text-theme-muted text-[10px] uppercase tracking-wider">
                      <th className="py-2.5 px-2.5 font-bold whitespace-nowrap">Date</th>
                      <th className="py-2.5 px-2.5 font-bold whitespace-nowrap">Type</th>
                      <th className="py-2.5 px-2.5 font-bold">Description</th>
                      <th className="py-2.5 px-2.5 font-bold whitespace-nowrap">Status</th>
                      <th className="py-2.5 px-2.5 font-bold text-right whitespace-nowrap">Amount</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-theme-subtle">
                    {walletHistory.map((tx) => (
                      <tr key={tx.id} className="hover:bg-[var(--bg-elevated)] transition-colors">
                        <td className="py-3 px-2.5 text-theme-muted font-mono-nums whitespace-nowrap">
                          {new Date(tx.createdAt).toLocaleDateString('en-US', {
                            month: 'short',
                            day: 'numeric',
                            year: 'numeric',
                          })}
                        </td>
                        <td className="py-3 px-2.5 whitespace-nowrap">
                          <Badge
                            variant={
                              tx.type === 'DEPOSIT'
                                ? 'profit'
                                : tx.type === 'REFUND'
                                ? 'cyan'
                                : 'neutral'
                            }
                            size="xs"
                          >
                            {tx.type === 'DEPOSIT'
                              ? 'WALLET FUNDED'
                              : tx.type === 'REFUND'
                              ? 'REFUND CREDIT'
                              : 'SUBSCRIPTION FEE'}
                          </Badge>
                        </td>
                        <td className="py-3 px-2.5 font-medium text-theme-primary min-w-[180px]">{tx.description}</td>
                        <td className="py-3 px-2.5 whitespace-nowrap">
                          <Badge variant="profit" size="xs">
                            {tx.status}
                          </Badge>
                        </td>
                        <td className="py-3 px-2.5 text-right font-mono-nums font-bold whitespace-nowrap">
                          <span className={tx.direction === 'CREDIT' ? 'text-profit' : 'text-theme-primary'}>
                            {tx.direction === 'CREDIT' ? '+' : '-'}${tx.amount.toFixed(2)}
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </Card>

          {/* ── PAST & REFUNDED SUBSCRIPTIONS ── */}
          {pastSubs.length > 0 && (
            <Card className="space-y-3">
              <h3 className="text-sm font-bold text-theme-primary">
                Past &amp; Refunded Subscriptions (30-Day Win-Guarantee Ledger)
              </h3>
              <div className="overflow-x-auto -mx-4 px-4 sm:mx-0 sm:px-0">
                <table className="w-full min-w-[580px] text-left text-xs font-sans">
                  <thead>
                    <tr className="border-b border-theme-subtle text-theme-muted text-[10px] uppercase tracking-wider">
                      <th className="py-2.5 px-2.5 font-bold whitespace-nowrap">Trader</th>
                      <th className="py-2.5 px-2.5 font-bold whitespace-nowrap">Strategy</th>
                      <th className="py-2.5 px-2.5 font-bold whitespace-nowrap">Fee</th>
                      <th className="py-2.5 px-2.5 font-bold whitespace-nowrap">Subscribed Date</th>
                      <th className="py-2.5 px-2.5 font-bold whitespace-nowrap">Outcome</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-theme-subtle">
                    {pastSubs.map((ps) => (
                      <tr key={ps.id} className="hover:bg-[var(--bg-elevated)] transition-colors">
                        <td className="py-3 px-2.5 font-bold text-theme-primary whitespace-nowrap">{ps.traderName}</td>
                        <td className="py-3 px-2.5 text-theme-secondary whitespace-nowrap">{ps.strategyTitle}</td>
                        <td className="py-3 px-2.5 font-mono-nums text-theme-primary whitespace-nowrap">${ps.monthlyPrice}</td>
                        <td className="py-3 px-2.5 text-theme-muted whitespace-nowrap">
                          {ps.startDate ? new Date(ps.startDate).toLocaleDateString() : 'N/A'}
                        </td>
                        <td className="py-3 px-2.5 whitespace-nowrap">
                          {ps.status === 'REFUNDED' ? (
                            <Badge variant="profit" size="xs">
                              REFUNDED TO WALLET (+${ps.monthlyPrice})
                            </Badge>
                          ) : (
                            <span className="px-2 py-0.5 rounded text-[10px] font-bold surface-elevated text-theme-muted">
                              {ps.status}
                            </span>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </Card>
          )}
        </div>
      </main>

      {/* ── FUND COPY TRADER WALLET MODAL (GLOBAL + NIGERIA LOCAL VIA FLUTTERWAVE) ── */}
      <Modal
        isOpen={isFundModalOpen}
        onClose={() => {
          setIsFundModalOpen(false);
          setFundError('');
        }}
        title="Fund Subscription Wallet"
        description="Add credits using Flutterwave. All funds are deposited in USD to copy Verified Traders."
      >
        <form onSubmit={handleFundWallet} className="space-y-4 text-xs py-1">
          {/* Current Balance */}
          <div className="p-3 rounded-xl surface-elevated border border-theme-subtle flex items-center justify-between">
            <span className="text-theme-muted">Current Wallet Balance:</span>
            <span className="text-base font-black font-mono-nums text-profit">
              ${walletBalance.toFixed(2)}
            </span>
          </div>

          {fundError && (
            <div className="p-3 rounded-xl badge-loss text-xs font-semibold flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{fundError}</span>
            </div>
          )}

          {/* Payment Method / Currency Selector (Global vs Nigeria Local) */}
          <div className="space-y-2">
            <label className="text-[10px] uppercase font-bold text-theme-muted block">
              Choose Payment Method
            </label>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setFundCurrency('USD')}
                className={`p-3 rounded-xl border text-left cursor-pointer transition-all ${
                  fundCurrency === 'USD'
                    ? 'border-profit bg-profit/10 text-theme-primary font-bold shadow-sm'
                    : 'border-theme-subtle surface-elevated text-theme-muted hover:border-theme-subtle/80'
                }`}
              >
                <div className="flex items-center gap-1.5 text-xs font-bold text-theme-primary mb-1">
                  <Globe className={`w-4 h-4 ${fundCurrency === 'USD' ? 'text-profit' : 'text-theme-muted'}`} />
                  <span>USD (Global)</span>
                </div>
                <p className="text-[10px] text-theme-muted leading-tight">
                  Cards (Visa, MC, Amex), Apple Pay, Google Pay
                </p>
              </button>

              <button
                type="button"
                onClick={() => setFundCurrency('NGN')}
                className={`p-3 rounded-xl border text-left cursor-pointer transition-all ${
                  fundCurrency === 'NGN'
                    ? 'border-profit bg-profit/10 text-theme-primary font-bold shadow-sm'
                    : 'border-theme-subtle surface-elevated text-theme-muted hover:border-theme-subtle/80'
                }`}
              >
                <div className="flex items-center gap-1.5 text-xs font-bold text-theme-primary mb-1">
                  <Building2 className={`w-4 h-4 ${fundCurrency === 'NGN' ? 'text-profit' : 'text-theme-muted'}`} />
                  <span>NGN (Nigeria)</span>
                </div>
                <p className="text-[10px] text-theme-muted leading-tight">
                  Local Bank Transfer, USSD, or Naira Card
                </p>
              </button>
            </div>
          </div>

          {/* Presets */}
          <div>
            <label className="text-[10px] uppercase tracking-wider font-semibold text-theme-muted block mb-1.5">
              Quick Credit Presets ($ USD)
            </label>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 font-mono-nums">
              {[50, 100, 200, 500].map((preset) => (
                <button
                  key={preset}
                  type="button"
                  onClick={() => setFundAmount(preset)}
                  className={`py-2 rounded-xl border text-center cursor-pointer font-bold transition-all text-xs ${
                    fundAmount === preset
                      ? 'badge-profit border-profit'
                      : 'surface-elevated border-theme-subtle text-theme-muted hover:border-profit/40'
                  }`}
                >
                  +${preset}
                </button>
              ))}
            </div>
          </div>

          {/* Custom Deposit Amount */}
          <div>
            <label className="text-[10px] uppercase tracking-wider font-semibold text-theme-muted block mb-1">
              Deposit Amount ($ USD)
            </label>
            <div className="relative">
              <span className="absolute left-3 top-1/2 -translate-y-1/2 text-theme-muted font-bold">$</span>
              <input
                type="number"
                min="5"
                step="1"
                required
                value={fundAmount || ''}
                onChange={(e) => setFundAmount(Math.max(0, Number(e.target.value)))}
                placeholder="e.g. 50"
                className="w-full pl-7 pr-3 py-2 rounded-xl border border-theme-subtle bg-[var(--bg-base)] text-base sm:text-xs font-mono-nums text-theme-primary focus:outline-none focus:border-[var(--border-focus)] transition-colors"
              />
            </div>
          </div>

          {/* Dynamic Summary Card */}
          <div className="p-3.5 rounded-xl surface-elevated border border-theme-subtle space-y-2">
            {fundCurrency === 'NGN' ? (
              <>
                <div className="flex items-center justify-between text-xs pb-1.5 border-b border-theme-subtle">
                  <span className="text-theme-muted">Exchange Rate:</span>
                  <span className="font-mono-nums text-theme-primary font-bold">1 USD = ₦{USD_TO_NGN_RATE.toLocaleString()} NGN</span>
                </div>
                <div className="flex items-center justify-between text-xs pb-1.5 border-b border-theme-subtle">
                  <span className="text-theme-muted">Charged in Naira via Flutterwave:</span>
                  <span className="font-mono-nums text-theme-primary font-bold">
                    ₦{(fundAmount * USD_TO_NGN_RATE).toLocaleString()} NGN
                  </span>
                </div>
                <div className="flex items-center justify-between text-xs pt-0.5">
                  <span className="font-bold text-theme-primary">Credited to Your Wallet:</span>
                  <span className="text-base font-black font-mono-nums text-profit">
                    +${(fundAmount || 0).toFixed(2)} USD
                  </span>
                </div>
                <p className="text-[10px] text-theme-muted italic pt-1">
                  *Pay with Nigerian bank transfer, USSD, or local card. Once verified, ${(fundAmount || 0).toFixed(2)} USD is added to your AlphaSync balance.
                </p>
              </>
            ) : (
              <>
                <div className="flex items-center justify-between text-xs pb-1.5 border-b border-theme-subtle">
                  <span className="text-theme-muted">Charged via Flutterwave:</span>
                  <span className="font-mono-nums text-theme-primary font-bold">${(fundAmount || 0).toFixed(2)} USD</span>
                </div>
                <div className="flex items-center justify-between text-xs pt-0.5">
                  <span className="font-bold text-theme-primary">Credited to Your Wallet:</span>
                  <span className="text-base font-black font-mono-nums text-profit">
                    +${(fundAmount || 0).toFixed(2)} USD
                  </span>
                </div>
                <p className="text-[10px] text-theme-muted italic pt-1">
                  *Pay with any international Visa, Mastercard, American Express card, Apple Pay, or Google Pay.
                </p>
              </>
            )}
          </div>

          <div className="flex items-center justify-center gap-1.5 text-[10px] text-theme-muted pt-1">
            <ShieldCheck className="w-3.5 h-3.5 text-profit" />
            <span>256-bit encrypted checkout powered by Flutterwave</span>
          </div>

          <ModalFooter>
            <Button
              type="button"
              variant="secondary"
              size="sm"
              className="w-full sm:w-auto"
              onClick={() => {
                setIsFundModalOpen(false);
                setFundError('');
              }}
            >
              Cancel
            </Button>
            <Button
              type="submit"
              variant="primary"
              size="sm"
              className="w-full sm:w-auto"
              isLoading={funding}
              disabled={funding || !fundAmount || fundAmount < 5}
              icon={<CreditCard className="w-3.5 h-3.5" />}
            >
              {fundCurrency === 'NGN'
                ? `Pay ₦${(fundAmount * USD_TO_NGN_RATE).toLocaleString()} with Flutterwave`
                : `Pay $${fundAmount || 0} USD with Flutterwave`}
            </Button>
          </ModalFooter>
        </form>
      </Modal>

      {/* ── EDIT RISK SETTINGS MODAL ── */}
      <Modal
        isOpen={!!editingSub}
        onClose={() => setEditingSub(null)}
        title="Configure Copier Risk"
        description={editingSub ? `Customizing execution rules for ${editingSub.traderName} (${editingSub.strategyTitle})` : undefined}
      >
        <div className="space-y-4 py-2">
          {/* Sizing Mode Tabs */}
          <div className="space-y-2">
            <label className="text-[11px] uppercase tracking-wider font-semibold text-theme-muted block">
              Lot Sizing Mode
            </label>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setEditMode('PROPORTIONAL')}
                className={`p-3 rounded-xl border text-left text-xs transition-all cursor-pointer ${
                  editMode === 'PROPORTIONAL'
                    ? 'border-profit bg-profit/10 text-theme-primary font-bold shadow-sm'
                    : 'border-theme-subtle surface-elevated text-theme-muted'
                }`}
              >
                <div className="flex items-center gap-1.5 text-xs font-extrabold text-profit mb-1">
                  <Percent className="w-3.5 h-3.5" />
                  Proportional (Recommended)
                </div>
                <p className="text-[11px] text-theme-muted leading-relaxed">
                  Auto-scales lot size based on your account balance relative to the master trader.
                </p>
              </button>

              <button
                type="button"
                onClick={() => setEditMode('FIXED')}
                className={`p-3 rounded-xl border text-left text-xs transition-all cursor-pointer ${
                  editMode === 'FIXED'
                    ? 'border-profit bg-profit/10 text-theme-primary font-bold shadow-sm'
                    : 'border-theme-subtle surface-elevated text-theme-muted'
                }`}
              >
                <div className="flex items-center gap-1.5 text-xs font-extrabold text-cyan mb-1">
                  <Sliders className="w-3.5 h-3.5" />
                  Fixed Lot Size
                </div>
                <p className="text-[11px] text-theme-muted leading-relaxed">
                  Copies all mirrored trades at an exact static lot volume regardless of master size.
                </p>
              </button>
            </div>
          </div>

          {editMode === 'PROPORTIONAL' ? (
            <div className="space-y-1.5">
              <div className="flex justify-between items-center text-xs">
                <label className="text-[11px] uppercase tracking-wider font-semibold text-theme-muted">
                  Lot Multiplier
                </label>
                <span className="font-mono-nums font-black text-profit">{editMultiplier}x</span>
              </div>
              <input
                type="range"
                min="0.25"
                max="3.0"
                step="0.25"
                value={editMultiplier}
                onChange={(e) => setEditMultiplier(parseFloat(e.target.value))}
                className="w-full accent-[var(--profit)]"
              />
              <div className="flex justify-between text-[10px] text-theme-muted font-mono-nums">
                <span>0.25x (Safe)</span>
                <span>1.0x (Standard)</span>
                <span>3.0x (Aggressive)</span>
              </div>
            </div>
          ) : (
            <Input
              label="Fixed Volume (Lots)"
              type="number"
              step="0.01"
              min="0.01"
              max="10.0"
              value={editFixedLot}
              onChange={(e) => setEditFixedLot(parseFloat(e.target.value) || 0.01)}
            />
          )}

          <Input
            label="Emergency Equity Floor ($)"
            helperText="Halts copying if account equity drops below"
            type="number"
            step="50"
            min="0"
            value={editEquityStop}
            onChange={(e) => setEditEquityStop(parseFloat(e.target.value) || 0)}
          />

          <Input
            label="Maximum Simultaneous Open Trades"
            helperText={`${editMaxTrades} Trades max`}
            type="number"
            min="1"
            max="20"
            value={editMaxTrades}
            onChange={(e) => setEditMaxTrades(parseInt(e.target.value) || 1)}
          />
        </div>

        <ModalFooter>
          <Button variant="secondary" size="sm" className="w-full sm:w-auto" onClick={() => setEditingSub(null)}>
            Cancel
          </Button>
          <Button
            size="sm"
            className="w-full sm:w-auto"
            onClick={handleSaveRisk}
            leftIcon={saveSuccess ? <CheckCircle2 className="w-3.5 h-3.5" /> : undefined}
          >
            {saveSuccess ? 'Saved!' : 'Save Risk Controls'}
          </Button>
        </ModalFooter>
      </Modal>

      {/* ── SUBSCRIBE DRAWER ── */}
      {selectedStrategyForSubscribe && (
        <SubscribeDrawer
          strategy={selectedStrategyForSubscribe}
          isOpen={isSubscribeDrawerOpen}
          onClose={() => {
            setIsSubscribeDrawerOpen(false);
            setSelectedStrategyForSubscribe(null);
          }}
          onSuccess={() => {
            refreshData();
          }}
        />
      )}
    </div>
  );
}

