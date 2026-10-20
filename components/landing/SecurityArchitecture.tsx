'use client';

import React from 'react';
import { 
  ShieldAlert, 
  Lock, 
  CheckCircle2, 
  Zap, 
  Clock, 
  CreditCard,
  Server
} from 'lucide-react';

export default function SecurityArchitecture() {
  return (
    <section id="security" className="py-20 md:py-28 border-b border-theme-subtle">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 space-y-12">
        
        {/* Section Header */}
        <div className="max-w-2xl">
          <span className="text-[11px] font-mono-nums font-bold uppercase text-theme-muted tracking-wider block mb-2">
            Built-In Safety & Capital Protection
          </span>
          <h2 className="text-2xl sm:text-4xl font-bold tracking-tight text-theme-primary">
            Engineered to Prevent Account Blowouts.
          </h2>
          <p className="text-xs sm:text-sm text-theme-secondary mt-2">
            Most copy trading systems fail because of disconnected subscriptions leaving open trades stranded. Here is how AlphaSync solves that:
          </p>
        </div>

        {/* 4 Feature Columns */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
          
          {/* Card 1: Option A Cut-off */}
          <div className="p-5 rounded-2xl surface-card space-y-3">
            <div className="w-9 h-9 rounded-xl badge-warning flex items-center justify-center font-bold">
              <Clock className="w-4 h-4" />
            </div>
            <h3 className="font-bold text-sm text-theme-primary">
              Option A Cut-Off Policy
            </h3>
            <p className="text-xs text-theme-secondary leading-relaxed">
              When a copier&apos;s 30-day subscription ends, our engine sends an immediate market close command for all open copied trades to prevent unmonitored drawdowns.
            </p>
          </div>

          {/* Card 2: Read-Only Investor Login */}
          <div className="p-5 rounded-2xl surface-card space-y-3">
            <div className="w-9 h-9 rounded-xl badge-profit flex items-center justify-center font-bold">
              <Lock className="w-4 h-4" />
            </div>
            <h3 className="font-bold text-sm text-theme-primary">
              Read-Only Strategy Sync
            </h3>
            <p className="text-xs text-theme-secondary leading-relaxed">
              Master traders provide strictly MT5 Investor passwords. Our platform has 0% ability to place unauthorized orders or withdraw funds from provider accounts.
            </p>
          </div>

          {/* Card 3: AES-256 Cloud Vault */}
          <div className="p-5 rounded-2xl surface-card space-y-3">
            <div className="w-9 h-9 rounded-xl surface-elevated flex items-center justify-center text-theme-primary font-bold">
              <Server className="w-4 h-4" />
            </div>
            <h3 className="font-bold text-sm text-theme-primary">
              AES-256 Credential Vault
            </h3>
            <p className="text-xs text-theme-secondary leading-relaxed">
              Copier master passwords are encrypted at rest using high-grade key management. Credentials are never logged or visible to employees or traders.
            </p>
          </div>

          {/* Card 4: Flutterwave Split Payments */}
          <div className="p-5 rounded-2xl surface-card space-y-3">
            <div className="w-9 h-9 rounded-xl badge-profit flex items-center justify-center font-bold">
              <CreditCard className="w-4 h-4" />
            </div>
            <h3 className="font-bold text-sm text-theme-primary">
              Flutterwave Settlements
            </h3>
            <p className="text-xs text-theme-secondary leading-relaxed">
              All subscription revenue is processed through Flutterwave subaccounts with automated 80/20 splits disbursed directly to bank accounts.
            </p>
          </div>

        </div>

      </div>
    </section>
  );
}
