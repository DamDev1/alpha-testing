import React from 'react';
import Link from 'next/link';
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
            <Link
              href="/signup?role=COPIER"
              className="inline-flex min-h-11 flex-1 min-[420px]:flex-initial items-center justify-center rounded-full bg-[#FACC15] px-6 py-2.5 text-xs sm:text-sm font-extrabold text-[#111614] transition-all duration-200 hover:-translate-y-0.5 hover:bg-[#FDE047] hover:shadow-lg active:translate-y-0 whitespace-nowrap"
            >
              Start copying
            </Link>
            <a
              href="#how-it-works"
              className="inline-flex min-h-11 flex-1 min-[420px]:flex-initial items-center justify-center rounded-full border border-white/30 px-6 py-2.5 text-xs sm:text-sm font-bold text-white transition-all duration-200 hover:-translate-y-0.5 hover:bg-white/10 active:translate-y-0 whitespace-nowrap"
            >
              See how it works
            </a>
          </div>
        </div>
      </RevealOnScroll>
    </section>
  );
}
