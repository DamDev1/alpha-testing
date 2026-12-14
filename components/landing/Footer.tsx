import React from 'react';
import Link from 'next/link';
import { ShieldCheck } from 'lucide-react';
import LandingBrand from './LandingBrand';

const productLinks = [
  { label: 'How it works', href: '/#how-it-works' },
  { label: 'Leaders', href: '/#leaders' },
  { label: 'Safety', href: '/#safety' },
  { label: 'Questions', href: '/#faq' },
];

const accountLinks = [
  { label: 'Start copying', href: '/signup?role=COPIER' },
  { label: 'Become a leader', href: '/signup?role=TRADER' },
  { label: 'Log in', href: '/login' },
];

const legalLinks = [
  { label: 'Terms & Conditions', href: '/terms' },
  { label: 'Privacy Policy', href: '/privacy' },
  { label: 'Risk Warning', href: '/risk-warning' },
];

export default function Footer() {
  return (
    <footer className="border-t border-[#E5DEC9] bg-[#F3EFE4] text-[#111614]">
      <div className="mx-auto max-w-6xl px-4 pb-10 pt-12 sm:px-6 lg:px-8 lg:pt-14">
        <div className="grid grid-cols-2 gap-8 sm:grid-cols-4 lg:grid-cols-12 lg:gap-10">
          {/* Brand Column */}
          <div className="col-span-2 sm:col-span-4 lg:col-span-5">
            <LandingBrand />
            <p className="mt-3.5 max-w-sm text-xs leading-relaxed text-[#525B56] sm:text-[13px]">
              Follow verified traders automatically with your own lot size and
              equity stop limits. Your trading money always stays with your
              broker.
            </p>
            <div className="mt-4 inline-flex items-center gap-1.5 rounded-full border border-[#D8E9DF] bg-[#E8F4ED] px-3 py-1 text-[11px] font-bold text-[#0B5B37]">
              <ShieldCheck className="size-3.5 shrink-0" />
              <span>Non-custodial · Your MT5 account</span>
            </div>
          </div>

          {/* Product */}
          <div className="col-span-1 lg:col-span-2">
            <h3 className="font-display text-xs font-extrabold uppercase tracking-wider text-[#111614]">
              Product
            </h3>
            <ul className="mt-3.5 space-y-2.5">
              {productLinks.map(({ href, label }) => (
                <li key={label}>
                  <Link
                    href={href}
                    className="text-xs font-medium text-[#525B56] transition-colors hover:text-[#0B5B37]"
                  >
                    {label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>

          {/* Account */}
          <div className="col-span-1 lg:col-span-2">
            <h3 className="font-display text-xs font-extrabold uppercase tracking-wider text-[#111614]">
              Get started
            </h3>
            <ul className="mt-3.5 space-y-2.5">
              {accountLinks.map(({ href, label }) => (
                <li key={label}>
                  <Link
                    href={href}
                    className="text-xs font-medium text-[#525B56] transition-colors hover:text-[#0B5B37]"
                  >
                    {label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>

          {/* Legal */}
          <div className="col-span-2 sm:col-span-2 lg:col-span-3">
            <h3 className="font-display text-xs font-extrabold uppercase tracking-wider text-[#111614]">
              Legal
            </h3>
            <ul className="mt-3.5 space-y-2.5">
              {legalLinks.map(({ href, label }) => (
                <li key={href}>
                  <Link
                    href={href}
                    className="text-xs font-medium text-[#525B56] transition-colors hover:text-[#0B5B37]"
                  >
                    {label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        </div>

        {/* Bottom Risk & Copyright Bar */}
        <div className="mt-10 flex flex-col gap-3 border-t border-[#E2DAC7] pt-6 sm:flex-row sm:items-end sm:justify-between">
          <p className="max-w-2xl text-[11px] leading-relaxed text-[#6B726D]">
            Trading forex on MetaTrader 5 involves risk of loss and you can lose
            some or all of your money. Phollo is a copy trading tool, not a
            broker or financial adviser, and never promises profit.{' '}
            <Link
              href="/risk-warning"
              className="font-bold text-[#0B5B37] underline underline-offset-2 hover:text-[#08462A]"
            >
              Read Risk Warning
            </Link>
          </p>
          <p className="shrink-0 text-[11px] font-medium text-[#6B726D]">
            © 2026 Phollo. All rights reserved.
          </p>
        </div>
      </div>
    </footer>
  );
}
