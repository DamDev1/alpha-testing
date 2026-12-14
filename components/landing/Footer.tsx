import React from 'react';
import Link from 'next/link';
import LandingBrand from './LandingBrand';

const footerLinks = [
  { label: 'How it works', href: '/#how-it-works' },
  { label: 'Leaders', href: '/#leaders' },
  { label: 'Safety', href: '/#safety' },
  { label: 'Questions', href: '/#faq' },
];

const legalLinks = [
  { label: 'Terms & Conditions', href: '/terms' },
  { label: 'Privacy Policy', href: '/privacy' },
  { label: 'Risk Warning', href: '/risk-warning' },
];

export default function Footer() {
  return (
    <footer className="bg-[#111614] text-slate-300">
      <div className="mx-auto max-w-5xl px-4 py-10 sm:px-6 lg:px-8">
        <div className="flex flex-col items-start justify-between gap-6 border-b border-white/10 pb-6 md:flex-row md:items-center">
          <LandingBrand compact inverted />
          <nav
            aria-label="Footer navigation"
            className="flex flex-wrap items-center gap-x-6 gap-y-2"
          >
            {footerLinks.map(({ href, label }) => (
              <Link
                key={label}
                href={href}
                className="text-xs font-medium text-slate-400 transition-colors hover:text-white"
              >
                {label}
              </Link>
            ))}
          </nav>
        </div>

        <div className="flex flex-col gap-3 pt-5 text-[11px] text-slate-400 sm:flex-row sm:items-center sm:justify-between">
          <p className="max-w-xl leading-relaxed text-slate-500">
            Trading on MetaTrader 5 involves risk of loss. Phollo executes automated replication based on user-configured risk settings and never promises profit.
          </p>
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 shrink-0">
            {legalLinks.map(({ href, label }) => (
              <Link
                key={href}
                href={href}
                className="font-medium text-slate-400 transition-colors hover:text-white"
              >
                {label}
              </Link>
            ))}
          </div>
        </div>

        <div className="mt-4 border-t border-white/5 pt-4 text-[11px] text-slate-500">
          © 2026 Phollo. All rights reserved.
        </div>
      </div>
    </footer>
  );
}
