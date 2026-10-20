'use client';

import React from 'react';
import Link from 'next/link';
import { 
  ArrowRight, 
  ShieldCheck, 
  Zap, 
  Lock, 
  Activity, 
  Server,
  Layers
} from 'lucide-react';

export default function HeroSection() {
  return (
    <section className="relative pt-12 pb-20 md:pt-20 md:pb-32 overflow-hidden border-b border-theme-subtle">
      <div className="max-w-7xl mx-auto px-4 sm:px-6">
        
        {/* Top Tag */}
        <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full text-[11px] font-mono-nums font-bold badge-profit mb-6">
          <Activity className="w-3.5 h-3.5" />
          <span>MT5 MULTI-BROKER CLOUD ENGINE • SETTLED VIA FLUTTERWAVE</span>
        </div>

        {/* Hero Title & Pitch */}
        <div className="max-w-4xl space-y-5">
          <h1 className="text-3xl sm:text-5xl lg:text-6xl font-black tracking-tight text-theme-primary leading-[1.1]">
            Mirror Proven MT5 Traders. <br />
            <span className="text-theme-muted">
              With Your Own Custom Lot Size.
            </span>
          </h1>

          <p className="text-sm sm:text-base text-theme-secondary max-w-2xl leading-relaxed">
            A software bridge for copy trading on MetaTrader 5. Master traders broadcast signals with zero risk using read-only Investor logins. Copy traders choose their exact fixed lot size and subscribe with automated Flutterwave split billing.
          </p>

          {/* Action CTAs */}
          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3 pt-3">
            <Link
              href="/terminal"
              className="px-6 py-3.5 rounded-xl btn-cta text-xs font-bold transition-all shadow-md flex items-center justify-center gap-2"
            >
              <Zap className="w-4 h-4 fill-current" />
              Explore Signal Marketplace
            </Link>

            <Link
              href="/signup"
              className="px-6 py-3.5 rounded-xl surface-elevated text-xs font-bold text-theme-primary hover:border-[var(--border-focus)] transition-all flex items-center justify-center gap-2"
            >
              Start Earning as Master Trader (80% Payout)
              <ArrowRight className="w-4 h-4" />
            </Link>
          </div>
        </div>

        {/* Live Multi-Tenant Execution Visualizer */}
        <div className="mt-14 p-5 sm:p-7 rounded-3xl surface-card shadow-2xl space-y-6">
          
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-theme-subtle pb-4">
            <div>
              <span className="text-[10px] font-mono-nums font-bold uppercase text-theme-muted block">
                Real-Time Architecture Simulation
              </span>
              <h3 className="text-sm sm:text-base font-bold text-theme-primary">
                Multi-Tenant Trade Replication Engine
              </h3>
            </div>
            <div className="flex items-center gap-2 text-xs font-mono-nums">
              <span className="inline-block w-2 h-2 rounded-full bg-[var(--profit)] animate-pulse" />
              <span className="text-theme-muted">MetaApi Cloud Dispatch: <strong>&lt; 95ms</strong></span>
            </div>
          </div>

          {/* Visual Execution Flow */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-center">
            
            {/* Step 1: Master Trader Account */}
            <div className="lg:col-span-4 p-4 rounded-2xl surface-elevated space-y-3">
              <div className="flex items-center justify-between text-xs font-mono-nums">
                <span className="font-bold text-theme-primary">Master Trader</span>
                <span className="badge-profit text-[9px] px-1.5 py-0.5 rounded font-bold">Investor Sync</span>
              </div>
              <div className="p-3 rounded-xl surface-card space-y-1 font-mono-nums text-xs">
                <div className="flex justify-between font-bold text-theme-primary">
                  <span>XAUUSD</span>
                  <span className="text-profit">BUY 1.00 Lot</span>
                </div>
                <div className="flex justify-between text-[11px] text-theme-muted">
                  <span>Open: 2728.50</span>
                  <span>Exness-Real14</span>
                </div>
              </div>
              <p className="text-[10px] text-theme-muted">
                Trader executes order on their personal terminal. Engine intercepts via read-only login.
              </p>
            </div>

            {/* Middle: Cloud Dispatcher Arrow */}
            <div className="lg:col-span-1 flex lg:flex-col items-center justify-center text-theme-muted">
              <div className="p-2 rounded-full surface-elevated">
                <ArrowRight className="w-4 h-4 text-theme-secondary lg:rotate-0 rotate-90" />
              </div>
            </div>

            {/* Step 2: Multiple Copiers at Custom Lot Sizes */}
            <div className="lg:col-span-7 grid grid-cols-1 sm:grid-cols-3 gap-2.5">
              
              {/* Copier 1 */}
              <div className="p-3.5 rounded-2xl surface-elevated space-y-2 font-mono-nums">
                <div className="flex justify-between items-center text-[11px]">
                  <span className="font-bold text-theme-primary">Copier #1</span>
                  <span className="text-[9px] text-theme-muted">ICMarkets</span>
                </div>
                <div className="p-2 rounded-lg surface-card text-xs">
                  <span className="text-profit font-bold">BUY 0.02 Lots</span>
                  <span className="text-[10px] text-theme-muted block mt-0.5">Fixed Lot Rule</span>
                </div>
                <span className="text-[9px] text-profit block font-semibold">Matched in 84ms</span>
              </div>

              {/* Copier 2 */}
              <div className="p-3.5 rounded-2xl surface-elevated space-y-2 font-mono-nums">
                <div className="flex justify-between items-center text-[11px]">
                  <span className="font-bold text-theme-primary">Copier #2</span>
                  <span className="text-[9px] text-theme-muted">XM Global</span>
                </div>
                <div className="p-2 rounded-lg surface-card text-xs">
                  <span className="text-profit font-bold">BUY 0.05 Lots</span>
                  <span className="text-[10px] text-theme-muted block mt-0.5">Fixed Lot Rule</span>
                </div>
                <span className="text-[9px] text-profit block font-semibold">Matched in 92ms</span>
              </div>

              {/* Copier 3 */}
              <div className="p-3.5 rounded-2xl surface-elevated space-y-2 font-mono-nums">
                <div className="flex justify-between items-center text-[11px]">
                  <span className="font-bold text-theme-primary">Copier #3</span>
                  <span className="text-[9px] text-theme-muted">Deriv Server</span>
                </div>
                <div className="p-2 rounded-lg surface-card text-xs">
                  <span className="text-profit font-bold">BUY 0.10 Lots</span>
                  <span className="text-[10px] text-theme-muted block mt-0.5">Fixed Lot Rule</span>
                </div>
                <span className="text-[9px] text-profit block font-semibold">Matched in 79ms</span>
              </div>

            </div>

          </div>

        </div>

        {/* 4 Bottom Value Props */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mt-8 font-mono-nums">
          <div className="p-4 rounded-2xl surface-card">
            <span className="text-xs text-theme-muted font-sans block">Execution Latency</span>
            <span className="text-lg font-bold text-theme-primary mt-0.5 block">&lt; 120ms</span>
          </div>

          <div className="p-4 rounded-2xl surface-card">
            <span className="text-xs text-theme-muted font-sans block">Option A Cut-Off</span>
            <span className="text-lg font-bold text-warning mt-0.5 block">Instant Liquidation</span>
          </div>

          <div className="p-4 rounded-2xl surface-card">
            <span className="text-xs text-theme-muted font-sans block">Trader Revenue Share</span>
            <span className="text-lg font-bold text-profit mt-0.5 block">80% Net Payout</span>
          </div>

          <div className="p-4 rounded-2xl surface-card">
            <span className="text-xs text-theme-muted font-sans block">Payment Engine</span>
            <span className="text-lg font-bold text-theme-primary mt-0.5 block">Flutterwave Split</span>
          </div>
        </div>

      </div>
    </section>
  );
}
