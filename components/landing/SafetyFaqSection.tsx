'use client';

import React, { useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Check, Plus } from 'lucide-react';
import RevealOnScroll from './RevealOnScroll';

const safetyPoints = [
  {
    title: 'Emergency equity protection',
    description:
      'Set your own equity stop floor and maximum open trades so copying pauses automatically if your threshold is hit.',
  },
  {
    title: 'Your account, your broker',
    description:
      'Your trading capital always remains in your own MT5 broker account—AlphaSync never takes custody of your trading funds.',
  },
  {
    title: 'Stop any time',
    description:
      'Pause, adjust lot sizing, or disconnect from a strategy whenever you choose straight from your dashboard.',
  },
];

const faqs = [
  {
    question: 'What is copy trading?',
    answer:
      'Copy trading automatically mirrors trades placed by an experienced leader onto your connected MT5 account in real time, scaled to your chosen risk settings.',
  },
  {
    question: 'What is a Sync Agent, and what does it cost?',
    answer:
      'A Sync Agent is your dedicated cloud MT5 runner that executes trades 24/7. Each Sync Agent covers 1 MT5 copier account for $10 per 30 days, paid from your Subscription Wallet.',
  },
  {
    question: 'Do I need my own MT5 account?',
    answer:
      'Yes. Both leaders and copiers use their own MetaTrader 5 broker accounts. Leaders connect with a read-only investor password, while copiers link an MT5 trading account.',
  },
  {
    question: 'How does it protect my account?',
    answer:
      'You control your lot sizing mode (Proportional or Fixed Lot), max open trades, and an Emergency Equity Stop floor. Live strategies exceeding platform drawdown limits are auto-paused.',
  },
  {
    question: 'Can I stop copying?',
    answer:
      'Yes. You can update risk controls or stop copying any strategy from your Subscriptions or Wallet page at any time.',
  },
  {
    question: 'Do you promise profit?',
    answer:
      'No. Trading forex, metals, and indices involves significant risk of loss, and past leader performance never guarantees future results.',
  },
];

export default function SafetyFaqSection() {
  const [openIdx, setOpenIdx] = useState<number | null>(0);

  return (
    <>
      {/* You Stay in Control */}
      <section id="safety" className="scroll-mt-20 bg-[#FAF7F0] py-16 sm:py-24">
        <div className="mx-auto max-w-5xl px-4 sm:px-6 lg:px-8">
          <div className="grid gap-10 md:grid-cols-[0.9fr_1.1fr] md:gap-12">
            <RevealOnScroll>
              <div>
                <h2 className="text-3xl font-black tracking-tight text-[#111614] sm:text-4xl">
                  You stay in
                  <br />
                  control
                </h2>
                <p className="mt-3 max-w-xs text-sm leading-relaxed text-[#525B56]">
                  Every copier keeps full custody of their broker account and risk rules.
                </p>
              </div>
            </RevealOnScroll>

            <div className="space-y-6">
              {safetyPoints.map(({ description, title }, idx) => (
                <RevealOnScroll key={title} delay={idx * 0.08}>
                  <motion.div
                    whileHover={{ x: 4 }}
                    transition={{ type: 'spring', stiffness: 360, damping: 26 }}
                    className="flex items-start gap-3.5"
                  >
                    <span className="mt-0.5 flex size-6 shrink-0 items-center justify-center rounded-full bg-[#0D5C3B] text-white">
                      <Check aria-hidden="true" className="size-3.5" />
                    </span>
                    <div>
                      <h3 className="text-sm font-extrabold text-[#111614]">
                        {title}
                      </h3>
                      <p className="mt-1 text-xs leading-relaxed text-[#525B56] sm:text-sm">
                        {description}
                      </p>
                    </div>
                  </motion.div>
                </RevealOnScroll>
              ))}
            </div>
          </div>

          {/* Trading Risk Notice */}
          <RevealOnScroll delay={0.14}>
            <div className="mt-12 rounded-2xl border border-[#F3C5C5] bg-[#FDF1F1] px-5 py-4 sm:px-7 sm:py-5">
              <h3 className="text-xs font-extrabold text-[#991B1B]">
                Trading has risk
              </h3>
              <p className="mt-1 text-xs leading-relaxed text-[#7F1D1D]">
                Margin trading carries a high level of risk and may not be suitable
                for everyone. Past performance of any leader does not guarantee future
                results, and you should never risk capital you cannot afford to lose.
              </p>
            </div>
          </RevealOnScroll>
        </div>
      </section>

      {/* Questions People Ask */}
      <section id="faq" className="scroll-mt-20 bg-white py-16 sm:py-24">
        <div className="mx-auto max-w-3xl px-4 sm:px-6 lg:px-8">
          <RevealOnScroll>
            <h2 className="text-center text-3xl font-black tracking-tight text-[#111614] sm:text-4xl">
              Questions people ask
            </h2>
          </RevealOnScroll>

          <RevealOnScroll delay={0.08}>
            <div className="mt-10 divide-y divide-[#E6E2D8] border-y border-[#E6E2D8]">
              {faqs.map(({ answer, question }, idx) => {
                const isOpen = openIdx === idx;
                return (
                  <div key={question}>
                    <button
                      type="button"
                      onClick={() => setOpenIdx(isOpen ? null : idx)}
                      aria-expanded={isOpen}
                      className="group flex w-full items-center justify-between gap-4 py-4 text-left cursor-pointer"
                    >
                      <span className="text-sm font-bold text-[#111614] transition-colors duration-200 group-hover:text-[#0D5C3B]">
                        {question}
                      </span>
                      <motion.span
                        animate={{ rotate: isOpen ? 45 : 0 }}
                        transition={{ type: 'spring', stiffness: 360, damping: 24 }}
                        className="flex size-6 shrink-0 items-center justify-center text-[#0D5C3B]"
                      >
                        <Plus aria-hidden="true" className="size-4" />
                      </motion.span>
                    </button>

                    <AnimatePresence initial={false}>
                      {isOpen && (
                        <motion.div
                          key="content"
                          initial={{ height: 0, opacity: 0 }}
                          animate={{ height: 'auto', opacity: 1 }}
                          exit={{ height: 0, opacity: 0 }}
                          transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
                          className="overflow-hidden"
                        >
                          <p className="pb-4 pr-8 text-xs leading-relaxed text-[#525B56] sm:text-sm">
                            {answer}
                          </p>
                        </motion.div>
                      )}
                    </AnimatePresence>
                  </div>
                );
              })}
            </div>
          </RevealOnScroll>
        </div>
      </section>
    </>
  );
}
