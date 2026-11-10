'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { useAuth } from '@/context/AuthContext';
import { useTrading } from '@/context/TradingContext';
import TraderSidebar from '@/components/trader/TraderSidebar';
import RealTraderDashboard from '@/components/dashboard/RealTraderDashboard';
import NotificationDrawer from '@/components/dashboard/NotificationDrawer';
import {
  AlertCircle,
  Bell,
  ChartNoAxesCombined,
  CheckCircle2,
  Info,
  X,
} from 'lucide-react';

export default function TraderPortal() {
  const { user } = useAuth();
  const { strategies, alert, clearAlert, notifications } = useTrading();
  const [isNotificationOpen, setIsNotificationOpen] = useState(false);

  const myStrategy = strategies.find(
    (s) =>
      s.userId === user?.id ||
      s.traderName.toLowerCase() === (user?.name || '').toLowerCase()
  );

  const unreadCount = notifications.filter((n) => !n.read).length;

  return (
    <div className="min-h-screen bg-alpha-border/30 text-alpha-navy font-sans flex flex-col lg:flex-row">
      {/* Dedicated Real Trader Sidebar */}
      <TraderSidebar />

      {/* Main Content Area */}
      <main className="flex-1 lg:ml-64 pt-14 lg:pt-0 pb-20 lg:pb-0 min-h-screen flex flex-col">
        {/* Top Header Bar */}
        <header className="sticky top-14 lg:top-0 z-20 flex h-16 shrink-0 items-center justify-between gap-3 border-b border-alpha-border bg-alpha-white/95 px-4 backdrop-blur-md sm:px-6 lg:px-8">
          <div className="flex items-center gap-2.5">
            <h1 className="text-lg font-bold tracking-tight text-slate-900 dark:text-white">
              Real Trader Overview
            </h1>
            <span className="hidden sm:inline-flex items-center gap-1 rounded-full bg-emerald-500/10 border border-emerald-500/20 px-2.5 py-0.5 text-[10px] font-bold text-emerald-600 dark:text-emerald-400">
              <span className="size-1.5 rounded-full bg-emerald-500" />
              Master Terminal
            </span>
          </div>

          <div className="flex items-center gap-2 sm:gap-3">
            <button
              type="button"
              onClick={() => setIsNotificationOpen(true)}
              aria-label="View notifications"
              className="relative flex size-9 items-center justify-center rounded-lg border border-alpha-border bg-alpha-white text-alpha-navy transition-colors hover:bg-alpha-border/40 cursor-pointer shadow-xs"
            >
              <Bell aria-hidden="true" className="size-4" />
              {unreadCount > 0 && (
                <span className="absolute -right-1 -top-1 flex min-w-[16px] h-4 items-center justify-center rounded-full bg-alpha-orange px-1 text-[10px] font-bold text-alpha-navy shadow-xs">
                  {unreadCount}
                </span>
              )}
            </button>

            <Link
              href="/my-strategy"
              className="flex h-9 items-center gap-2 rounded-lg bg-alpha-orange px-3.5 text-xs font-bold text-alpha-navy transition hover:bg-alpha-orange/90 shadow-xs sm:px-4"
            >
              <ChartNoAxesCombined aria-hidden="true" className="size-4" />
              <span>{myStrategy ? 'Strategy Settings' : 'Connect MT5'}</span>
            </Link>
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

        {/* Real Trader Dashboard Content */}
        <div className="mx-auto flex-1 w-full max-w-7xl p-4 sm:p-6 lg:p-8">
          <RealTraderDashboard />
        </div>
      </main>

      {/* Notification Drawer */}
      <NotificationDrawer
        isOpen={isNotificationOpen}
        onClose={() => setIsNotificationOpen(false)}
      />
    </div>
  );
}

