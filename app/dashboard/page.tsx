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

import { AlertCircle, CheckCircle2, Info, X } from 'lucide-react';

export default function DashboardPage() {
  const { user } = useAuth();
  const { alert, clearAlert } = useTrading();

  // Role override state (allows effortless switching between roles for testing/demo)
  const [roleOverride, setRoleOverride] = useState<UserRole | null>(null);

  // Active tab state
  const [currentTab, setCurrentTab] = useState<DashboardTab>('overview');

  // Subscribe modal state
  const [selectedStrategy, setSelectedStrategy] = useState<TraderStrategy | null>(null);
  const [isSubscribeOpen, setIsSubscribeOpen] = useState(false);

  const effectiveRole: UserRole = roleOverride || user?.role || 'COPIER';
  const isTrader = effectiveRole === 'TRADER';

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
      <main className="flex-1 lg:ml-64 pt-16 lg:pt-0 min-h-screen flex flex-col">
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
    </div>
  );
}
