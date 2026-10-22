'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { useAuth } from '@/context/AuthContext';
import { useTrading } from '@/context/TradingContext';
import { UserRole } from '@/types';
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
  Repeat,
  Home,
} from 'lucide-react';

export type DashboardTab = 'overview' | 'browse' | 'subscriptions' | 'trades' | 'setup' | 'earnings' | 'subscribers';

interface SidebarProps {
  currentTab: DashboardTab;
  setCurrentTab: (tab: DashboardTab) => void;
  overrideRole?: UserRole;
  onToggleRole?: () => void;
}

export default function DashboardSidebar({
  currentTab,
  setCurrentTab,
  overrideRole,
  onToggleRole,
}: SidebarProps) {
  const { user, logout } = useAuth();
  const { subscriptions, openPositions } = useTrading();
  const [mobileOpen, setMobileOpen] = useState(false);

  const effectiveRole = overrideRole || user?.role || 'COPIER';
  const isTrader = effectiveRole === 'TRADER';

  const activeSubsCount = subscriptions.filter((s) => s.status === 'ACTIVE').length;
  const activeTradesCount = openPositions.length;

  const copierLinks: { tab: DashboardTab; label: string; icon: React.ReactNode; badge?: number }[] = [
    { tab: 'overview', label: 'Dashboard', icon: <LayoutDashboard className="w-4.5 h-4.5" /> },
    { tab: 'browse', label: 'Browse Traders', icon: <Users className="w-4.5 h-4.5" /> },
    { tab: 'subscriptions', label: 'My Subscriptions', icon: <DollarSign className="w-4.5 h-4.5" />, badge: activeSubsCount },
    { tab: 'trades', label: 'Live Trades', icon: <Activity className="w-4.5 h-4.5" />, badge: activeTradesCount },
  ];

  const traderLinks: { tab: DashboardTab; label: string; icon: React.ReactNode }[] = [
    { tab: 'overview', label: 'Dashboard', icon: <LayoutDashboard className="w-4.5 h-4.5" /> },
    { tab: 'setup', label: 'My Strategy & MT5', icon: <Settings className="w-4.5 h-4.5" /> },
    { tab: 'subscribers', label: 'My Subscribers', icon: <Users className="w-4.5 h-4.5" /> },
    { tab: 'earnings', label: 'Earnings', icon: <DollarSign className="w-4.5 h-4.5" /> },
  ];

  const links = isTrader ? traderLinks : copierLinks;

  const handleNav = (tab: DashboardTab) => {
    setCurrentTab(tab);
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

        {/* Navigation (Starts immediately under Logo) */}
        <nav className="flex-1 px-3 py-4 space-y-1 overflow-y-auto">
          {links.map((link) => (
            <button
              key={link.tab}
              onClick={() => handleNav(link.tab)}
              className={`sidebar-link w-full cursor-pointer ${currentTab === link.tab ? 'active' : ''}`}
            >
              {link.icon}
              <span className="flex-1 text-left">{link.label}</span>
              {'badge' in link && typeof link.badge === 'number' && link.badge > 0 && (
                <span className="px-1.5 py-0.5 rounded-md text-[10px] font-bold font-mono-nums badge-profit">
                  {link.badge}
                </span>
              )}
            </button>
          ))}
        </nav>

        {/* Bottom: User Profile & Role Switcher */}
        <div className="p-3 border-t border-theme-subtle space-y-2.5">
          {/* Role switcher preview toggle button */}
          {onToggleRole && (
            <button
              onClick={onToggleRole}
              className="w-full py-1.5 px-2.5 rounded-lg surface-elevated border border-theme-subtle hover:border-[var(--profit)] text-[11px] font-semibold text-theme-muted hover:text-theme-primary flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
            >
              <Repeat className="w-3.5 h-3.5 text-profit" />
              <span>Switch to {isTrader ? 'Copy Trader' : 'Real Trader'} View</span>
            </button>
          )}

          {/* User Profile Card with Sign Out button */}
          <div className="surface-elevated rounded-xl p-2.5 flex items-center justify-between gap-2.5">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-[#00f576] to-[#00e5ff] flex items-center justify-center font-black text-xs text-black shrink-0 shadow-sm">
                {user?.name?.slice(0, 2).toUpperCase() || (isTrader ? 'RT' : 'CT')}
              </div>
              <div className="min-w-0">
                <p className="text-xs font-bold text-theme-primary truncate leading-tight">
                  {user?.name || (isTrader ? 'Master Trader' : 'Copy Trader')}
                </p>
                <span
                  className={`inline-block px-1.5 py-0.2 rounded text-[9px] font-bold uppercase font-mono-nums mt-0.5 ${
                    isTrader ? 'badge-profit' : 'badge-cyan'
                  }`}
                >
                  {isTrader ? 'Real Trader' : 'Copy Trader'}
                </span>
              </div>
            </div>

            <button
              onClick={logout}
              title="Sign Out"
              className="p-1.5 rounded-lg text-theme-muted hover:text-loss hover:bg-[var(--bg-surface)] transition-colors cursor-pointer shrink-0"
            >
              <LogOut className="w-4 h-4" />
            </button>
          </div>
        </div>
      </aside>
    </>
  );
}
