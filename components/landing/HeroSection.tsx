'use client';

import React from 'react';
import Link from 'next/link';
import { ArrowRight, Bell, CheckCircle2, Zap } from 'lucide-react';
import { useAuth } from '@/context/AuthContext';

const phoneTrades = [
  { pair: 'EURUSD · Buy', lots: '0.10 lots', pnl: '+$18.40', positive: true },
  { pair: 'XAUUSD · Sell', lots: '0.05 lots', pnl: '-$4.20', positive: false },
  { pair: 'GBPUSD · Buy', lots: '0.10 lots', pnl: '+$16.00', positive: true },
];

export default function HeroSection() {
  const { user, isAuthenticated, isLoading } = useAuth();
  const isLoggedIn = !isLoading && (isAuthenticated || !!user);
  const dashboardHref = user?.role === 'ADMIN' ? '/admin' : '/dashboard';

  return (
    <section className="bg-[#FAF7F0] pb-16 pt-10 sm:pb-20 sm:pt-14">
      <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
        {/* Centered Headline Block */}
        <div className="mx-auto max-w-2xl text-center">
          <span className="animate-fade-in inline-flex items-center gap-1.5 rounded-full bg-[#FDE68A] px-3.5 py-1 text-[11px] font-bold text-[#111614]">
            <span className="size-1.5 rounded-full bg-[#0D5C3B] motion-safe:animate-[live-pulse_2s_ease-in-out_infinite]" />
            Copy trading on MT5
          </span>

          <h1 className="animate-fade-in-up mt-5 text-4xl font-black tracking-tight text-[#111614] sm:text-5xl lg:text-[56px] lg:leading-[1.06]">
            Follow the best traders.
            <br />
            <span className="relative inline-block mt-1">
              <span
                aria-hidden="true"
                className="absolute inset-x-0 bottom-1 h-3.5 origin-left rounded-sm bg-[#FACC15]/85 sm:h-4 motion-safe:animate-[highlightSweep_0.65s_ease-out_0.2s_both]"
              />
              <span className="relative">Automatically.</span>
            </span>
          </h1>

          <p className="animate-fade-in-up mx-auto mt-5 max-w-md text-sm leading-relaxed text-[#525B56] sm:text-base [animation-delay:80ms]">
            Pick a leader on MT5. When they trade, your Sync Agent opens the
            same trade on your MT5 account.
          </p>

          <div className="animate-fade-in-up mt-7 flex flex-wrap items-center justify-center gap-3 [animation-delay:140ms]">
            <Link
              href={isLoggedIn ? dashboardHref : '/signup?role=COPIER'}
              className="group inline-flex min-h-11 w-full min-[400px]:w-auto items-center justify-center gap-2 rounded-full bg-[#0D5C3B] px-6 py-2.5 text-xs sm:text-sm font-bold text-white shadow-sm transition-all duration-200 hover:-translate-y-0.5 hover:bg-[#0A4A2F] hover:shadow-md active:translate-y-0"
            >
              <span>{isLoggedIn ? 'Open Dashboard' : 'Start copying'}</span>
              <ArrowRight aria-hidden="true" className="size-4 transition-transform duration-200 group-hover:translate-x-0.5" />
            </Link>
            <Link
              href={isLoggedIn ? dashboardHref : '/signup?role=TRADER'}
              className="inline-flex min-h-11 w-full min-[400px]:w-auto items-center justify-center rounded-full border border-[#D4CEC0] bg-white px-6 py-2.5 text-xs sm:text-sm font-bold text-[#111614] transition-all duration-200 hover:-translate-y-0.5 hover:border-[#111614]/45 hover:shadow-sm active:translate-y-0"
            >
              Become a leader
            </Link>
          </div>

          <p className="animate-fade-in mt-3 text-[11px] text-[#78807B] [animation-delay:200ms]">
            Sample preview values shown &bull; You can stop copying anytime
          </p>
        </div>

        {/* Wide Forest-Green Showcase Banner with Floating Mobile Preview */}
        <div className="animate-fade-in-up relative mt-10 overflow-hidden rounded-3xl bg-[#0D5C3B] px-4 py-10 shadow-[0_24px_60px_-24px_rgba(13,92,59,0.45)] sm:mt-12 sm:px-10 sm:py-14 [animation-delay:180ms]">
          {/* Decorative Organic Circles */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -left-16 -top-16 size-56 rounded-full bg-[#09472D] transition-transform duration-700"
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -bottom-16 -right-12 size-52 rounded-full bg-[#FACC15]"
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute right-28 bottom-10 hidden size-28 rounded-full bg-[#15734B] md:block"
          />

          <div className="relative z-10 mx-auto flex max-w-4xl flex-col items-center justify-center gap-6 md:flex-row md:items-center md:justify-center">
            {/* Left Floating Card */}
            <div className="hidden w-52 rounded-2xl bg-white p-4 shadow-xl transition-shadow duration-300 hover:shadow-2xl motion-safe:animate-[floatCardLeft_6.5s_ease-in-out_infinite] md:block">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-[#DCFCE7] px-2.5 py-0.5 text-[10px] font-bold text-[#0D5C3B]">
                <span className="size-1.5 rounded-full bg-[#0D5C3B] motion-safe:animate-[live-pulse_2s_ease-in-out_infinite]" />
                Leader signal
              </span>
              <p className="mt-2.5 text-xs font-extrabold text-[#111614]">
                MideFX opened a trade
              </p>
              <p className="mt-0.5 text-[11px] text-[#525B56] font-mono-nums">
                EURUSD · Buy 0.10 lots
              </p>
            </div>

            {/* Center Phone Mockup */}
            <div
              role="group"
              aria-label="AlphaSync mobile trade copy preview"
              className="w-[264px] shrink-0 rounded-[2.2rem] border-[6px] border-[#111614] bg-white p-3.5 shadow-2xl motion-safe:animate-[phone-float_7s_ease-in-out_infinite] motion-reduce:transform-none"
            >
              <div className="mb-3 flex items-center justify-between">
                <span className="text-[11px] font-bold text-[#111614]">
                  AlphaSync
                </span>
                <span className="flex size-6 items-center justify-center rounded-full bg-[#FACC15] text-[#111614]">
                  <Bell className="size-3.5" />
                </span>
              </div>

              <div className="rounded-2xl bg-[#0D5C3B] p-3.5 text-white">
                <p className="text-[10px] font-medium text-emerald-100/80">
                  Sample today&apos;s P&amp;L
                </p>
                <p className="mt-0.5 text-2xl font-black tracking-tight font-mono-nums">
                  +$30.20
                </p>
                <svg
                  viewBox="0 0 180 38"
                  className="mt-2.5 h-8 w-full overflow-visible"
                  fill="none"
                  aria-hidden="true"
                >
                  <path
                    d="M2 30 C 28 28, 42 22, 65 24 C 90 26, 108 14, 132 16 C 150 18, 162 8, 178 4"
                    stroke="#FACC15"
                    strokeWidth="2.5"
                    strokeLinecap="round"
                  />
                </svg>
              </div>

              <div className="mt-3 flex items-center justify-between rounded-xl border border-[#E6E2D8] bg-[#FAF7F0] px-3 py-2">
                <div className="flex items-center gap-2 min-w-0">
                  <span className="flex size-6 shrink-0 items-center justify-center rounded-full bg-[#0D5C3B] text-[9px] font-bold text-white">
                    MF
                  </span>
                  <div className="min-w-0">
                    <p className="truncate text-[11px] font-bold text-[#111614]">
                      MideFX
                    </p>
                    <p className="text-[9px] text-[#525B56]">Following</p>
                  </div>
                </div>
                <span className="inline-flex items-center gap-1 rounded-full bg-[#DCFCE7] px-2 py-0.5 text-[9px] font-bold text-[#0D5C3B]">
                  <span className="size-1.5 rounded-full bg-[#0D5C3B] motion-safe:animate-[live-pulse_2s_ease-in-out_infinite]" />
                  Active
                </span>
              </div>

              <div className="mt-3 space-y-1.5">
                <p className="text-[10px] font-bold uppercase tracking-wider text-[#6B726D]">
                  Copied trades
                </p>
                {phoneTrades.map((t) => (
                  <div
                    key={t.pair}
                    className="flex items-center justify-between border-b border-[#EFECE4] py-1.5 text-[10px] transition-colors duration-200 hover:bg-[#FAF7F0] last:border-0"
                  >
                    <div>
                      <p className="font-bold text-[#111614]">{t.pair}</p>
                      <p className="text-[9px] text-[#6B726D]">{t.lots}</p>
                    </div>
                    <span
                      className={`font-bold font-mono-nums ${
                        t.positive ? 'text-[#0D5C3B]' : 'text-[#DC2626]'
                      }`}
                    >
                      {t.pnl}
                    </span>
                  </div>
                ))}
              </div>
            </div>

            {/* Right Floating Yellow Card */}
            <div className="hidden w-56 rounded-2xl bg-[#FACC15] p-4 shadow-xl transition-shadow duration-300 hover:shadow-2xl motion-safe:animate-[floatCardRight_7s_ease-in-out_0.5s_infinite] md:block">
              <div className="flex items-center gap-1.5 text-[11px] font-extrabold text-[#111614]">
                <Zap className="size-3.5 shrink-0" />
                <span>Synced to your MT5</span>
              </div>
              <p className="mt-1.5 text-xs font-bold text-[#111614]">
                Sync Agent Active
              </p>
              <p className="mt-0.5 flex items-center gap-1 text-[11px] text-[#3F3B12]">
                <CheckCircle2 className="size-3 shrink-0" />
                <span>Auto-scaled to your risk floor</span>
              </p>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
