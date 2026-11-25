'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useAuth } from '@/context/AuthContext';
import { useTrading } from '@/context/TradingContext';
import NotificationDrawer from '@/components/dashboard/NotificationDrawer';
import {
  ArrowLeftRight,
  Bell,
  ChartNoAxesCombined,
  CircleDollarSign,
  Grid2X2,
  LogOut,
  Menu,
  Settings,
  Trophy,
  UserRound,
  UsersRound,
  X,
  LucideIcon,
} from 'lucide-react';

interface TraderNavLinkItem {
  label: string;
  href: string;
  icon: LucideIcon;
  badge?: number;
}

export default function TraderSidebar() {
  const [mobileOpen, setMobileOpen] = useState(false);
  const [isNotificationOpen, setIsNotificationOpen] = useState(false);
  const { user, logout } = useAuth();
  const { subscriptions, walletBalance, notifications } = useTrading();
  const pathname = usePathname();
  const router = useRouter();

  const activeSubscribersCount = subscriptions.filter((s) => s.status === 'ACTIVE').length;
  const unreadCount = notifications.filter((n) => !n.read).length;

  const traderLinks: TraderNavLinkItem[] = [
    { label: 'Overview', href: '/dashboard', icon: Grid2X2 },
    { label: 'My Strategy', href: '/my-strategy', icon: ChartNoAxesCombined },
    { label: 'Subscribers', href: '/my-subscribers', icon: UsersRound, badge: activeSubscribersCount },
    { label: 'Leaderboard', href: '/leaderboard', icon: Trophy },
    { label: 'Earnings & Wallet', href: '/earnings', icon: CircleDollarSign },
    { label: 'Settings', href: '/settings', icon: Settings },
  ];

  const handleNav = (href: string) => {
    router.push(href);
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
          <span className="shrink-0 rounded bg-alpha-orange/20 px-1.5 py-0.5 text-[9px] font-bold uppercase text-alpha-navy">
            Trader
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
                <span className="text-[9px] font-bold uppercase tracking-wider text-alpha-orange block truncate">
                  Real Trader Portal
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

          <nav aria-label="Real Trader navigation" className="flex-1 min-h-0 overflow-y-auto flex flex-col gap-1 p-3">
            {traderLinks.map((link) => {
              const Icon = link.icon;
              const isActive =
                link.href === '/dashboard'
                  ? pathname === '/dashboard'
                  : pathname.startsWith(link.href);

              return (
                <button
                  key={link.href}
                  type="button"
                  onClick={() => handleNav(link.href)}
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

        {/* Bottom Withdraw-Only Trader Wallet & Profile */}
        <div className="shrink-0 border-t border-alpha-border p-3 space-y-2.5">
          <Link
            href="/earnings"
            onClick={() => setMobileOpen(false)}
            className="flex items-center justify-between gap-2 rounded-lg border border-alpha-border bg-alpha-white px-3 py-2 text-xs transition-colors hover:bg-alpha-border/30"
          >
            <div className="min-w-0">
              <span className="text-[10px] font-semibold uppercase tracking-wider text-alpha-navy/60 block truncate">
                Trader Wallet
              </span>
              <span className="text-[9px] text-alpha-navy/50">Your earnings</span>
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
                  {user?.name || 'Real Trader'}
                </span>
                <span className="block truncate text-[10px] text-alpha-navy/70">
                  Real Trader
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

