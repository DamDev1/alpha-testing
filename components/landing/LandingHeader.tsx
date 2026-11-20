'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { Menu, UserRound, X } from 'lucide-react';
import { useAuth } from '@/context/AuthContext';
import LandingBrand from './LandingBrand';
import ThemeToggle from '@/components/ui/ThemeToggle';

const navigation = [
  { label: 'Explore Traders', href: '#user-types' },
  { label: 'How it Works', href: '#how-it-works' },
  { label: 'Security', href: '#security' },
  { label: 'Get started', href: '#get-started' },
];

export default function LandingHeader() {
  const { user, isAuthenticated, isLoading } = useAuth();
  const isLoggedIn = !isLoading && (isAuthenticated || !!user);
  const dashboardHref = user?.role === 'ADMIN' ? '/admin' : '/dashboard';
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  return (
    <header className="fixed inset-x-0 top-0 z-50 border-b border-alpha-border bg-alpha-white">
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-2 px-3 sm:gap-6 sm:px-6 lg:px-8">
        <LandingBrand />
        <nav aria-label="Main navigation" className="hidden items-center gap-6 lg:flex xl:gap-8">
          {navigation.map(({ href, label }) => (
            <a
              key={href}
              href={href}
              className="py-2 text-sm text-alpha-navy/70 transition-colors hover:text-alpha-black focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-alpha-orange"
            >
              {label}
            </a>
          ))}
        </nav>
        <div className="flex shrink-0 items-center gap-1.5 sm:gap-3">
          <ThemeToggle />
          {isLoggedIn ? (
            <Link
              href={dashboardHref}
              className="rounded-lg bg-alpha-orange px-3 py-2 text-xs sm:text-sm font-semibold text-alpha-navy transition-colors hover:bg-alpha-orange/85 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-alpha-navy sm:px-5"
            >
              Dashboard
            </Link>
          ) : (
            <>
              <Link
                href="/login"
                className="hidden min-[420px]:inline-flex px-2 py-2 text-xs sm:text-sm font-medium text-alpha-navy/70 transition-colors hover:text-alpha-black focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-alpha-orange sm:px-3"
              >
                Sign in
              </Link>
              <Link
                href="/signup"
                className="rounded-lg bg-alpha-orange px-2.5 py-2 text-xs sm:text-sm font-semibold text-alpha-navy transition-colors hover:bg-alpha-orange/85 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-alpha-navy sm:px-5 whitespace-nowrap"
              >
                Get Started
              </Link>
            </>
          )}
          <span className="hidden size-8 items-center justify-center rounded-full bg-alpha-navy text-alpha-white sm:flex">
            <UserRound aria-hidden="true" className="size-[18px]" />
          </span>
          <button
            type="button"
            onClick={() => setMobileMenuOpen((prev) => !prev)}
            aria-expanded={mobileMenuOpen}
            aria-controls="mobile-landing-nav"
            aria-label={mobileMenuOpen ? 'Close navigation menu' : 'Open navigation menu'}
            className="inline-flex size-10 items-center justify-center rounded-lg border border-alpha-border text-alpha-navy transition-colors hover:bg-alpha-border/30 lg:hidden cursor-pointer"
          >
            {mobileMenuOpen ? (
              <X aria-hidden="true" className="size-5" />
            ) : (
              <Menu aria-hidden="true" className="size-5" />
            )}
          </button>
        </div>
      </div>

      {mobileMenuOpen && (
        <nav
          id="mobile-landing-nav"
          aria-label="Mobile navigation"
          className="border-t border-alpha-border bg-alpha-white px-4 py-3 shadow-lg lg:hidden"
        >
          <div className="flex flex-col gap-1">
            {navigation.map(({ href, label }) => (
              <a
                key={href}
                href={href}
                onClick={() => setMobileMenuOpen(false)}
                className="flex min-h-11 items-center rounded-lg px-2 text-sm font-medium text-alpha-navy/80 transition-colors hover:bg-alpha-border/30 hover:text-alpha-black"
              >
                {label}
              </a>
            ))}
          </div>
          {!isLoggedIn && (
            <div className="mt-3 flex flex-col gap-2 border-t border-alpha-border pt-3 min-[420px]:hidden">
              <Link
                href="/login"
                onClick={() => setMobileMenuOpen(false)}
                className="flex min-h-11 items-center justify-center rounded-lg border border-alpha-border text-sm font-semibold text-alpha-navy"
              >
                Sign in
              </Link>
            </div>
          )}
        </nav>
      )}
    </header>
  );
}
