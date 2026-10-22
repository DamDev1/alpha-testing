'use client';

import React, { useState } from 'react';
import { useAuth } from '@/context/AuthContext';
import { useTrading } from '@/context/TradingContext';
import { TraderStrategy, UserRole } from '@/types';

// Dashboard Components
import DashboardSidebar, { DashboardTab } from '@/components/dashboard/Sidebar';
import CopierOverview from '@/components/dashboard/CopierOverview';
import BrowseTraders from '@/components/dashboard/BrowseTraders';
import MySubscriptions from '@/components/dashboard/MySubscriptions';
import MyTrades from '@/components/dashboard/MyTrades';
import RealTraderDashboard from '@/components/dashboard/RealTraderDashboard';
import SubscribeDrawer from '@/components/dashboard/SubscribeDrawer';
import NotificationDrawer from '@/components/dashboard/NotificationDrawer';
import LiveReplicationToast from '@/components/dashboard/LiveReplicationToast';

import { AlertCircle, CheckCircle2, Info, X, Bell, Zap } from 'lucide-react';

export default function DashboardPage() {
  const { user } = useAuth();
  const { alert, clearAlert, notifications, simulateIncomingMasterTrade } = useTrading();

  // Role override state (allows effortless switching between roles for testing/demo)
  const [roleOverride, setRoleOverride] = useState<UserRole | null>(null);

  // Active tab state
  const [currentTab, setCurrentTab] = useState<DashboardTab>('overview');

  // Subscribe modal state
  const [selectedStrategy, setSelectedStrategy] = useState<TraderStrategy | null>(null);
  const [isSubscribeOpen, setIsSubscribeOpen] = useState(false);

  // Notification drawer state
  const [isNotificationOpen, setIsNotificationOpen] = useState(false);

  const effectiveRole: UserRole = roleOverride || user?.role || 'COPIER';
  const isTrader = effectiveRole === 'TRADER';

  const unreadCount = notifications.filter((n) => !n.read).length;

  const handleToggleRole = () => {
    const nextRole: UserRole = isTrader ? 'COPIER' : 'TRADER';
    setRoleOverride(nextRole);
    setCurrentTab('overview');
  };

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
        overrideRole={effectiveRole}
        onToggleRole={handleToggleRole}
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
                MT5 Replication Engine:
              </span>
              <span className="text-[11px] font-mono-nums font-bold text-profit px-2 py-0.5 rounded-full bg-[var(--profit)]/10 border border-profit/20">
                Live (14ms)
              </span>
            </div>
          </div>

          {/* Right: Quick Test Replication + Notification Bell */}
          <div className="flex items-center gap-2.5">
            <button
              onClick={() => simulateIncomingMasterTrade()}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold bg-[var(--cyan)]/15 hover:bg-[var(--cyan)]/25 text-cyan border border-cyan/30 transition-all cursor-pointer shadow-sm active:scale-95"
              title="Trigger a simulated MT5 master order to see live replication in action"
            >
              <Zap className="w-3.5 h-3.5 fill-current" />
              <span className="hidden sm:inline">Test Live Replication</span>
              <span className="sm:hidden">Test Trade</span>
            </button>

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

