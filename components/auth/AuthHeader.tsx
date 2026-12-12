'use client';

import React from 'react';
import Link from 'next/link';
import { ArrowLeft } from 'lucide-react';
import LandingBrand from '@/components/landing/LandingBrand';

export default function AuthHeader() {
  return (
    <header className="fixed inset-x-0 top-0 z-50 border-b border-[#E7E2D5] bg-[#FAF7F0]/95 pt-[env(safe-area-inset-top)] backdrop-blur-md lg:static lg:border-0 lg:bg-transparent lg:pt-0 lg:backdrop-blur-none">
      <div className="flex h-14 items-center justify-between px-4 lg:h-auto lg:justify-end lg:px-0">
        <div className="lg:hidden">
          <LandingBrand compact />
        </div>
        <Link
          href="/"
          className="inline-flex items-center gap-1.5 rounded-full border border-[#DFD9CB] bg-white px-3.5 py-1.5 text-xs font-semibold text-[#111614] transition-all duration-200 hover:-translate-y-0.5 hover:border-[#0B5B37]/40 hover:text-[#0B5B37]"
        >
          <ArrowLeft aria-hidden="true" className="size-3.5" />
          <span>Back to home</span>
        </Link>
      </div>
    </header>
  );
}
