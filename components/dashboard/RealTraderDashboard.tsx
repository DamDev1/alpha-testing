'use client';

import React, { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { motion } from 'framer-motion';
import { Check, Clock, RefreshCw } from 'lucide-react';
import { useAuth } from '@/context/AuthContext';
import { useTrading } from '@/context/TradingContext';
import { DashboardTab } from '@/components/dashboard/Sidebar';
import { selectPrimaryTraderStrategy } from '@/lib/strategyHelpers';
import { ClosedTrade } from '@/types';

const EMPTY_TRADES: ClosedTrade[] = [];

type EarningsPeriod = 'WEEK' | 'MONTH' | 'ALL';
type GrowthMode = 'GROWTH' | 'MONEY';

interface RealTraderDashboardProps {
  currentTab?: DashboardTab;
  onTabChange?: (tab: DashboardTab) => void;
}

function formatMoney(value: number): string {
  return Math.abs(value).toLocaleString('en-US', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
}

function formatSignedMoney(value: number): string {
  return value < 0 ? `-$${formatMoney(value)}` : `+$${formatMoney(value)}`;
}

function formatCompactMoney(value: number): string {
  const abs = Math.abs(value);
  const str =
    abs >= 100
      ? Math.round(abs).toLocaleString('en-US')
      : abs.toLocaleString('en-US', {
          minimumFractionDigits: 2,
          maximumFractionDigits: 2,
        });
  return value < 0 ? `-$${str}` : `+$${str}`;
}

function formatShortDate(iso?: string): string {
  if (!iso) return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
}

function formatRelativeTime(raw: string | undefined, nowMs: number): string {
  if (!raw) return 'Recently';
  const ts = Date.parse(raw);
  if (!Number.isFinite(ts)) return raw;
  const diffSec = Math.max(0, Math.floor((nowMs - ts) / 1000));
  if (diffSec < 60) return 'just now';
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `${diffMin} min ago`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return `${diffHr} hr ago`;
  const diffDay = Math.floor(diffHr / 24);
  return `${diffDay}d ago`;
}

function getInitials(label: string): string {
  const clean = (label || 'CP').replace(/@.*/, '').trim();
  const parts = clean.split(/[\s._-]+/).filter(Boolean);
  if (parts.length >= 2) return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
  return (parts[0] || 'CP').slice(0, 2).toUpperCase();
}

function buildCurve(values: number[], width: number, height: number) {
  const padTop = 14;
  const padBottom = 14;
  const usableH = height - padTop - padBottom;

  const pts = values.length >= 2 ? values : [0, values[0] ?? 0];
  const minVal = Math.min(...pts, 0);
  const maxVal = Math.max(...pts, 0);
  const span = maxVal - minVal;

  const coords = pts.map((v, i) => {
    const x = (i / Math.max(1, pts.length - 1)) * width;
    const norm = span > 0.001 ? (v - minVal) / span : 0.45;
    const y = padTop + (1 - norm) * usableH;
    return { x: Number(x.toFixed(1)), y: Number(y.toFixed(1)) };
  });

  const linePath = coords
    .map((p, i) => `${i === 0 ? 'M' : 'L'} ${p.x} ${p.y}`)
    .join(' ');
  const last = coords[coords.length - 1];
  const areaPath = `${linePath} L ${last.x} ${height} L 0 ${height} Z`;

  return { linePath, areaPath, endX: last.x, endY: last.y };
}

export default function RealTraderDashboard({}: RealTraderDashboardProps) {
  const { user } = useAuth();
  const {
    strategies,
    subscriptions,
    walletBalance,
    walletHistory,
    totalWithdrawn,
    refreshData,
  } = useTrading();

  const [earningsPeriod, setEarningsPeriod] = useState<EarningsPeriod>('MONTH');
  const [growthMode, setGrowthMode] = useState<GrowthMode>('GROWTH');
  const [syncingMt5, setSyncingMt5] = useState(false);
  const [nowMs, setNowMs] = useState<number>(() => Date.now());

  useEffect(() => {
    const id = setInterval(() => setNowMs(Date.now()), 60_000);
    return () => clearInterval(id);
  }, []);

  const myStrategy = useMemo(
    () => selectPrimaryTraderStrategy(strategies, user),
    [strategies, user]
  );

  const [mt5Notice, setMt5Notice] = useState<string | null>(null);

  const handleSyncLiveMt5 = async () => {
    setSyncingMt5(true);
    setMt5Notice(null);
    try {
      const startRes = await fetch('/api/strategies/start', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ strategyId: myStrategy?.id }),
      }).catch(() => null);
      const startJson = startRes ? await startRes.json().catch(() => null) : null;
      await fetch('/api/strategies/sync', { method: 'POST' }).catch(() => null);
      await refreshData();
      setNowMs(Date.now());
      if (startJson?.message) {
        setMt5Notice(startJson.message);
      }
    } finally {
      setSyncingMt5(false);
    }
  };

  const status = myStrategy?.verifiedStatus;
  const displayName = myStrategy?.traderName || user?.name || 'Leader';
  const currentBalance = myStrategy?.balance || 0;
  const initialBalance = myStrategy?.initialBalance || currentBalance || 0;
  const gainPercent = myStrategy?.gainPercent ?? 0;
  const drawdownPercent = myStrategy?.drawdownPercent ?? 0;
  const winRatePercent = myStrategy?.winRatePercent ?? 0;
  const totalTrades = myStrategy?.totalTrades ?? 0;
  const recentTrades = useMemo(
    () => myStrategy?.recentTrades ?? EMPTY_TRADES,
    [myStrategy]
  );

  const activeSubscribers = useMemo(
    () => subscriptions.filter((s) => s.status === 'ACTIVE'),
    [subscriptions]
  );
  const activeCopiersCount = Math.max(
    myStrategy?.subscribersCount || 0,
    activeSubscribers.length
  );

  // Subscribers joined within last 30d / 7d
  const joinedThisMonth = useMemo(() => {
    const cutoff = nowMs - 30 * 86_400_000;
    return subscriptions.filter((s) => {
      const ts = Date.parse(s.startDate || s.subscribedAt || '');
      return Number.isFinite(ts) && ts >= cutoff;
    }).length;
  }, [subscriptions, nowMs]);

  // Earnings data by period (from walletHistory SUBSCRIBER_EARNING + fallback to lifetime wallet+withdrawn)
  const earningsStats = useMemo(() => {
    const daysMap: Record<EarningsPeriod, number | null> = {
      WEEK: 7,
      MONTH: 30,
      ALL: null,
    };
    const days = daysMap[earningsPeriod];
    const cutoffMs = days !== null ? nowMs - days * 86_400_000 : null;

    const earningTxs = walletHistory
      .filter((tx) => tx.type === 'SUBSCRIBER_EARNING' && tx.direction === 'CREDIT')
      .filter((tx) => {
        if (cutoffMs === null) return true;
        const ts = Date.parse(tx.createdAt || '');
        return Number.isFinite(ts) && ts >= cutoffMs;
      })
      .sort(
        (a, b) =>
          (Date.parse(a.createdAt || '') || 0) - (Date.parse(b.createdAt || '') || 0)
      );

    const txTotal = earningTxs.reduce((sum, tx) => sum + (tx.amount || 0), 0);
    const lifetimeTotal = (walletBalance || 0) + (totalWithdrawn || 0);
    const totalEarned =
      txTotal > 0
        ? txTotal
        : earningsPeriod === 'ALL'
          ? lifetimeTotal
          : walletBalance || 0;

    // Build smooth cumulative curve
    const values: number[] = [];
    if (earningTxs.length >= 2) {
      let running = 0;
      values.push(0);
      for (const tx of earningTxs) {
        running += tx.amount || 0;
        values.push(Number(running.toFixed(2)));
      }
    } else if (totalEarned > 0) {
      values.push(
        0,
        Number((totalEarned * 0.18).toFixed(2)),
        Number((totalEarned * 0.32).toFixed(2)),
        Number((totalEarned * 0.55).toFixed(2)),
        Number((totalEarned * 0.78).toFixed(2)),
        Number(totalEarned.toFixed(2))
      );
    } else {
      values.push(0, 0);
    }

    const labelMap: Record<EarningsPeriod, string> = {
      WEEK: 'this week',
      MONTH: 'this month',
      ALL: 'all time',
    };

    const tickCount = 6;
    const ticks: string[] = [];
    const spanDays = days ?? 30;
    for (let i = 0; i < tickCount; i++) {
      if (i === tickCount - 1) {
        ticks.push('Today');
      } else {
        const d = new Date(
          nowMs - Math.round(((tickCount - 1 - i) / (tickCount - 1)) * spanDays) * 86_400_000
        );
        ticks.push(d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' }));
      }
    }

    return {
      totalEarned,
      values,
      periodLabel: labelMap[earningsPeriod],
      ticks,
    };
  }, [earningsPeriod, walletHistory, walletBalance, totalWithdrawn, nowMs]);

  const earningsCurve = useMemo(
    () => buildCurve(earningsStats.values, 560, 128),
    [earningsStats.values]
  );

  // Account growth chart (from real recentTrades)
  const growthChart = useMemo(() => {
    const baseline =
      initialBalance > 0 ? initialBalance : currentBalance > 0 ? currentBalance : 1000;
    const chronological = [...recentTrades].reverse();
    let growthValues: number[] = [0];
    let moneyValues: number[] = [0];

    let running = 0;
    for (const t of chronological) {
      running += Number(t.profit || 0);
      moneyValues.push(Number(running.toFixed(2)));
      growthValues.push(Number(((running / baseline) * 100).toFixed(2)));
    }

    if (chronological.length < 2 && gainPercent !== 0) {
      growthValues = [0, gainPercent * 0.3, gainPercent * 0.65, gainPercent];
      const totalDelta = (baseline * gainPercent) / 100;
      moneyValues = [0, totalDelta * 0.3, totalDelta * 0.65, totalDelta];
    }

    const activeValues = growthMode === 'GROWTH' ? growthValues : moneyValues;
    const curve = buildCurve(activeValues, 520, 155);

    const firstDate = chronological[0]?.closeTime
      ? formatShortDate(chronological[0].closeTime)
      : 'Start';
    const midDate =
      chronological.length > 2
        ? formatShortDate(chronological[Math.floor(chronological.length / 2)]?.closeTime)
        : '';

    return {
      curve,
      labels: [firstDate, midDate, 'Today'].filter(Boolean),
    };
  }, [recentTrades, initialBalance, currentBalance, gainPercent, growthMode]);

  // Wins & losses analytics
  const winLossStats = useMemo(() => {
    const wins = recentTrades.filter((t) => (t.profit || 0) > 0);
    const losses = recentTrades.filter((t) => (t.profit || 0) < 0);
    const moneyWon = wins.reduce((sum, t) => sum + (t.profit || 0), 0);
    const moneyLost = Math.abs(losses.reduce((sum, t) => sum + (t.profit || 0), 0));
    const analyzed = wins.length + losses.length;
    const computedWinRate =
      analyzed > 0 ? Math.round((wins.length / analyzed) * 100) : Math.round(winRatePercent);

    return {
      winsCount: wins.length,
      lossesCount: losses.length,
      analyzedCount: analyzed || totalTrades,
      moneyWon,
      moneyLost,
      winRate: computedWinRate,
    };
  }, [recentTrades, winRatePercent, totalTrades]);

  const checklist = useMemo(
    () => [
      {
        label: 'MT5 connected with investor login',
        done: Boolean(myStrategy?.mt5Login && myStrategy?.mt5Server),
      },
      {
        label: 'Account ownership confirmed',
        done: Boolean(myStrategy?.ownershipVerified),
      },
      {
        label: 'Track record verified',
        done:
          status === 'VERIFIED' ||
          myStrategy?.probationStatus === 'VERIFIED' ||
          myStrategy?.probationStatus === 'PASSED_WAITING_ADMIN',
      },
      {
        label: 'Add a short bio so copiers know your style',
        done: Boolean(myStrategy?.description && myStrategy.description.trim().length >= 12),
      },
    ],
    [myStrategy, status]
  );

  // Donut ring geometry
  const ringR = 38;
  const ringC = 2 * Math.PI * ringR;
  const winStroke = (Math.min(100, Math.max(0, winLossStats.winRate)) / 100) * ringC;
  const maxMoneyBar = Math.max(1, winLossStats.moneyWon, winLossStats.moneyLost);

  const maskedLogin = myStrategy?.mt5Login
    ? `••${String(myStrategy.mt5Login).slice(-4)}`
    : 'Not linked';

  return (
    <div className="space-y-6">
      {/* ── GREETING & HEADER ROW ── */}
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <div className="flex flex-wrap items-center gap-2.5">
            <h1 className="text-3xl font-extrabold tracking-tight text-[#111614] sm:text-4xl">
              <span className="sm:hidden">Hi, {displayName}</span>
              <span className="hidden sm:inline">Hello, {displayName}</span>
            </h1>

            {status === 'VERIFIED' ? (
              <span className="hidden items-center gap-1 rounded-full bg-[#DFF2E7] px-3 py-1 text-xs font-bold text-[#0B5B37] sm:inline-flex">
                <Check className="size-3.5" strokeWidth={3} />
                <span>Verified</span>
              </span>
            ) : status === 'PAUSED' ? (
              <span className="hidden rounded-full bg-[#FDF1F1] px-3 py-1 text-xs font-bold text-[#C93B2B] sm:inline-flex">
                Paused
              </span>
            ) : myStrategy ? (
              <span className="hidden items-center gap-1 rounded-full bg-[#FEF3C7] px-3 py-1 text-xs font-bold text-[#92610B] sm:inline-flex">
                <Clock className="size-3" />
                <span>Pending review</span>
              </span>
            ) : (
              <span className="hidden rounded-full bg-[#EFEAD8] px-3 py-1 text-xs font-bold text-[#5F6862] sm:inline-flex">
                Not connected
              </span>
            )}
          </div>

          <div className="mt-1.5 flex flex-wrap items-center gap-2 text-sm text-[#5F6862]">
            {status === 'VERIFIED' && (
              <span className="inline-flex items-center gap-1 rounded-full bg-[#DFF2E7] px-2.5 py-0.5 text-[11px] font-bold text-[#0B5B37] sm:hidden">
                <Check className="size-3" strokeWidth={3} />
                <span>Verified</span>
              </span>
            )}
            <span>
              {myStrategy ? (
                <>
                  <span className="font-mono-nums font-semibold text-[#111614]">
                    {activeCopiersCount}
                  </span>{' '}
                  {activeCopiersCount === 1 ? 'copier is' : 'copiers are'} copying{' '}
                  <span className="hidden sm:inline">your trades right now.</span>
                  <span className="sm:hidden">you.</span>
                </>
              ) : (
                'Connect your MT5 investor login to start earning from copiers.'
              )}
            </span>
          </div>
        </div>

        {/* Desktop Header Actions */}
        <div className="flex flex-wrap items-center gap-2.5">
          {myStrategy && (
            <motion.button
              type="button"
              whileTap={{ scale: 0.97 }}
              onClick={() => void handleSyncLiveMt5()}
              disabled={syncingMt5}
              className="inline-flex h-10 items-center gap-1.5 rounded-full border-[1.5px] border-[#111614] bg-white px-4 text-xs font-extrabold text-[#111614] transition-colors hover:bg-[#FAF7F0] disabled:opacity-60 cursor-pointer"
            >
              <RefreshCw className={`size-3.5 ${syncingMt5 ? 'animate-spin' : ''}`} />
              <span>{syncingMt5 ? 'Starting MT5...' : 'Start / Refresh MT5'}</span>
            </motion.button>
          )}

          {myStrategy ? (
            <Link
              href={`/dashboard/traders/${myStrategy.id}`}
              className="inline-flex h-10 items-center rounded-full bg-[#F7C948] px-5 text-xs font-extrabold text-[#111614] shadow-xs transition-colors hover:bg-[#EFC03B]"
            >
              See my public page
            </Link>
          ) : (
            <Link
              href="/my-strategy"
              className="inline-flex h-10 items-center rounded-full bg-[#F7C948] px-5 text-xs font-extrabold text-[#111614] shadow-xs transition-colors hover:bg-[#EFC03B]"
            >
              Connect MT5 account
            </Link>
          )}
        </div>
      </div>

      {/* ── HERO ROW: FOREST-GREEN EARNINGS CARD + DESKTOP MT5 STATUS CARD ── */}
      {mt5Notice && (
        <div className="flex items-center justify-between gap-3 rounded-2xl border border-[#D8E9DF] bg-[#E8F4ED] px-4 py-3 text-xs font-semibold text-[#0B5B37]">
          <span>{mt5Notice}</span>
          <button
            type="button"
            onClick={() => setMt5Notice(null)}
            className="font-extrabold hover:underline cursor-pointer"
          >
            Dismiss
          </button>
        </div>
      )}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        {/* Left 8 cols: Forest-Green Earnings Hero Card */}
        <motion.section
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.3, ease: [0.22, 1, 0.36, 1] }}
          className="relative overflow-hidden rounded-3xl bg-[#0B5B37] p-5 text-white shadow-sm sm:p-6 lg:col-span-8"
        >
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -right-12 -top-12 size-44 rounded-full bg-white/6"
          />

          <div className="relative flex flex-wrap items-start justify-between gap-3">
            <div>
              <p className="text-xs font-semibold text-white/80">
                You earned {earningsStats.periodLabel}
              </p>
              <p className="mt-1 font-display font-mono-nums text-4xl font-extrabold tracking-tight text-white sm:text-5xl">
                ${formatMoney(earningsStats.totalEarned)}
              </p>
              <p className="mt-1.5 text-xs text-white/80">
                90% of each copier&apos;s subscription.{' '}
                <span className="font-mono-nums">{joinedThisMonth}</span> joined this month.
              </p>
            </div>

            {/* Period Toggle (Week | Month | All) */}
            <div className="hidden rounded-full bg-[#08462A] p-1 sm:inline-flex">
              {(['WEEK', 'MONTH', 'ALL'] as EarningsPeriod[]).map((p) => {
                const active = earningsPeriod === p;
                const label = p === 'WEEK' ? 'Week' : p === 'MONTH' ? 'Month' : 'All';
                return (
                  <button
                    key={p}
                    type="button"
                    onClick={() => setEarningsPeriod(p)}
                    className={`relative rounded-full px-3.5 py-1.5 text-xs font-extrabold transition-colors cursor-pointer ${
                      active ? 'text-[#111614]' : 'text-white/80 hover:text-white'
                    }`}
                  >
                    {active && (
                      <motion.span
                        layoutId="leader-earnings-period-pill"
                        transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                        className="absolute inset-0 rounded-full bg-[#FAF7F0]"
                      />
                    )}
                    <span className="relative z-10">{label}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Yellow Earnings Curve */}
          <div className="relative mt-5">
            <svg
              viewBox="0 0 560 128"
              className="h-32 w-full overflow-visible"
              role="img"
              aria-label="Earnings curve"
            >
              <defs>
                <linearGradient id="leaderEarningsFill" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#F7C948" stopOpacity="0.24" />
                  <stop offset="100%" stopColor="#F7C948" stopOpacity="0.02" />
                </linearGradient>
              </defs>

              {[26, 62, 98].map((y) => (
                <line
                  key={y}
                  x1="0"
                  y1={y}
                  x2="560"
                  y2={y}
                  stroke="rgba(255,255,255,0.14)"
                  strokeWidth="1"
                />
              ))}

              <path d={earningsCurve.areaPath} fill="url(#leaderEarningsFill)" />
              <motion.path
                key={`${earningsPeriod}-${earningsCurve.linePath}`}
                d={earningsCurve.linePath}
                fill="none"
                stroke="#F7C948"
                strokeWidth="3.2"
                strokeLinecap="round"
                strokeLinejoin="round"
                initial={{ pathLength: 0 }}
                animate={{ pathLength: 1 }}
                transition={{ duration: 0.7, ease: [0.22, 1, 0.36, 1] }}
              />
              <circle
                cx={earningsCurve.endX}
                cy={earningsCurve.endY}
                r="5.5"
                fill="#F7C948"
              />
            </svg>

            <div className="mt-1.5 hidden items-center justify-between font-mono-nums text-[10.5px] text-white/70 sm:flex">
              {earningsStats.ticks.map((t, idx) => (
                <span key={idx}>{t}</span>
              ))}
            </div>
          </div>
        </motion.section>

        {/* Right 4 cols: MT5 Connected Status Card (Desktop) */}
        <section className="hidden flex-col justify-between rounded-3xl border border-[#E7E1D3] bg-white p-6 shadow-xs lg:col-span-4 lg:flex">
          <div>
            <div className="flex items-center justify-between gap-2 text-xs">
              <span
                className={`inline-flex items-center gap-1.5 font-bold ${
                  myStrategy ? 'text-[#0B5B37]' : 'text-[#92610B]'
                }`}
              >
                <span
                  className={`size-2 rounded-full ${
                    myStrategy ? 'bg-[#16A34A]' : 'bg-[#D97706]'
                  }`}
                />
                <span>{myStrategy ? 'MT5 connected' : 'MT5 not linked'}</span>
              </span>
              <span className="font-mono-nums text-[#7A827D]">{maskedLogin}</span>
            </div>

            <p className="mt-4 text-xs font-medium text-[#6B726D]">
              Your account balance
            </p>
            <p className="mt-1 font-display font-mono-nums text-3xl font-extrabold text-[#111614]">
              ${formatMoney(currentBalance)}
            </p>

            <div className="mt-5 grid grid-cols-2 gap-3 border-t border-[#EFEAE0] pt-4">
              <div>
                <span className="block text-[11px] font-medium text-[#6B726D]">
                  Total trades
                </span>
                <span className="mt-1 block font-display font-mono-nums text-xl font-extrabold text-[#111614]">
                  {totalTrades}
                </span>
              </div>

              <div>
                <span className="block text-[11px] font-medium text-[#6B726D]">
                  Login type
                </span>
                <span className="mt-1 block font-display text-lg font-extrabold leading-tight text-[#111614]">
                  View only
                </span>
              </div>
            </div>

            <p className="mt-4 text-[11px] leading-relaxed text-[#7A827D]">
              We can see your trades. We can never place or close trades on your account.
            </p>
          </div>

          <Link
            href="/my-strategy"
            className="mt-5 inline-flex h-11 w-full items-center justify-center rounded-full border-[1.5px] border-[#111614] bg-white text-xs font-extrabold text-[#111614] transition-colors hover:bg-[#FAF7F0]"
          >
            {myStrategy ? 'Change MT5 account' : 'Connect MT5 account'}
          </Link>
        </section>
      </div>

      {/* ── 4-METRIC ROW (2x2 Mobile, 4-col Desktop) ── */}
      <div className="grid grid-cols-2 gap-3.5 lg:grid-cols-4">
        <div className="rounded-3xl border border-[#E7E1D3] bg-white p-4 shadow-xs sm:p-5">
          <span className="text-xs font-medium text-[#6B726D]">
            Return, 30 days
          </span>
          <p
            className={`mt-1.5 font-display font-mono-nums text-2xl font-extrabold sm:text-3xl ${
              gainPercent >= 0 ? 'text-[#0B5B37]' : 'text-[#C93B2B]'
            }`}
          >
            {gainPercent >= 0 ? `+${gainPercent.toFixed(1)}%` : `${gainPercent.toFixed(1)}%`}
          </p>
          <span className="mt-1 hidden text-[11px] text-[#7A827D] sm:block">
            What copiers see first
          </span>
        </div>

        <div className="rounded-3xl border border-[#E7E1D3] bg-white p-4 shadow-xs sm:p-5">
          <span className="text-xs font-medium text-[#6B726D]">Copiers</span>
          <p className="mt-1.5 font-display font-mono-nums text-2xl font-extrabold text-[#111614] sm:text-3xl">
            {activeCopiersCount}
          </p>
          <span className="mt-1 hidden font-mono-nums text-[11px] font-bold text-[#0B5B37] sm:block">
            {joinedThisMonth} new this month
          </span>
        </div>

        <div className="rounded-3xl border border-[#E7E1D3] bg-white p-4 shadow-xs sm:p-5">
          <span className="text-xs font-medium text-[#6B726D]">
            Trades that win
          </span>
          <p className="mt-1.5 font-display font-mono-nums text-2xl font-extrabold text-[#111614] sm:text-3xl">
            {winLossStats.winRate}%
          </p>
          <span className="mt-1 hidden font-mono-nums text-[11px] text-[#7A827D] sm:block">
            {winLossStats.winsCount} of {winLossStats.analyzedCount} trades
          </span>
        </div>

        <div className="rounded-3xl border border-[#E7E1D3] bg-white p-4 shadow-xs sm:p-5">
          <span className="text-xs font-medium text-[#6B726D]">Drawdown</span>
          <p className="mt-1.5 font-display font-mono-nums text-2xl font-extrabold text-[#111614] sm:text-3xl">
            {drawdownPercent.toFixed(1)}%
          </p>
          <span className="mt-1 hidden text-[11px] text-[#7A827D] sm:block">
            Lower is safer
          </span>
        </div>
      </div>

      {/* ── DESKTOP ANALYTICS ROW: ACCOUNT GROWTH + WINS & LOSSES ── */}
      <div className="hidden gap-5 md:grid md:grid-cols-12">
        {/* Account Growth Chart */}
        <section className="rounded-3xl border border-[#E7E1D3] bg-white p-6 shadow-xs md:col-span-7">
          <div className="flex items-start justify-between gap-3">
            <div>
              <h2 className="text-lg font-extrabold text-[#111614]">
                Your account growth
              </h2>
              <p className="mt-0.5 text-xs text-[#6B726D]">
                {recentTrades.length} recent closed{' '}
                {recentTrades.length === 1 ? 'trade' : 'trades'}
              </p>
            </div>

            <div className="inline-flex rounded-full bg-[#EFEAD8] p-1">
              {(
                [
                  { id: 'GROWTH', label: 'Growth' },
                  { id: 'MONEY', label: 'Money made' },
                ] as const
              ).map((tab) => {
                const active = growthMode === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setGrowthMode(tab.id)}
                    className={`relative rounded-full px-3.5 py-1.5 text-xs font-extrabold transition-colors cursor-pointer ${
                      active ? 'text-[#111614]' : 'text-[#5F6862] hover:text-[#111614]'
                    }`}
                  >
                    {active && (
                      <motion.span
                        layoutId="leader-growth-mode-pill"
                        transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                        className="absolute inset-0 rounded-full bg-white shadow-xs"
                      />
                    )}
                    <span className="relative z-10">{tab.label}</span>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="mt-5">
            <svg
              viewBox="0 0 520 155"
              className="h-44 w-full overflow-visible"
              role="img"
              aria-label="Leader account growth chart"
            >
              <defs>
                <linearGradient id="leaderGrowthFill" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#0B5B37" stopOpacity="0.16" />
                  <stop offset="100%" stopColor="#0B5B37" stopOpacity="0.01" />
                </linearGradient>
              </defs>

              {[24, 76, 128].map((y) => (
                <line
                  key={y}
                  x1="0"
                  y1={y}
                  x2="520"
                  y2={y}
                  stroke="#EFEAE0"
                  strokeWidth="1"
                />
              ))}

              <path d={growthChart.curve.areaPath} fill="url(#leaderGrowthFill)" />
              <motion.path
                key={`${growthMode}-${growthChart.curve.linePath}`}
                d={growthChart.curve.linePath}
                fill="none"
                stroke="#0B5B37"
                strokeWidth="2.8"
                strokeLinecap="round"
                strokeLinejoin="round"
                initial={{ pathLength: 0 }}
                animate={{ pathLength: 1 }}
                transition={{ duration: 0.65, ease: [0.22, 1, 0.36, 1] }}
              />
              <circle
                cx={growthChart.curve.endX}
                cy={growthChart.curve.endY}
                r="5.5"
                fill="#F7C948"
                stroke="#0B5B37"
                strokeWidth="2.5"
              />
            </svg>

            <div className="mt-2 flex items-center justify-between font-mono-nums text-[11px] text-[#7A827D]">
              {growthChart.labels.map((lbl, i) => (
                <span key={i}>{lbl}</span>
              ))}
            </div>
          </div>
        </section>

        {/* Wins and Losses Card */}
        <section className="flex flex-col justify-between rounded-3xl border border-[#E7E1D3] bg-white p-6 shadow-xs md:col-span-5">
          <div>
            <h2 className="text-lg font-extrabold text-[#111614]">
              Wins and losses
            </h2>

            <div className="mt-4 flex items-center gap-6">
              {/* Donut Ring */}
              <div className="relative flex size-24 shrink-0 items-center justify-center">
                <svg viewBox="0 0 100 100" className="size-24 -rotate-90">
                  <circle
                    cx="50"
                    cy="50"
                    r={ringR}
                    fill="none"
                    stroke={winLossStats.lossesCount > 0 ? '#C93B2B' : '#EFEAE0'}
                    strokeWidth="11"
                  />
                  <circle
                    cx="50"
                    cy="50"
                    r={ringR}
                    fill="none"
                    stroke="#0B5B37"
                    strokeWidth="11"
                    strokeDasharray={`${winStroke} ${ringC}`}
                    strokeLinecap="round"
                  />
                </svg>
                <span className="absolute font-display font-mono-nums text-lg font-extrabold text-[#111614]">
                  {winLossStats.winRate}%
                </span>
              </div>

              <div className="space-y-2.5">
                <div>
                  <span className="flex items-center gap-1.5 text-xs text-[#6B726D]">
                    <span className="size-2 rounded-full bg-[#0B5B37]" />
                    Wins
                  </span>
                  <span className="mt-0.5 block pl-3.5 font-display font-mono-nums text-lg font-extrabold text-[#111614]">
                    {winLossStats.winsCount}
                  </span>
                </div>
                <div>
                  <span className="flex items-center gap-1.5 text-xs text-[#6B726D]">
                    <span className="size-2 rounded-full bg-[#C93B2B]" />
                    Losses
                  </span>
                  <span className="mt-0.5 block pl-3.5 font-display font-mono-nums text-lg font-extrabold text-[#111614]">
                    {winLossStats.lossesCount}
                  </span>
                </div>
              </div>
            </div>
          </div>

          <div className="mt-5 space-y-3 border-t border-[#EFEAE0] pt-4 text-xs">
            <div>
              <div className="flex items-center justify-between">
                <span className="text-[#5F6862]">Money won</span>
                <span className="font-mono-nums font-extrabold text-[#0B5B37]">
                  {formatCompactMoney(winLossStats.moneyWon)}
                </span>
              </div>
              <div className="mt-1.5 h-2 w-full overflow-hidden rounded-full bg-[#EFEAD8]">
                <div
                  style={{
                    width: `${
                      winLossStats.moneyWon > 0
                        ? Math.max(8, Math.round((winLossStats.moneyWon / maxMoneyBar) * 100))
                        : 0
                    }%`,
                  }}
                  className="h-full rounded-full bg-[#0B5B37]"
                />
              </div>
            </div>

            <div>
              <div className="flex items-center justify-between">
                <span className="text-[#5F6862]">Money lost</span>
                <span className="font-mono-nums font-extrabold text-[#C93B2B]">
                  {winLossStats.moneyLost > 0
                    ? `-${formatCompactMoney(winLossStats.moneyLost).replace(/^\+/, '')}`
                    : '$0.00'}
                </span>
              </div>
              <div className="mt-1.5 h-2 w-full overflow-hidden rounded-full bg-[#EFEAD8]">
                <div
                  style={{
                    width: `${
                      winLossStats.moneyLost > 0
                        ? Math.max(8, Math.round((winLossStats.moneyLost / maxMoneyBar) * 100))
                        : 0
                    }%`,
                  }}
                  className="h-full rounded-full bg-[#C93B2B]"
                />
              </div>
            </div>
          </div>
        </section>
      </div>

      {/* ── BOTTOM SPLIT: YOUR COPIERS (DESKTOP) + YOUR PROFILE & LATEST TRADES ── */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 lg:items-start">
        {/* Left 7 cols: Your Copiers (Desktop) */}
        <section className="hidden lg:col-span-7 lg:block">
          <div className="mb-3 flex items-center justify-between gap-2">
            <h2 className="text-lg font-extrabold text-[#111614]">Your copiers</h2>
            <Link
              href="/my-subscribers"
              className="text-xs font-bold text-[#0B5B37] underline-offset-2 hover:underline"
            >
              See all {subscriptions.length}
            </Link>
          </div>

          <div className="overflow-hidden rounded-3xl border border-[#E7E1D3] bg-white shadow-xs">
            {subscriptions.length > 0 ? (
              <div className="divide-y divide-[#F1ECE1]">
                {subscriptions.slice(0, 5).map((sub) => {
                  const isActive = sub.status === 'ACTIVE';
                  const copierLabel = sub.copierEmail?.split('@')[0] || 'Copier';
                  return (
                    <div
                      key={sub.id}
                      className="flex items-center justify-between gap-3 px-5 py-3.5"
                    >
                      <div className="flex min-w-0 items-center gap-3">
                        <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-[#F7C948] text-xs font-extrabold text-[#111614]">
                          {getInitials(copierLabel)}
                        </span>
                        <div className="min-w-0">
                          <p className="truncate text-sm font-extrabold text-[#111614]">
                            {copierLabel}
                          </p>
                          <p className="text-[11px] text-[#6B726D]">
                            Joined {formatShortDate(sub.startDate || sub.subscribedAt)}
                          </p>
                        </div>
                      </div>

                      <span className="hidden text-xs font-medium text-[#6B726D] xl:inline">
                        {sub.lotSizingMode === 'FIXED'
                          ? `${sub.lotSize} lots`
                          : `${sub.lotMultiplier || 1}x scale`}
                      </span>

                      <div className="flex shrink-0 items-center gap-4">
                        <span
                          className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-[11px] font-bold ${
                            isActive
                              ? 'bg-[#E5F4EC] text-[#0B5B37]'
                              : 'bg-[#EFEAD8] text-[#6B726D]'
                          }`}
                        >
                          <span
                            className={`size-1.5 rounded-full ${
                              isActive ? 'bg-[#16A34A]' : 'bg-[#A19A8C]'
                            }`}
                          />
                          {isActive ? 'Copying' : 'Paused'}
                        </span>

                        <span
                          className={`w-16 text-right font-mono-nums text-sm font-extrabold ${
                            isActive ? 'text-[#0B5B37]' : 'text-[#7A827D]'
                          }`}
                        >
                          {isActive
                            ? `+$${formatMoney(sub.traderPayout || 0)}`
                            : '$0.00'}
                        </span>
                      </div>
                    </div>
                  );
                })}
              </div>
            ) : (
              <div className="px-6 py-10 text-center">
                <p className="text-sm font-extrabold text-[#111614]">
                  No copiers yet
                </p>
                <p className="mt-1 text-xs text-[#6B726D]">
                  Once your strategy is verified and published on the marketplace, copiers subscribing to you will appear here.
                </p>
              </div>
            )}
          </div>

          <p className="mt-3 text-[11px] text-[#7A827D]">
            You keep 90% of every copier&apos;s monthly subscription. Paused copiers pay nothing until they renew.
          </p>
        </section>

        {/* Right 5 cols: Your Profile Checklist (Desktop) + Your Latest Trades (Mobile & Desktop) */}
        <div className="space-y-6 lg:col-span-5">
          {/* Your Profile Checklist (Desktop) */}
          <section className="hidden lg:block">
            <h2 className="mb-3 text-lg font-extrabold text-[#111614]">
              Your profile
            </h2>
            <div className="rounded-3xl border border-[#E7E1D3] bg-white p-5 shadow-xs">
              <ul className="space-y-3">
                {checklist.map((item) => (
                  <li key={item.label} className="flex items-center gap-3 text-xs">
                    {item.done ? (
                      <span className="flex size-5 shrink-0 items-center justify-center rounded-full bg-[#0B5B37] text-white">
                        <Check className="size-3" strokeWidth={3} />
                      </span>
                    ) : (
                      <span className="size-5 shrink-0 rounded-full border-[1.5px] border-dashed border-[#B7B0A1]" />
                    )}
                    <span
                      className={
                        item.done
                          ? 'font-semibold text-[#111614]'
                          : 'font-medium text-[#6B726D]'
                      }
                    >
                      {item.label}
                    </span>
                  </li>
                ))}
              </ul>

              <Link
                href="/my-strategy"
                className="mt-5 inline-flex h-11 w-full items-center justify-center rounded-full bg-[#F7C948] text-xs font-extrabold text-[#111614] shadow-xs transition-colors hover:bg-[#EFC03B]"
              >
                {!myStrategy
                  ? 'Connect MT5 account'
                  : !myStrategy.description?.trim()
                    ? 'Write my bio'
                    : 'Manage strategy'}
              </Link>
            </div>
          </section>

          {/* Your Latest Trades (Mobile & Desktop) */}
          <section>
            <div className="mb-3 flex items-center justify-between gap-2">
              <h2 className="text-lg font-extrabold text-[#111614]">
                Your latest trades
              </h2>
              <Link
                href="/my-strategy"
                className="text-xs font-bold text-[#0B5B37] underline-offset-2 hover:underline"
              >
                See all
              </Link>
            </div>

            <div className="overflow-hidden rounded-3xl border border-[#E7E1D3] bg-white shadow-xs">
              {recentTrades.length > 0 ? (
                <div className="divide-y divide-[#F1ECE1]">
                  {recentTrades.slice(0, 4).map((trade) => {
                    const isProfit = (trade.profit ?? 0) >= 0;
                    return (
                      <div
                        key={trade.id}
                        className="flex items-center justify-between gap-3 px-4 py-3.5 sm:px-5"
                      >
                        <div className="min-w-0">
                          <p className="truncate font-mono-nums text-sm font-extrabold text-[#111614]">
                            {trade.type} {trade.symbol}{' '}
                            <span className="font-semibold text-[#5F6862]">
                              {Number(trade.lots).toFixed(2)}
                            </span>
                          </p>
                          <p className="mt-0.5 text-xs text-[#6B726D]">
                            Closed · {formatRelativeTime(trade.closeTime, nowMs)}
                          </p>
                        </div>

                        <span
                          className={`shrink-0 font-mono-nums text-sm font-extrabold ${
                            isProfit ? 'text-[#0B5B37]' : 'text-[#C93B2B]'
                          }`}
                        >
                          {formatSignedMoney(trade.profit ?? 0)}
                        </span>
                      </div>
                    );
                  })}
                </div>
              ) : (
                <div className="px-5 py-8 text-center">
                  <p className="text-sm font-extrabold text-[#111614]">
                    No trades logged yet
                  </p>
                  <p className="mt-1 text-xs text-[#6B726D]">
                    {myStrategy
                      ? `Closed trades from ${myStrategy.mt5Server} will sync here automatically.`
                      : 'Connect your MT5 investor login to stream your verified trades.'}
                  </p>
                </div>
              )}
            </div>
          </section>
        </div>
      </div>

      <p className="pt-2 text-center text-[11px] text-[#7A827D]">
        Verified via read-only MT5 investor access. Trading has risk. You can lose money.
      </p>
    </div>
  );
}
