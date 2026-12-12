'use client';

import React from 'react';
import { motion } from 'framer-motion';
import { Check, ShieldCheck } from 'lucide-react';
import LandingBrand from '@/components/landing/LandingBrand';

const easeCurve = [0.22, 1, 0.36, 1] as const;

const previewTrades = [
  { label: 'BUY EURUSD 0.10', pnl: '+$8.20', positive: true },
  { label: 'SELL XAUUSD 0.02', pnl: '-$2.10', positive: false },
  { label: 'GBPUSD 0.05', pnl: '+$12.40', positive: true },
];

export default function AuthMarketingPanel() {
  return (
    <section className="relative hidden w-full flex-col justify-between overflow-hidden bg-[#0B5B37] p-10 text-white lg:flex lg:min-h-screen lg:w-[46%] lg:p-12 xl:w-[45%] xl:p-16">
      {/* Decorative Organic Circles Matching Landing Hero */}
      <motion.div
        aria-hidden="true"
        animate={{ scale: [1, 1.05, 1] }}
        transition={{ duration: 8, repeat: Infinity, ease: 'easeInOut' }}
        className="pointer-events-none absolute -left-20 -top-20 size-72 rounded-full bg-[#136B43]"
      />
      <motion.div
        aria-hidden="true"
        animate={{ scale: [1, 1.06, 1] }}
        transition={{ duration: 9, repeat: Infinity, ease: 'easeInOut', delay: 0.8 }}
        className="pointer-events-none absolute -bottom-24 -right-20 size-72 rounded-full bg-[#F5C533]"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute bottom-32 right-10 size-24 rounded-full bg-[#15734B]/70"
      />

      {/* Brand */}
      <div className="relative z-10">
        <LandingBrand inverted />
      </div>

      {/* Center Editorial Content + Floating Sync Preview */}
      <motion.div
        initial={{ opacity: 0, y: 18 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.6, ease: easeCurve }}
        className="relative z-10 my-auto max-w-md py-8"
      >
        <span className="inline-flex items-center gap-1.5 rounded-full bg-[#F7C948] px-3.5 py-1 text-[11px] font-bold text-[#111614]">
          <motion.span
            animate={{ scale: [1, 1.35, 1], opacity: [1, 0.45, 1] }}
            transition={{ duration: 2, repeat: Infinity, ease: 'easeInOut' }}
            className="size-1.5 rounded-full bg-[#0B5B37]"
          />
          Copy trading on MT5
        </span>

        <h1 className="mt-5 text-3xl font-black leading-[1.1] tracking-tight text-white xl:text-[42px]">
          Follow the best traders.
          <br />
          <span className="relative mt-1 inline-block text-[#F7C948]">
            Automatically.
          </span>
        </h1>

        <p className="mt-4 text-sm leading-relaxed text-emerald-100/80">
          Pick a verified leader on MT5. When they open or close a trade, your
          Sync Agent mirrors it straight onto your own MT5 account.
        </p>

        {/* Live-Style Sync Agent Preview Card */}
        <div className="relative mt-8">
          <motion.div
            initial={{ opacity: 0, y: 18 }}
            animate={{ opacity: 1, y: [0, -5, 0] }}
            transition={{
              opacity: { duration: 0.6, delay: 0.2 },
              y: { duration: 7, repeat: Infinity, ease: 'easeInOut', delay: 0.2 },
            }}
            className="rounded-3xl bg-[#FAF6EE] p-4 text-[#111614] shadow-[0_24px_55px_-16px_rgba(0,0,0,0.4)]"
          >
            <div className="flex items-center justify-between rounded-2xl border border-[#EAE4D7] bg-white px-3.5 py-2.5">
              <div className="flex min-w-0 items-center gap-2.5">
                <span className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-[#DCF0E4] text-[10px] font-extrabold text-[#0B5B37]">
                  HA
                </span>
                <div className="min-w-0">
                  <p className="truncate text-xs font-extrabold text-[#111614]">
                    Habby fx
                  </p>
                  <p className="text-[10px] text-[#7A827D]">
                    Agent 1 &middot; Running
                  </p>
                </div>
              </div>
              <motion.span
                animate={{ scale: [1, 1.35, 1], opacity: [1, 0.45, 1] }}
                transition={{ duration: 2, repeat: Infinity, ease: 'easeInOut' }}
                className="size-2 shrink-0 rounded-full bg-[#22C55E]"
              />
            </div>

            <div className="mt-3 divide-y divide-[#F0ECE2] rounded-2xl border border-[#EAE4D7] bg-white px-3.5 py-1">
              {previewTrades.map((t) => (
                <div
                  key={t.label}
                  className="flex items-center justify-between py-2 text-[11px] font-mono-nums"
                >
                  <span className="font-semibold text-[#1F2723]">{t.label}</span>
                  <span
                    className={`font-bold ${
                      t.positive ? 'text-[#15803D]' : 'text-[#DC2626]'
                    }`}
                  >
                    {t.pnl}
                  </span>
                </div>
              ))}
            </div>
          </motion.div>

          {/* Tilted Floating Gold Confirmation Badge */}
          <motion.div
            initial={{ opacity: 0, x: 16, rotate: 4 }}
            animate={{ opacity: 1, x: 0, y: [0, -5, 0], rotate: [2.5, 1.5, 2.5] }}
            transition={{
              opacity: { duration: 0.5, delay: 0.35 },
              x: { duration: 0.5, delay: 0.35, ease: easeCurve },
              y: { duration: 6, repeat: Infinity, ease: 'easeInOut', delay: 0.4 },
              rotate: { duration: 6, repeat: Infinity, ease: 'easeInOut', delay: 0.4 },
            }}
            className="absolute -bottom-4 -right-3 flex items-center gap-2 rounded-2xl bg-[#F7C948] px-3.5 py-2.5 text-[#111614] shadow-xl"
          >
            <span className="flex size-4.5 shrink-0 items-center justify-center rounded-full bg-[#111614] text-[#F7C948]">
              <Check aria-hidden="true" className="size-3 stroke-[3]" />
            </span>
            <div className="leading-tight">
              <p className="text-[11px] font-extrabold">Your agent copied it</p>
              <p className="text-[9.5px] font-medium text-[#463B10]">
                Opened on your MT5
              </p>
            </div>
          </motion.div>
        </div>
      </motion.div>

      {/* Bottom Trust Note */}
      <div className="relative z-10 flex items-center gap-2.5 text-xs text-emerald-100/80">
        <ShieldCheck aria-hidden="true" className="size-4 shrink-0 text-[#F7C948]" />
        <span>Your capital stays in your MT5 broker account. Stop anytime.</span>
      </div>
    </section>
  );
}
