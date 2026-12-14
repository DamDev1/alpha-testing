'use client';

import React, { useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { createPortal } from 'react-dom';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { AnimatePresence, MotionConfig, motion } from 'framer-motion';
import {
  Activity,
  Banknote,
  LayoutDashboard,
  LogOut,
  Settings,
  ShieldCheck,
  Store,
  Trophy,
  Users,
} from 'lucide-react';
import { useAuth } from '@/context/AuthContext';
import LandingBrand from '@/components/landing/LandingBrand';
import { PholloLoader } from '@/components/ui';

const emptySubscribe = () => () => {};
const getClientSnapshot = () => true;
const getServerSnapshot = () => false;

const ADMIN_DESKTOP_NAV = [
  { href: '/admin', label: 'Overview', icon: LayoutDashboard },
  { href: '/admin/traders', label: 'Leaders', icon: ShieldCheck },
  { href: '/admin/payouts', label: 'Payouts', icon: Banknote },
  { href: '/admin/marketplace', label: 'Marketplace', icon: Store },
  { href: '/admin/copy-traders', label: 'Copiers', icon: Users },
  { href: '/admin/audit', label: 'Audit', icon: Activity },
  { href: '/admin/rules', label: 'Rules', icon: Settings },
] as const;

const ADMIN_MOBILE_NAV = [
  { href: '/admin', mobileLabel: 'Overview', icon: LayoutDashboard },
  { href: '/admin/traders', mobileLabel: 'Leaders', icon: ShieldCheck },
  { href: '/admin/payouts', mobileLabel: 'Payouts', icon: Banknote },
  { href: '/admin/copy-traders', mobileLabel: 'Copiers', icon: Users },
  { href: '/admin/audit', mobileLabel: 'Audit', icon: Activity },
] as const;

interface AdminShellProps {
  children: React.ReactNode;
  maxWidthClass?: string;
}

function isNavItemActive(pathname: string, href: string): boolean {
  if (href === '/admin') return pathname === '/admin';
  return pathname === href || pathname.startsWith(`${href}/`);
}

export default function AdminShell({
  children,
  maxWidthClass = 'max-w-6xl',
}: AdminShellProps) {
  const router = useRouter();
  const pathname = usePathname() || '/admin';
  const { user, isLoading, logout } = useAuth();
  const mounted = useSyncExternalStore(
    emptySubscribe,
    getClientSnapshot,
    getServerSnapshot
  );

  const [menuOpen, setMenuOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!isLoading) {
      if (!user) {
        router.replace('/admin/login');
      } else if (user.role !== 'ADMIN') {
        router.replace('/dashboard');
      }
    }
  }, [user, isLoading, router]);

  useEffect(() => {
    if (!menuOpen) return;
    const handleOutside = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setMenuOpen(false);
      }
    };
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setMenuOpen(false);
    };
    document.addEventListener('mousedown', handleOutside);
    document.addEventListener('keydown', handleKey);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      document.removeEventListener('keydown', handleKey);
    };
  }, [menuOpen]);

  const handleLogout = async () => {
    setMenuOpen(false);
    await logout();
    router.push('/admin/login');
  };

  if (isLoading || !user || user.role !== 'ADMIN') {
    return <PholloLoader label="Verifying admin access..." />;
  }

  const initials = (user.name || 'AD')
    .trim()
    .split(/\s+/)
    .map((p) => p[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();

  return (
    <MotionConfig reducedMotion="user">
      <div className="min-h-screen bg-[#FAF7F0] text-[#111614] antialiased selection:bg-[#FACC15]/40 selection:text-[#111614]">
        {/* Sticky Top Header */}
        <header className="sticky top-0 z-40 border-b border-[#E7E2D5] bg-[#FAF7F0]/95 backdrop-blur-md">
          <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-4 px-4 sm:px-6 lg:px-8">
            <div className="flex items-center gap-2.5">
              <LandingBrand compact />
              <span className="inline-flex items-center gap-1 rounded-full bg-[#FEF3C7] px-2.5 py-0.5 text-[11px] font-extrabold text-[#92610B]">
                <ShieldCheck className="size-3" />
                <span>Admin</span>
              </span>
            </div>

            {/* Desktop Navigation */}
            <nav
              aria-label="Admin navigation"
              className="hidden items-center gap-6 md:flex"
            >
              {ADMIN_DESKTOP_NAV.map((item) => {
                const active = isNavItemActive(pathname, item.href);
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    className={`relative py-5 text-xs font-bold transition-colors ${
                      active
                        ? 'text-[#0B5B37]'
                        : 'text-[#525B56] hover:text-[#111614]'
                    }`}
                  >
                    {item.label}
                    {active && (
                      <motion.span
                        layoutId="admin-nav-underline"
                        className="absolute inset-x-0 bottom-0 h-[2.5px] rounded-full bg-[#0B5B37]"
                        transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                      />
                    )}
                  </Link>
                );
              })}
            </nav>

            {/* Right Controls */}
            <div className="flex items-center gap-2.5">
              <span className="hidden items-center gap-1.5 rounded-full border border-[#D8E9DF] bg-[#E8F4ED] px-3 py-1 text-[11px] font-bold text-[#0B5B37] lg:inline-flex">
                <span className="size-1.5 rounded-full bg-[#0B5B37]" />
                <span>System Admin</span>
              </span>

              <div className="relative" ref={menuRef}>
                <button
                  type="button"
                  onClick={() => setMenuOpen((prev) => !prev)}
                  aria-expanded={menuOpen}
                  aria-label="Admin menu"
                  className="flex size-9 items-center justify-center rounded-full bg-[#111614] font-display text-xs font-extrabold text-[#F7C948] shadow-xs transition-opacity hover:opacity-90 cursor-pointer"
                >
                  {initials}
                </button>

                <AnimatePresence>
                  {menuOpen && (
                    <motion.div
                      initial={{ opacity: 0, y: 8, scale: 0.96 }}
                      animate={{ opacity: 1, y: 0, scale: 1 }}
                      exit={{ opacity: 0, y: 6, scale: 0.96 }}
                      transition={{ duration: 0.16 }}
                      className="absolute right-0 mt-2 w-56 overflow-hidden rounded-2xl border border-[#E7E1D3] bg-white p-1.5 shadow-xl"
                    >
                      <div className="border-b border-[#F1ECE1] px-3 py-2.5">
                        <p className="truncate text-xs font-extrabold text-[#111614]">
                          {user.name}
                        </p>
                        <p className="truncate text-[11px] text-[#6B726D]">
                          {user.email}
                        </p>
                      </div>

                      <div className="py-1">
                        <Link
                          href="/admin/payouts"
                          onClick={() => setMenuOpen(false)}
                          className="flex items-center gap-2.5 rounded-xl px-3 py-2 text-xs font-semibold text-[#2E3632] transition-colors hover:bg-[#FAF7F0] hover:text-[#0B5B37]"
                        >
                          <Banknote className="size-3.5 text-[#0B5B37]" />
                          <span>Payout Requests</span>
                        </Link>
                        <Link
                          href="/admin/marketplace"
                          onClick={() => setMenuOpen(false)}
                          className="flex items-center gap-2.5 rounded-xl px-3 py-2 text-xs font-semibold text-[#2E3632] transition-colors hover:bg-[#FAF7F0] hover:text-[#0B5B37]"
                        >
                          <Store className="size-3.5 text-[#0B5B37]" />
                          <span>Admin Marketplace</span>
                        </Link>
                        <Link
                          href="/leaderboard"
                          onClick={() => setMenuOpen(false)}
                          className="flex items-center gap-2.5 rounded-xl px-3 py-2 text-xs font-semibold text-[#2E3632] transition-colors hover:bg-[#FAF7F0] hover:text-[#0B5B37]"
                        >
                          <Trophy className="size-3.5 text-[#0B5B37]" />
                          <span>Leaderboard</span>
                        </Link>
                        <Link
                          href="/admin/audit"
                          onClick={() => setMenuOpen(false)}
                          className="flex items-center gap-2.5 rounded-xl px-3 py-2 text-xs font-semibold text-[#2E3632] transition-colors hover:bg-[#FAF7F0] hover:text-[#0B5B37]"
                        >
                          <Activity className="size-3.5 text-[#0B5B37]" />
                          <span>Audit &amp; Monitor</span>
                        </Link>
                        <Link
                          href="/admin/rules"
                          onClick={() => setMenuOpen(false)}
                          className="flex items-center gap-2.5 rounded-xl px-3 py-2 text-xs font-semibold text-[#2E3632] transition-colors hover:bg-[#FAF7F0] hover:text-[#0B5B37]"
                        >
                          <Settings className="size-3.5 text-[#0B5B37]" />
                          <span>Platform Rules</span>
                        </Link>
                      </div>

                      <div className="border-t border-[#F1ECE1] pt-1">
                        <button
                          type="button"
                          onClick={() => void handleLogout()}
                          className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-xs font-bold text-[#C93B2B] transition-colors hover:bg-[#FDF1F1] cursor-pointer"
                        >
                          <LogOut className="size-3.5" />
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

        {/* Main Content */}
        <main
          className={`mx-auto w-full ${maxWidthClass} px-4 pb-28 pt-6 sm:px-6 sm:pt-8 md:pb-14 lg:px-8`}
        >
          {children}
        </main>

        {/* Portaled Solid Mobile Bottom Navigation Bar */}
        {mounted &&
          createPortal(
            <nav
              aria-label="Admin mobile navigation"
              className="fixed inset-x-0 bottom-0 z-40 border-t border-[#E7E1D3] bg-white pb-[env(safe-area-inset-bottom)] md:hidden"
            >
              <div className="grid h-[58px] grid-cols-5">
                {ADMIN_MOBILE_NAV.map((item) => {
                  const Icon = item.icon;
                  const active = isNavItemActive(pathname, item.href);
                  return (
                    <Link
                      key={item.href}
                      href={item.href}
                      className={`relative flex flex-col items-center justify-center gap-1 text-[10.5px] font-bold transition-colors ${
                        active ? 'text-[#0B5B37]' : 'text-[#6B726D]'
                      }`}
                    >
                      {active && (
                        <span className="absolute inset-x-4 top-0 h-[2.5px] rounded-b-full bg-[#0B5B37]" />
                      )}
                      <Icon className="size-[18px]" strokeWidth={active ? 2.4 : 1.9} />
                      <span>{item.mobileLabel}</span>
                    </Link>
                  );
                })}
              </div>
            </nav>,
            document.body
          )}
      </div>
    </MotionConfig>
  );
}
