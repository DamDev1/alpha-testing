'use client';

import React, { useState, useEffect, useRef } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useTrading } from '@/context/TradingContext';
import { useCopierAccounts } from '@/lib/queries';
import { TraderStrategy } from '@/types';
import { DashboardTab } from '@/components/dashboard/Sidebar';
import CopierSidebar from '@/components/copier/CopierSidebar';
import CopierOverview from '@/components/dashboard/CopierOverview';
import CopierMT5Setup from '@/components/dashboard/CopierMT5Setup';
import BrowseTraders from '@/components/dashboard/BrowseTraders';
import MySubscriptions from '@/components/dashboard/MySubscriptions';
import MyTrades from '@/components/dashboard/MyTrades';
import SubscribeDrawer from '@/components/dashboard/SubscribeDrawer';
import NotificationDrawer from '@/components/dashboard/NotificationDrawer';
import LiveReplicationToast from '@/components/dashboard/LiveReplicationToast';
import { BuySyncAgentModal } from '@/components/copier/BuySyncAgentModal';
import {
  AlertCircle,
  Bell,
  Bot,
  CheckCircle2,
  Compass,
  Info,
  Link2,
  X,
} from 'lucide-react';

export default function CopierPortal() {
  const router = useRouter();
  const { alert, clearAlert, notifications } = useTrading();
  const { data: accountsData, isLoading: accountsLoading, refetch: refetchAccounts } = useCopierAccounts();
  const accounts = accountsData?.accounts || [];
  const maxAgents = typeof accountsData?.maxAllowed === 'number' ? accountsData.maxAllowed : 0;
  const agentPrice = accountsData?.agentPrice ?? 10;

  const [currentTab, setCurrentTab] = useState<DashboardTab>('overview');
  const [selectedStrategy, setSelectedStrategy] = useState<TraderStrategy | null>(null);
  const [isSubscribeOpen, setIsSubscribeOpen] = useState(false);
  const [isNotificationOpen, setIsNotificationOpen] = useState(false);
  const [isAgentModalOpen, setIsAgentModalOpen] = useState(false);
  const hasPromptedAgentRef = useRef(false);

  useEffect(() => {
    if (!accountsLoading && accountsData !== undefined && maxAgents === 0 && !hasPromptedAgentRef.current) {
      hasPromptedAgentRef.current = true;
      setIsAgentModalOpen(true);
    }
  }, [accountsLoading, accountsData, maxAgents]);

  useEffect(() => {
    if (currentTab === 'copier-mt5') {
      router.push('/my-mt5-accounts');
    }
  }, [currentTab, router]);

  const unreadCount = notifications.filter((n) => !n.read).length;

  const handleOpenSubscribe = (strat: TraderStrategy) => {
    setSelectedStrategy(strat);
    setIsSubscribeOpen(true);
  };

  return (
    <div className="min-h-screen bg-alpha-border/30 text-alpha-navy font-sans flex flex-col lg:flex-row">
      {/* Dedicated Copy Trader Sidebar */}
      <CopierSidebar
        currentTab={currentTab}
        setCurrentTab={setCurrentTab}
      />

      {/* Main Content Area */}
      <main className="flex-1 min-w-0 overflow-x-clip lg:ml-64 pt-14 lg:pt-0 pb-8 lg:pb-0 min-h-screen flex flex-col">
        {/* Top Header Bar */}
        <header className="sticky top-14 lg:top-0 z-20 flex min-h-14 sm:min-h-16 py-2.5 shrink-0 flex-wrap items-center justify-between gap-2 border-b border-alpha-border bg-alpha-white/95 px-4 backdrop-blur-md sm:px-6 lg:px-8">
          <div className="flex min-w-0 items-center gap-2.5">
            <h1 className="truncate text-base sm:text-lg font-bold tracking-tight text-slate-900 dark:text-white">
              Copy Trader Overview
            </h1>
            <span className="hidden sm:inline-flex shrink-0 items-center gap-1.5 rounded-full bg-emerald-500/10 border border-emerald-500/20 px-2.5 py-0.5 text-[10px] font-bold text-emerald-600 dark:text-emerald-400">
              <span className="size-1.5 rounded-full bg-emerald-500" />
              Auto-Copy On
            </span>
          </div>

          <div className="flex shrink-0 items-center gap-2 sm:gap-3">
            <button
              type="button"
              onClick={() => setIsNotificationOpen(true)}
              aria-label="View notifications"
              className="relative hidden lg:flex size-9 shrink-0 items-center justify-center rounded-lg border border-alpha-border bg-alpha-white text-alpha-navy transition-colors hover:bg-alpha-border/40 cursor-pointer shadow-xs"
            >
              <Bell aria-hidden="true" className="size-4" />
              {unreadCount > 0 && (
                <span className="absolute -right-1 -top-1 flex min-w-[16px] h-4 items-center justify-center rounded-full bg-alpha-orange px-1 text-[10px] font-bold text-alpha-navy shadow-xs">
                  {unreadCount}
                </span>
              )}
            </button>

            {accounts.length === 0 ? (
              <Link
                href="/my-mt5-accounts"
                className="flex h-9 items-center gap-1.5 sm:gap-2 rounded-lg bg-alpha-orange px-2.5 sm:px-4 text-xs font-bold text-alpha-navy transition hover:bg-alpha-orange/90 shadow-xs whitespace-nowrap"
              >
                <Link2 aria-hidden="true" className="size-4 shrink-0" />
                <span>Connect MT5</span>
              </Link>
            ) : (
              <Link
                href="/browse-traders"
                className="flex h-9 items-center gap-1.5 sm:gap-2 rounded-lg bg-alpha-navy text-alpha-white px-2.5 sm:px-4 text-xs font-bold transition hover:bg-slate-800 shadow-xs whitespace-nowrap"
              >
                <Compass aria-hidden="true" className="size-4 shrink-0" />
                <span>Marketplace</span>
              </Link>
            )}
          </div>
        </header>

        {/* Sync Agent Required Notice Banner */}
        {!accountsLoading && accountsData !== undefined && maxAgents === 0 && (
          <div className="px-4 pt-4 sm:px-6 lg:px-8">
            <div className="mx-auto max-w-7xl rounded-xl border border-amber-500/30 bg-amber-500/10 px-4 py-3 flex flex-wrap items-center justify-between gap-3 text-xs text-alpha-navy dark:text-amber-100 shadow-xs">
              <div className="flex min-w-0 items-center gap-2.5">
                <Bot className="size-4 text-amber-500 shrink-0" />
                <span className="min-w-0 break-words font-medium">
                  <strong>Sync Agent Required:</strong> Get an active monthly Sync Agent (${agentPrice.toFixed(2)}/mo) before connecting an MT5 account or copying any strategy.
                </span>
              </div>
              <button
                type="button"
                onClick={() => setIsAgentModalOpen(true)}
                className="shrink-0 rounded-lg bg-alpha-orange px-3.5 py-1.5 text-xs font-bold text-alpha-navy hover:bg-alpha-orange/90 transition-colors cursor-pointer shadow-xs"
              >
                Get Sync Agent (${agentPrice.toFixed(2)}/mo)
              </button>
            </div>
          </div>
        )}

        {/* System Alert Banner */}
        {alert && (
          <div className="px-4 pt-4 sm:px-6 lg:px-8">
            <div className="mx-auto max-w-7xl rounded-lg border border-alpha-border bg-alpha-white px-4 py-3 flex items-center justify-between gap-3 text-xs font-medium text-alpha-navy shadow-xs">
              <div className="flex min-w-0 items-center gap-2.5">
                {alert.type === 'success' && (
                  <CheckCircle2 className="size-4 text-alpha-navy shrink-0" />
                )}
                {(alert.type === 'error' || alert.type === 'warning') && (
                  <AlertCircle className="size-4 text-red-600 shrink-0" />
                )}
                {alert.type === 'info' && (
                  <Info className="size-4 text-alpha-navy shrink-0" />
                )}
                <span className="min-w-0 break-words">{alert.message}</span>
              </div>
              <button
                type="button"
                onClick={clearAlert}
                aria-label="Dismiss alert"
                className="shrink-0 rounded p-1 text-alpha-navy/60 hover:text-alpha-black cursor-pointer"
              >
                <X className="size-4" />
              </button>
            </div>
          </div>
        )}

        {/* Copy Trader Content Container */}
        <div className="mx-auto flex-1 w-full max-w-7xl p-4 sm:p-6 lg:p-8">
          {currentTab === 'overview' && (
            <CopierOverview
              onNavigate={(tab) => setCurrentTab(tab as DashboardTab)}
            />
          )}

          {currentTab === 'copier-mt5' && <CopierMT5Setup />}

          {currentTab === 'browse' && (
            <BrowseTraders onSubscribe={handleOpenSubscribe} />
          )}

          {currentTab === 'subscriptions' && (
            <MySubscriptions
              onBrowseTraders={() => setCurrentTab('browse')}
            />
          )}

          {currentTab === 'trades' && <MyTrades />}
        </div>
      </main>

      {/* Subscribe Drawer */}
      <SubscribeDrawer
        strategy={selectedStrategy}
        isOpen={isSubscribeOpen}
        onClose={() => {
          setIsSubscribeOpen(false);
          setSelectedStrategy(null);
        }}
        onSuccess={() => {
          setCurrentTab('subscriptions');
        }}
      />

      {/* Notification Drawer */}
      <NotificationDrawer
        isOpen={isNotificationOpen}
        onClose={() => setIsNotificationOpen(false)}
      />

      {/* Sync Agent Required Prompt Modal */}
      <BuySyncAgentModal
        isOpen={isAgentModalOpen}
        onClose={() => setIsAgentModalOpen(false)}
        agentPrice={agentPrice}
        onPurchased={() => {
          refetchAccounts();
        }}
      />

      {/* Live Replication Toast */}
      <LiveReplicationToast />
    </div>
  );
}

