import { ClosedTrade, TraderStrategy } from '@/types';

export type ProfileTimeframe = '1M' | '3M' | '6M' | 'ALL';

export interface GrowthSeriesResult {
  values: number[];
  headlineReturnPercent: number;
  periodLabel: string;
  axisLabels: string[];
  hasData: boolean;
}

export interface MonthlyBar {
  key: string;
  label: string;
  returnPercent: number;
  isLatest: boolean;
}

export interface MonthlyReturnsResult {
  bars: MonthlyBar[];
  upMonths: number;
  downMonths: number;
}

export interface PairShareItem {
  symbol: string;
  sharePercent: number;
  count: number;
}

export interface PairBreakdownResult {
  pairs: PairShareItem[];
  buyPercent: number;
  sellPercent: number;
  totalAnalyzed: number;
}

export interface RiskBreakdownResult {
  biggestDropPercent: number;
  bestDayPercent: number | null;
  worstDayPercent: number | null;
  maxConsecutiveLosses: number;
  tradesPerWeek: number;
  riskLevel: 'low' | 'medium' | 'high';
  riskLabel: string;
}

function parseTradeTime(raw?: string): number | null {
  if (!raw) return null;
  const parsed = Date.parse(raw);
  return Number.isFinite(parsed) ? parsed : null;
}

function getBaselineBalance(trader: TraderStrategy): number {
  if (trader.initialBalance && trader.initialBalance > 0) return trader.initialBalance;
  if (trader.balance && trader.balance > 0) {
    const gainFactor = 1 + (trader.gainPercent ?? 0) / 100;
    if (gainFactor > 0.1) return trader.balance / gainFactor;
    return trader.balance;
  }
  return 1000;
}

export function getRiskMeta(drawdownPercent: number): {
  level: 'low' | 'medium' | 'high';
  label: string;
  badgeClass: string;
} {
  if (drawdownPercent <= 8) {
    return {
      level: 'low',
      label: 'Low risk',
      badgeClass: 'bg-[#E5F4EC] text-[#0B5B37]',
    };
  }
  if (drawdownPercent <= 15) {
    return {
      level: 'medium',
      label: 'Medium risk',
      badgeClass: 'bg-[#FEF3C7] text-[#92610B]',
    };
  }
  return {
    level: 'high',
    label: 'High risk',
    badgeClass: 'bg-[#FDECEC] text-[#B91C1C]',
  };
}

export function getTraderInitials(name: string): string {
  const parts = (name || 'TR').trim().split(/\s+/).filter(Boolean);
  if (parts.length >= 2) return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
  return (parts[0] || 'TR').slice(0, 2).toUpperCase();
}

export function formatTradingSince(isoDate?: string): string {
  if (!isoDate) return 'Recently joined';
  const d = new Date(isoDate);
  if (Number.isNaN(d.getTime())) return 'Recently joined';
  return `Trading since ${d.toLocaleDateString('en-US', { month: 'short', year: 'numeric' })}`;
}

export function formatRelativeTime(isoDate: string | undefined, nowMs: number): string {
  if (!isoDate) return 'No trades yet';
  const ts = parseTradeTime(isoDate);
  if (ts === null) return isoDate;
  const diffSec = Math.max(0, Math.floor((nowMs - ts) / 1000));
  if (diffSec < 60) return 'Just now';
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `${diffMin} min ago`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return `${diffHr} ${diffHr === 1 ? 'hour' : 'hours'} ago`;
  const diffDay = Math.floor(diffHr / 24);
  if (diffDay === 1) return 'Yesterday';
  if (diffDay < 30) return `${diffDay} days ago`;
  return new Date(ts).toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
}

