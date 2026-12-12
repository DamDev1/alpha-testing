'use client';

import React from 'react';
import { motion } from 'framer-motion';
import { Bot, Check, Lock } from 'lucide-react';
import RevealOnScroll from './RevealOnScroll';

export default function HowItWorks() {
  return (
    <section id="how-it-works" className="scroll-mt-20 bg-white py-16 sm:py-24">
      <div className="mx-auto max-w-5xl px-4 sm:px-6 lg:px-8">
        <RevealOnScroll>
          <div className="max-w-xl">
            <h2 className="text-3xl font-black tracking-tight text-[#111614] sm:text-4xl">
              How it works
            </h2>
            <p className="mt-2 text-sm text-[#525B56] sm:text-base">
              Three straightforward steps from connecting MT5 to copying trades.
            </p>
          </div>
        </RevealOnScroll>

        <div className="mt-12 divide-y divide-[#ECE8DF]">
          {/* Step 1 */}
          <RevealOnScroll className="pb-12">
            <div className="grid items-center gap-8 md:grid-cols-2 md:gap-12">
              <div>
                <span className="text-5xl font-black tracking-tight text-[#0D5C3B]">
                  1
                </span>
                <h3 className="mt-2 text-xl font-extrabold text-[#111614]">
                  Leaders connect
                </h3>
                <p className="mt-2 text-sm leading-relaxed text-[#525B56]">
                  Experienced traders connect their live MT5 account using a
                  read-only investor password so AlphaSync can verify real trades
                  and track performance.
                </p>
              </div>

              <motion.div
                whileHover={{ y: -5, scale: 1.01 }}
                transition={{ type: 'spring', stiffness: 300, damping: 24 }}
                className="rounded-3xl bg-[#E3F1E8] p-6 sm:p-8"
              >
                <div className="mx-auto max-w-xs rounded-2xl border border-[#CFE3D6] bg-white p-4 shadow-sm">
                  <div className="flex items-center justify-between text-[11px]">
                    <span className="font-bold text-[#111614]">Connect MT5</span>
                    <span className="rounded-full bg-[#DCFCE7] px-2 py-0.5 text-[10px] font-bold text-[#0D5C3B]">
                      Read-only
                    </span>
                  </div>
                  <div className="mt-3 space-y-2.5 text-[11px]">
                    <div className="rounded-lg border border-[#E5E7EB] bg-[#FAF7F0] px-3 py-2">
                      <span className="block text-[9px] text-[#6B726D]">
                        MT5 Account Login
                      </span>
                      <span className="font-mono-nums font-bold text-[#111614]">
                        477987858
                      </span>
                    </div>
                    <div className="flex items-center justify-between rounded-lg border border-[#E5E7EB] bg-[#FAF7F0] px-3 py-2">
                      <div>
                        <span className="block text-[9px] text-[#6B726D]">
                          Investor password
                        </span>
                        <span className="font-mono-nums font-bold text-[#111614]">
                          ••••••••••
                        </span>
                      </div>
                      <Lock className="size-3.5 text-[#0D5C3B]" />
                    </div>
                    <div className="rounded-lg bg-[#0D5C3B] py-2 text-center font-bold text-white">
                      Verify &amp; Publish
                    </div>
                  </div>
                </div>
              </motion.div>
            </div>
          </RevealOnScroll>

          {/* Step 2 */}
          <RevealOnScroll className="py-12" delay={0.08}>
            <div className="grid items-center gap-8 md:grid-cols-2 md:gap-12">
              <motion.div
                whileHover={{ y: -5, scale: 1.01 }}
                transition={{ type: 'spring', stiffness: 300, damping: 24 }}
                className="order-2 rounded-3xl bg-[#FBF2CE] p-6 sm:p-8 md:order-1"
              >
                <div className="mx-auto max-w-xs space-y-2.5">
                  <motion.div
                    whileHover={{ x: 4 }}
                    transition={{ type: 'spring', stiffness: 360, damping: 24 }}
                    className="flex items-center justify-between rounded-xl bg-white px-3.5 py-2.5 shadow-sm"
                  >
                    <div className="flex items-center gap-2.5">
                      <span className="flex size-7 items-center justify-center rounded-lg bg-[#FACC15] text-[#111614]">
                        <Bot className="size-4" />
                      </span>
                      <div>
                        <p className="text-[11px] font-bold text-[#111614]">
                          Sync Agent #1
                        </p>
                        <p className="text-[10px] text-[#525B56]">
                          $10 / 30 days
                        </p>
                      </div>
                    </div>
                    <span className="rounded-full bg-[#DCFCE7] px-2 py-0.5 text-[10px] font-bold text-[#0D5C3B]">
                      Active
                    </span>
                  </motion.div>

                  <motion.div
                    whileHover={{ x: 4 }}
                    transition={{ type: 'spring', stiffness: 360, damping: 24 }}
                    className="flex items-center justify-between rounded-xl bg-white px-3.5 py-2.5 shadow-sm"
                  >
                    <div>
                      <p className="text-[11px] font-bold text-[#111614]">
                        Select Strategy
                      </p>
                      <p className="text-[10px] text-[#525B56]">
                        MideFX · Verified Leader
                      </p>
                    </div>
                    <span className="flex size-5 items-center justify-center rounded-full bg-[#0D5C3B] text-white">
                      <Check className="size-3" />
                    </span>
                  </motion.div>

                  <div className="rounded-xl bg-[#111614] py-2.5 text-center text-[11px] font-bold text-[#FACC15]">
                    Connect Copier MT5 Account
                  </div>
                </div>
              </motion.div>

              <div className="order-1 md:order-2">
                <span className="text-5xl font-black tracking-tight text-[#D99B00]">
                  2
                </span>
                <h3 className="mt-2 text-xl font-extrabold text-[#111614]">
                  Copiers get an agent
                </h3>
                <p className="mt-2 text-sm leading-relaxed text-[#525B56]">
                  Activate a dedicated monthly Sync Agent ($10/mo), link your MT5
                  trading account, choose a verified leader, and set your lot size
                  and equity floor.
                </p>
              </div>
            </div>
          </RevealOnScroll>

          {/* Step 3 */}
          <RevealOnScroll className="pt-12" delay={0.12}>
            <div className="grid items-center gap-8 md:grid-cols-2 md:gap-12">
              <div>
                <span className="text-5xl font-black tracking-tight text-[#0D5C3B]">
                  3
                </span>
                <h3 className="mt-2 text-xl font-extrabold text-[#111614]">
                  Your agent does the trading
                </h3>
                <p className="mt-2 text-sm leading-relaxed text-[#525B56]">
                  Whenever the leader opens, modifies, or closes a trade, your Sync
                  Agent mirrors the execution onto your own MT5 terminal 24/7.
                </p>
              </div>

              <motion.div
                whileHover={{ y: -5, scale: 1.01 }}
                transition={{ type: 'spring', stiffness: 300, damping: 24 }}
                className="rounded-3xl bg-[#F3EAD8] p-6 sm:p-8"
              >
                <div className="mx-auto max-w-xs space-y-3">
                  <motion.div
                    whileHover={{ x: -3 }}
                    transition={{ type: 'spring', stiffness: 360, damping: 24 }}
                    className="rounded-xl bg-white px-3.5 py-2.5 shadow-sm"
                  >
                    <span className="text-[9px] font-bold uppercase tracking-wider text-[#6B726D]">
                      Leader opens
                    </span>
                    <p className="text-xs font-bold text-[#111614]">
                      Buy EURUSD @ 1.0842
                    </p>
                  </motion.div>
                  <motion.div
                    whileHover={{ x: 5 }}
                    transition={{ type: 'spring', stiffness: 360, damping: 24 }}
                    className="ml-6 rounded-xl bg-[#FACC15] px-3.5 py-2.5 shadow-sm"
                  >
                    <span className="text-[9px] font-bold uppercase tracking-wider text-[#524609]">
                      Agent executes
                    </span>
                    <p className="text-xs font-bold text-[#111614]">
                      Copied to your MT5 automatically
                    </p>
                  </motion.div>
                  <motion.div
                    whileHover={{ x: -3 }}
                    transition={{ type: 'spring', stiffness: 360, damping: 24 }}
                    className="rounded-xl bg-white px-3.5 py-2.5 shadow-sm"
                  >
                    <span className="text-[9px] font-bold uppercase tracking-wider text-[#6B726D]">
                      Leader closes
                    </span>
                    <p className="text-xs font-bold text-[#111614]">
                      Close EURUSD (+18 pips)
                    </p>
                  </motion.div>
                </div>
              </motion.div>
            </div>
          </RevealOnScroll>
        </div>
      </div>
    </section>
  );
}
