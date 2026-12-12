'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { AnimatePresence, motion } from 'framer-motion';
import { Menu, X } from 'lucide-react';
import { useAuth } from '@/context/AuthContext';
import LandingBrand from './LandingBrand';

const navigation = [
  { label: 'How it works', href: '#how-it-works' },
  { label: 'Leaders you can follow', href: '#leaders' },
  { label: 'Safety', href: '#safety' },
  { label: 'Questions', href: '#faq' },
];

export default function LandingHeader() {
  const { user, isAuthenticated, isLoading } = useAuth();
  const isLoggedIn = !isLoading && (isAuthenticated || !!user);
  const dashboardHref = user?.role === 'ADMIN' ? '/admin' : '/dashboard';
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  return (
    <header className="sticky top-0 z-50 border-b border-[#E7E2D5] bg-[#FAF7F0]/95 backdrop-blur-md">
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-4 px-4 sm:px-6 lg:px-8">
        <LandingBrand />

        <nav aria-label="Main navigation" className="hidden items-center gap-7 lg:flex">
          {navigation.map(({ href, label }) => (
            <a
              key={href}
              href={href}
              className="relative py-1 text-xs font-medium text-[#4B554F] transition-colors duration-200 hover:text-[#111614] after:absolute after:inset-x-0 after:bottom-0 after:h-0.5 after:origin-left after:scale-x-0 after:rounded-full after:bg-[#0D5C3B] after:transition-transform after:duration-200 hover:after:scale-x-100"
            >
              {label}
            </a>
          ))}
        </nav>

        <div className="flex shrink-0 items-center gap-2 sm:gap-3">
          {isLoggedIn ? (
            <motion.div whileHover={{ y: -1 }} whileTap={{ scale: 0.97 }}>
              <Link
                href={dashboardHref}
                className="inline-flex items-center rounded-full bg-[#0D5C3B] px-5 py-2 text-xs font-bold text-white shadow-xs transition-colors hover:bg-[#0A4A2F]"
              >
                Open Dashboard
              </Link>
            </motion.div>
          ) : (
            <>
              <Link
                href="/login"
                className="hidden min-[420px]:inline-flex px-3 py-2 text-xs font-semibold text-[#111614] transition-colors hover:text-[#0D5C3B]"
              >
                Log in
              </Link>
              <motion.div whileHover={{ y: -1 }} whileTap={{ scale: 0.97 }}>
                <Link
                  href="/signup"
                  className="inline-flex items-center rounded-full bg-[#0D5C3B] px-4 py-2 text-xs font-bold text-white shadow-xs transition-colors hover:bg-[#0A4A2F] sm:px-5 whitespace-nowrap"
                >
                  Get started
                </Link>
              </motion.div>
            </>
          )}

          <motion.button
            type="button"
            whileTap={{ scale: 0.94 }}
            onClick={() => setMobileMenuOpen((prev) => !prev)}
            aria-expanded={mobileMenuOpen}
            aria-controls="mobile-landing-nav"
            aria-label={mobileMenuOpen ? 'Close navigation menu' : 'Open navigation menu'}
            className="inline-flex size-9 items-center justify-center rounded-lg border border-[#E2DDD0] bg-white text-[#111614] transition-colors hover:bg-[#F3EFE4] lg:hidden cursor-pointer"
          >
            {mobileMenuOpen ? <X className="size-4" /> : <Menu className="size-4" />}
          </motion.button>
        </div>
      </div>

      <AnimatePresence initial={false}>
        {mobileMenuOpen && (
          <motion.nav
            id="mobile-landing-nav"
            aria-label="Mobile navigation"
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: 'auto', opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.25, ease: [0.22, 1, 0.36, 1] }}
            className="overflow-hidden border-t border-[#E7E2D5] bg-[#FAF7F0] shadow-lg lg:hidden"
          >
            <div className="px-4 py-3">
              <div className="flex flex-col gap-1">
                {navigation.map(({ href, label }) => (
                  <a
                    key={href}
                    href={href}
                    onClick={() => setMobileMenuOpen(false)}
                    className="flex min-h-10 items-center rounded-lg px-3 text-sm font-medium text-[#111614] hover:bg-[#EFEADE]"
                  >
                    {label}
                  </a>
                ))}
              </div>
              {!isLoggedIn && (
                <div className="mt-3 flex flex-col gap-2 border-t border-[#E7E2D5] pt-3 min-[420px]:hidden">
                  <Link
                    href="/login"
                    onClick={() => setMobileMenuOpen(false)}
                    className="flex min-h-10 items-center justify-center rounded-full border border-[#D8D2C3] bg-white text-sm font-semibold text-[#111614]"
                  >
                    Log in
                  </Link>
                </div>
              )}
            </div>
          </motion.nav>
        )}
      </AnimatePresence>
    </header>
  );
}
