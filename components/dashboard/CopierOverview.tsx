'use client';

import React, { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { motion } from 'framer-motion';
import { RefreshCw } from 'lucide-react';
import { useAuth } from '@/context/AuthContext';
import { useTrading } from '@/context/TradingContext';
import { useCopierAccounts, useTradeHistory } from '@/lib/queries';
import { TraderStrategy } from '@/types';

interface CopierOverviewProps {
  onNavigate?: (tab: string) => void;
  onOpenBuyAgent?: () => void;
  onSubscribeStrategy?: (strategy: TraderStrategy) => void;
}

type ProfitPeriod = 'today' | 'week' | 'month';

const easeCurve = [0.22, 1, 0.36, 1] as const;

const avatarStyles = [
  'bg-[#0B5B37] text-white',
  'bg-[#F7C948] text-[#111614]',
  'bg-[#DCF0E4] text-[#0B5B37]',
  'bg-[#F3EAD8] text-[#111614]',
];

function formatRelativeTime(isoDate: string | undefined, nowMs: number): string {
  if (!isoDate) return 'Just now';
  const ts = new Date(isoDate).getTime();
  if (!Number.isFinite(ts)) return 'Just now';
  const diffSec = Math.max(0, Math.floor((nowMs - ts) / 1000));
  if (diffSec < 60) return 'Just now';
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `${diffMin} min ago`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return `${diffHr} hr ago`;
  const diffDay = Math.floor(diffHr / 24);
  return `${diffDay}d ago`;
}

function formatShortDate(isoDate?: string): string {
  if (!isoDate) return '30 days';
  const d = new Date(isoDate);
  if (Number.isNaN(d.getTime())) return '30 days';
  return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
}

function formatSignedUsd(value: number): string {
  const abs = Math.abs(value).toLocaleString('en-US', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
  return value < 0 ? `-$${abs}` : `+$${abs}`;
}

function buildProfitCurvePath(values: number[]): {
  linePath: string;
  areaPath: string;
  endX: number;
  endY: number;
} {
  const width = 460;
  const height = 112;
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

export default function CopierOverview({
  onOpenBuyAgent,
  onSubscribeStrategy,
}: CopierOverviewProps) {
  const { user } = useAuth();
  const { strategies, subscriptions, openPositions, refreshPositions } = useTrading();
  const { data: accountsData } = useCopierAccounts();
  const { data: tradeHistory = [] } = useTradeHistory({ enabled: Boolean(user) });

  const [period, setPeriod] = useState<ProfitPeriod>('today');
  const [refreshing, setRefreshing] = useState(false);
  const [nowMs, setNowMs] = useState<number>(() => Date.now());

  useEffect(() => {
    const id = setInterval(() => setNowMs(Date.now()), 60_000);
    return () => clearInterval(id);
  }, []);

  const accounts = useMemo(() => accountsData?.accounts || [], [accountsData?.accounts]);
  const agents = useMemo(() => accountsData?.agents || [], [accountsData?.agents]);
  const activeAgentsCount = useMemo(
    () => (typeof accountsData?.maxAllowed === 'number' ? accountsData.maxAllowed : 0),
    [accountsData?.maxAllowed]
  );
  const agentPrice = accountsData?.agentPrice ?? 10;

  const activeSubs = useMemo(
    () => subscriptions.filter((s) => s.status === 'ACTIVE'),
    [subscriptions]
  );
  const activeSubStrategyIds = useMemo(
    () => new Set(activeSubs.map((s) => String(s.strategyId))),
    [activeSubs]
  );

  const verifiedStrategies = useMemo(
    () =>
      strategies
        .filter((s) => s.verifiedStatus === 'VERIFIED')
        .sort((a, b) => (b.gainPercent || 0) - (a.gainPercent || 0)),
    [strategies]
  );

  const totalAccountEquity = useMemo(
    () =>
      accounts.reduce(
        (sum, acc) => sum + (acc.equity ?? acc.balance ?? 0),
        0
      ),
    [accounts]
  );

  const totalFloatingPnL = useMemo(
    () => openPositions.reduce((sum, p) => sum + (p.floatingProfit || 0), 0),
    [openPositions]
  );

  // Compute period profit and cumulative curve from real closed trades + live floating P&L
  const periodStats = useMemo(() => {
    const cutoffMs =
      period === 'today'
        ? nowMs - 24 * 60 * 60 * 1000
        : period === 'week'
          ? nowMs - 7 * 24 * 60 * 60 * 1000
          : nowMs - 30 * 24 * 60 * 60 * 1000;

    const inPeriod = tradeHistory
      .filter((t) => {
        const ts = new Date(t.closeTime || t.openTime).getTime();
        return Number.isFinite(ts) && ts >= cutoffMs;
      })
      .sort(
        (a, b) =>
          new Date(a.closeTime || a.openTime).getTime() -
          new Date(b.closeTime || b.openTime).getTime()
      );

    const closedSum = inPeriod.reduce((sum, t) => sum + Number(t.profit || 0), 0);
    const totalPnl = Number((closedSum + totalFloatingPnL).toFixed(2));
    const baseEquity = Math.max(totalAccountEquity - totalPnl, 0);
    const pct =
      baseEquity > 0
        ? Number(((totalPnl / baseEquity) * 100).toFixed(1))
        : totalAccountEquity > 0
          ? Number(((totalPnl / totalAccountEquity) * 100).toFixed(1))
          : 0;

    // Build 10-point cumulative series across period
    const series: number[] = [0];
    let running = 0;
    if (inPeriod.length > 0) {
      inPeriod.forEach((t) => {
        running = Number((running + Number(t.profit || 0)).toFixed(2));
        series.push(running);
      });
      if (Math.abs(totalFloatingPnL) > 0.001) {
        series.push(totalPnl);
      }
    } else if (Math.abs(totalPnl) > 0.001) {
      series.push(Number((totalPnl * 0.25).toFixed(2)));
      series.push(Number((totalPnl * 0.6).toFixed(2)));
      series.push(totalPnl);
    } else {
      series.push(0, 0, 0, 0, 0);
    }

    const xLabels =
      period === 'today'
        ? ['6 am', '9 am', '12 pm', '3 pm', '6 pm', 'Now']
        : period === 'week'
          ? ['6d ago', '5d', '4d', '3d', '2d', 'Now']
          : ['30d ago', '24d', '18d', '12d', '6d', 'Now'];

    const heading =
      period === 'today'
        ? 'Profit today'
        : period === 'week'
          ? 'Profit this week'
          : 'Profit this month';

    return {
      totalPnl,
      pct,
      curve: buildProfitCurvePath(series),
      xLabels,
      heading,
    };
  }, [period, tradeHistory, totalFloatingPnL, totalAccountEquity, nowMs]);

  // Pair each SyncAgent with connected CopierAccount / Subscription for the "Your agents" grid
  const agentCards = useMemo(() => {
    return agents.map((agent, idx) => {
      const account = accounts[idx] || null;
      const sub =
        (account?.connectedTrader?.subscriptionId
          ? activeSubs.find((s) => s.id === account.connectedTrader?.subscriptionId)
          : null) ||
        (account
          ? activeSubs.find((s) => String(s.mt5Login) === String(account.login))
          : activeSubs[idx]) ||
        null;

      const traderLabel =
        sub?.strategyTitle ||
        sub?.traderName ||
        account?.connectedStrategyTitle ||
        account?.connectedTraderName ||
        null;

      const matchingOpenPnl = openPositions
        .filter((p) => {
          if (sub && p.subscriptionId && p.subscriptionId === sub.id) return true;
          if (account && p.copierLogin && String(p.copierLogin) === String(account.login)) return true;
          return false;
        })
        .reduce((sum, p) => sum + (p.floatingProfit || 0), 0);

      const displayPnl =
        typeof account?.totalCopiedProfit === 'number' && account.totalCopiedProfit !== 0
          ? account.totalCopiedProfit + matchingOpenPnl
          : matchingOpenPnl;

      const isActive = agent.status === 'ACTIVE';
      const isRunning = isActive && Boolean(sub || account);

      return {
        agent,
        index: idx + 1,
        account,
        sub,
        traderLabel,
        displayPnl,
        isActive,
        isRunning,
      };
    });
  }, [agents, accounts, activeSubs, openPositions]);

  // Merge open positions + latest closed trades for the "Live trades" card
  const recentLiveTrades = useMemo(() => {
    const openRows = openPositions.slice(0, 4).map((p) => ({
      id: `open-${p.id}`,
      title: `${p.type} ${p.symbol} ${Number(p.lots || 0).toFixed(2)}`,
      subtitle: `Open · ${p.strategyTitle || p.traderName || 'Sync Agent'} · ${formatRelativeTime(p.openTime, nowMs)}`,
      pnl: Number(p.floatingProfit || 0),
      isOpen: true,
    }));

    const remaining = Math.max(0, 4 - openRows.length);
    const closedRows = tradeHistory.slice(0, remaining).map((t) => ({
      id: `closed-${t.id}`,
      title: `${t.type} ${t.symbol} ${Number(t.lots || 0).toFixed(2)}`,
      subtitle: `Closed · ${t.strategyTitle || t.traderName || 'Sync Agent'} · ${formatRelativeTime(t.closeTime || t.openTime, nowMs)}`,
      pnl: Number(t.profit || 0),
      isOpen: false,
    }));

    return [...openRows, ...closedRows];
  }, [openPositions, tradeHistory, nowMs]);

  const primaryAccount = accounts[0] || null;
  const maskedLogin = primaryAccount?.login
    ? `••${String(primaryAccount.login).slice(-4)}`
    : 'Not linked';
  const firstName = user?.name?.trim().split(' ')[0] || 'Trader';
  const autoCopyActive = activeAgentsCount > 0 && activeSubs.length > 0;

  // On desktop, pad "Your agents" grid to at least 3 balanced slots with dashed "Get an agent" cards
  const emptyDesktopSlots = Math.max(1, 3 - agentCards.length);

  const handleRefreshTrades = async () => {
    setRefreshing(true);
    try {
      await refreshPositions();
      setNowMs(Date.now());
    } finally {
      setTimeout(() => setRefreshing(false), 450);
    }
  };

  return (
    <div className="space-y-7 pb-24 md:space-y-8 md:pb-12">
      {/* ── 1. GREETING HEADER ── */}
      <motion.div
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.4, ease: easeCurve }}
        className="flex flex-wrap items-end justify-between gap-3"
      >
        <div>
          <h1 className="text-2xl font-black tracking-tight text-[#111614] sm:text-3xl">
            <span className="md:hidden">Hi, {firstName}</span>
            <span className="hidden md:inline">Welcome back, {firstName}</span>
          </h1>
          <p className="mt-1 text-xs font-medium text-[#5E6761] sm:text-sm">
            {activeSubs.length > 0
              ? `${activeAgentsCount} ${activeAgentsCount === 1 ? 'agent is' : 'agents are'} copying ${activeSubs.length} ${activeSubs.length === 1 ? 'leader' : 'leaders'} right now.`
              : activeAgentsCount > 0
                ? `${activeAgentsCount} ${activeAgentsCount === 1 ? 'Sync Agent' : 'Sync Agents'} active. Pick a leader to start copying.`
                : 'Activate a Sync Agent ($10/mo) to connect MT5 and copy verified leaders.'}
          </p>
        </div>

        <div className="inline-flex items-center gap-2 text-xs font-bold text-[#0B5B37]">
          <motion.span
            animate={autoCopyActive ? { scale: [1, 1.35, 1], opacity: [1, 0.45, 1] } : undefined}
            transition={{ duration: 2, repeat: Infinity, ease: 'easeInOut' }}
            className={`size-2.5 rounded-full ${
              autoCopyActive ? 'bg-[#22C55E]' : 'bg-[#F59E0B]'
            }`}
          />
          <span>
            {autoCopyActive ? (
              <>
                <span className="md:hidden">Auto-copy on</span>
                <span className="hidden md:inline">Auto-copy is on</span>
              </>
            ) : (
              'Setup needed'
            )}
          </span>
        </div>
      </motion.div>

      {/* ── 2. HERO PROFIT CHART + MT5 ACCOUNT CARD ── */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-[1.65fr_1fr]">
        {/* Deep Forest Green Profit Card */}
        <motion.section
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.45, delay: 0.05, ease: easeCurve }}
          className="relative overflow-hidden rounded-[26px] bg-[#0B5B37] p-5 text-white shadow-[0_20px_50px_-24px_rgba(11,91,55,0.45)] sm:p-7"
        >
          {/* Subtle decorative corner glow circle */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -right-12 -top-12 size-44 rounded-full bg-[#136B43]"
          />

          <div className="relative z-10 flex flex-wrap items-start justify-between gap-3">
            <div>
              <p className="text-xs font-medium text-emerald-100/80">
                {periodStats.heading}
              </p>
              <p className="mt-1 text-3xl font-black tracking-tight font-mono-nums sm:text-[42px] sm:leading-none">
                {formatSignedUsd(periodStats.totalPnl)}
              </p>
              <p className="mt-2 text-xs font-medium text-emerald-100/75">
                {totalAccountEquity > 0
                  ? `That is ${periodStats.pct >= 0 ? '+' : ''}${periodStats.pct}% on your account`
                  : 'Connect an MT5 account to track live profit'}
              </p>
            </div>

            {/* Today / Week / Month Pill Switcher */}
            <div
              role="tablist"
              aria-label="Profit timeframe"
              className="inline-flex items-center rounded-full bg-[#084429] p-1"
            >
              {(
                [
                  { id: 'today', label: 'Today' },
                  { id: 'week', label: 'Week' },
                  { id: 'month', label: 'Month' },
                ] as const
              ).map((item) => {
                const selected = period === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    role="tab"
                    aria-selected={selected}
                    onClick={() => setPeriod(item.id)}
                    className={`relative rounded-full px-3 py-1 text-[11px] font-bold transition-colors cursor-pointer ${
                      selected ? 'text-[#111614]' : 'text-emerald-100/80 hover:text-white'
                    }`}
                  >
                    {selected && (
                      <motion.span
                        layoutId="copier-profit-period-pill"
                        transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                        className="absolute inset-0 rounded-full bg-white shadow-xs"
                      />
                    )}
                    <span className="relative z-10">{item.label}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Golden Profit SVG Chart */}
          <div className="relative z-10 mt-6">
            <svg
              viewBox="0 0 460 112"
              className="h-28 w-full overflow-visible sm:h-32"
              preserveAspectRatio="none"
              role="img"
              aria-label={`${periodStats.heading} performance curve`}
            >
              <defs>
                <linearGradient id="copierProfitFill" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#F7C948" stopOpacity="0.24" />
                  <stop offset="100%" stopColor="#F7C948" stopOpacity="0.01" />
                </linearGradient>
              </defs>

              {[22, 52, 82, 110].map((y) => (
                <line
                  key={y}
                  x1="0"
                  y1={y}
                  x2="460"
                  y2={y}
                  stroke="rgba(255,255,255,0.12)"
                  strokeWidth="1"
                />
              ))}

              <motion.path
                key={`area-${period}`}
                d={periodStats.curve.areaPath}
                fill="url(#copierProfitFill)"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                transition={{ duration: 0.5 }}
              />
              <motion.path
                key={`line-${period}`}
                d={periodStats.curve.linePath}
                fill="none"
                stroke="#F7C948"
                strokeWidth="3"
                strokeLinecap="round"
                strokeLinejoin="round"
                initial={{ pathLength: 0 }}
                animate={{ pathLength: 1 }}
                transition={{ duration: 0.9, ease: easeCurve }}
              />
              <motion.circle
                key={`dot-${period}`}
                cx={periodStats.curve.endX}
                cy={periodStats.curve.endY}
                r="5"
                fill="#F7C948"
                initial={{ scale: 0 }}
                animate={{ scale: 1 }}
                transition={{ delay: 0.7, type: 'spring', stiffness: 360, damping: 20 }}
              />
            </svg>

            <div className="mt-2 flex items-center justify-between text-[10.5px] font-medium text-emerald-100/70">
              {periodStats.xLabels.map((lbl) => (
                <span key={lbl}>{lbl}</span>
              ))}
            </div>
          </div>
        </motion.section>

        {/* Right White MT5 Account Card (Desktop prominent, Mobile compact card below profit) */}
        <motion.section
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.45, delay: 0.1, ease: easeCurve }}
          className="flex flex-col justify-between rounded-[26px] border border-[#EAE4D7] bg-white p-5 shadow-xs sm:p-6"
        >
          <div>
            <div className="flex items-center justify-between gap-2 text-xs">
              <span className="inline-flex items-center gap-1.5 font-bold text-[#0B5B37]">
                <span
                  className={`size-2 rounded-full ${
                    accounts.length > 0 ? 'bg-[#22C55E]' : 'bg-[#F59E0B]'
                  }`}
                />
                {accounts.length > 0 ? 'MT5 connected' : 'No MT5 connected'}
              </span>
              <span className="font-mono-nums text-[11px] font-semibold text-[#7A827D]">
                {maskedLogin}
              </span>
            </div>

            <div className="mt-4 border-b border-[#F0ECE2] pb-4">
              <p className="text-xs font-medium text-[#6B726D]">Account balance</p>
              <p className="mt-1 text-3xl font-black tracking-tight text-[#111614] font-mono-nums">
                $
                {totalAccountEquity.toLocaleString('en-US', {
                  minimumFractionDigits: 2,
                  maximumFractionDigits: 2,
                })}
              </p>
            </div>

            <div className="mt-4 grid grid-cols-2 gap-4">
              <div>
                <p className="text-[11px] font-medium text-[#6B726D]">Open trades</p>
                <p className="mt-1 text-xl font-black text-[#111614] font-mono-nums">
                  {openPositions.length}
                </p>
              </div>
              <div>
                <p className="text-[11px] font-medium text-[#6B726D]">Agents active</p>
                <p className="mt-1 text-xl font-black text-[#111614] font-mono-nums">
                  {activeAgentsCount}
                  <span className="ml-1 text-sm font-semibold text-[#8A928C]">
                    {agents.length > activeAgentsCount ? `of ${agents.length}` : 'running'}
                  </span>
                </p>
              </div>
            </div>
          </div>

          <motion.div whileHover={{ y: -1 }} whileTap={{ scale: 0.98 }} className="mt-5">
            <Link
              href="/my-mt5-accounts"
              className="flex min-h-10 w-full items-center justify-center rounded-full border border-[#111614]/80 bg-white px-4 py-2 text-xs font-extrabold text-[#111614] transition-colors hover:bg-[#FAF7F0]"
            >
              {accounts.length > 0 ? 'Change MT5 account' : 'Connect MT5 account'}
            </Link>
          </motion.div>
        </motion.section>
      </div>

      {/* ── 3. YOUR AGENTS SECTION ── */}
      <motion.section
        initial={{ opacity: 0, y: 16 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.45, delay: 0.14, ease: easeCurve }}
        className="space-y-3.5"
      >
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h2 className="text-lg font-black tracking-tight text-[#111614] sm:text-xl">
            Your agents
          </h2>
          <span className="text-xs font-medium text-[#6B726D]">
            {activeAgentsCount} active &middot; ${agentPrice} per agent, every month
          </span>
        </div>

        {/* Desktop 3-Column Agent Grid */}
        <div className="hidden gap-4 md:grid md:grid-cols-3">
          {agentCards.map(({ agent, index, traderLabel, displayPnl, isActive, isRunning }) => {
            const initials = (traderLabel || agent.label).slice(0, 2).toUpperCase();
            return (
              <motion.div
                key={agent.id}
                whileHover={{ y: -3 }}
                transition={{ type: 'spring', stiffness: 320, damping: 24 }}
                className={`flex flex-col justify-between rounded-2xl bg-white p-4 shadow-xs ${
                  isActive
                    ? 'border-[1.5px] border-[#0B5B37]'
                    : 'border border-[#E6E2D8] opacity-85'
                }`}
              >
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="text-sm font-extrabold text-[#111614]">
                      Agent {index}
                    </h3>
                    <span
                      className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-[10.5px] font-bold ${
                        isRunning
                          ? 'bg-[#DCF0E4] text-[#0B5B37]'
                          : isActive
                            ? 'bg-[#FBE9A6] text-[#5E521C]'
                            : 'bg-[#FDF1F1] text-[#991B1B]'
                      }`}
                    >
                      <span
                        className={`size-1.5 rounded-full ${
                          isRunning
                            ? 'bg-[#22C55E]'
                            : isActive
                              ? 'bg-[#D99B00]'
                              : 'bg-[#DC2626]'
                        }`}
                      />
                      {isRunning ? 'Running' : isActive ? 'Ready' : 'Expired'}
                    </span>
                  </div>

                  <div className="mt-3 flex items-center justify-between gap-2 rounded-xl bg-[#FAF7F0] px-3 py-2.5">
                    <div className="flex min-w-0 items-center gap-2.5">
                      <span className="flex size-8 shrink-0 items-center justify-center rounded-full bg-[#0B5B37] text-[10px] font-extrabold text-white">
                        {initials}
                      </span>
                      <div className="min-w-0">
                        <p className="text-[10px] text-[#6B726D]">
                          {traderLabel ? 'Copying' : 'Status'}
                        </p>
                        <p className="truncate text-xs font-extrabold text-[#111614]">
                          {traderLabel || 'No leader linked'}
                        </p>
                      </div>
                    </div>
                    <span
                      className={`shrink-0 text-xs font-extrabold font-mono-nums ${
                        displayPnl >= 0 ? 'text-[#0B5B37]' : 'text-[#DC2626]'
                      }`}
                    >
                      {formatSignedUsd(displayPnl)}
                    </span>
                  </div>
                </div>

                <div className="mt-4 flex items-center justify-between gap-2 pt-1">
                  <span className="text-[11px] font-medium text-[#6B726D]">
                    {isActive
                      ? `Next $${agent.priceUsd} · ${formatShortDate(agent.expiryDate)}`
                      : `Expired ${formatShortDate(agent.expiryDate)}`}
                  </span>
                  <Link
                    href="/my-mt5-accounts"
                    className="rounded-full border border-[#111614]/80 px-3.5 py-1 text-[11px] font-bold text-[#111614] transition-colors hover:bg-[#FAF7F0]"
                  >
                    {isActive ? 'Manage' : 'Renew'}
                  </Link>
                </div>
              </motion.div>
            );
          })}

          {Array.from({ length: emptyDesktopSlots }).map((_, idx) => {
            const nextNum = agentCards.length + idx + 1;
            return (
              <motion.div
                key={`empty-slot-${nextNum}`}
                whileHover={{ y: -3 }}
                transition={{ type: 'spring', stiffness: 320, damping: 24 }}
                className="flex min-h-[168px] flex-col items-center justify-center rounded-2xl border border-dashed border-[#D3CCB9] bg-[#FAF7F0]/70 p-5 text-center"
              >
                <p className="text-sm font-extrabold text-[#111614]">
                  Agent {nextNum}
                </p>
                <p className="mt-0.5 text-xs text-[#6B726D]">
                  Empty &middot; ${agentPrice} a month
                </p>
                <motion.button
                  type="button"
                  whileHover={{ y: -1 }}
                  whileTap={{ scale: 0.97 }}
                  onClick={() => onOpenBuyAgent?.()}
                  className="mt-3.5 rounded-full bg-[#F7C948] px-5 py-2 text-xs font-extrabold text-[#111614] shadow-xs transition-colors hover:bg-[#F5BE28] cursor-pointer"
                >
                  Get an agent
                </motion.button>
              </motion.div>
            );
          })}
        </div>

        {/* Mobile Stacked Agent Cards + Compact Add Bar */}
        <div className="space-y-3 md:hidden">
          {agentCards.map(({ agent, index, traderLabel, displayPnl, isActive, isRunning }) => {
            const initials = (traderLabel || agent.label).slice(0, 2).toUpperCase();
            return (
              <Link
                key={`mobile-agent-${agent.id}`}
                href="/my-mt5-accounts"
                className={`block rounded-2xl bg-white p-4 shadow-xs ${
                  isActive
                    ? 'border-[1.5px] border-[#0B5B37]'
                    : 'border border-[#E6E2D8]'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-sm font-extrabold text-[#111614]">
                    Agent {index}
                  </span>
                  <span
                    className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-[10.5px] font-bold ${
                      isRunning
                        ? 'bg-[#DCF0E4] text-[#0B5B37]'
                        : isActive
                          ? 'bg-[#FBE9A6] text-[#5E521C]'
                          : 'bg-[#FDF1F1] text-[#991B1B]'
                    }`}
                  >
                    <span
                      className={`size-1.5 rounded-full ${
                        isRunning
                          ? 'bg-[#22C55E]'
                          : isActive
                            ? 'bg-[#D99B00]'
                            : 'bg-[#DC2626]'
                      }`}
                    />
                    {isRunning ? 'Running' : isActive ? 'Ready' : 'Expired'}
                  </span>
                </div>

                <div className="mt-3 flex items-center justify-between gap-2 rounded-xl bg-[#FAF7F0] px-3 py-2.5">
                  <div className="flex min-w-0 items-center gap-2.5">
                    <span className="flex size-8 shrink-0 items-center justify-center rounded-full bg-[#0B5B37] text-[10px] font-extrabold text-white">
                      {initials}
                    </span>
                    <div className="min-w-0">
                      <p className="text-[10px] text-[#6B726D]">
                        {traderLabel ? 'Copying' : 'Tap to connect'}
                      </p>
                      <p className="truncate text-xs font-extrabold text-[#111614]">
                        {traderLabel || 'Ready for MT5'}
                      </p>
                    </div>
                  </div>
                  <span
                    className={`shrink-0 text-xs font-extrabold font-mono-nums ${
                      displayPnl >= 0 ? 'text-[#0B5B37]' : 'text-[#DC2626]'
                    }`}
                  >
                    {formatSignedUsd(displayPnl)}
                  </span>
                </div>
              </Link>
            );
          })}

          <div className="flex items-center justify-between gap-3 rounded-2xl border border-dashed border-[#D3CCB9] bg-[#FAF7F0]/70 px-4 py-3.5">
            <div>
              <p className="text-xs font-extrabold text-[#111614]">Add an agent</p>
              <p className="text-[11px] text-[#6B726D]">${agentPrice} a month</p>
            </div>
            <motion.button
              type="button"
              whileTap={{ scale: 0.96 }}
              onClick={() => onOpenBuyAgent?.()}
              className="rounded-full bg-[#F7C948] px-5 py-2 text-xs font-extrabold text-[#111614] shadow-xs cursor-pointer"
            >
              Get
            </motion.button>
          </div>
        </div>
      </motion.section>

      {/* ── 4. LEADERS TO COPY + LIVE TRADES ── */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-[1.25fr_1fr]">
        {/* Left: Leaders to Copy */}
        <motion.section
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.45, delay: 0.18, ease: easeCurve }}
          className="space-y-3"
        >
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-lg font-black tracking-tight text-[#111614] sm:text-xl">
              Leaders to copy
            </h2>
            <Link
              href="/browse-traders"
              className="text-xs font-bold text-[#0B5B37] underline-offset-4 hover:underline"
            >
              <span className="md:hidden">See all</span>
              <span className="hidden md:inline">Open marketplace</span>
            </Link>
          </div>

          {verifiedStrategies.length === 0 ? (
            <div className="rounded-2xl border border-[#EAE4D7] bg-white p-6 text-center text-xs text-[#6B726D]">
              Verified leaders will appear here once approved on the Marketplace.
            </div>
          ) : (
            <div className="space-y-2.5">
              {verifiedStrategies.slice(0, 4).map((strategy, idx) => {
                const initials = strategy.traderName.slice(0, 2).toUpperCase();
                const isCopying = activeSubStrategyIds.has(String(strategy.id));
                const gain = strategy.gainPercent || 0;
                const dd = strategy.drawdownPercent || 0;

                return (
                  <motion.div
                    key={strategy.id}
                    whileHover={{ y: -2 }}
                    transition={{ type: 'spring', stiffness: 360, damping: 26 }}
                    className="flex items-center justify-between gap-3 rounded-2xl border border-[#EAE4D7] bg-white px-4 py-3.5 shadow-[0_1px_2px_rgba(0,0,0,0.02)]"
                  >
                    <Link
                      href={`/dashboard/traders/${strategy.id}`}
                      className="flex min-w-0 flex-1 items-center gap-3"
                    >
                      <span
                        className={`flex size-10 shrink-0 items-center justify-center rounded-full text-xs font-extrabold ${
                          avatarStyles[idx % avatarStyles.length]
                        }`}
                      >
                        {initials}
                      </span>
                      <div className="min-w-0">
                        <p className="truncate text-sm font-extrabold text-[#111614]">
                          {strategy.strategyTitle || strategy.traderName}
                        </p>
                        <p className="truncate text-[11px] text-[#6B726D]">
                          <span className="md:hidden font-semibold text-[#0B5B37]">
                            {gain >= 0 ? '+' : ''}
                            {gain.toFixed(1)}% return
                          </span>
                          <span className="hidden md:inline">
                            {strategy.subscribersCount || 0}{' '}
                            {(strategy.subscribersCount || 0) === 1 ? 'copier' : 'copiers'} &middot; $
                            {strategy.monthlyPrice}/mo
                          </span>
                        </p>
                      </div>
                    </Link>

                    <div className="hidden items-center gap-6 text-xs font-mono-nums md:flex">
                      <div>
                        <span className="block font-sans text-[10px] text-[#7A827D]">
                          Live return
                        </span>
                        <span
                          className={`font-extrabold ${
                            gain >= 0 ? 'text-[#0B5B37]' : 'text-[#DC2626]'
                          }`}
                        >
                          {gain >= 0 ? '+' : ''}
                          {gain.toFixed(1)}%
                        </span>
                      </div>
                      <div>
                        <span className="block font-sans text-[10px] text-[#7A827D]">
                          Biggest drop
                        </span>
                        <span className="font-extrabold text-[#111614]">
                          {dd.toFixed(1)}%
                        </span>
                      </div>
                    </div>

                    {isCopying ? (
                      <Link
                        href={`/dashboard/traders/${strategy.id}`}
                        className="shrink-0 rounded-full bg-[#DCF0E4] px-4 py-2 text-xs font-extrabold text-[#0B5B37] transition-colors hover:bg-[#CBE6D6]"
                      >
                        Copying
                      </Link>
                    ) : (
                      <motion.button
                        type="button"
                        whileTap={{ scale: 0.96 }}
                        onClick={() => onSubscribeStrategy?.(strategy)}
                        className="shrink-0 rounded-full bg-[#0B5B37] px-5 py-2 text-xs font-extrabold text-white transition-colors hover:bg-[#09472B] cursor-pointer"
                      >
                        Copy
                      </motion.button>
                    )}
                  </motion.div>
                );
              })}
            </div>
          )}
        </motion.section>

        {/* Right: Live Trades */}
        <motion.section
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.45, delay: 0.22, ease: easeCurve }}
          className="space-y-3"
        >
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-lg font-black tracking-tight text-[#111614] sm:text-xl">
              Live trades
            </h2>
            <button
              type="button"
              onClick={handleRefreshTrades}
              disabled={refreshing}
              className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-[#6B726D] transition-colors hover:text-[#0B5B37] cursor-pointer"
            >
              <RefreshCw className={`size-3 ${refreshing ? 'animate-spin text-[#0B5B37]' : ''}`} />
              <span>{refreshing ? 'Refreshing...' : 'Updated just now'}</span>
            </button>
          </div>

          <div className="overflow-hidden rounded-2xl border border-[#EAE4D7] bg-white shadow-[0_1px_2px_rgba(0,0,0,0.02)]">
            {recentLiveTrades.length === 0 ? (
              <div className="p-6 text-center text-xs text-[#6B726D]">
                No trades copied yet. Once your active Sync Agent mirrors a leader,
                live positions appear here automatically.
              </div>
            ) : (
              <div className="divide-y divide-[#F0ECE2]">
                {recentLiveTrades.map((trade) => (
                  <div
                    key={trade.id}
                    className="flex items-center justify-between gap-3 px-4 py-3.5 transition-colors hover:bg-[#FAF7F0]/70"
                  >
                    <div className="min-w-0">
                      <p className="truncate text-xs font-extrabold text-[#111614] font-mono-nums">
                        {trade.title}
                      </p>
                      <p className="mt-0.5 truncate text-[11px] text-[#6B726D]">
                        {trade.subtitle}
                      </p>
                    </div>
                    <span
                      className={`shrink-0 text-xs font-extrabold font-mono-nums ${
                        trade.pnl >= 0 ? 'text-[#0B5B37]' : 'text-[#DC2626]'
                      }`}
                    >
                      {formatSignedUsd(trade.pnl)}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div>
            <Link
              href="/live-trades"
              className="text-xs font-bold text-[#0B5B37] underline-offset-4 hover:underline"
            >
              See all trades
            </Link>
          </div>
        </motion.section>
      </div>

      {/* ── 5. RISK DISCLAIMER ── */}
      <p className="pt-2 text-[11px] text-[#7A827D]">
        Trading carries risk and you can lose money. Past leader results do not guarantee future performance.
      </p>
    </div>
  );
}
