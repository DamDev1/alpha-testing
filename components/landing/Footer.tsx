import React from 'react';
import LandingBrand from './LandingBrand';

const footerLinks = [
  { label: 'Explore Traders', href: '#user-types' },
  { label: 'How it Works', href: '#how-it-works' },
  { label: 'Security', href: '#security' },
];

export default function Footer() {
  return (
    <footer className="border-t border-alpha-border bg-alpha-white">
      <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
        <div className="flex flex-col items-center justify-between gap-6 border-b border-alpha-border pb-6 md:flex-row">
          <LandingBrand compact />
          <nav
            aria-label="Footer navigation"
            className="flex flex-wrap items-center justify-center gap-x-6 gap-y-3"
          >
            {footerLinks.map(({ href, label }) => (
              <a
                key={label}
                href={href}
                className="text-[13px] text-alpha-navy/70 transition-colors hover:text-alpha-black focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-alpha-orange"
              >
                {label}
              </a>
            ))}
          </nav>
        </div>
        <div className="pt-5 text-center text-[13px] text-alpha-navy/70 sm:text-left">
          <span>© 2026 AlphaSync. All rights reserved.</span>
        </div>
      </div>
    </footer>
  );
}

