'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { motion } from 'framer-motion';
import { useAuth } from '@/context/AuthContext';
import RevealOnScroll from './RevealOnScroll';

interface LeaderPreview {
  id: string;
  traderName: string;
  strategyTitle: string;
  gainPercent: number;
  drawdownPercent: number;
  totalTrades: number;
  isSample?: boolean;
}

const SAMPLE_LEADERS: LeaderPreview[] = [
  {
    id: 'sample-1',
    traderName: 'MideFX',
    strategyTitle: 'EURUSD · Intraday Swing',
    gainPercent: 48.2,
    drawdownPercent: 7.4,
    totalTrades: 142,
    isSample: true,
  },
  {
    id: 'sample-2',
    traderName: 'Silver_swing',
    strategyTitle: 'XAUUSD · London Session',
    gainPercent: 31.6,
    drawdownPercent: 5.9,
    totalTrades: 89,
    isSample: true,
  },
  {
    id: 'sample-3',
    traderName: 'Apex_Trader',
    strategyTitle: 'GBPUSD · Breakout Momentum',
    gainPercent: 22.9,
    drawdownPercent: 4.1,
    totalTrades: 115,
    isSample: true,
  },
  {
    id: 'sample-4',
    traderName: 'Nora_Macro',
    strategyTitle: 'Multi-Pair · Trend Follower',
    gainPercent: 18.4,
    drawdownPercent: 6.2,
    totalTrades: 64,
    isSample: true,
  },
];

const avatarColors = [
  'bg-[#0D5C3B] text-white',
  'bg-[#FACC15] text-[#111614]',
  'bg-[#E3F1E8] text-[#0D5C3B]',
  'bg-[#F3EAD8] text-[#111614]',
];

export default function LeadersShowcase() {
  const { user, isAuthenticated, isLoading } = useAuth();
  const isLoggedIn = !isLoading && (isAuthenticated || !!user);
  const [leaders, setLeaders] = useState<LeaderPreview[]>(SAMPLE_LEADERS);
  const [usingSample, setUsingSample] = useState(true);

  useEffect(() => {
    let active = true;
    fetch('/api/strategies?limit=4')
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (!active || !Array.isArray(data?.strategies) || data.strategies.length === 0) {
          return;
        }
        const liveRows: LeaderPreview[] = data.strategies.slice(0, 4).map(
          (s: {
            id?: string;
            _id?: string;
            traderName?: string;
            strategyTitle?: string;
            gainPercent?: number;
            drawdownPercent?: number;
            totalTrades?: number;
          }) => ({
            id: String(s.id || s._id || ''),
            traderName: s.traderName || 'Verified Leader',
            strategyTitle: s.strategyTitle || 'MT5 Strategy',
            gainPercent: Number(s.gainPercent || 0),
            drawdownPercent: Number(s.drawdownPercent || 0),
            totalTrades: Number(s.totalTrades || 0),
            isSample: false,
          })
        );
        if (liveRows.length > 0) {
          setLeaders(liveRows);
          setUsingSample(false);
        }
      })
      .catch(() => {
        // Keep clean sample preview data
      });
    return () => {
      active = false;
    };
  }, []);

  return (
    <section id="leaders" className="scroll-mt-20 bg-white py-16 sm:py-24">
      <div className="mx-auto max-w-5xl px-4 sm:px-6 lg:px-8">
        <RevealOnScroll>
          <div>
            <h2 className="text-3xl font-black tracking-tight text-[#111614] sm:text-4xl">
              Leaders you can follow
            </h2>
            <p className="mt-2 max-w-lg text-sm text-[#525B56]">
              Compare verified performance, drawdown, and trade activity before you subscribe.
            </p>
          </div>
        </RevealOnScroll>

        <RevealOnScroll delay={0.08}>
          <div className="mt-8 overflow-hidden rounded-3xl border border-[#E6E2D8] bg-white shadow-xs transition-shadow duration-300 hover:shadow-md">
            <div className="divide-y divide-[#EFECE4]">
              {leaders.map((leader, idx) => {
                const initials = leader.traderName.slice(0, 2).toUpperCase();
                const isPositive = leader.gainPercent >= 0;
                const actionHref =
                  isLoggedIn && !leader.isSample && leader.id
                    ? `/dashboard/traders/${leader.id}`
                    : isLoggedIn
                      ? '/browse-traders'
                      : '/signup?role=COPIER';

                return (
                  <motion.div
                    key={leader.id || idx}
                    initial={{ opacity: 0, y: 12 }}
                    whileInView={{ opacity: 1, y: 0 }}
                    viewport={{ once: true, amount: 0.2 }}
                    transition={{
                      duration: 0.45,
                      delay: idx * 0.06,
                      ease: [0.22, 1, 0.36, 1],
                    }}
                    whileHover={{ backgroundColor: 'rgba(250, 247, 240, 0.85)' }}
                    className="group flex flex-col gap-4 px-5 py-4 sm:flex-row sm:items-center sm:justify-between sm:px-7"
                  >
                    <div className="flex min-w-0 items-center gap-3.5 sm:w-56">
                      <span
                        className={`flex size-10 shrink-0 items-center justify-center rounded-full text-xs font-extrabold transition-transform duration-200 group-hover:scale-105 ${
                          avatarColors[idx % avatarColors.length]
                        }`}
                      >
                        {initials}
                      </span>
                      <div className="min-w-0">
                        <p className="truncate text-sm font-extrabold text-[#111614]">
                          {leader.traderName}
                        </p>
                        <p className="truncate text-[11px] text-[#6B726D]">
                          {leader.strategyTitle}
                        </p>
                      </div>
                    </div>

                    <div className="grid grid-cols-3 gap-4 text-xs font-mono-nums sm:flex sm:items-center sm:gap-10">
                      <div>
                        <span className="block font-sans text-[10px] font-medium text-[#78807B]">
                          Return
                        </span>
                        <span
                          className={`font-bold ${
                            isPositive ? 'text-[#0D5C3B]' : 'text-[#DC2626]'
                          }`}
                        >
                          {isPositive ? '+' : ''}
                          {leader.gainPercent.toFixed(1)}%
                        </span>
                      </div>
                      <div>
                        <span className="block font-sans text-[10px] font-medium text-[#78807B]">
                          Drawdown
                        </span>
                        <span className="font-bold text-[#111614]">
                          {leader.drawdownPercent.toFixed(1)}%
                        </span>
                      </div>
                      <div>
                        <span className="block font-sans text-[10px] font-medium text-[#78807B]">
                          Trades
                        </span>
                        <span className="font-bold text-[#111614]">
                          {leader.totalTrades}
                        </span>
                      </div>
                    </div>

                    <motion.div whileHover={{ y: -1 }} whileTap={{ scale: 0.97 }} className="shrink-0">
                      <Link
                        href={actionHref}
                        className="inline-flex w-full sm:w-auto items-center justify-center rounded-full bg-[#0D5C3B] px-5 py-2 text-xs font-bold text-white transition-colors hover:bg-[#0A4A2F]"
                      >
                        Copy this leader
                      </Link>
                    </motion.div>
                  </motion.div>
                );
              })}
            </div>
          </div>
        </RevealOnScroll>

        <p className="mt-3 text-[11px] text-[#78807B]">
          {usingSample
            ? '*Sample preview metrics shown. Live verified leaders update in real time inside Browse Traders.'
            : '*Live metrics from verified MT5 leader accounts on AlphaSync.'}
        </p>
      </div>
    </section>
  );
}
