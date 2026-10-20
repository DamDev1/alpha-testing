'use client';

import React, { useState } from 'react';
import { ChevronDown, ChevronUp } from 'lucide-react';

const FAQS = [
  {
    q: 'What is the difference between an Investor Password and a Master Password?',
    a: 'On MetaTrader 5, an Investor Password is read-only—it only allows viewing trades and history without any execution or withdrawal rights. Strategy providers submit their Investor password. Copy traders submit their Master password so our automated cloud engine can place and close matching orders on their broker account.',
  },
  {
    q: 'What happens to my copied trades when my subscription expires?',
    a: 'Under our strict Option A Policy, the moment your 30-day subscription expires without renewal, our engine sends an immediate market close command for all open positions copied from that trader and unlinks your account. This ensures you are never left holding an unmanaged trade.',
  },
  {
    q: 'Can I set my own lot size, or must I copy the master trader’s volume?',
    a: 'You have complete control over your lot size. Before you subscribe, you choose your own fixed volume (e.g. 0.02 lots). Regardless of whether the master trader opens 1.00 lot or 5.00 lots on their account, your account strictly executes your configured lot size.',
  },
  {
    q: 'Which MT5 brokers are supported?',
    a: 'AlphaSync works with any broker supporting MetaTrader 5 (including Exness, IC Markets, XM Global, Deriv, FXTM, Pepperstone, etc.). As long as your broker operates on MT5, you can connect.',
  },
  {
    q: 'How do Master Traders receive their 80% payouts?',
    a: 'When you create a strategy provider account, you provide your local bank account number. Flutterwave subaccounts automatically deduct our 20% platform fee and disburse your 80% net earnings directly into your bank account.',
  },
  {
    q: 'Do I need to keep my computer or phone running 24/7?',
    a: 'No. All MT5 connections and trade execution occur on MetaApi cloud-hosted instances. Your trades replicate 24 hours a day, 7 days a week, even when your personal devices are powered off.',
  },
];

export default function FAQSection() {
  const [openIndex, setOpenIndex] = useState<number | null>(0);

  return (
    <section id="faq" className="py-20 md:py-28 border-b border-theme-subtle">
      <div className="max-w-4xl mx-auto px-4 sm:px-6 space-y-10">
        
        {/* Section Header */}
        <div className="text-center space-y-2">
          <span className="text-[11px] font-mono-nums font-bold uppercase text-theme-muted tracking-wider block">
            Common Inquiries
          </span>
          <h2 className="text-2xl sm:text-4xl font-bold tracking-tight text-theme-primary">
            Frequently Asked Questions
          </h2>
          <p className="text-xs sm:text-sm text-theme-secondary">
            Everything you need to know about MT5 automated replication, security, and billing.
          </p>
        </div>

        {/* Accordion List */}
        <div className="space-y-3">
          {FAQS.map((faq, idx) => {
            const isOpen = openIndex === idx;
            return (
              <div
                key={idx}
                className="surface-card rounded-2xl overflow-hidden transition-all"
              >
                <button
                  onClick={() => setOpenIndex(isOpen ? null : idx)}
                  className="w-full p-4 sm:p-5 text-left flex items-center justify-between gap-4 cursor-pointer hover:bg-[var(--bg-elevated)]/40 transition-colors"
                >
                  <span className="text-xs sm:text-sm font-bold text-theme-primary">
                    {faq.q}
                  </span>
                  {isOpen ? (
                    <ChevronUp className="w-4 h-4 text-theme-muted shrink-0" />
                  ) : (
                    <ChevronDown className="w-4 h-4 text-theme-muted shrink-0" />
                  )}
                </button>

                {isOpen && (
                  <div className="px-4 pb-5 sm:px-5 text-xs text-theme-secondary leading-relaxed border-t border-theme-subtle pt-3">
                    {faq.a}
                  </div>
                )}
              </div>
            );
          })}
        </div>

      </div>
    </section>
  );
}
