'use client';

import React from 'react';
import Link from 'next/link';
import { motion } from 'framer-motion';
import { Check } from 'lucide-react';
import RevealOnScroll from './RevealOnScroll';

const leaderPerks = [
  'Connect with investor read-only login',
  'Keep 90% of every subscriber fee you earn',
  'Cash out your earnings directly to your bank',
];

const copierPerks = [
  'Dedicated Sync Agent runs your MT5 24/7',
  'Set your own lot multiplier & equity stop floor',
  'Cancel or switch strategies whenever you like',
];

export default function UserTypesSection() {
  return (
    <section id="user-types" className="scroll-mt-20 bg-[#FAF7F0] py-16 sm:py-24">
      <div className="mx-auto max-w-5xl px-4 sm:px-6 lg:px-8">
        <RevealOnScroll>
          <div className="text-center">
            <h2 className="text-3xl font-black tracking-tight text-[#111614] sm:text-4xl">
              Made for two kinds of traders
            </h2>
            <p className="mx-auto mt-2 max-w-md text-sm text-[#525B56]">
              Earn by sharing verified signals, or automate copying with a Sync Agent.
            </p>
          </div>
        </RevealOnScroll>

        <div className="mt-10 grid grid-cols-1 gap-6 md:grid-cols-2">
          {/* For Leaders */}
          <RevealOnScroll delay={0.06}>
            <motion.article
              whileHover={{ y: -6, scale: 1.01 }}
              transition={{ type: 'spring', stiffness: 300, damping: 24 }}
              className="flex h-full flex-col rounded-3xl bg-[#0D5C3B] p-7 text-white shadow-sm hover:shadow-xl sm:p-9"
            >
              <span className="inline-flex w-fit rounded-full bg-white/15 px-3 py-1 text-[11px] font-bold text-white">
                For leaders
              </span>
              <h3 className="mt-4 text-xl font-extrabold tracking-tight">
                Share your trades
              </h3>
              <div className="mt-4">
                <span className="text-5xl font-black tracking-tight text-[#FACC15] font-mono-nums">
                  10%
                </span>
                <p className="mt-1 text-xs text-emerald-100/80">
                  platform fee per subscriber — you keep 90%
                </p>
              </div>

              <ul className="mt-6 space-y-2.5 text-xs text-emerald-50/95">
                {leaderPerks.map((item) => (
                  <li key={item} className="flex items-start gap-2.5">
                    <Check aria-hidden="true" className="mt-0.5 size-4 shrink-0 text-[#FACC15]" />
                    <span>{item}</span>
                  </li>
                ))}
              </ul>

              <motion.div whileHover={{ y: -1 }} whileTap={{ scale: 0.97 }} className="mt-8 w-fit">
                <Link
                  href="/signup?role=TRADER"
                  className="inline-flex items-center justify-center rounded-full bg-[#FACC15] px-6 py-2.5 text-xs font-extrabold text-[#111614] transition-colors hover:bg-[#FDE047]"
                >
                  Become a leader
                </Link>
              </motion.div>
            </motion.article>
          </RevealOnScroll>

          {/* For Copiers */}
          <RevealOnScroll delay={0.14}>
            <motion.article
              whileHover={{ y: -6, scale: 1.01 }}
              transition={{ type: 'spring', stiffness: 300, damping: 24 }}
              className="flex h-full flex-col rounded-3xl bg-[#FACC15] p-7 text-[#111614] shadow-sm hover:shadow-xl sm:p-9"
            >
              <span className="inline-flex w-fit rounded-full bg-[#111614] px-3 py-1 text-[11px] font-bold text-[#FACC15]">
                For copiers
              </span>
              <h3 className="mt-4 text-xl font-extrabold tracking-tight">
                Follow a leader with an agent
              </h3>
              <div className="mt-4">
                <span className="text-5xl font-black tracking-tight text-[#111614] font-mono-nums">
                  $10
                </span>
                <p className="mt-1 text-xs font-medium text-[#3F3B12]">
                  per Sync Agent, every 30 days
                </p>
              </div>

              <ul className="mt-6 space-y-2.5 text-xs font-medium text-[#1F241F]">
                {copierPerks.map((item) => (
                  <li key={item} className="flex items-start gap-2.5">
                    <Check aria-hidden="true" className="mt-0.5 size-4 shrink-0 text-[#0D5C3B]" />
                    <span>{item}</span>
                  </li>
                ))}
              </ul>

              <motion.div whileHover={{ y: -1 }} whileTap={{ scale: 0.97 }} className="mt-8 w-fit">
                <Link
                  href="/signup?role=COPIER"
                  className="inline-flex items-center justify-center rounded-full bg-[#111614] px-6 py-2.5 text-xs font-extrabold text-white transition-colors hover:bg-[#232B27]"
                >
                  Get an agent
                </Link>
              </motion.div>
            </motion.article>
          </RevealOnScroll>
        </div>
      </div>
    </section>
  );
}