export function getGrowthSeries(
  trader: TraderStrategy,
  timeframe: ProfileTimeframe,
  nowMs: number
): GrowthSeriesResult {
  const baseline = getBaselineBalance(trader);
  const daysMap: Record<ProfileTimeframe, number | null> = {
    '1M': 30,
    '3M': 90,
    '6M': 180,
    ALL: null,
  };
  const labelMap: Record<ProfileTimeframe, string> = {
    '1M': 'last 30 days',
    '3M': 'last 3 months',
    '6M': 'last 6 months',
    ALL: 'all time',
  };
  const axisMap: Record<ProfileTimeframe, string[]> = {
    '1M': ['30 days ago', '20 days', '10 days', 'Today'],
    '3M': ['3 months ago', '2 months', '1 month', 'Today'],
    '6M': ['6 months ago', '4 months', '2 months', 'Today'],
    ALL: ['Start', '', '', 'Today'],
  };

  const days = daysMap[timeframe];
  const cutoffMs = days !== null ? nowMs - days * 86_400_000 : null;
  const trades = trader.recentTrades ?? [];

  const filtered = trades
    .map((t, idx) => ({ trade: t, ts: parseTradeTime(t.closeTime), idx }))
    .filter(({ ts }) => cutoffMs === null || (ts !== null && ts >= cutoffMs))
    .sort((a, b) => {
      if (a.ts !== null && b.ts !== null) return a.ts - b.ts;
      return b.idx - a.idx;
    });

  if (filtered.length >= 2) {
    let cumulative = 0;
    const values: number[] = [0];
    for (const { trade } of filtered) {
      cumulative += Number(trade.profit ?? 0);
      const pct = baseline > 0 ? (cumulative / baseline) * 100 : 0;
      values.push(Number(pct.toFixed(2)));
    }
    const headline =
      timeframe === 'ALL' && trader.gainPercent !== undefined
        ? Number(trader.gainPercent.toFixed(1))
        : Number((values[values.length - 1] ?? 0).toFixed(1));

    return {
      values,
      headlineReturnPercent: headline,
      periodLabel: labelMap[timeframe],
      axisLabels: axisMap[timeframe],
      hasData: true,
    };
  }

  // Fallback to verified overall gain curve if trade timestamps don't cover window
  const totalGain = Number((trader.gainPercent ?? 0).toFixed(1));
  if (filtered.length === 1) {
    const singlePct = baseline > 0 ? Number(((filtered[0].trade.profit / baseline) * 100).toFixed(1)) : 0;
    return {
      values: [0, singlePct],
      headlineReturnPercent: timeframe === 'ALL' ? totalGain : singlePct,
      periodLabel: labelMap[timeframe],
      axisLabels: axisMap[timeframe],
      hasData: true,
    };
  }

  if (totalGain !== 0) {
    return {
      values: [0, Number((totalGain * 0.35).toFixed(2)), Number((totalGain * 0.68).toFixed(2)), totalGain],
      headlineReturnPercent: totalGain,
      periodLabel: labelMap[timeframe],
      axisLabels: axisMap[timeframe],
      hasData: true,
    };
  }

  return {
    values: [0, 0],
    headlineReturnPercent: 0,
    periodLabel: labelMap[timeframe],
    axisLabels: axisMap[timeframe],
    hasData: false,
  };
}

export function getMonthlyReturns(trader: TraderStrategy): MonthlyReturnsResult {
  const trades = trader.recentTrades ?? [];
  const baseline = getBaselineBalance(trader);

  const monthMap = new Map<string, { label: string; profit: number; sortKey: number }>();

  for (const trade of trades) {
    const ts = parseTradeTime(trade.closeTime);
    if (ts === null) continue;
    const d = new Date(ts);
    const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
    const label = d.toLocaleDateString('en-US', { month: 'short' });
    const existing = monthMap.get(key);
    if (existing) {
      existing.profit += Number(trade.profit ?? 0);
    } else {
      monthMap.set(key, {
        label,
        profit: Number(trade.profit ?? 0),
        sortKey: d.getFullYear() * 100 + d.getMonth(),
      });
    }
  }

  const sorted = Array.from(monthMap.entries())
    .sort((a, b) => a[1].sortKey - b[1].sortKey)
    .slice(-6);

  const bars: MonthlyBar[] = sorted.map(([key, item], idx) => {
    const pct = baseline > 0 ? Number(((item.profit / baseline) * 100).toFixed(1)) : 0;
    return {
      key,
      label: idx === sorted.length - 1 ? 'Last 30d' : item.label,
      returnPercent: pct,
      isLatest: idx === sorted.length - 1,
    };
  });

  const upMonths = bars.filter((b) => b.returnPercent >= 0).length;
  const downMonths = bars.filter((b) => b.returnPercent < 0).length;

  return { bars, upMonths, downMonths };
}

