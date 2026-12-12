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
      aria-label="Phollo home"
      className="group inline-flex shrink-0 items-baseline transition-opacity duration-200 hover:opacity-85"
    >
      <span
        className={`font-display font-extrabold leading-none tracking-[-0.03em] ${
          compact ? 'text-[22px]' : 'text-[26px]'
        } ${inverted ? 'text-white' : 'text-[#111614]'}`}
      >
        Phollo
      </span>
      <span
        aria-hidden="true"
        className={`ml-[1.5px] inline-block rounded-full bg-[#F5B700] ${
          compact ? 'size-[6px]' : 'size-[7px]'
        }`}
      />
    </Link>
  );
}
