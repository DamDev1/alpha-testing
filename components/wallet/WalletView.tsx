'use client';

import React, { Suspense, useEffect, useState } from 'react';
import Link from 'next/link';
import { useAuth } from '@/context/AuthContext';
import { useTrading } from '@/context/TradingContext';
import DashboardSidebar from '@/components/dashboard/Sidebar';
import { Button } from '@/components/ui';
import { LotSizingMode, Subscription } from '@/types';
import { PlusCircle, RefreshCw } from 'lucide-react';
import { WalletBalanceCard } from './WalletBalanceCard';
import { ActiveSubscriptionsList } from './ActiveSubscriptionsList';
import { WalletHistorySection } from './WalletHistorySection';
import { FundWalletModal } from './FundWalletModal';
import { RiskControlsModal } from './RiskControlsModal';

const USD_TO_NGN_RATE = 1600;

export default function WalletView() {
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

  // Fund Copy Trader Wallet modal (Fund-Only, Non-Withdrawable)
  const [isFundModalOpen, setIsFundModalOpen] = useState(false);
  const [fundAmount, setFundAmount] = useState<number>(100);
  const [funding, setFunding] = useState(false);
  const [fundCurrency, setFundCurrency] = useState<'USD' | 'NGN'>('USD');
  const [fundError, setFundError] = useState('');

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
            description: `Deposit $${fundAmount} USD into AlphaSync Wallet (${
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
      <Suspense fallback={<div className="w-64 bg-[var(--bg-surface)] hidden lg:block" />}>
        <DashboardSidebar currentTab="wallet" setCurrentTab={() => {}} />
      </Suspense>

      <main className="flex-1 min-w-0 overflow-x-clip lg:ml-64 pt-14 pb-20 lg:pt-0 lg:pb-0 min-h-screen flex flex-col">
        {/* Clean Single-Row Sub-Header */}
        <header className="border-b border-theme-subtle bg-[var(--bg-surface)]/80 backdrop-blur-md px-4 sm:px-8 py-3 flex items-center justify-between gap-2 sticky top-14 lg:top-0 z-20">
          <div className="flex min-w-0 items-center gap-2">
            <Link
              href="/dashboard"
              className="hidden sm:inline-flex text-xs text-theme-muted hover:text-theme-primary transition-colors items-center gap-1 font-semibold shrink-0"
            >
              Dashboard
            </Link>
            <span className="hidden sm:inline text-theme-muted text-xs shrink-0">/</span>
            <span className="text-xs font-bold text-theme-primary truncate">
              Wallet<span className="hidden sm:inline"> &amp; Subscriptions</span>
            </span>
          </div>

          <div className="flex shrink-0 items-center gap-2">
            <Button
              variant="secondary"
              size="xs"
              onClick={handleRefresh}
              isLoading={refreshing}
              leftIcon={
                <RefreshCw className={`w-3.5 h-3.5 ${refreshing ? 'animate-spin text-profit' : ''}`} />
              }
            >
              <span className="hidden sm:inline">Refresh</span>
            </Button>

            <Button
              variant="primary"
              size="xs"
              onClick={() => setIsFundModalOpen(true)}
              leftIcon={<PlusCircle className="w-3.5 h-3.5" />}
            >
              <span>Fund Wallet</span>
            </Button>
          </div>
        </header>

        <div className="flex-1 p-3.5 sm:p-6 lg:p-8 max-w-6xl w-full mx-auto space-y-5 sm:space-y-6">
          <WalletBalanceCard
            walletBalance={walletBalance}
            activeCount={activeSubs.length}
            onFundClick={() => setIsFundModalOpen(true)}
          />

          <ActiveSubscriptionsList
            subscriptions={activeSubs}
            walletBalance={walletBalance}
            claimingSubId={claimingSubId}
            onClaimRefund={(sub) => void handleClaimNoWinRefund(sub)}
            onEditRisk={openEditModal}
          />

          <WalletHistorySection
            walletHistory={walletHistory}
            pastSubscriptions={pastSubs}
          />
        </div>
      </main>

      <FundWalletModal
        isOpen={isFundModalOpen}
        onClose={() => {
          setIsFundModalOpen(false);
          setFundError('');
        }}
        walletBalance={walletBalance}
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
    </div>
  );
}
