'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { DollarSign, ArrowRight, TrendingUp } from 'lucide-react';

export default function TraderCalculator() {
  const [subscribers, setSubscribers] = useState<number>(45);
  const [price, setPrice] = useState<number>(40);

  const grossMonthly = subscribers * price;
  const platformCut = Number((grossMonthly * 0.2).toFixed(2));
  const netEarnings = Number((grossMonthly * 0.8).toFixed(2));
  const yearlyEarnings = netEarnings * 12;

  return (
    <section id="calculator" className="py-20 md:py-28 border-b border-theme-subtle">
      <div className="max-w-7xl mx-auto px-4 sm:px-6">
        
        <div className="p-7 sm:p-10 rounded-3xl surface-card shadow-xl grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
          
          {/* Left Column: Sliders */}
          <div className="lg:col-span-7 space-y-7">
            <div>
              <span className="text-[11px] font-mono-nums font-bold uppercase text-theme-muted tracking-wider block mb-1">
                Strategy Provider Revenue Estimator
              </span>
              <h2 className="text-2xl sm:text-3xl font-bold tracking-tight text-theme-primary">
                Calculate Your Signal Payouts.
              </h2>
              <p className="text-xs text-theme-secondary mt-1">
                You receive 80% of all monthly subscriptions automatically disbursed to your bank via Flutterwave.
              </p>
            </div>

            {/* Slider 1: Subscribers */}
            <div className="space-y-2">
              <div className="flex justify-between items-center text-xs">
                <span className="font-semibold text-theme-secondary">Active Copy Subscribers</span>
                <span className="font-bold font-mono-nums text-theme-primary text-sm">{subscribers} copiers</span>
              </div>
              <input
                type="range"
                min="5"
                max="300"
                step="5"
                value={subscribers}
                onChange={(e) => setSubscribers(parseInt(e.target.value) || 5)}
                className="w-full accent-[var(--profit)] cursor-pointer"
              />
              <div className="flex justify-between text-[10px] text-theme-dim font-mono-nums">
                <span>5 copiers</span>
                <span>150 copiers</span>
                <span>300 copiers</span>
              </div>
            </div>

            {/* Slider 2: Price */}
            <div className="space-y-2">
              <div className="flex justify-between items-center text-xs">
                <span className="font-semibold text-theme-secondary">Monthly Price Per Subscriber</span>
                <span className="font-bold font-mono-nums text-theme-primary text-sm">${price} USD/mo</span>
              </div>
              <input
                type="range"
                min="15"
                max="150"
                step="5"
                value={price}
                onChange={(e) => setPrice(parseInt(e.target.value) || 15)}
                className="w-full accent-[var(--profit)] cursor-pointer"
              />
              <div className="flex justify-between text-[10px] text-theme-dim font-mono-nums">
                <span>$15/mo</span>
                <span>$75/mo</span>
                <span>$150/mo</span>
              </div>
            </div>

            <div className="p-3.5 rounded-xl surface-elevated text-xs text-theme-secondary">
              💡 <strong>Zero Overhead:</strong> You don't need a VPS, website, or payment processor. Our engine handles MT5 order replication and Flutterwave takes care of automated billing.
            </div>
          </div>

          {/* Right Column: Earnings Summary Card */}
          <div className="lg:col-span-5 p-6 rounded-2xl surface-elevated border border-theme-subtle space-y-5 font-mono-nums">
            <span className="text-[10px] uppercase font-bold text-theme-muted tracking-wider block">
              Estimated Monthly Settlement
            </span>

            <div className="space-y-1">
              <span className="text-3xl sm:text-4xl font-black text-profit block">
                +${netEarnings.toLocaleString()}
              </span>
              <span className="text-xs text-theme-muted font-sans block">
                Your 80% Net Monthly Bank Payout
              </span>
            </div>

            <div className="pt-4 border-t border-theme-subtle space-y-2 text-xs">
              <div className="flex justify-between text-theme-secondary">
                <span className="font-sans">Gross Subscription Volume:</span>
                <span className="font-bold text-theme-primary">${grossMonthly.toLocaleString()}</span>
              </div>
              <div className="flex justify-between text-theme-secondary">
                <span className="font-sans">Platform Engine Fee (20%):</span>
                <span className="text-theme-muted">-${platformCut.toLocaleString()}</span>
              </div>
              <div className="flex justify-between text-theme-secondary pt-1 border-t border-theme-subtle">
                <span className="font-sans">Projected Annual Earnings:</span>
                <span className="font-bold text-profit">+${yearlyEarnings.toLocaleString()}/yr</span>
              </div>
            </div>

            <Link
              href="/signup"
              className="w-full py-3 rounded-xl btn-cta text-xs font-bold transition-all shadow-md flex items-center justify-center gap-1.5 font-sans mt-2"
            >
              Start Earning as Master Trader
              <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>

        </div>

      </div>
    </section>
  );
}
