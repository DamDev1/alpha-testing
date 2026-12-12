'use client';

import React from 'react';
import Link from 'next/link';
import { motion } from 'framer-motion';
import RevealOnScroll from './RevealOnScroll';

export default function FinalCTA() {
  return (
    <section id="get-started" className="scroll-mt-20 bg-[#0D5C3B] py-16 sm:py-20">
      <RevealOnScroll>
        <div className="mx-auto flex max-w-5xl flex-col items-start justify-between gap-6 px-4 sm:px-6 md:flex-row md:items-center lg:px-8">
          <div className="max-w-lg">
            <h2 className="text-3xl font-black tracking-tight text-white sm:text-4xl">
              Ready to{' '}
              <span className="text-[#FACC15]">follow the signal?</span>
            </h2>
            <p className="mt-2 text-xs leading-relaxed text-emerald-100/80 sm:text-sm">
              Create your account in minutes—activate a Sync Agent to start copying
              or publish your MT5 strategy.
            </p>
          </div>

          <div className="flex w-full flex-wrap items-center gap-3 md:w-auto">
            <motion.div whileHover={{ y: -2 }} whileTap={{ scale: 0.97 }} className="flex-1 min-[420px]:flex-initial">
              <Link
                href="/signup?role=COPIER"
                className="inline-flex min-h-11 w-full items-center justify-center rounded-full bg-[#FACC15] px-6 py-2.5 text-xs sm:text-sm font-extrabold text-[#111614] transition-colors hover:bg-[#FDE047] hover:shadow-lg whitespace-nowrap"
              >
                Start copying
              </Link>
            </motion.div>
            <motion.div whileHover={{ y: -2 }} whileTap={{ scale: 0.97 }} className="flex-1 min-[420px]:flex-initial">
              <a
                href="#how-it-works"
                className="inline-flex min-h-11 w-full items-center justify-center rounded-full border border-white/30 px-6 py-2.5 text-xs sm:text-sm font-bold text-white transition-colors hover:bg-white/10 whitespace-nowrap"
              >
                See how it works
              </a>
            </motion.div>
          </div>
        </div>
      </RevealOnScroll>
    </section>
  );
}
