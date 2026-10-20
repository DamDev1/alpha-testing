'use client';

import React from 'react';
import Link from 'next/link';
import { Activity } from 'lucide-react';

export default function LandingFooter() {
  return (
    <footer className="surface-base border-t border-theme-subtle py-12 px-4 sm:px-6 text-xs text-theme-muted">
      <div className="max-w-7xl mx-auto space-y-8">
        
        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
          <div className="flex items-center gap-2.5">
            <div className="w-7 h-7 rounded-lg btn-cta flex items-center justify-center font-bold text-xs">
              MT5
            </div>
            <span className="font-bold text-sm text-theme-primary">
              AlphaSync CopyTrading
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-6 text-xs text-theme-secondary font-semibold">
            <Link href="/terminal" className="hover:text-theme-primary transition-colors">
              Marketplace
            </Link>
            <Link href="/login" className="hover:text-theme-primary transition-colors">
              Terminal Login
            </Link>
            <Link href="/signup" className="hover:text-theme-primary transition-colors">
              Register Account
            </Link>
            <a href="#how-it-works" className="hover:text-theme-primary transition-colors">
              How It Works
            </a>
            <a href="#faq" className="hover:text-theme-primary transition-colors">
              FAQ
            </a>
          </div>
        </div>

        {/* Risk Disclaimer */}
        <div className="p-4 rounded-xl surface-elevated text-[11px] leading-relaxed text-theme-muted">
          <strong>Risk Warning:</strong> Trading Foreign Exchange (Forex) and Contracts for Difference (CFDs) on margin carries a high level of risk and may not be suitable for all investors. Leveraged trading can result in losses that exceed your initial deposits. Past performance of any strategy provider on this platform is not an indicator of future results. Automatic copy trading executes orders directly on your MT5 broker account at market prices and is subject to network latency, slippage, and market liquidity conditions.
        </div>

        <div className="flex flex-col sm:flex-row items-center justify-between gap-3 text-[11px] text-theme-dim border-t border-theme-subtle pt-6">
          <span>&copy; 2026 AlphaSync Infrastructure. All rights reserved.</span>
          <div className="flex items-center gap-4">
            <span>MT5 MetaApi Cloud</span>
            <span>•</span>
            <span>Flutterwave Settlements</span>
            <span>•</span>
            <span>Option A Circuit Breaker</span>
          </div>
        </div>

      </div>
    </footer>
  );
}
