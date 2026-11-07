'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useAuth } from '@/context/AuthContext';
import { useTrading } from '@/context/TradingContext';
import { useCopierAccounts } from '@/lib/queries';
import { TraderStrategy } from '@/types';

import DashboardSidebar, { DashboardTab } from '@/components/dashboard/Sidebar';
import CopierOverview from '@/components/dashboard/CopierOverview';
import CopierMT5Setup from '@/components/dashboard/CopierMT5Setup';
import BrowseTraders from '@/components/dashboard/BrowseTraders';
import MySubscriptions from '@/components/dashboard/MySubscriptions';
import MyTrades from '@/components/dashboard/MyTrades';
import RealTraderDashboard from '@/components/dashboard/RealTraderDashboard';
import SubscribeDrawer from '@/components/dashboard/SubscribeDrawer';
import NotificationDrawer from '@/components/dashboard/NotificationDrawer';
import LiveReplicationToast from '@/components/dashboard/LiveReplicationToast';

import {
  AlertCircle,
  Bell,
  CheckCircle2,
  Info,
  Link2,
  X,
} from 'lucide-react';

export default function DashboardPage() {
  const router = useRouter();
  const { user } = useAuth();
  const { alert, clearAlert, notifications } = useTrading();
  const { data: accountsData } = useCopierAccounts();
  const accounts = accountsData?.accounts || [];

  const [currentTab, setCurrentTab] = useState<DashboardTab>('overview');
  const [selectedStrategy, setSelectedStrategy] = useState<TraderStrategy | null>(null);
  const [isSubscribeOpen, setIsSubscribeOpen] = useState(false);
  const [isNotificationOpen, setIsNotificationOpen] = useState(false);

  useEffect(() => {
    if (user?.role === 'ADMIN') {
      router.replace('/admin');
      return;
    }
    if (currentTab === 'copier-mt5') {
      router.push('/my-mt5-accounts');
    } else if (currentTab === 'setup') {
      router.push('/my-strategy');
    } else if (currentTab === 'subscribers') {
      router.push('/my-subscribers');
    } else if (currentTab === 'earnings') {
      router.push('/earnings');
    }
  }, [currentTab, user, router]);

  const isTrader = user?.role === 'TRADER';
  const unreadCount = notifications.filter((n) => !n.read).length;

  const handleOpenSubscribe = (strat: TraderStrategy) => {
    setSelectedStrategy(strat);
    setIsSubscribeOpen(true);
  };

  return (
    <div className="min-h-screen bg-alpha-border/30 text-alpha-navy font-sans flex flex-col lg:flex-row">
      {/* Sidebar Navigation */}
      <DashboardSidebar
        currentTab={currentTab}
        setCurrentTab={setCurrentTab}
      />

      {/* Main Content Area */}
      <main className="flex-1 lg:ml-64 pt-14 lg:pt-0 pb-20 lg:pb-0 min-h-screen flex flex-col">
        {/* Top Header Bar */}
        <header className="sticky top-14 lg:top-0 z-20 flex h-16 shrink-0 items-center justify-between gap-3 border-b border-alpha-border bg-alpha-white/95 px-4 backdrop-blur-md sm:px-6 lg:px-8">
          <div className="flex items-center gap-3">
            <h1 className="text-lg font-semibold tracking-tight text-alpha-black">
              {isTrader ? 'Trader Overview' : 'Copier Overview'}
            </h1>
            <span className="hidden h-4 w-px bg-alpha-border sm:block" />
            <span className="hidden items-center gap-1.5 text-xs text-alpha-navy/70 sm:flex">
              <span className="size-2 rounded-full bg-alpha-orange" />
              {isTrader
                ? 'Investor Read-Only Sync'
                : accounts.length > 0
                ? `MT5 Connected (${accounts.length})`
                : 'MT5 Not Connected'}
            </span>
          </div>

          <div className="flex items-center gap-2 sm:gap-3">
            <button
              type="button"
              onClick={() => setIsNotificationOpen(true)}
              aria-label="View notifications"
              className="relative flex size-9 items-center justify-center rounded-lg border border-alpha-border bg-alpha-white text-alpha-navy transition-colors hover:bg-alpha-border/50 cursor-pointer"
            >
              <Bell aria-hidden="true" className="size-4" />
              {unreadCount > 0 && (
                <span className="absolute -right-1 -top-1 flex min-w-[16px] h-4 items-center justify-center rounded-full bg-alpha-orange px-1 text-[10px] font-bold text-alpha-navy">
                  {unreadCount}
                </span>
              )}
            </button>

            {!isTrader && accounts.length === 0 && (
              <Link
                href="/my-mt5-accounts"
                className="flex h-9 items-center gap-2 rounded-lg bg-alpha-orange px-3 text-xs font-semibold text-alpha-navy transition-colors hover:bg-alpha-orange/85 sm:px-4"
              >
                <Link2 aria-hidden="true" className="size-4" />
                Connect MT5
              </Link>
            )}
          </div>
        </header>

        {/* System Alert Banner */}
        {alert && (
          <div className="px-4 pt-4 sm:px-6 lg:px-8">
            <div className="mx-auto max-w-7xl rounded-lg border border-alpha-border bg-alpha-white px-4 py-3 flex items-center justify-between gap-3 text-xs font-medium text-alpha-navy shadow-xs">
              <div className="flex items-center gap-2.5">
                {alert.type === 'success' && (
                  <CheckCircle2 className="size-4 text-alpha-navy shrink-0" />
                )}
                {(alert.type === 'error' || alert.type === 'warning') && (
                  <AlertCircle className="size-4 text-red-600 shrink-0" />
                )}
                {alert.type === 'info' && (
                  <Info className="size-4 text-alpha-navy shrink-0" />
                )}
                <span>{alert.message}</span>
              </div>
              <button
                type="button"
                onClick={clearAlert}
                className="rounded p-1 text-alpha-navy/60 hover:text-alpha-black cursor-pointer"
              >
                <X className="size-4" />
              </button>
            </div>
          </div>
        )}

        {/* Content Container */}
        <div className="mx-auto flex-1 w-full max-w-7xl p-4 sm:p-6 lg:p-8">
          {isTrader ? (
            <RealTraderDashboard
              currentTab={currentTab}
              onTabChange={setCurrentTab}
            />
          ) : (
            <>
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
            </>
          )}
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

      {/* Live Replication Toast */}
      <LiveReplicationToast />
    </div>
  );
}
