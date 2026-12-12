'use client';

import React, { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { MotionConfig, motion } from 'framer-motion';
import { Bot, RefreshCw, Sliders } from 'lucide-react';
import { useAuth } from '@/context/AuthContext';
import { useTrading } from '@/context/TradingContext';
import { useCopierAccounts } from '@/lib/queries';
import CopierTopNav from '@/components/copier/CopierTopNav';
import { BuySyncAgentModal } from '@/components/copier/BuySyncAgentModal';
import NotificationDrawer from '@/components/dashboard/NotificationDrawer';
import LiveReplicationToast from '@/components/dashboard/LiveReplicationToast';
import { FundWalletModal } from './FundWalletModal';
import { RiskControlsModal } from './RiskControlsModal';
import {
  LotSizingMode,
  Subscription,
  SyncAgentItem,
  WalletTransactionItem,
} from '@/types';

const USD_TO_NGN_RATE = 1600;
const QUICK_AMOUNTS = [10, 20, 50];

function formatShortDate(isoDate?: string): string {
  if (!isoDate) return '';
  const d = new Date(isoDate);
  if (Number.isNaN(d.getTime())) return '';
  return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
}

function formatMoney(value: number): string {
  return Math.abs(value).toLocaleString('en-US', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
}

function formatHistoryRow(tx: WalletTransactionItem): {
  title: string;
  subtitle: string;
  isCredit: boolean;
} {
  const datePart = formatShortDate(tx.createdAt);
  const isCredit = tx.direction === 'CREDIT';

  if (tx.type === 'DEPOSIT') {
    const method = tx.reference?.startsWith('FLW-')
      ? 'Card'
      : tx.reference?.startsWith('SANDBOX-')
        ? 'Card'
        : 'Deposit';
    return {
      title: 'Added money',
      subtitle: datePart ? `${datePart} · ${method}` : method,
      isCredit: true,
    };
  }

  if (tx.type === 'AGENT_PURCHASE') {
    const cleanTitle = tx.description
      ? tx.description
          .replace(/^Purchased\s+/i, 'Bought ')
          .replace(/\s*\([^)]*\)\s*/g, ' ')
          .trim()
      : 'Bought Sync Agent';
    return {
      title: cleanTitle,
      subtitle: datePart || 'Agent payment',
      isCredit: false,
    };
  }

  if (tx.type === 'SUBSCRIPTION_PAYMENT') {
    return {
      title: tx.description || 'Leader subscription',
      subtitle: datePart || 'Subscription',
      isCredit: false,
    };
  }

  if (tx.type === 'REFUND') {
    return {
      title: tx.description || 'Refund',
      subtitle: datePart || 'Refunded',
      isCredit: true,
    };
  }

  return {
    title: tx.description || tx.type.replace(/_/g, ' '),
    subtitle: datePart,
    isCredit,
  };
}

export default function WalletView() {
  const { user } = useAuth();
  const {
    subscriptions,
    walletBalance,
    walletHistory,
    fundCopierWallet,
    updateSubscriptionRiskSettings,
    refreshData,
  } = useTrading();

  const { data: accountsData, refetch: refetchAccounts } = useCopierAccounts();
  const agents = useMemo(
    () => (accountsData?.agents || []) as SyncAgentItem[],
    [accountsData?.agents]
  );
  const agentPrice = accountsData?.agentPrice ?? 10;

  const [refreshing, setRefreshing] = useState(false);
  const [showAllHistory, setShowAllHistory] = useState(false);
  const [isNotificationOpen, setIsNotificationOpen] = useState(false);

  // Add Money modal
  const [isFundModalOpen, setIsFundModalOpen] = useState(false);
  const [fundAmount, setFundAmount] = useState<number>(20);
  const [funding, setFunding] = useState(false);
  const [fundCurrency, setFundCurrency] = useState<'USD' | 'NGN'>('USD');
  const [fundError, setFundError] = useState('');

  // Renew / Buy Sync Agent modal
  const [showAgentModal, setShowAgentModal] = useState(false);
  const [renewTarget, setRenewTarget] = useState<SyncAgentItem | null>(null);

  // Edit risk controls modal
  const [editingSub, setEditingSub] = useState<Subscription | null>(null);
  const [editMode, setEditMode] = useState<LotSizingMode>('PROPORTIONAL');
  const [editMultiplier, setEditMultiplier] = useState<number>(1.0);
  const [editFixedLot, setEditFixedLot] = useState<number>(0.05);
  const [editEquityStop, setEditEquityStop] = useState<number>(500);
  const [editMaxTrades, setEditMaxTrades] = useState<number>(3);
  const [saveSuccess, setSaveSuccess] = useState(false);

  // Flutterwave v3 checkout script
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

  const activeAgents = useMemo(
    () =>
      agents
        .filter((a) => a.status === 'ACTIVE')
        .sort(
          (a, b) =>
            new Date(a.expiryDate).getTime() - new Date(b.expiryDate).getTime()
        ),
    [agents]
  );

  const activeSubs = useMemo(
    () => subscriptions.filter((s) => s.status === 'ACTIVE'),
    [subscriptions]
  );

  const safeBalance = Number.isFinite(walletBalance) ? walletBalance : 0;

  // Dynamic balance runway copy ("Enough for 4 months of 1 agent")
  const runwayText = useMemo(() => {
    const countForCalc = Math.max(1, activeAgents.length);
    const monthlyCost = countForCalc * agentPrice;
    if (safeBalance < agentPrice) {
      const needed = Math.max(0, agentPrice - safeBalance);
      return `Add $${needed.toFixed(2)} to cover 1 agent for a month`;
    }
    const months = Math.floor(safeBalance / monthlyCost);
    if (months >= 1) {
      return `Enough for ${months} ${months === 1 ? 'month' : 'months'} of ${countForCalc} ${
        countForCalc === 1 ? 'agent' : 'agents'
      }`;
    }
    const coveredAgents = Math.floor(safeBalance / agentPrice);
    return `Enough for ${coveredAgents} ${coveredAgents === 1 ? 'agent' : 'agents'} next month`;
  }, [safeBalance, activeAgents.length, agentPrice]);

  const handleRefresh = async () => {
    setRefreshing(true);
    try {
      await Promise.all([refreshData(), refetchAccounts()]);
    } finally {
      setTimeout(() => setRefreshing(false), 400);
    }
  };

  const openQuickAdd = (amount: number) => {
    setFundError('');
    setFundAmount(amount);
    setIsFundModalOpen(true);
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
    const chargedAmount = isNgn
      ? Math.round(fundAmount * USD_TO_NGN_RATE)
      : fundAmount;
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
          payment_options: isNgn
            ? 'banktransfer, card, ussd'
            : 'card, applepay, googlepay',
          customer: {
            email: user?.email || 'copier@alphasync.io',
            name: user?.name || 'AlphaSync Copier',
          },
          customizations: {
            title: 'AlphaSync Wallet',
            description: `Add $${fundAmount} USD to AlphaSync Wallet (${
              isNgn ? `₦${chargedAmount.toLocaleString()} NGN` : `$${fundAmount} USD`
            })`,
            logo: 'https://alphasync.io/favicon.ico',
          },
          callback: async function (response: {
            transaction_id?: string | number;
            tx_ref?: string;
          }) {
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
              setFundError(
                err instanceof Error ? err.message : 'Failed to credit wallet'
              );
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

    // Sandbox / local test fallback when Flutterwave public key is not set
    setTimeout(async () => {
      try {
        await fundCopierWallet(fundAmount, {
          paymentRef: `SANDBOX-${txRef}`,
          currency: fundCurrency,
          paidAmount: chargedAmount,
        });
        setIsFundModalOpen(false);
      } catch (err: unknown) {
        setFundError(
          err instanceof Error ? err.message : 'Failed to fund wallet'
        );
      } finally {
        setFunding(false);
      }
    }, 1000);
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

  const visibleHistory = showAllHistory
    ? walletHistory
    : walletHistory.slice(0, 6);

  const hasUpcoming = activeAgents.length > 0 || activeSubs.length > 0;

  return (
    <MotionConfig reducedMotion="user">
      <div className="min-h-screen bg-[#FAF7F0] text-[#111614] antialiased selection:bg-[#FACC15]/40 selection:text-[#111614]">
        <CopierTopNav onOpenNotifications={() => setIsNotificationOpen(true)} />

        <main className="mx-auto w-full max-w-5xl px-4 pb-28 pt-6 sm:px-6 sm:pt-8 md:pb-16 lg:px-8">
          {/* Header Row */}
          <div className="flex items-start justify-between gap-3">
            <div>
              <h1 className="text-3xl font-extrabold tracking-tight text-[#111614] sm:text-4xl">
                Wallet
              </h1>
              <p className="mt-1 text-sm text-[#5F6862]">
                Money here pays for your agents.
              </p>
            </div>

            <motion.button
              type="button"
              whileTap={{ scale: 0.94 }}
              onClick={() => void handleRefresh()}
              disabled={refreshing}
              aria-label="Refresh wallet"
              className="mt-1 flex size-10 shrink-0 items-center justify-center rounded-full border border-[#E5DFD1] bg-white text-[#5F6862] shadow-xs transition-colors hover:border-[#0B5B37]/40 hover:text-[#0B5B37] disabled:opacity-50 cursor-pointer"
            >
              <RefreshCw
                aria-hidden="true"
                className={`size-4 ${refreshing ? 'animate-spin' : ''}`}
              />
            </motion.button>
          </div>

          {/* Responsive Layout: Mobile single column matching mockup, Desktop 2-column split */}
          <div className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-12 lg:items-start lg:gap-7">
            {/* LEFT COLUMN: Balance Hero Card + Quick Presets */}
            <div className="space-y-4 lg:col-span-5">
              {/* Forest-Green Balance Hero Card */}
              <motion.section
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.3, ease: [0.22, 1, 0.36, 1] }}
                className="relative overflow-hidden rounded-3xl bg-[#0B5B37] p-6 text-white shadow-sm"
              >
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute -right-12 -top-12 size-40 rounded-full bg-white/7"
                />

                <p className="relative text-xs font-semibold text-white/80">
                  Wallet balance
                </p>
                <p className="relative mt-1 font-display font-mono-nums text-4xl font-extrabold tracking-tight text-white sm:text-5xl">
                  ${formatMoney(safeBalance)}
                </p>
                <p className="relative mt-2 text-xs font-medium text-white/80">
                  {runwayText}
                </p>

                <motion.button
                  type="button"
                  whileTap={{ scale: 0.98 }}
                  onClick={() => openQuickAdd(20)}
                  className="relative mt-5 h-12 w-full rounded-full bg-[#F7C948] text-sm font-extrabold text-[#111614] shadow-xs transition-colors hover:bg-[#EFC03B] cursor-pointer"
                >
                  Add money
                </motion.button>
              </motion.section>

              {/* Quick Top-Up Buttons (+$10 / +$20 / +$50) */}
              <div className="grid grid-cols-3 gap-2.5">
                {QUICK_AMOUNTS.map((amount) => (
                  <motion.button
                    key={amount}
                    type="button"
                    whileTap={{ scale: 0.96 }}
                    onClick={() => openQuickAdd(amount)}
                    className="h-11 rounded-full border border-[#DDD7C8] bg-white font-mono-nums text-sm font-extrabold text-[#111614] shadow-xs transition-colors hover:border-[#0B5B37]/45 hover:text-[#0B5B37] cursor-pointer"
                  >
                    +${amount}
                  </motion.button>
                ))}
              </div>

              {/* Desktop Footnote (Hidden on mobile so mobile shows it at bottom like mockup) */}
              <p className="hidden text-xs leading-relaxed text-[#6B726D] lg:block">
                Your trading profit stays in your MT5 account. Wallet credits are used for Sync Agents and leader subscriptions. Trading has risk.
              </p>
            </div>

            {/* RIGHT COLUMN: Coming up + History */}
            <div className="space-y-6 lg:col-span-7">
              {/* Coming up */}
              <section>
                <div className="mb-3 flex items-center justify-between gap-2">
                  <h2 className="text-lg font-extrabold text-[#111614]">Coming up</h2>
                  <Link
                    href="/my-mt5-accounts"
                    className="text-xs font-bold text-[#0B5B37] hover:underline"
                  >
                    Manage agents
                  </Link>
                </div>

                <div className="overflow-hidden rounded-3xl border border-[#E7E1D3] bg-white shadow-xs">
                  {hasUpcoming ? (
                    <div className="divide-y divide-[#F1ECE1]">
                      {/* Upcoming Sync Agent Renewals */}
                      {activeAgents.map((ag) => (
                        <div
                          key={ag.id}
                          className="flex items-center justify-between gap-3 px-5 py-4"
                        >
                          <div className="min-w-0">
                            <p className="truncate text-sm font-extrabold text-[#111614]">
                              {ag.label} payment
                            </p>
                            <div className="mt-0.5 flex items-center gap-2 text-xs text-[#6B726D]">
                              <span>{formatShortDate(ag.expiryDate)}</span>
                              <button
                                type="button"
                                onClick={() => {
                                  setRenewTarget(ag);
                                  setShowAgentModal(true);
                                }}
                                className="font-bold text-[#0B5B37] hover:underline cursor-pointer"
                              >
                                Renew early
                              </button>
                            </div>
                          </div>

                          <span className="shrink-0 font-mono-nums text-sm font-extrabold text-[#111614]">
                            -${formatMoney(ag.priceUsd || agentPrice)}
                          </span>
                        </div>
                      ))}

                      {/* Active Leader Subscriptions */}
                      {activeSubs.map((sub) => (
                        <div
                          key={sub.id}
                          className="flex items-center justify-between gap-3 px-5 py-4"
                        >
                          <div className="min-w-0">
                            <p className="truncate text-sm font-extrabold text-[#111614]">
                              Copying {sub.traderName}
                            </p>
                            <div className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-[#6B726D]">
                              <span>Renews {formatShortDate(sub.expiryDate)}</span>
                              <button
                                type="button"
                                onClick={() => openEditModal(sub)}
                                className="inline-flex items-center gap-1 font-bold text-[#0B5B37] hover:underline cursor-pointer"
                              >
                                <Sliders className="size-3" />
                                <span>Risk settings</span>
                              </button>
                            </div>
                          </div>

                          <span className="shrink-0 font-mono-nums text-sm font-extrabold text-[#111614]">
                            -${formatMoney(sub.monthlyPrice || 0)}
                          </span>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <div className="flex flex-wrap items-center justify-between gap-3 px-5 py-5">
                      <div>
                        <p className="text-sm font-extrabold text-[#111614]">
                          No upcoming payments
                        </p>
                        <p className="mt-0.5 text-xs text-[#6B726D]">
                          Get a Sync Agent (${agentPrice.toFixed(0)}/mo) when you&apos;re ready to copy a leader.
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          setRenewTarget(null);
                          setShowAgentModal(true);
                        }}
                        className="inline-flex h-9 items-center gap-1.5 rounded-full bg-[#F7C948] px-4 text-xs font-extrabold text-[#111614] transition-colors hover:bg-[#EFC03B] cursor-pointer"
                      >
                        <Bot className="size-3.5" />
                        <span>Get agent</span>
                      </button>
                    </div>
                  )}
                </div>
              </section>

              {/* History */}
              <section>
                <div className="mb-3 flex items-center justify-between gap-2">
                  <h2 className="text-lg font-extrabold text-[#111614]">History</h2>
                  {walletHistory.length > 6 && (
                    <button
                      type="button"
                      onClick={() => setShowAllHistory((prev) => !prev)}
                      className="text-xs font-bold text-[#0B5B37] hover:underline cursor-pointer"
                    >
                      {showAllHistory
                        ? 'Show less'
                        : `See all (${walletHistory.length})`}
                    </button>
                  )}
                </div>

                <div className="overflow-hidden rounded-3xl border border-[#E7E1D3] bg-white shadow-xs">
                  {visibleHistory.length > 0 ? (
                    <div className="divide-y divide-[#F1ECE1]">
                      {visibleHistory.map((tx) => {
                        const row = formatHistoryRow(tx);
                        return (
                          <div
                            key={tx.id}
                            className="flex items-center justify-between gap-3 px-5 py-4"
                          >
                            <div className="min-w-0">
                              <p className="truncate text-sm font-extrabold text-[#111614]">
                                {row.title}
                              </p>
                              <p className="mt-0.5 text-xs text-[#6B726D]">
                                {row.subtitle}
                              </p>
                            </div>

                            <span
                              className={`shrink-0 font-mono-nums text-sm font-extrabold ${
                                row.isCredit ? 'text-[#0B5B37]' : 'text-[#111614]'
                              }`}
                            >
                              {row.isCredit
                                ? `+$${formatMoney(tx.amount)}`
                                : `-$${formatMoney(tx.amount)}`}
                            </span>
                          </div>
                        );
                      })}
                    </div>
                  ) : (
                    <div className="px-5 py-8 text-center">
                      <p className="text-sm font-extrabold text-[#111614]">
                        No wallet activity yet
                      </p>
                      <p className="mt-1 text-xs text-[#6B726D]">
                        Top-ups, agent payments, and leader subscriptions will appear here.
                      </p>
                    </div>
                  )}
                </div>
              </section>

              {/* Mobile Footnote (Matches screenshot) */}
              <p className="text-xs leading-relaxed text-[#6B726D] lg:hidden">
                Your trading profit stays in your MT5 account. Trading has risk.
              </p>
            </div>
          </div>
        </main>

        {/* Modals */}
        <FundWalletModal
          isOpen={isFundModalOpen}
          onClose={() => {
            setIsFundModalOpen(false);
            setFundError('');
          }}
          walletBalance={safeBalance}
          fundAmount={fundAmount}
          onFundAmountChange={setFundAmount}
          fundCurrency={fundCurrency}
          onFundCurrencyChange={setFundCurrency}
          usdToNgnRate={USD_TO_NGN_RATE}
          funding={funding}
          fundError={fundError}
          onSubmit={handleFundWallet}
        />

        <RiskControlsModal
          subscription={editingSub}
          onClose={() => setEditingSub(null)}
          editMode={editMode}
          onEditModeChange={setEditMode}
          editMultiplier={editMultiplier}
          onEditMultiplierChange={setEditMultiplier}
          editFixedLot={editFixedLot}
          onEditFixedLotChange={setEditFixedLot}
          editEquityStop={editEquityStop}
          onEditEquityStopChange={setEditEquityStop}
          editMaxTrades={editMaxTrades}
          onEditMaxTradesChange={setEditMaxTrades}
          saveSuccess={saveSuccess}
          onSave={handleSaveRisk}
        />

        <BuySyncAgentModal
          isOpen={showAgentModal}
          onClose={() => {
            setShowAgentModal(false);
            setRenewTarget(null);
          }}
          agentPrice={agentPrice}
          renewTarget={renewTarget}
          onPurchased={() => {
            void refetchAccounts();
          }}
        />

        <NotificationDrawer
          isOpen={isNotificationOpen}
          onClose={() => setIsNotificationOpen(false)}
        />
        <LiveReplicationToast />
      </div>
    </MotionConfig>
  );
}
