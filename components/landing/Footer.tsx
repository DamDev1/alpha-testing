import React from 'react';
import LandingBrand from './LandingBrand';

const footerLinks = [
  { label: 'How it works', href: '#how-it-works' },
  { label: 'Leaders', href: '#leaders' },
  { label: 'Safety', href: '#safety' },
  { label: 'Questions', href: '#faq' },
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
              <a
                key={label}
                href={href}
                className="text-xs font-medium text-slate-400 transition-colors hover:text-white"
              >
                {label}
              </a>
            ))}
          </nav>
        </div>

        <div className="pt-5 flex flex-col gap-2 text-[11px] text-slate-500 sm:flex-row sm:items-center sm:justify-between">
          <p className="max-w-xl leading-relaxed">
            Trading on MetaTrader 5 involves risk of loss. AlphaSync executes automated replication based on user-configured risk settings and never promises profit.
          </p>
          <span className="shrink-0">© 2026 AlphaSync. All rights reserved.</span>
        </div>
      </div>
    </footer>
  );
}
