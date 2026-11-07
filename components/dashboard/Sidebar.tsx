'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { useAuth } from '@/context/AuthContext';
import { useTrading } from '@/context/TradingContext';
import { UserRole } from '@/types';
import { Badge } from '@/components/ui';
import {
  Zap,
  LogOut,
  Users,
  TrendingUp,
  Activity,
  Settings,
  LayoutDashboard,
  DollarSign,
  Menu,
  X,
  Server,
  Home,
  Clock,
  ShieldCheck,
  Wallet,
} from 'lucide-react';

import { usePathname, useRouter } from 'next/navigation';

export type DashboardTab = 'overview' | 'copier-mt5' | 'browse' | 'subscriptions' | 'trades' | 'setup' | 'earnings' | 'subscribers';

interface SidebarProps {
  currentTab: DashboardTab;
  setCurrentTab: (tab: DashboardTab) => void;
}

export default function DashboardSidebar({
  currentTab,
  setCurrentTab,
}: SidebarProps) {
  const { user, logout } = useAuth();
  const { subscriptions, openPositions, strategies, walletBalance, escrowBalance } = useTrading();
  const [mobileOpen, setMobileOpen] = useState(false);
  const pathname = usePathname();
  const router = useRouter();

  const isTrader = user?.role === 'TRADER';
  const isAdmin = user?.role === 'ADMIN';

  const activeSubsCount = subscriptions.filter((s) => s.status === 'ACTIVE').length;
  const activeTradesCount = openPositions.length;
  const pendingVerificationCount = strategies.filter((s) => s.verifiedStatus === 'PENDING_REVIEW').length;

  const copierLinks: { tab: DashboardTab; label: string; icon: React.ReactNode; badge?: number; href: string }[] = [
    { tab: 'overview', label: 'Dashboard', icon: <LayoutDashboard className="w-4.5 h-4.5" />, href: '/dashboard' },
    { tab: 'copier-mt5', label: 'My MT5 Accounts', icon: <Server className="w-4.5 h-4.5" />, href: '/my-mt5-accounts' },
    { tab: 'browse', label: 'Browse Traders', icon: <Users className="w-4.5 h-4.5" />, href: '/browse-traders' },
    { tab: 'subscriptions', label: 'Subscriptions & Wallet', icon: <DollarSign className="w-4.5 h-4.5" />, badge: activeSubsCount, href: '/my-subscription' },
    { tab: 'trades', label: 'Live Trades', icon: <Activity className="w-4.5 h-4.5" />, badge: activeTradesCount, href: '/live-trades' },
    { tab: 'trades', label: 'Trade History', icon: <Clock className="w-4.5 h-4.5" />, href: '/trade-history' },
  ];

  const traderLinks: { tab: DashboardTab; label: string; icon: React.ReactNode; badge?: number; href: string }[] = [
    { tab: 'overview', label: 'Dashboard', icon: <LayoutDashboard className="w-4.5 h-4.5" />, href: '/dashboard' },
    { tab: 'setup', label: 'My Strategy & MT5', icon: <Settings className="w-4.5 h-4.5" />, href: '/my-strategy' },
    { tab: 'subscribers', label: 'My Subscribers', icon: <Users className="w-4.5 h-4.5" />, href: '/my-subscribers' },
    { tab: 'earnings', label: 'Earnings & Wallet', icon: <DollarSign className="w-4.5 h-4.5" />, href: '/earnings' },
  ];

  const adminLinks: { tab: DashboardTab; label: string; icon: React.ReactNode; badge?: number; href: string }[] = [
    { tab: 'overview', label: 'Verification Center', icon: <ShieldCheck className="w-4.5 h-4.5 text-warning" />, badge: pendingVerificationCount, href: '/admin' },
    { tab: 'browse', label: 'Public Marketplace', icon: <Users className="w-4.5 h-4.5" />, href: '/browse-traders' },
  ];

  const links = isAdmin ? adminLinks : isTrader ? traderLinks : copierLinks;

  const handleNav = (link: { tab: DashboardTab; href: string }) => {
    router.push(link.href);
    setCurrentTab(link.tab);
    setMobileOpen(false);
  };

  return (
    <>
      {/* Mobile Top Bar */}
      <div className="lg:hidden fixed top-0 left-0 right-0 z-40 h-14 border-b border-theme-subtle bg-[var(--bg-surface)]/95 backdrop-blur-lg flex items-center justify-between px-4">
        <Link href="/" className="flex items-center gap-2.5">
          <div className="w-7 h-7 rounded-lg bg-gradient-to-br from-[#00f576] to-[#00e5ff] flex items-center justify-center">
            <Zap className="w-3.5 h-3.5 text-black" />
          </div>
          <span className="font-black text-sm text-theme-primary">AlphaSync</span>
        </Link>
        <button
          onClick={() => setMobileOpen(!mobileOpen)}
          className="p-2 rounded-xl surface-elevated cursor-pointer"
        >
          {mobileOpen ? <X className="w-5 h-5 text-theme-primary" /> : <Menu className="w-5 h-5 text-theme-primary" />}
        </button>
      </div>

      {/* Mobile overlay */}
      {mobileOpen && (
        <div
          className="lg:hidden fixed inset-0 z-30 bg-black/50 backdrop-blur-sm"
          onClick={() => setMobileOpen(false)}
        />
      )}

      {/* Sidebar */}
      <aside
        className={`fixed top-0 left-0 bottom-0 z-40 w-64 bg-[var(--bg-surface)] border-r border-theme-subtle flex flex-col transition-transform duration-200 
          ${mobileOpen ? 'translate-x-0' : '-translate-x-full'} lg:translate-x-0`}
      >
        {/* Logo */}
        <div className="h-16 flex items-center justify-between px-5 border-b border-theme-subtle shrink-0">
          <Link href="/" className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-xl bg-gradient-to-br from-[#00f576] to-[#00e5ff] flex items-center justify-center shadow-md">
              <Zap className="w-4 h-4 text-black" />
            </div>
            <span className="font-black text-base tracking-tight text-theme-primary">AlphaSync</span>
          </Link>
          <Link
            href="/"
            title="Landing Page"
            className="p-1.5 rounded-lg text-theme-muted hover:text-theme-primary hover:bg-[var(--bg-elevated)] transition-colors"
          >
            <Home className="w-4 h-4" />
          </Link>
        </div>

        {/* Navigation */}
        <nav className="flex-1 px-3 py-3 space-y-1 overflow-y-auto">
          {links.map((link) => {
            const isActive = link.href === '/dashboard' ? pathname === '/dashboard' : pathname.startsWith(link.href);

            return (
              <button
                key={link.href}
                onClick={() => handleNav(link)}
                className={`sidebar-link w-full cursor-pointer ${isActive ? 'active' : ''}`}
              >
                {link.icon}
                <span className="flex-1 text-left">{link.label}</span>
                {'badge' in link && typeof link.badge === 'number' && link.badge > 0 && (
                  <Badge variant="profit" size="xs">
                    {link.badge}
                  </Badge>
                )}
              </button>
            );
          })}
        </nav>

        {/* Bottom: Wallet Summary & User Profile */}
        <div className="p-3 border-t border-theme-subtle space-y-2.5">
          {!isAdmin && (
            <Link
              href={isTrader ? '/earnings' : '/my-subscription'}
              className="surface-elevated rounded-xl p-2.5 border border-theme-subtle flex items-center justify-between hover:border-[var(--profit)] transition-colors block"
            >
              <div className="flex items-center gap-2">
                <div className="w-7 h-7 rounded-lg bg-profit/15 text-profit flex items-center justify-center shrink-0">
                  <Wallet className="w-3.5 h-3.5" />
                </div>
                <div>
                  <span className="text-[10px] uppercase font-bold text-theme-muted block">
                    {isTrader ? 'Withdraw-Only Wallet' : 'Fund-Only Wallet'}
                  </span>
                  <span className="text-xs font-black font-mono-nums text-profit">
                    ${walletBalance.toFixed(2)}
                  </span>
                </div>
              </div>
              <div className="text-right">
                <span className="text-[9px] uppercase font-bold text-theme-muted block">30D Escrow</span>
                <span className="text-[11px] font-bold font-mono-nums text-cyan">
                  ${escrowBalance.toFixed(2)}
                </span>
              </div>
            </Link>
          )}

          <div className="surface-elevated rounded-xl p-2.5 flex items-center justify-between gap-2.5">
            <Link href={isAdmin ? '/admin' : '/settings'} className="flex items-center gap-2.5 min-w-0 flex-1 hover:opacity-90 transition-opacity">
              <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-[#00f576] to-[#00e5ff] flex items-center justify-center font-black text-xs text-black shrink-0 shadow-sm">
                {user?.name?.slice(0, 2).toUpperCase() || (isAdmin ? 'AD' : isTrader ? 'RT' : 'CT')}
              </div>
              <div className="min-w-0">
                <p className="text-xs font-bold text-theme-primary truncate leading-tight">
                  {user?.name || (isAdmin ? 'Platform Admin' : isTrader ? 'Master Trader' : 'Copy Trader')}
                </p>
                <Badge
                  variant={isAdmin ? 'warning' : isTrader ? 'profit' : 'cyan'}
                  size="xs"
                  className="mt-0.5"
                >
                  {isAdmin ? 'System Admin' : isTrader ? 'Real Trader' : 'Copy Trader'}
                </Badge>
              </div>
            </Link>

            <div className="flex items-center gap-1">
              <Link
                href="/settings"
                title="Settings"
                className="p-1.5 rounded-lg text-theme-muted hover:text-theme-primary hover:bg-[var(--bg-surface)] transition-colors cursor-pointer shrink-0"
              >
                <Settings className="w-4 h-4" />
              </Link>
              <button
                onClick={logout}
                title="Sign Out"
                className="p-1.5 rounded-lg text-theme-muted hover:text-loss hover:bg-[var(--bg-surface)] transition-colors cursor-pointer shrink-0"
              >
                <LogOut className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>
      </aside>
    </>
  );
}
