'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useAuth } from '@/context/AuthContext';
import { useTrading } from '@/context/TradingContext';
import TraderSidebar from '@/components/trader/TraderSidebar';
import CopierSidebar from '@/components/copier/CopierSidebar';
import NotificationDrawer from '@/components/dashboard/NotificationDrawer';
import {
  ArrowLeftRight,
  Bell,
  CandlestickChart,
  ChartNoAxesCombined,
  CircleDollarSign,
  Clock3,
  Grid2X2,
  History,
  House,
  LogOut,
  Menu,
  Search,
  Server,
  Settings,
  ShieldCheck,
  Store,
  Trophy,
  UserRound,
  UsersRound,
  Wallet,
  X,
} from 'lucide-react';

export type DashboardTab =
  | 'overview'
  | 'copier-mt5'
  | 'browse'
  | 'leaderboard'
  | 'subscriptions'
  | 'wallet'
  | 'trades'
  | 'setup'
  | 'earnings'
  | 'subscribers';

interface SidebarProps {
  currentTab: DashboardTab;
  setCurrentTab: (tab: DashboardTab) => void;
}

interface NavLinkItem {
  tab: DashboardTab;
  label: string;
  href: string;
  icon: React.ComponentType<{ className?: string }>;
  badge?: number;
}

export default function DashboardSidebar({
  setCurrentTab,
}: SidebarProps) {
  const { user, logout } = useAuth();
  const { subscriptions, openPositions, strategies, walletBalance, notifications } = useTrading();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [isNotificationOpen, setIsNotificationOpen] = useState(false);
  const pathname = usePathname();
  const router = useRouter();

  const isTrader = user?.role === 'TRADER';
  const isAdmin = user?.role === 'ADMIN';

  if (isTrader) {
    return <TraderSidebar />;
  }

  if (!isAdmin) {
    return <CopierSidebar setCurrentTab={setCurrentTab} />;
  }

  const activeSubsCount = subscriptions.filter((s) => s.status === 'ACTIVE').length;
  const activeTradesCount = openPositions.length;
  const pendingVerificationCount = strategies.filter((s) => s.verifiedStatus === 'PENDING_REVIEW').length;
  const unreadCount = notifications.filter((n) => !n.read).length;

  const copierLinks: NavLinkItem[] = [
    { tab: 'overview', label: 'Home', href: '/dashboard', icon: Grid2X2 },
    { tab: 'browse', label: 'Marketplace', href: '/browse-traders', icon: Store },
    { tab: 'leaderboard', label: 'Leaderboard', href: '/leaderboard', icon: Trophy },
    { tab: 'wallet', label: 'Wallet', href: '/wallet', icon: Wallet, badge: activeSubsCount },
    { tab: 'copier-mt5', label: 'MT5 Accounts', href: '/my-mt5-accounts', icon: Server },
    { tab: 'trades', label: 'Positions', href: '/live-trades', icon: CandlestickChart, badge: activeTradesCount },
    { tab: 'trades', label: 'Trade History', href: '/trade-history', icon: History },
    { tab: 'overview', label: 'Settings', href: '/settings', icon: Settings },
  ];

  const traderLinks: NavLinkItem[] = [
    { tab: 'overview', label: 'Overview', href: '/dashboard', icon: Grid2X2 },
    { tab: 'setup', label: 'My Strategy', href: '/my-strategy', icon: ChartNoAxesCombined },
    { tab: 'subscribers', label: 'Subscribers', href: '/my-subscribers', icon: UsersRound, badge: activeSubsCount },
    { tab: 'leaderboard', label: 'Leaderboard', href: '/leaderboard', icon: Trophy },
    { tab: 'earnings', label: 'Earnings', href: '/earnings', icon: CircleDollarSign },
    { tab: 'overview', label: 'Settings', href: '/settings', icon: Settings },
  ];

  const adminLinks: NavLinkItem[] = [
    { tab: 'overview', label: 'Overview', href: '/admin', icon: Grid2X2 },
    { tab: 'setup', label: 'Traders', href: '/admin/traders', icon: ShieldCheck, badge: pendingVerificationCount },
    { tab: 'subscribers', label: 'Copy Traders', href: '/admin/copy-traders', icon: UsersRound },
    { tab: 'overview', label: 'Platform Rules', href: '/admin/rules', icon: Settings },
    { tab: 'browse', label: 'Marketplace', href: '/browse-traders', icon: Store },
    { tab: 'leaderboard', label: 'Leaderboard', href: '/leaderboard', icon: Trophy },
  ];

  const links = isAdmin ? adminLinks : isTrader ? traderLinks : copierLinks;

  const handleNav = (link: NavLinkItem) => {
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
              <span className="truncate text-base font-bold tracking-tight text-alpha-navy">
                AlphaSync
              </span>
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

          <nav aria-label="Dashboard navigation" className="flex-1 min-h-0 overflow-y-auto flex flex-col gap-1 p-3">
            {links.map((link) => {
              const Icon = link.icon;
              const isActive =
                link.href === '/dashboard' || link.href === '/admin'
                  ? pathname === link.href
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

        {/* Bottom Wallet & User Card */}
        <div className="shrink-0 border-t border-alpha-border p-3 space-y-2.5">
          {!isAdmin && (
            <Link
              href={isTrader ? '/earnings' : '/wallet'}
              onClick={() => setMobileOpen(false)}
              className="flex items-center justify-between gap-2 rounded-lg border border-alpha-border bg-alpha-white px-3 py-2 text-xs transition-colors hover:bg-alpha-border/30"
            >
              <span className="text-[10px] font-semibold uppercase tracking-wider text-alpha-navy/60 truncate">
                {isTrader ? 'Trader Wallet' : 'Copier Wallet'}
              </span>
              <span className="shrink-0 font-mono text-sm font-bold text-alpha-navy">
                ${walletBalance.toFixed(2)}
              </span>
            </Link>
          )}

          <div className="flex items-center justify-between gap-2 rounded-lg bg-alpha-border/40 p-2">
            <div className="flex min-w-0 items-center gap-2">
              <span className="flex size-8 shrink-0 items-center justify-center rounded-full bg-alpha-navy text-alpha-white">
                <UserRound aria-hidden="true" className="size-[18px]" />
              </span>
              <div className="flex min-w-0 flex-col">
                <span className="truncate text-sm font-semibold text-alpha-black">
                  {user?.name || 'User'}
                </span>
                <span className="truncate text-[10px] font-semibold uppercase tracking-wider text-alpha-navy/70">
                  {isAdmin ? 'ADMIN' : isTrader ? 'MASTER TRADER' : 'COPIER'}
                </span>
              </div>
            </div>
            <div className="flex shrink-0 items-center gap-1.5">
              <span className="inline-flex shrink-0 items-center gap-1 rounded border border-alpha-border bg-alpha-white px-2 py-0.5 text-xs text-alpha-navy/70">
                <span className="size-2 rounded-full bg-alpha-orange" />
                Live
              </span>
              <button
                type="button"
                onClick={logout}
                title="Sign out"
                aria-label="Sign out"
                className="rounded p-1.5 text-alpha-navy/70 transition-colors hover:bg-alpha-white hover:text-alpha-black cursor-pointer"
              >
                <LogOut className="size-4" />
              </button>
            </div>
          </div>
        </div>
      </aside>

      {/* Mobile Bottom Navigation */}
      <nav
        aria-label="Mobile navigation"
        className="fixed inset-x-0 bottom-0 z-30 border-t border-alpha-border bg-alpha-white pb-[env(safe-area-inset-bottom)] lg:hidden"
      >
        <div className="flex gap-1 px-2 sm:px-3 py-1.5">
          {(isAdmin
            ? [
                { label: 'Overview', href: '/admin', icon: Grid2X2 },
                { label: 'Traders', href: '/admin/traders', icon: ShieldCheck },
                { label: 'Copiers', href: '/admin/copy-traders', icon: UsersRound },
                { label: 'Rules', href: '/admin/rules', icon: Settings },
              ]
            : isTrader
            ? [
                { label: 'Home', href: '/dashboard', icon: House },
                { label: 'Strategy', href: '/my-strategy', icon: ChartNoAxesCombined },
                { label: 'Copiers', href: '/my-subscribers', icon: UsersRound },
                { label: 'Earnings', href: '/earnings', icon: CircleDollarSign },
                { label: 'Settings', href: '/settings', icon: UserRound },
              ]
            : [
                { label: 'Home', href: '/dashboard', icon: House },
                { label: 'Discover', href: '/browse-traders', icon: Search },
                { label: 'Positions', href: '/live-trades', icon: ChartNoAxesCombined },
                { label: 'History', href: '/trade-history', icon: Clock3 },
                { label: 'Profile', href: '/settings', icon: UserRound },
              ]
          ).map(({ href, icon: Icon, label }) => {
            const active =
              href === '/dashboard' || href === '/admin'
                ? pathname === href
                : pathname.startsWith(href);
            return (
              <Link
                key={label}
                href={href}
                className={`flex min-w-0 flex-1 flex-col items-center justify-center gap-0.5 rounded-lg py-1 transition-colors ${
                  active ? 'text-alpha-navy' : 'text-alpha-navy/70 hover:text-alpha-navy'
                }`}
              >
                <span className="flex h-6 items-center justify-center">
                  <Icon
                    aria-hidden="true"
                    className="size-5"
                    strokeWidth={active ? 2 : 1.75}
                  />
                </span>
                <span
                  className={`text-[10px] leading-normal tracking-[0.015em] ${
                    active ? 'font-semibold' : 'font-medium'
                  }`}
                >
                  {label}
                </span>
              </Link>
            );
          })}
        </div>
      </nav>

      <NotificationDrawer
        isOpen={isNotificationOpen}
        onClose={() => setIsNotificationOpen(false)}
      />
    </>
  );
}
