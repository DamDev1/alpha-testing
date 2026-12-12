'use client';

import React from 'react';
import Link from 'next/link';
import { motion } from 'framer-motion';
import { ArrowRight, Check } from 'lucide-react';
import { useAuth } from '@/context/AuthContext';

const phoneTrades = [
  { label: 'BUY EURUSD 0.10', pnl: '+$8.20', positive: true },
  { label: 'SELL XAUUSD 0.02', pnl: '-$2.10', positive: false },
  { label: 'GBPUSD 0.05', pnl: '+$12.40', positive: true },
];

const easeCurve = [0.22, 1, 0.36, 1] as const;

export default function HeroSection() {
  const { user, isAuthenticated, isLoading } = useAuth();
  const isLoggedIn = !isLoading && (isAuthenticated || !!user);
  const dashboardHref = user?.role === 'ADMIN' ? '/admin' : '/dashboard';

  return (
    <section className="bg-[#FAF7F0] pb-16 pt-10 sm:pb-20 sm:pt-14">
      <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
        {/* Centered Headline Block */}
        <motion.div
          initial="hidden"
          animate="visible"
          variants={{
            hidden: {},
            visible: {
              transition: { staggerChildren: 0.08 },
            },
          }}
          className="mx-auto max-w-2xl text-center"
        >
          <motion.span
            variants={{
              hidden: { opacity: 0, y: 12 },
              visible: { opacity: 1, y: 0, transition: { duration: 0.45, ease: easeCurve } },
            }}
            className="inline-flex items-center gap-1.5 rounded-full bg-[#FDE68A] px-3.5 py-1 text-[11px] font-bold text-[#111614]"
          >
            <motion.span
              animate={{ scale: [1, 1.35, 1], opacity: [1, 0.45, 1] }}
              transition={{ duration: 2, repeat: Infinity, ease: 'easeInOut' }}
              className="size-1.5 rounded-full bg-[#0D5C3B]"
            />
            Copy trading on MT5
          </motion.span>

          <motion.h1
            variants={{
              hidden: { opacity: 0, y: 18 },
              visible: { opacity: 1, y: 0, transition: { duration: 0.55, ease: easeCurve } },
            }}
            className="mt-5 text-4xl font-black tracking-tight text-[#111614] sm:text-5xl lg:text-[56px] lg:leading-[1.06]"
          >
            Follow the best traders.
            <br />
            <span className="relative mt-1 inline-block">
              <motion.span
                aria-hidden="true"
                initial={{ scaleX: 0 }}
                animate={{ scaleX: 1 }}
                transition={{ duration: 0.65, delay: 0.3, ease: easeCurve }}
                className="absolute inset-x-0 bottom-1 h-3.5 origin-left rounded-sm bg-[#FACC15]/85 sm:h-4"
              />
              <span className="relative">Automatically.</span>
            </span>
          </motion.h1>

          <motion.p
            variants={{
              hidden: { opacity: 0, y: 14 },
              visible: { opacity: 1, y: 0, transition: { duration: 0.5, ease: easeCurve } },
            }}
            className="mx-auto mt-5 max-w-md text-sm leading-relaxed text-[#525B56] sm:text-base"
          >
            Pick a leader on MT5. When they trade, your Sync Agent opens the
            same trade on your MT5 account.
          </motion.p>

          <motion.div
            variants={{
              hidden: { opacity: 0, y: 14 },
              visible: { opacity: 1, y: 0, transition: { duration: 0.5, ease: easeCurve } },
            }}
            className="mt-7 flex flex-wrap items-center justify-center gap-3"
          >
            <motion.div whileHover={{ y: -2 }} whileTap={{ scale: 0.97 }} className="w-full min-[400px]:w-auto">
              <Link
                href={isLoggedIn ? dashboardHref : '/signup?role=COPIER'}
                className="group inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-full bg-[#0D5C3B] px-6 py-2.5 text-xs sm:text-sm font-bold text-white shadow-sm transition-colors hover:bg-[#0A4A2F] hover:shadow-md"
              >
                <span>{isLoggedIn ? 'Open Dashboard' : 'Start copying'}</span>
                <ArrowRight aria-hidden="true" className="size-4 transition-transform duration-200 group-hover:translate-x-0.5" />
              </Link>
            </motion.div>

            <motion.div whileHover={{ y: -2 }} whileTap={{ scale: 0.97 }} className="w-full min-[400px]:w-auto">
              <Link
                href={isLoggedIn ? dashboardHref : '/signup?role=TRADER'}
                className="inline-flex min-h-11 w-full items-center justify-center rounded-full border border-[#D4CEC0] bg-white px-6 py-2.5 text-xs sm:text-sm font-bold text-[#111614] transition-colors hover:border-[#111614]/45 hover:shadow-sm"
              >
                Become a leader
              </Link>
            </motion.div>
          </motion.div>

          <motion.p
            variants={{
              hidden: { opacity: 0 },
              visible: { opacity: 1, transition: { duration: 0.5 } },
            }}
            className="mt-3 text-[11px] text-[#78807B]"
          >
            Sample preview values shown &bull; You can stop copying anytime
          </motion.p>
        </motion.div>

        {/* Wide Forest-Green Showcase Banner with Bottom-Anchored Phone Preview */}
        <motion.div
          initial={{ opacity: 0, y: 28, scale: 0.98 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          transition={{ duration: 0.7, delay: 0.2, ease: easeCurve }}
          className="relative mt-10 overflow-hidden rounded-[28px] bg-[#0B5B37] px-4 pt-9 pb-0 shadow-[0_24px_60px_-24px_rgba(11,91,55,0.45)] sm:mt-12 sm:px-10 sm:pt-11"
        >
          {/* Decorative Circles Matching Reference */}
          <motion.div
            aria-hidden="true"
            animate={{ scale: [1, 1.04, 1] }}
            transition={{ duration: 8, repeat: Infinity, ease: 'easeInOut' }}
            className="pointer-events-none absolute -left-14 -top-14 size-56 rounded-full bg-[#136B43]"
          />
          <motion.div
            aria-hidden="true"
            animate={{ scale: [1, 1.05, 1] }}
            transition={{ duration: 9, repeat: Infinity, ease: 'easeInOut', delay: 0.8 }}
            className="pointer-events-none absolute bottom-10 -right-12 size-44 rounded-full bg-[#F5C533] sm:size-52"
          />

          <div className="relative z-10 mx-auto flex max-w-4xl flex-col items-center justify-center gap-6 md:flex-row md:items-center md:justify-center md:gap-8 lg:gap-10">
            {/* Left Floating White Leader Card */}
            <motion.div
              initial={{ opacity: 0, x: -24, rotate: -4 }}
              animate={{
                opacity: 1,
                x: 0,
                y: [0, -6, 0],
                rotate: [-3, -2, -3],
              }}
              transition={{
                opacity: { duration: 0.6, delay: 0.35 },
                x: { duration: 0.6, delay: 0.35, ease: easeCurve },
                y: { duration: 6.5, repeat: Infinity, ease: 'easeInOut' },
                rotate: { duration: 6.5, repeat: Infinity, ease: 'easeInOut' },
              }}
              whileHover={{
                scale: 1.04,
                rotate: 0,
                transition: { type: 'spring', stiffness: 320, damping: 20 },
              }}
              className="hidden w-[212px] shrink-0 rounded-2xl bg-white p-4 text-left shadow-[0_18px_40px_-14px_rgba(0,0,0,0.32)] md:block md:mb-6"
            >
              <span className="inline-flex items-center rounded-full bg-[#DCF0E4] px-2.5 py-0.5 text-[10px] font-bold text-[#0B5B37]">
                Leader
              </span>
              <p className="mt-2.5 text-sm font-extrabold tracking-tight text-[#111614]">
                @lagos_swing
              </p>
              <p className="mt-1 text-xs font-semibold text-[#1F2723] font-mono-nums">
                BUY EURUSD 0.10
              </p>
              <p className="mt-1.5 text-[10px] text-[#7A827D]">
                Placed just now
              </p>
            </motion.div>

            {/* Center Bottom-Flush Phone Frame */}
            <motion.div
              role="group"
              aria-label="AlphaSync mobile trade copy preview"
              initial={{ opacity: 0, y: 28 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.7, delay: 0.25, ease: easeCurve }}
              className="w-[272px] shrink-0 rounded-t-[2.4rem] rounded-b-none border-x-[7px] border-t-[7px] border-b-0 border-[#181B1A] bg-[#FAF6EE] px-4 pt-5 pb-3 shadow-2xl sm:w-[284px]"
            >
              {/* Greeting Row */}
              <div className="mb-3.5 flex items-center justify-between">
                <span className="text-[15px] font-extrabold tracking-tight text-[#111614]">
                  Hi, Morgan
                </span>
                <span className="flex size-7 items-center justify-center rounded-full bg-[#F7C948] text-xs font-extrabold text-[#111614]">
                  M
                </span>
              </div>

              {/* Inner Profit Card */}
              <div className="rounded-2xl bg-[#0B5B37] px-4 py-3.5 text-white">
                <p className="text-[10px] font-medium text-emerald-100/80">
                  Profit today
                </p>
                <p className="mt-0.5 text-2xl font-black tracking-tight font-mono-nums">
                  +$36.20
                </p>
                <svg
                  viewBox="0 0 180 36"
                  className="mt-3 h-7 w-full overflow-visible"
                  fill="none"
                  aria-hidden="true"
                >
                  <motion.path
                    d="M2 29 L 26 25 L 44 28 L 70 19 L 94 22 L 122 13 L 146 16 L 178 4"
                    stroke="#F7C948"
                    strokeWidth="2.5"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    initial={{ pathLength: 0 }}
                    animate={{ pathLength: 1 }}
                    transition={{ duration: 1.2, delay: 0.45, ease: easeCurve }}
                  />
                </svg>
              </div>

              {/* Your Agent Card */}
              <div className="mt-3.5">
                <p className="mb-1.5 text-[10px] font-semibold text-[#5E6761]">
                  Your agent
                </p>
                <div className="flex items-center justify-between rounded-xl border border-[#EAE4D7] bg-white px-3 py-2.5 shadow-[0_1px_2px_rgba(0,0,0,0.03)]">
                  <div className="flex min-w-0 items-center gap-2.5">
                    <span className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-[#DCF0E4] text-[10px] font-extrabold text-[#0B5B37]">
                      HA
                    </span>
                    <div className="min-w-0">
                      <p className="truncate text-xs font-extrabold text-[#111614]">
                        Habby fx
                      </p>
                      <p className="text-[9.5px] text-[#7A827D]">
                        Agent 1 &middot; Running
                      </p>
                    </div>
                  </div>
                  <motion.span
                    animate={{ scale: [1, 1.3, 1], opacity: [1, 0.45, 1] }}
                    transition={{ duration: 2, repeat: Infinity, ease: 'easeInOut' }}
                    className="size-2 shrink-0 rounded-full bg-[#22C55E]"
                  />
                </div>
              </div>

              {/* Latest Trades Card */}
              <div className="mt-3.5">
                <p className="mb-1.5 text-[10px] font-semibold text-[#5E6761]">
                  Latest trades
                </p>
                <div className="divide-y divide-[#F0ECE2] rounded-xl border border-[#EAE4D7] bg-white px-3 py-1 shadow-[0_1px_2px_rgba(0,0,0,0.03)]">
                  {phoneTrades.map((t) => (
                    <div
                      key={t.label}
                      className="flex items-center justify-between py-2 text-[10.5px] font-mono-nums"
                    >
                      <span className="font-semibold text-[#1F2723]">
                        {t.label}
                      </span>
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
              </div>
            </motion.div>

            {/* Right Floating Yellow Card */}
            <motion.div
              initial={{ opacity: 0, x: 24, rotate: 4 }}
              animate={{
                opacity: 1,
                x: 0,
                y: [0, -7, 0],
                rotate: [2.5, 1.5, 2.5],
              }}
              transition={{
                opacity: { duration: 0.6, delay: 0.45 },
                x: { duration: 0.6, delay: 0.45, ease: easeCurve },
                y: { duration: 7, repeat: Infinity, ease: 'easeInOut', delay: 0.5 },
                rotate: { duration: 7, repeat: Infinity, ease: 'easeInOut', delay: 0.5 },
              }}
              whileHover={{
                scale: 1.04,
                rotate: 0,
                transition: { type: 'spring', stiffness: 320, damping: 20 },
              }}
              className="hidden w-[216px] shrink-0 rounded-2xl bg-[#F7C948] p-4 text-left shadow-[0_18px_40px_-14px_rgba(0,0,0,0.3)] md:block md:mb-6"
            >
              <div className="flex items-center gap-2">
                <span className="flex size-4.5 shrink-0 items-center justify-center rounded-full bg-[#111614] text-[#F7C948]">
                  <Check aria-hidden="true" className="size-3 stroke-[3]" />
                </span>
                <span className="text-xs font-extrabold text-[#111614]">
                  Your agent copied it
                </span>
              </div>
              <p className="mt-2 text-xs font-bold text-[#111614] font-mono-nums">
                BUY EURUSD 0.10
              </p>
              <p className="mt-0.5 text-[10.5px] font-medium text-[#463B10]">
                Opened on your MT5
              </p>
            </motion.div>
          </div>
        </motion.div>
      </div>
    </section>
  );
}
