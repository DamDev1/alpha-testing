'use client';

import React from 'react';
import Link from 'next/link';
import { 
  Users, 
  TrendingUp, 
  CheckCircle2, 
  ShieldCheck, 
  Sliders, 
  Clock, 
  PowerOff, 
  CreditCard,
  Lock,
  ArrowRight
} from 'lucide-react';

export default function DualTrackSection() {
  return (
    <section id="how-it-works" className="py-20 md:py-28 border-b border-theme-subtle">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 space-y-12">
        
        {/* Section Header */}
        <div className="max-w-2xl">
          <span className="text-[11px] font-mono-nums font-bold uppercase text-theme-muted tracking-wider block mb-2">
            Two Tailored User Journeys
          </span>
          <h2 className="text-2xl sm:text-4xl font-bold tracking-tight text-theme-primary">
            Built for Both Copiers and Master Traders.
          </h2>
          <p className="text-xs sm:text-sm text-theme-secondary mt-2">
            Whether you want to generate passive income from your verified track record or automate your personal trading using vetted masters.
          </p>
        </div>

        {/* 2 Big Column Cards */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          
          {/* Card 1: Copy Trader Track */}
          <div id="copiers" className="p-7 rounded-3xl surface-card flex flex-col justify-between space-y-8">
            <div className="space-y-6">
              
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2.5">
                  <div className="w-9 h-9 rounded-xl surface-elevated flex items-center justify-center text-profit font-bold">
                    <Users className="w-5 h-5" />
                  </div>
                  <div>
                    <span className="text-[10px] font-mono-nums uppercase font-bold text-theme-muted">Track A</span>
                    <h3 className="text-lg font-bold text-theme-primary">For Copy Traders</h3>
                  </div>
                </div>
                <span className="badge-profit text-[10px] font-mono-nums font-bold px-2 py-0.5 rounded-full">
                  Automated Mirroring
                </span>
              </div>

              <p className="text-xs text-theme-secondary leading-relaxed">
                Connect your personal MT5 broker account. Pick a verified strategy provider, configure your exact risk profile, and let the cloud engine execute orders in real time.
              </p>

              <div className="space-y-3 pt-2">
                <div className="flex items-start gap-3 text-xs">
                  <Sliders className="w-4 h-4 text-profit shrink-0 mt-0.5" />
                  <div>
                    <strong className="text-theme-primary block">You Set The Lot Size</strong>
                    <span className="text-theme-muted">
                      Never risk 1:1 if your account size differs. Choose a fixed lot (e.g. 0.02) regardless of the master's volume.
                    </span>
                  </div>
                </div>

                <div className="flex items-start gap-3 text-xs">
                  <Clock className="w-4 h-4 text-warning shrink-0 mt-0.5" />
                  <div>
                    <strong className="text-theme-primary block">Option A Expiry Cut-Off</strong>
                    <span className="text-theme-muted">
                      If your subscription expires or renewal fails, all open copied trades close immediately at market price to protect your capital.
                    </span>
                  </div>
                </div>

                <div className="flex items-start gap-3 text-xs">
                  <PowerOff className="w-4 h-4 text-loss shrink-0 mt-0.5" />
                  <div>
                    <strong className="text-theme-primary block">Panic Button Kill-Switch</strong>
                    <span className="text-theme-muted">
                      One-click instant liquidation of all open copied positions directly from your web dashboard.
                    </span>
                  </div>
                </div>
              </div>

            </div>

            <div className="pt-4 border-t border-theme-subtle">
              <Link
                href="/terminal"
                className="w-full py-3 rounded-xl btn-cta text-xs font-bold transition-all flex items-center justify-center gap-2"
              >
                Browse Verified Strategies
                <ArrowRight className="w-3.5 h-3.5" />
              </Link>
            </div>
          </div>

          {/* Card 2: Strategy Provider (Master Trader) Track */}
          <div id="traders" className="p-7 rounded-3xl surface-card flex flex-col justify-between space-y-8">
            <div className="space-y-6">
              
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2.5">
                  <div className="w-9 h-9 rounded-xl surface-elevated flex items-center justify-center text-theme-primary font-bold">
                    <TrendingUp className="w-5 h-5" />
                  </div>
                  <div>
                    <span className="text-[10px] font-mono-nums uppercase font-bold text-theme-muted">Track B</span>
                    <h3 className="text-lg font-bold text-theme-primary">For Master Traders</h3>
                  </div>
                </div>
                <span className="badge-warning text-[10px] font-mono-nums font-bold px-2 py-0.5 rounded-full">
                  80% Net Payout
                </span>
              </div>

              <p className="text-xs text-theme-secondary leading-relaxed">
                Monetize your trading expertise. Trade naturally on your own MT5 account—our cloud engine listens via your Investor login and pays your bank account.
              </p>

              <div className="space-y-3 pt-2">
                <div className="flex items-start gap-3 text-xs">
                  <Lock className="w-4 h-4 text-profit shrink-0 mt-0.5" />
                  <div>
                    <strong className="text-theme-primary block">100% Read-Only Safety</strong>
                    <span className="text-theme-muted">
                      You only provide your MT5 Investor Password. We cannot place trades or withdraw funds from your master account.
                    </span>
                  </div>
                </div>

                <div className="flex items-start gap-3 text-xs">
                  <CreditCard className="w-4 h-4 text-theme-primary shrink-0 mt-0.5" />
                  <div>
                    <strong className="text-theme-primary block">Set Your Own Monthly Price</strong>
                    <span className="text-theme-muted">
                      Charge whatever you wish (e.g. $40/mo). Flutterwave automatically collects subscriptions and disburses 80% to your bank.
                    </span>
                  </div>
                </div>

                <div className="flex items-start gap-3 text-xs">
                  <ShieldCheck className="w-4 h-4 text-warning shrink-0 mt-0.5" />
                  <div>
                    <strong className="text-theme-primary block">Option 1 Vetted Marketplace</strong>
                    <span className="text-theme-muted">
                      Platform admins verify performance history before publishing your strategy, protecting copiers from low-quality spam.
                    </span>
                  </div>
                </div>
              </div>

            </div>

            <div className="pt-4 border-t border-theme-subtle">
              <Link
                href="/signup"
                className="w-full py-3 rounded-xl surface-elevated text-xs font-bold text-theme-primary hover:border-[var(--border-focus)] transition-all flex items-center justify-center gap-2"
              >
                Register as Strategy Provider
                <ArrowRight className="w-3.5 h-3.5" />
              </Link>
            </div>
          </div>

        </div>

      </div>
    </section>
  );
}