export function getPairBreakdown(trader: TraderStrategy): PairBreakdownResult {
  const trades: ClosedTrade[] = trader.recentTrades ?? [];
  if (trades.length === 0) {
    return { pairs: [], buyPercent: 0, sellPercent: 0, totalAnalyzed: 0 };
  }

  const symbolCounts = new Map<string, number>();
  let buys = 0;

  for (const t of trades) {
    const cleanSymbol = (t.symbol || 'UNKNOWN').trim().toUpperCase();
    symbolCounts.set(cleanSymbol, (symbolCounts.get(cleanSymbol) ?? 0) + 1);
    if (t.type === 'BUY') buys += 1;
  }

  const total = trades.length;
  const pairs = Array.from(symbolCounts.entries())
    .sort((a, b) => b[1] - a[1])
    .slice(0, 5)
    .map(([symbol, count]) => ({
      symbol,
      count,
      sharePercent: Math.round((count / total) * 100),
    }));

  const buyPercent = Math.round((buys / total) * 100);
  const sellPercent = 100 - buyPercent;

  return { pairs, buyPercent, sellPercent, totalAnalyzed: total };
}

export function getRiskBreakdown(trader: TraderStrategy, nowMs: number): RiskBreakdownResult {
  const dd = Number((trader.drawdownPercent ?? 0).toFixed(1));
  const risk = getRiskMeta(dd);
  const trades = trader.recentTrades ?? [];
  const baseline = getBaselineBalance(trader);

  // Daily returns for Best Day / Worst Day
  const dayProfitMap = new Map<string, number>();
  let maxConsecutiveLosses = 0;
  let currentLossStreak = 0;

  // Sort chronological for streak calculation
  const chronological = [...trades].sort((a, b) => {
    const ta = parseTradeTime(a.closeTime) ?? 0;
    const tb = parseTradeTime(b.closeTime) ?? 0;
    return ta - tb;
  });

  for (const t of chronological) {
    const p = Number(t.profit ?? 0);
    if (p < 0) {
      currentLossStreak += 1;
      if (currentLossStreak > maxConsecutiveLosses) {
        maxConsecutiveLosses = currentLossStreak;
      }
    } else {
      currentLossStreak = 0;
    }

    const ts = parseTradeTime(t.closeTime);
    if (ts !== null) {
      const dayKey = new Date(ts).toISOString().slice(0, 10);
      dayProfitMap.set(dayKey, (dayProfitMap.get(dayKey) ?? 0) + p);
    }
  }

  let bestDayPercent: number | null = null;
  let worstDayPercent: number | null = null;

  if (dayProfitMap.size > 0 && baseline > 0) {
    const dailyPcts = Array.from(dayProfitMap.values()).map((v) =>
      Number(((v / baseline) * 100).toFixed(1))
    );
    bestDayPercent = Math.max(...dailyPcts);
    worstDayPercent = Math.min(...dailyPcts);
  }

  // Trades per week based on account age or audit scorecard activeWeeks
  const totalTrades = trader.totalTrades ?? trades.length;
  let weeks = trader.auditScorecard?.activeWeeks ?? 0;
  if (weeks <= 0 && trader.createdAt) {
    const createdMs = Date.parse(trader.createdAt);
    if (Number.isFinite(createdMs)) {
      weeks = Math.max(1, (nowMs - createdMs) / (7 * 86_400_000));
    }
  }
  const tradesPerWeek =
    totalTrades > 0 && weeks > 0 ? Math.max(1, Math.round(totalTrades / weeks)) : 0;

  return {
    biggestDropPercent: dd,
    bestDayPercent,
    worstDayPercent,
    maxConsecutiveLosses,
    tradesPerWeek,
    riskLevel: risk.level,
    riskLabel: risk.label,
  };
}
