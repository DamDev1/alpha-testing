'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useAuth } from '@/context/AuthContext';
import { useTrading } from '@/context/TradingContext';
import { DashboardTab } from '@/components/dashboard/Sidebar';
import NotificationDrawer from '@/components/dashboard/NotificationDrawer';
import {
  ArrowLeftRight,
  Bell,
  CandlestickChart,
  Grid2X2,
  History,
  LogOut,
  Menu,
  Server,
  Settings,
  Store,
  Trophy,
  UserRound,
  Wallet,
  X,
  LucideIcon,
} from 'lucide-react';

interface CopierNavLinkItem {
  tab: DashboardTab;
  label: string;
  href: string;
  icon: LucideIcon;
  badge?: number;
}

interface CopierSidebarProps {
  currentTab?: DashboardTab;
  setCurrentTab?: (tab: DashboardTab) => void;
}

export default function CopierSidebar({
  setCurrentTab = () => {},
}: CopierSidebarProps) {
  const [mobileOpen, setMobileOpen] = useState(false);
  const [isNotificationOpen, setIsNotificationOpen] = useState(false);
  const { user, logout } = useAuth();
  const { subscriptions, openPositions, walletBalance, notifications } = useTrading();
  const pathname = usePathname();
  const router = useRouter();

  const activeSubsCount = subscriptions.filter((s) => s.status === 'ACTIVE').length;
  const activeTradesCount = openPositions.length;
  const unreadCount = notifications.filter((n) => !n.read).length;

  const copierLinks: CopierNavLinkItem[] = [
    { tab: 'overview', label: 'Home', href: '/dashboard', icon: Grid2X2 },
    { tab: 'browse', label: 'Marketplace', href: '/browse-traders', icon: Store },
    { tab: 'leaderboard', label: 'Leaderboard', href: '/leaderboard', icon: Trophy },
    { tab: 'wallet', label: 'Wallet', href: '/wallet', icon: Wallet, badge: activeSubsCount },
    { tab: 'copier-mt5', label: 'MT5 Accounts', href: '/my-mt5-accounts', icon: Server },
    { tab: 'trades', label: 'Positions', href: '/live-trades', icon: CandlestickChart, badge: activeTradesCount },
    { tab: 'trades', label: 'Trade History', href: '/trade-history', icon: History },
    { tab: 'overview', label: 'Settings', href: '/settings', icon: Settings },
  ];

  const handleNav = (link: CopierNavLinkItem) => {
    router.push(link.href);
    if (link.href === '/dashboard') {
      setCurrentTab(link.tab);
    }
    setMobileOpen(false);
  };

  return (
    <>
      {/* Mobile Header */}
      <div className="lg:hidden fixed top-0 left-0 right-0 z-30 h-14 border-b border-alpha-border bg-alpha-white flex items-center justify-between gap-2 px-3 sm:px-4">
        <Link href="/" className="flex min-w-0 items-center gap-2">
          <span className="flex size-7 shrink-0 items-center justify-center rounded bg-alpha-navy text-alpha-orange">
            <ArrowLeftRight aria-hidden="true" className="size-4" />
          </span>
          <span className="truncate text-sm font-bold tracking-tight text-alpha-navy">
            AlphaSync
          </span>
          <span className="shrink-0 rounded bg-alpha-border px-1.5 py-0.5 text-[9px] font-bold uppercase text-alpha-navy">
            Copier
          </span>
        </Link>
        <div className="flex shrink-0 items-center gap-2">
          <button
            type="button"
            onClick={() => setIsNotificationOpen(true)}
            aria-label="View notifications"
            className="relative flex size-9 shrink-0 items-center justify-center rounded-lg border border-alpha-border bg-alpha-white text-alpha-navy transition-colors hover:bg-alpha-border/40 cursor-pointer"
          >
            <Bell aria-hidden="true" className="size-4" />
            {unreadCount > 0 && (
              <span className="absolute -right-1 -top-1 flex min-w-[16px] h-4 items-center justify-center rounded-full bg-alpha-orange px-1 text-[10px] font-bold text-alpha-navy shadow-xs">
                {unreadCount}
              </span>
            )}
          </button>
          <button
            type="button"
            onClick={() => setMobileOpen(!mobileOpen)}
            aria-label="Toggle menu"
            className="p-2 rounded-lg border border-alpha-border bg-alpha-white text-alpha-navy cursor-pointer"
          >
            {mobileOpen ? <X className="size-5" /> : <Menu className="size-5" />}
          </button>
        </div>
      </div>

      {/* Mobile Overlay */}
      {mobileOpen && (
        <div
          className="lg:hidden fixed inset-0 z-40 bg-alpha-navy/40 backdrop-blur-xs"
          onClick={() => setMobileOpen(false)}
        />
      )}

      {/* Desktop & Drawer Sidebar */}
      <aside
        className={`fixed inset-y-0 left-0 z-50 flex h-[100dvh] w-64 max-w-[85vw] select-none flex-col justify-between border-r border-alpha-border bg-alpha-white transition-transform duration-200 ${
          mobileOpen ? 'translate-x-0' : '-translate-x-full'
        } lg:translate-x-0`}
      >
        <div className="flex min-h-0 flex-1 flex-col">
          <div className="flex h-16 shrink-0 items-center justify-between gap-2 border-b border-alpha-border px-4 sm:px-6">
            <Link href="/" className="flex min-w-0 items-center gap-2">
              <span className="flex size-8 shrink-0 items-center justify-center rounded bg-alpha-navy text-alpha-orange">
                <ArrowLeftRight aria-hidden="true" className="size-5" />
              </span>
              <div className="min-w-0">
                <span className="text-base font-bold tracking-tight text-alpha-navy block leading-none truncate">
                  AlphaSync
                </span>
                <span className="text-[9px] font-bold uppercase tracking-wider text-alpha-navy/60 block truncate">
                  Copy Trader Portal
                </span>
              </div>
            </Link>
            <button
              type="button"
              onClick={() => setMobileOpen(false)}
              aria-label="Close menu"
              className="lg:hidden p-1.5 rounded-lg text-alpha-navy/70 hover:bg-alpha-border/50 hover:text-alpha-navy cursor-pointer"
            >
              <X className="size-4" />
            </button>
          </div>

          <nav aria-label="Copy Trader navigation" className="flex-1 min-h-0 overflow-y-auto flex flex-col gap-1 p-3">
            {copierLinks.map((link) => {
              const Icon = link.icon;
              const isActive =
                link.href === '/dashboard'
                  ? pathname === '/dashboard'
                  : pathname.startsWith(link.href);

              return (
                <button
                  key={`${link.href}-${link.label}`}
                  type="button"
                  onClick={() => handleNav(link)}
                  className={`flex items-center justify-between gap-3 rounded-lg px-3 py-2.5 text-sm transition-colors cursor-pointer ${
                    isActive
                      ? 'bg-alpha-navy font-semibold text-alpha-white'
                      : 'font-medium text-alpha-navy/70 hover:bg-alpha-border/50 hover:text-alpha-navy'
                  }`}
                >
                  <span className="flex items-center gap-3">
                    <Icon aria-hidden="true" className="size-5 shrink-0" />
                    <span>{link.label}</span>
                  </span>
                  {typeof link.badge === 'number' && link.badge > 0 && (
                    <span
                      className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                        isActive
                          ? 'bg-alpha-orange text-alpha-navy'
                          : 'bg-alpha-border text-alpha-navy'
                      }`}
                    >
                      {link.badge}
                    </span>
                  )}
                </button>
              );
            })}
          </nav>
        </div>

        {/* Bottom Fund-Only Copier Wallet & Profile */}
        <div className="shrink-0 border-t border-alpha-border p-3 space-y-2.5">
          <Link
            href="/wallet"
            onClick={() => setMobileOpen(false)}
            className="flex items-center justify-between gap-2 rounded-lg border border-alpha-border bg-alpha-white px-3 py-2 text-xs transition-colors hover:bg-alpha-border/30"
          >
            <div className="min-w-0">
              <span className="text-[10px] font-semibold uppercase tracking-wider text-alpha-navy/60 block truncate">
                Copier Wallet
              </span>
              <span className="text-[9px] text-alpha-navy/50">For subscriptions</span>
            </div>
            <span className="shrink-0 font-mono text-sm font-bold text-alpha-navy">
              ${walletBalance.toFixed(2)}
            </span>
          </Link>

          <div className="flex items-center justify-between gap-2 rounded-lg bg-alpha-border/40 p-2">
            <div className="flex min-w-0 items-center gap-2">
              <span className="flex size-8 shrink-0 items-center justify-center rounded-full bg-alpha-navy text-alpha-white">
                <UserRound aria-hidden="true" className="size-4" />
              </span>
              <div className="min-w-0">
                <span className="block truncate text-xs font-semibold text-alpha-black">
                  {user?.name || 'Copy Trader'}
                </span>
                <span className="block truncate text-[10px] text-alpha-navy/70">
                  Copy Trader
                </span>
              </div>
            </div>
            <button
              type="button"
              onClick={logout}
              title="Sign out"
              aria-label="Sign out"
              className="rounded p-1.5 text-alpha-navy/60 hover:bg-alpha-border hover:text-alpha-black cursor-pointer transition-colors"
            >
              <LogOut aria-hidden="true" className="size-4" />
            </button>
          </div>
        </div>
      </aside>

      <NotificationDrawer
        isOpen={isNotificationOpen}
        onClose={() => setIsNotificationOpen(false)}
      />
    </>
  );
}

