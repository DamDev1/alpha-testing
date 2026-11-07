'use client';

import React, { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { useAuth } from '@/context/AuthContext';
import { useTrading } from '@/context/TradingContext';
import { TraderStrategy, UserRole } from '@/types';
import { Badge } from '@/components/ui';

// Dashboard Components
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

import { AlertCircle, CheckCircle2, Info, X, Bell, Zap } from 'lucide-react';

export default function DashboardPage() {
  const router = useRouter();
  const { user } = useAuth();
  const { alert, clearAlert, notifications, simulateIncomingMasterTrade } = useTrading();

  // Active tab state
  const [currentTab, setCurrentTab] = useState<DashboardTab>('overview');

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

  // Subscribe modal state
  const [selectedStrategy, setSelectedStrategy] = useState<TraderStrategy | null>(null);
  const [isSubscribeOpen, setIsSubscribeOpen] = useState(false);

  // Notification drawer state
  const [isNotificationOpen, setIsNotificationOpen] = useState(false);

  // Strictly bind role to authenticated user (default to COPIER if not logged in)
  const isTrader = user?.role === 'TRADER';

  const unreadCount = notifications.filter((n) => !n.read).length;

  const handleOpenSubscribe = (strat: TraderStrategy) => {
    setSelectedStrategy(strat);
    setIsSubscribeOpen(true);
  };

  return (
    <div className="min-h-screen surface-base text-theme-primary font-sans flex flex-col lg:flex-row">
      {/* ── SIDEBAR NAVIGATION ── */}
      <DashboardSidebar
        currentTab={currentTab}
        setCurrentTab={setCurrentTab}
      />

      {/* ── MAIN CONTENT AREA ── */}
      <main className="flex-1 lg:ml-64 pt-14 lg:pt-0 min-h-screen flex flex-col">
        {/* ── TOP HEADER BAR ── */}
        <header className="border-b border-theme-subtle bg-[var(--bg-surface)]/80 backdrop-blur-md px-4 sm:px-6 py-3 flex items-center justify-between gap-4 sticky top-14 lg:top-0 z-20">
          {/* Left: Engine connection status */}
          <div className="flex items-center gap-2.5">
            <span className="relative flex h-2.5 w-2.5">
              <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-[var(--profit)] opacity-75" />
              <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-[var(--profit)]" />
            </span>
            <div className="flex items-center gap-2">
              <span className="text-xs font-semibold text-theme-primary hidden sm:inline">
                {isTrader ? 'Master Broadcast Engine:' : 'MT5 Replication Engine:'}
              </span>
              <Badge variant="profit" pulse size="xs">
                {isTrader ? 'Broadcasting (Live)' : 'Live (14ms)'}
              </Badge>
            </div>
          </div>

          {/* Right: Engine Status + Notification Bell */}
          <div className="flex items-center gap-2.5">
            <button
              onClick={() => setIsNotificationOpen(true)}
              className="relative p-2 rounded-xl surface-card hover:surface-elevated text-theme-secondary hover:text-theme-primary border border-theme-subtle transition-colors cursor-pointer"
              title="Execution activity feed"
            >
              <Bell className="w-4.5 h-4.5" />
              {unreadCount > 0 && (
                <span className="absolute -top-1 -right-1 min-w-[18px] h-[18px] px-1 rounded-full bg-[var(--profit)] text-black font-extrabold text-[10px] flex items-center justify-center font-mono-nums shadow-md animate-pulse">
                  {unreadCount}
                </span>
              )}
            </button>
          </div>
        </header>

        {/* System Toast Alert */}
        {alert && (
          <div className="p-4 border-b border-theme-subtle">
            <div
              className={`max-w-4xl mx-auto p-4 rounded-xl flex items-center justify-between gap-3 text-xs font-semibold ${
                alert.type === 'success'
                  ? 'badge-profit'
                  : alert.type === 'error'
                  ? 'badge-loss'
                  : alert.type === 'warning'
                  ? 'badge-warning'
                  : 'surface-elevated text-theme-secondary'
              }`}
            >
              <div className="flex items-center gap-2.5">
                {alert.type === 'success' && <CheckCircle2 className="w-4 h-4 text-profit shrink-0" />}
                {alert.type === 'error' && <AlertCircle className="w-4 h-4 text-loss shrink-0" />}
                {alert.type === 'warning' && <AlertCircle className="w-4 h-4 text-warning shrink-0" />}
                {alert.type === 'info' && <Info className="w-4 h-4 text-cyan shrink-0" />}
                <span>{alert.message}</span>
              </div>
              <button
                onClick={clearAlert}
                className="p-1 rounded-lg hover:bg-black/20 text-theme-muted hover:text-theme-primary cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>
        )}

        {/* Content Container */}
        <div className="flex-1 p-4 sm:p-6 lg:p-8 max-w-6xl w-full mx-auto">
          {isTrader ? (
            /* ── REAL TRADER WORKFLOW ── */
            <RealTraderDashboard currentTab={currentTab} onTabChange={setCurrentTab} />
          ) : (
            /* ── COPY TRADER WORKFLOW ── */
            <>
              {currentTab === 'overview' && (
                <CopierOverview onNavigate={(tab) => setCurrentTab(tab as DashboardTab)} />
              )}

              {currentTab === 'copier-mt5' && <CopierMT5Setup />}

              {currentTab === 'browse' && (
                <BrowseTraders onSubscribe={handleOpenSubscribe} />
              )}

              {currentTab === 'subscriptions' && (
                <MySubscriptions onBrowseTraders={() => setCurrentTab('browse')} />
              )}

              {currentTab === 'trades' && <MyTrades />}
            </>
          )}
        </div>
      </main>

      {/* ── SUBSCRIBE DRAWER (Copier drops MT5 Master credentials) ── */}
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

      {/* ── NOTIFICATION DRAWER ── */}
      <NotificationDrawer
        isOpen={isNotificationOpen}
        onClose={() => setIsNotificationOpen(false)}
      />

      {/* ── LIVE REPLICATION MICRO-TOAST ── */}
      <LiveReplicationToast />
    </div>
  );
}

