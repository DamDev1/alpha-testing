'use client';

import React, { useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { createPortal } from 'react-dom';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { AnimatePresence, motion } from 'framer-motion';
import {
  Activity,
  Bell,
  Bot,
  ChartNoAxesCombined,
  CircleDollarSign,
  History,
  Home,
  LogOut,
  Settings,
  ShieldCheck,
  Store,
  Trophy,
  Users,
  Wallet,
} from 'lucide-react';
import { useAuth } from '@/context/AuthContext';
import { useTrading } from '@/context/TradingContext';
import LandingBrand from '@/components/landing/LandingBrand';
import PlatformAnnouncementBanner from '@/components/common/PlatformAnnouncementBanner';

const emptySubscribe = () => () => {};
const getClientSnapshot = () => true;
const getServerSnapshot = () => false;

interface CopierTopNavProps {
  onOpenNotifications: () => void;
}

const copierDesktopLinks = [
  { label: 'Home', href: '/dashboard' },
  { label: 'Marketplace', href: '/browse-traders' },
  { label: 'Leaderboard', href: '/leaderboard' },
  { label: 'My agents', href: '/my-mt5-accounts' },
  { label: 'Trades', href: '/live-trades' },
  { label: 'Wallet', href: '/wallet' },
];

const copierMobileTabs = [
  { label: 'Home', href: '/dashboard', Icon: Home },
  { label: 'Market', href: '/browse-traders', Icon: Store },
  { label: 'Ranks', href: '/leaderboard', Icon: Trophy },
  { label: 'Trades', href: '/live-trades', Icon: Activity },
  { label: 'Wallet', href: '/wallet', Icon: Wallet },
];

const traderDesktopLinks = [
  { label: 'Home', href: '/dashboard' },
  { label: 'My copiers', href: '/my-subscribers' },
  { label: 'Strategy', href: '/my-strategy' },
  { label: 'Leaderboard', href: '/leaderboard' },
  { label: 'Earnings', href: '/earnings' },
];

const traderMobileTabs = [
  { label: 'Home', href: '/dashboard', Icon: Home },
  { label: 'Copiers', href: '/my-subscribers', Icon: Users },
  { label: 'Strategy', href: '/my-strategy', Icon: ChartNoAxesCombined },
  { label: 'Ranks', href: '/leaderboard', Icon: Trophy },
  { label: 'Earnings', href: '/earnings', Icon: CircleDollarSign },
];

const adminDesktopLinks = [
  { label: 'Admin', href: '/admin' },
  { label: 'Leaders', href: '/admin/traders' },
  { label: 'Marketplace', href: '/admin/marketplace' },
  { label: 'Copiers', href: '/admin/copy-traders' },
  { label: 'Leaderboard', href: '/leaderboard' },
  { label: 'Rules', href: '/admin/rules' },
];

const adminMobileTabs = [
  { label: 'Admin', href: '/admin', Icon: ShieldCheck },
  { label: 'Leaders', href: '/admin/traders', Icon: Users },
  { label: 'Market', href: '/admin/marketplace', Icon: Store },
  { label: 'Ranks', href: '/leaderboard', Icon: Trophy },
  { label: 'Rules', href: '/admin/rules', Icon: Settings },
];

export default function CopierTopNav({ onOpenNotifications }: CopierTopNavProps) {
  const mounted = useSyncExternalStore(
    emptySubscribe,
    getClientSnapshot,
    getServerSnapshot
  );
  const pathname = usePathname();
  const { user, logout } = useAuth();
  const { walletBalance, notifications } = useTrading();
  const [menuOpen, setMenuOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement | null>(null);

  const isTrader = user?.role === 'TRADER';
  const isAdmin = user?.role === 'ADMIN';

  const desktopLinks = isAdmin
    ? adminDesktopLinks
    : isTrader
      ? traderDesktopLinks
      : copierDesktopLinks;

  const mobileTabs = isAdmin
    ? adminMobileTabs
    : isTrader
      ? traderMobileTabs
      : copierMobileTabs;

  const walletHref = isTrader ? '/earnings' : '/wallet';
  const walletLabel = isTrader ? 'Earned' : 'Wallet';
  const unreadCount = notifications.filter((n) => !n.read).length;
  const userNameClean = (user?.name || user?.email || 'M').trim();
  const userParts = userNameClean.split(/[\s_]+/).filter(Boolean);
  const userInitial = isTrader
    ? userParts.length >= 2
      ? `${userParts[0][0]}${userParts[1][0]}`.toUpperCase()
      : userNameClean.slice(0, 2).toUpperCase()
    : userNameClean.charAt(0).toUpperCase();

  useEffect(() => {
    if (!menuOpen) return;
    function handleOutsideClick(e: MouseEvent) {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setMenuOpen(false);
      }
    }
    document.addEventListener('mousedown', handleOutsideClick);
    return () => document.removeEventListener('mousedown', handleOutsideClick);
  }, [menuOpen]);

  const isRouteActive = (href: string) => {
    if (href === '/dashboard' || href === '/admin') {
      return pathname === href;
    }
    if (href === '/browse-traders') {
      return (
        pathname === '/browse-traders' ||
        pathname === '/marketplace' ||
        pathname?.startsWith('/dashboard/traders/')
      );
    }
    if (href === '/live-trades') {
      return pathname === '/live-trades' || pathname === '/trade-history';
    }
    return pathname === href || pathname?.startsWith(`${href}/`);
  };

  return (
    <>
      {/* Top Navigation Bar (Desktop & Mobile) */}
      <header className="sticky top-0 z-40 border-b border-[#EAE4D7] bg-[#FAF7F0]/95 backdrop-blur-md">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-3 px-4 sm:px-6 lg:px-8">
          <div className="flex items-center gap-6 sm:gap-8">
            <div className="flex items-center gap-2.5">
              <LandingBrand />
              {isTrader && (
                <span className="rounded-full bg-[#DFF2E7] px-2.5 py-0.5 text-[11px] font-bold text-[#0B5B37]">
                  Leader
                </span>
              )}
            </div>

            {/* Desktop Center-Left Links */}
            <nav aria-label="Primary navigation" className="hidden items-center gap-6 md:flex">
              {desktopLinks.map(({ href, label }) => {
                const active = isRouteActive(href);
                return (
                  <Link
                    key={href}
                    href={href}
                    className={`relative py-5 text-xs font-semibold transition-colors ${
                      active
                        ? 'text-[#111614]'
                        : 'text-[#646D67] hover:text-[#111614]'
                    }`}
                  >
                    {label}
                    {active && (
                      <motion.span
                        layoutId="copier-desktop-nav-bar"
                        transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                        className="absolute inset-x-0 bottom-0 h-[2.5px] rounded-full bg-[#0B5B37]"
                      />
                    )}
                  </Link>
                );
              })}
            </nav>
          </div>

          {/* Right Wallet Pill, Notifications & User Avatar Menu */}
          <div className="flex shrink-0 items-center gap-2 sm:gap-2.5">
            <button
              type="button"
              onClick={onOpenNotifications}
              aria-label="Open notifications"
              className="relative flex size-9 items-center justify-center rounded-full border border-[#E6E0D2] bg-white text-[#111614] transition-colors hover:border-[#0B5B37]/40 hover:text-[#0B5B37] cursor-pointer"
            >
              <Bell aria-hidden="true" className="size-4" />
              {unreadCount > 0 && (
                <span className="absolute -right-0.5 -top-0.5 flex min-w-[16px] h-4 items-center justify-center rounded-full bg-[#0B5B37] px-1 text-[9.5px] font-bold text-white">
                  {unreadCount}
                </span>
              )}
            </button>

            {!isAdmin && (
              <motion.div whileHover={{ y: -1 }} whileTap={{ scale: 0.97 }}>
                <Link
                  href={walletHref}
                  className={`inline-flex h-9 items-center gap-1.5 rounded-full px-3.5 text-xs font-extrabold transition-colors font-mono-nums whitespace-nowrap ${
                    isTrader
                      ? 'bg-[#DFF2E7] text-[#111614] hover:bg-[#CEEBD9]'
                      : 'bg-[#FBE9A6] text-[#111614] hover:bg-[#F7DF84]'
                  }`}
                >
                  <span
                    className={`hidden font-sans font-semibold sm:inline ${
                      isTrader ? 'text-[#0B5B37]' : 'text-[#5E521C]'
                    }`}
                  >
                    {walletLabel}
                  </span>
                  <span>${(walletBalance || 0).toFixed(2)}</span>
                </Link>
              </motion.div>
            )}

            {/* User Avatar Dropdown */}
            <div ref={menuRef} className="relative">
              <motion.button
                type="button"
                whileTap={{ scale: 0.95 }}
                onClick={() => setMenuOpen((prev) => !prev)}
                aria-expanded={menuOpen}
                aria-haspopup="menu"
                aria-label="Account menu"
                className={`flex size-9 items-center justify-center rounded-full text-xs font-black shadow-xs transition-transform hover:brightness-95 cursor-pointer ${
                  isTrader
                    ? 'bg-[#0B5B37] text-white'
                    : 'bg-[#F7C948] text-[#111614]'
                }`}
              >
                {userInitial}
              </motion.button>

              <AnimatePresence>
                {menuOpen && (
                  <motion.div
                    role="menu"
                    initial={{ opacity: 0, y: 6, scale: 0.96 }}
                    animate={{ opacity: 1, y: 0, scale: 1 }}
                    exit={{ opacity: 0, y: 4, scale: 0.96 }}
                    transition={{ duration: 0.16, ease: [0.22, 1, 0.36, 1] }}
                    className="absolute right-0 mt-2 w-56 overflow-hidden rounded-2xl border border-[#E6E2D8] bg-white p-1.5 shadow-xl z-50"
                  >
                    <div className="border-b border-[#EFECE4] px-3 py-2.5">
                      <div className="flex items-center justify-between gap-2">
                        <p className="truncate text-xs font-extrabold text-[#111614]">
                          {user?.name || (isTrader ? 'Real Trader' : isAdmin ? 'Admin' : 'Copy Trader')}
                        </p>
                        <span className="shrink-0 rounded-full bg-[#EAF5EE] px-2 py-0.5 text-[10px] font-bold text-[#0B5B37]">
                          {isAdmin ? 'Admin' : isTrader ? 'Leader' : 'Copier'}
                        </span>
                      </div>
                      <p className="truncate text-[11px] text-[#6B726D]">
                        {user?.email || ''}
                      </p>
                    </div>

                    <div className="py-1">
                      {!isTrader && !isAdmin && (
                        <>
                          <Link
                            href="/my-mt5-accounts"
                            onClick={() => setMenuOpen(false)}
                            className="flex items-center gap-2.5 rounded-xl px-3 py-2 text-xs font-semibold text-[#111614] transition-colors hover:bg-[#FAF7F0] md:hidden"
                          >
                            <Bot className="size-4 text-[#0B5B37]" />
                            <span>My Agents</span>
                          </Link>
                          <Link
                            href="/trade-history"
                            onClick={() => setMenuOpen(false)}
                            className="flex items-center gap-2.5 rounded-xl px-3 py-2 text-xs font-semibold text-[#111614] transition-colors hover:bg-[#FAF7F0]"
                          >
                            <History className="size-4 text-[#0B5B37]" />
                            <span>Trade History</span>
                          </Link>
                        </>
                      )}
                      {isTrader && (
                        <Link
                          href="/browse-traders"
                          onClick={() => setMenuOpen(false)}
                          className="flex items-center gap-2.5 rounded-xl px-3 py-2 text-xs font-semibold text-[#111614] transition-colors hover:bg-[#FAF7F0]"
                        >
                          <Store className="size-4 text-[#0B5B37]" />
                          <span>Marketplace</span>
                        </Link>
                      )}
                      <Link
                        href="/settings"
                        onClick={() => setMenuOpen(false)}
                        className="flex items-center gap-2.5 rounded-xl px-3 py-2 text-xs font-semibold text-[#111614] transition-colors hover:bg-[#FAF7F0]"
                      >
                        <Settings className="size-4 text-[#0B5B37]" />
                        <span>Account Settings</span>
                      </Link>
                    </div>

                    <div className="border-t border-[#EFECE4] pt-1">
                      <button
                        type="button"
                        onClick={() => {
                          setMenuOpen(false);
                          logout();
                        }}
                        className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-left text-xs font-bold text-[#DC2626] transition-colors hover:bg-[#FDF1F1] cursor-pointer"
                      >
                        <LogOut className="size-4" />
                        <span>Log out</span>
                      </button>
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          </div>
        </div>
      </header>

      <PlatformAnnouncementBanner />

      {/* Mobile Fixed 5-Tab Bottom Navigation Bar (Portaled to body to prevent iOS Safari detachment) */}
      {mounted &&
        createPortal(
          <nav
            aria-label="Mobile navigation"
            className="fixed inset-x-0 bottom-0 z-40 border-t border-[#EAE4D7] bg-white pb-[env(safe-area-inset-bottom)] shadow-[0_-4px_20px_rgba(17,22,20,0.05)] md:hidden"
          >
            <div className="grid grid-cols-5">
              {mobileTabs.map(({ href, Icon, label }) => {
                const active = isRouteActive(href);
                return (
                  <Link
                    key={href}
                    href={href}
                    className={`relative flex flex-col items-center justify-center gap-1 py-2.5 text-[10.5px] font-semibold transition-colors ${
                      active ? 'text-[#0B5B37] font-bold' : 'text-[#6B726D]'
                    }`}
                  >
                    {active && (
                      <motion.span
                        layoutId="copier-mobile-tab-bar"
                        transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                        className="absolute inset-x-2 top-0 h-[2.5px] rounded-b-full bg-[#0B5B37]"
                      />
                    )}
                    <Icon aria-hidden="true" className="size-[18px]" />
                    <span>{label}</span>
                  </Link>
                );
              })}
            </div>
          </nav>,
          document.body
        )}
    </>
  );
}
