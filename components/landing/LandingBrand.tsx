import React from 'react';
import Link from 'next/link';

export default function LandingBrand({
  compact = false,
  inverted = false,
}: {
  compact?: boolean;
  inverted?: boolean;
}) {
  return (
    <Link
      href="/"
      aria-label="AlphaSync home"
      className="group inline-flex shrink-0 items-center gap-2"
    >
      <span
        aria-hidden="true"
        className={`flex items-center justify-center rounded-lg font-black shadow-xs transition-transform duration-200 group-hover:scale-105 ${
          compact ? 'size-7' : 'size-8'
        } ${
          inverted
            ? 'bg-[#FACC15] text-[#0D5C3B]'
            : 'bg-[#0D5C3B] text-[#FACC15]'
        }`}
      >
        <svg viewBox="0 0 24 24" className={compact ? 'size-4' : 'size-4.5'} fill="currentColor">
          <path d="M12 3L3 20h4.2l1.8-3.6h6L16.8 20H21L12 3zm-1.4 10.2L12 10.1l1.4 3.1h-2.8z" />
        </svg>
      </span>
      <span
        className={`font-display text-base font-extrabold tracking-tight ${
          inverted ? 'text-white' : 'text-[#111614]'
        }`}
      >
        AlphaSync
      </span>
    </Link>
  );
}
