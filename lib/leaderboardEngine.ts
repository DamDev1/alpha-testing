import mongoose from 'mongoose';
import User from '@/models/User';
import Strategy from '@/models/Strategy';
import Subscription from '@/models/Subscription';
import CopierAccount from '@/models/CopierAccount';
import TradeLog, { ITradeLog } from '@/models/TradeLog';
import { computeTradeProfit, round1, round2 } from '@/lib/tradeMath';
import {
  CopierLeaderboardEntry,
  CopierLeaderboardTopStrategy,
  CopierSnapshotDoc,
  LeaderboardPeriod,
  LeaderboardResponse,
  TraderLeaderboardEntry,
} from '@/types';

interface LeanUser {
  _id: mongoose.Types.ObjectId;
  name: string;
  createdAt?: Date;
  mt5Account?: {
    login?: string;
    balance?: number;
    equity?: number;
    connectedAt?: Date;
  };
}

interface LeanStrategyTrade {
  symbol?: string;
  type?: 'BUY' | 'SELL';
  lots?: number;
  openPrice?: number;
  closePrice?: number;
  profit?: number;
  closeTime?: string;
}

interface LeanStrategy {
  _id: mongoose.Types.ObjectId;
  userId: mongoose.Types.ObjectId;
  traderName: string;
  strategyTitle: string;
  monthlyPrice: number;
  verifiedStatus: string;
  isFeatured?: boolean;
  verifiedAt?: Date;
  createdAt?: Date;
  initialBalance?: number;
  balance?: number;
  equity?: number;
  gainPercent?: number;
  drawdownPercent?: number;
  winRatePercent?: number;
  totalTrades?: number;
  subscribersCount?: number;
  auditScorecard?: {
    netProfit90d?: number;
  };
  recentTrades?: LeanStrategyTrade[];
}

interface LeanSubscription {
  _id: mongoose.Types.ObjectId;
  copierUserId: mongoose.Types.ObjectId;
  strategyId: mongoose.Types.ObjectId;
  strategyTitle: string;
  traderName: string;
  traderUserId?: mongoose.Types.ObjectId;
  initialBalance?: number;
  currentBalance?: number;
  currentEquity?: number;
  cycleNetProfit?: number;
  status: 'ACTIVE' | 'EXPIRED' | 'CANCELLED' | 'REFUNDED';
  startDate?: Date;
  createdAt?: Date;
  updatedAt?: Date;
}

interface LeanCopierAccount {
  _id: mongoose.Types.ObjectId;
  userId: mongoose.Types.ObjectId;
  initialBalance?: number;
  balance?: number;
  equity?: number;
  connectedStrategyId?: mongoose.Types.ObjectId;
  connectedStrategyTitle?: string;
  connectedTraderName?: string;
  updatedAt?: Date;
  createdAt?: Date;
}

interface LeanSnapshotWithUser extends CopierSnapshotDoc {
  copierUserId?: mongoose.Types.ObjectId | string;
}

interface StrategyMeta {
  strategyTitle: string;
  traderName: string;
  traderUserId: string;
}

export function parseLeaderboardPeriod(raw: string | null): LeaderboardPeriod {
  const upper = (raw || '').trim().toUpperCase();
  if (upper === '30D') return '30D';
  if (upper === '7D') return '7D';
  return 'ALL_TIME';
}

function getCutoffDate(period: LeaderboardPeriod): Date | null {
  const now = Date.now();
  if (period === '30D') return new Date(now - 30 * 24 * 60 * 60 * 1000);
  if (period === '7D') return new Date(now - 7 * 24 * 60 * 60 * 1000);
  return null;
}

function isWithinCutoff(dateValue: Date | string | undefined, cutoff: Date | null): boolean {
  if (!cutoff) return true;
  if (!dateValue) return false;
  const parsed = dateValue instanceof Date ? dateValue : new Date(dateValue);
  if (Number.isNaN(parsed.getTime())) return false;
  return parsed.getTime() >= cutoff.getTime();
}

/**
 * Generates an anonymized display label like `S***l D. (#4821)` from a user's
 * full name and deterministic 4-digit suffix of their MongoDB ObjectId.
 */
export function maskCopierIdentity(
  name: string,
  userId: string
): { maskedName: string; handleTag: string } {
  const hexTail = userId.replace(/[^a-fA-F0-9]/g, '').slice(-4) || '0000';
  const parsed = parseInt(hexTail, 16);
  const tagNumber = (Number.isFinite(parsed) ? parsed % 9000 : 0) + 1000;
  const handleTag = `#${tagNumber}`;

  const parts = (name || '').trim().split(/\s+/).filter(Boolean);
  const first = parts[0] || '';

  let maskedFirst = 'C***r';
  if (first.length >= 3) {
    maskedFirst = `${first[0].toUpperCase()}***${first[first.length - 1].toLowerCase()}`;
  } else if (first.length >= 1) {
    maskedFirst = `${first[0].toUpperCase()}***`;
  }

  const lastPart = parts.length > 1 ? parts[parts.length - 1] : '';
  const lastInitial = lastPart.length > 0 ? ` ${lastPart[0].toUpperCase()}.` : '';

  return {
    maskedName: `${maskedFirst}${lastInitial} (${handleTag})`,
    handleTag,
  };
}

function groupByKey<T>(items: T[], getKey: (item: T) => string | null): Map<string, T[]> {
  const map = new Map<string, T[]>();
  for (const item of items) {
    const key = getKey(item);
    if (!key) continue;
    const list = map.get(key) ?? [];
    list.push(item);
    map.set(key, list);
  }
  return map;
}

function buildMasterTraderEntry(
  strat: LeanStrategy,
  currentUserId: string,
  period: LeaderboardPeriod,
  cutoffDate: Date | null,
  activeSubsByStrategy: Map<string, number>,
  tradeLogsByStrategy: Map<string, ITradeLog[]>
): TraderLeaderboardEntry {
  const strategyId = String(strat._id);
  const ownerId = String(strat.userId);
  const initialBal = Number(strat.initialBalance || 0);
  const currentBal = Number(strat.balance || 0);
  const baselineCapital = initialBal > 0 ? initialBal : currentBal > 0 ? currentBal : 1000;
  const activeCopiers = activeSubsByStrategy.get(strategyId) ?? Number(strat.subscribersCount || 0);

  let roiPercent = 0;
  let netProfitUsd = 0;
  let winRatePercent = 0;
  let totalTrades = 0;

  if (period === 'ALL_TIME') {
    roiPercent = round2(Number(strat.gainPercent || 0));

    if (initialBal > 0 && currentBal > 0 && currentBal !== initialBal) {
      netProfitUsd = round2(currentBal - initialBal);
    } else if (strat.auditScorecard?.netProfit90d !== undefined) {
      netProfitUsd = round2(Number(strat.auditScorecard.netProfit90d || 0));
    } else if (Array.isArray(strat.recentTrades) && strat.recentTrades.length > 0) {
      netProfitUsd = round2(strat.recentTrades.reduce((sum, t) => sum + Number(t.profit || 0), 0));
    } else {
      netProfitUsd = round2((baselineCapital * roiPercent) / 100);
    }

    winRatePercent = round1(Number(strat.winRatePercent || 0));
    totalTrades = Number(
      strat.totalTrades || (Array.isArray(strat.recentTrades) ? strat.recentTrades.length : 0)
    );
  } else {
    const recentPeriodTrades = Array.isArray(strat.recentTrades)
      ? strat.recentTrades.filter((t) => isWithinCutoff(t.closeTime, cutoffDate))
      : [];

    if (recentPeriodTrades.length > 0) {
      const periodProfit = recentPeriodTrades.reduce((sum, t) => sum + Number(t.profit || 0), 0);
      const periodWins = recentPeriodTrades.filter((t) => Number(t.profit || 0) > 0).length;

      netProfitUsd = round2(periodProfit);
      roiPercent = baselineCapital > 0 ? round2((netProfitUsd / baselineCapital) * 100) : 0;
      totalTrades = recentPeriodTrades.length;
      winRatePercent = round1((periodWins / recentPeriodTrades.length) * 100);
    } else {
      const stratLogs = tradeLogsByStrategy.get(strategyId) ?? [];
      const periodClosedLogs = stratLogs.filter(
        (log) => log.status !== 'OPEN' && isWithinCutoff(log.closeTime || log.updatedAt, cutoffDate)
      );

      // Deduplicate multi-copier fanout logs by masterTicket so a master trade counts once.
      const uniqueMasterTrades = new Map<number, number>();
      for (const log of periodClosedLogs) {
        if (!uniqueMasterTrades.has(log.masterTicket)) {
          uniqueMasterTrades.set(log.masterTicket, computeTradeProfit(log));
        }
      }

      if (uniqueMasterTrades.size > 0) {
        const profits = Array.from(uniqueMasterTrades.values());
        const periodProfit = profits.reduce((sum, p) => sum + p, 0);
        const wins = profits.filter((p) => p > 0).length;

        netProfitUsd = round2(periodProfit);
        roiPercent = baselineCapital > 0 ? round2((netProfitUsd / baselineCapital) * 100) : 0;
        totalTrades = profits.length;
        winRatePercent = round1((wins / profits.length) * 100);
      } else if (isWithinCutoff(strat.verifiedAt || strat.createdAt, cutoffDate)) {
        roiPercent = round2(Number(strat.gainPercent || 0));
        if (initialBal > 0 && currentBal > 0 && currentBal !== initialBal) {
          netProfitUsd = round2(currentBal - initialBal);
        } else if (strat.auditScorecard?.netProfit90d !== undefined) {
          netProfitUsd = round2(Number(strat.auditScorecard.netProfit90d || 0));
        } else {
          netProfitUsd = round2((baselineCapital * roiPercent) / 100);
        }
        winRatePercent = round1(Number(strat.winRatePercent || 0));
        totalTrades = Number(strat.totalTrades || 0);
      }
    }
  }

  return {
    strategyId,
    userId: ownerId,
    traderName: strat.traderName,
    strategyTitle: strat.strategyTitle,
    isFeatured: Boolean(strat.isFeatured),
    isVerified: true,
    isCurrentUser: ownerId === currentUserId,
    roiPercent,
    netProfitUsd,
    winRatePercent,
    maxDrawdownPercent: round1(Number(strat.drawdownPercent || 0)),
    totalTrades,
    activeCopiers,
    monthlyPrice: Number(strat.monthlyPrice || 0),
    joinedAt: (strat.verifiedAt || strat.createdAt || new Date()).toISOString(),
  };
}

function resolveTopStrategyForCopier(
  strategyProfitMap: Map<string, number>,
  userSubs: LeanSubscription[],
  strategyMetaMap: Map<string, StrategyMeta>
): CopierLeaderboardTopStrategy | undefined {
  if (strategyProfitMap.size > 0) {
    let bestStrategyId = '';
    let bestProfit = -Infinity;
    for (const [stratId, profit] of strategyProfitMap.entries()) {
      if (profit > bestProfit) {
        bestProfit = profit;
        bestStrategyId = stratId;
      }
    }

    if (bestStrategyId) {
      const meta = strategyMetaMap.get(bestStrategyId);
      const fallbackSub = userSubs.find((s) => String(s.strategyId) === bestStrategyId);
      const strategyTitle = meta?.strategyTitle || fallbackSub?.strategyTitle;
      const traderName = meta?.traderName || fallbackSub?.traderName;
      const traderUserId =
        meta?.traderUserId || (fallbackSub?.traderUserId ? String(fallbackSub.traderUserId) : undefined);

      if (strategyTitle && traderName) {
        return {
          strategyId: bestStrategyId,
          strategyTitle,
          traderName,
          traderUserId,
          profitUsd: round2(bestProfit),
        };
      }
    }
    return undefined;
  }

  if (userSubs.length > 0) {
    const preferredSub =
      userSubs.find((s) => s.status === 'ACTIVE') ??
      [...userSubs].sort(
        (a, b) => new Date(b.createdAt || 0).getTime() - new Date(a.createdAt || 0).getTime()
      )[0];

    if (preferredSub) {
      const stratId = String(preferredSub.strategyId);
      const meta = strategyMetaMap.get(stratId);
      return {
        strategyId: stratId,
        strategyTitle: meta?.strategyTitle || preferredSub.strategyTitle,
        traderName: meta?.traderName || preferredSub.traderName,
        traderUserId:
          meta?.traderUserId ||
          (preferredSub.traderUserId ? String(preferredSub.traderUserId) : undefined),
        profitUsd: round2(Number(preferredSub.cycleNetProfit || 0)),
      };
    }
  }

  return undefined;
}

function buildCopierEntry(
  copierUser: LeanUser,
  currentUserId: string,
  cutoffDate: Date | null,
  userSubs: LeanSubscription[],
  userAccounts: LeanCopierAccount[],
  userLogs: ITradeLog[],
  userSnapshots: LeanSnapshotWithUser[],
  strategyMetaMap: Map<string, StrategyMeta>
): CopierLeaderboardEntry | null {
  const copierUserId = String(copierUser._id);
  const hasActivity =
    userSubs.length > 0 ||
    userAccounts.length > 0 ||
    userLogs.length > 0 ||
    Boolean(copierUser.mt5Account?.login);

  if (!hasActivity && copierUserId !== currentUserId) {
    return null;
  }

  const periodClosedLogs = userLogs.filter(
    (log) =>
      log.status !== 'OPEN' &&
      isWithinCutoff(log.closeTime || log.updatedAt || log.createdAt, cutoffDate)
  );
  const periodOpenLogs = userLogs.filter(
    (log) => log.status === 'OPEN' && isWithinCutoff(log.openTime || log.createdAt, cutoffDate)
  );

  const snapshotPosByTicket = new Map<number, number>();
  let unmatchedSnapshotAlphaSyncProfit = 0;
  const openTicketSet = new Set<number>(
    userLogs.filter((l) => l.status === 'OPEN' && l.copierTicket).map((l) => Number(l.copierTicket))
  );

  for (const snap of userSnapshots) {
    if (!Array.isArray(snap.positions)) continue;
    for (const pos of snap.positions) {
      const ticket = Number(pos.ticket || 0);
      const floating = Number(pos.floatingProfit || 0);
      if (ticket) {
        snapshotPosByTicket.set(ticket, floating);
      }
      if (pos.isAlphaSync && !openTicketSet.has(ticket)) {
        if (!cutoffDate || isWithinCutoff(pos.openTime, cutoffDate)) {
          unmatchedSnapshotAlphaSyncProfit += floating;
        }
      }
    }
  }

  const strategyProfitMap = new Map<string, number>();
  let realizedProfitSum = 0;
  let winningTrades = 0;

  for (const log of periodClosedLogs) {
    const profit = computeTradeProfit(log);
    realizedProfitSum += profit;
    if (profit > 0) winningTrades += 1;

    const stratId = String(log.strategyId);
    strategyProfitMap.set(stratId, (strategyProfitMap.get(stratId) ?? 0) + profit);
  }

  let floatingProfitSum = 0;
  for (const log of periodOpenLogs) {
    const ticket = Number(log.copierTicket || 0);
    const liveFloating =
      ticket && snapshotPosByTicket.has(ticket)
        ? Number(snapshotPosByTicket.get(ticket) || 0)
        : Number(log.floatingProfit || 0);
    floatingProfitSum += liveFloating;

    const stratId = String(log.strategyId);
    strategyProfitMap.set(stratId, (strategyProfitMap.get(stratId) ?? 0) + liveFloating);
  }

  let netProfitUsd = round2(realizedProfitSum + floatingProfitSum + unmatchedSnapshotAlphaSyncProfit);
  const totalCopiedTrades = periodClosedLogs.length + periodOpenLogs.length;
  const winRatePercent =
    periodClosedLogs.length > 0 ? round1((winningTrades / periodClosedLogs.length) * 100) : 0;

  // Fallback to subscription or account equity deltas when TradeLog history is empty.
  if (periodClosedLogs.length === 0 && periodOpenLogs.length === 0) {
    let subFallbackProfit = 0;
    for (const sub of userSubs) {
      if (!isWithinCutoff(sub.updatedAt || sub.startDate || sub.createdAt, cutoffDate)) continue;

      let subProfit = 0;
      if (sub.cycleNetProfit !== undefined && sub.cycleNetProfit !== 0) {
        subProfit = Number(sub.cycleNetProfit);
      } else if (sub.initialBalance && sub.initialBalance > 0 && sub.currentEquity && sub.currentEquity > 0) {
        subProfit = Number(sub.currentEquity) - Number(sub.initialBalance);
      }
      subFallbackProfit += subProfit;

      const stratId = String(sub.strategyId);
      strategyProfitMap.set(stratId, (strategyProfitMap.get(stratId) ?? 0) + subProfit);
    }

    let acctFallbackProfit = 0;
    for (const acc of userAccounts) {
      if (!isWithinCutoff(acc.updatedAt || acc.createdAt, cutoffDate)) continue;
      const initBal = Number(acc.initialBalance || 0);
      const curEq = Number(acc.equity || acc.balance || 0);
      if (initBal > 0 && curEq > 0) {
        acctFallbackProfit += curEq - initBal;
      }
    }

    if (netProfitUsd === 0) {
      netProfitUsd = round2(subFallbackProfit !== 0 ? subFallbackProfit : acctFallbackProfit);
    }
  }

  const accountsInitCapital = userAccounts.reduce(
    (sum, acc) => sum + (Number(acc.initialBalance || 0) > 0 ? Number(acc.initialBalance) : 0),
    0
  );
  const subsInitCapital = userSubs.reduce(
    (sum, sub) => sum + (Number(sub.initialBalance || 0) > 0 ? Number(sub.initialBalance) : 0),
    0
  );
  const accountsCurrentBalance = userAccounts.reduce(
    (sum, acc) => sum + (Number(acc.balance || 0) > 0 ? Number(acc.balance) : 0),
    0
  );
  const userMt5Balance = Number(copierUser.mt5Account?.balance || 0);

  const baselineCapital =
    accountsInitCapital > 0
      ? accountsInitCapital
      : subsInitCapital > 0
      ? subsInitCapital
      : userMt5Balance > 0
      ? userMt5Balance
      : accountsCurrentBalance > 0
      ? accountsCurrentBalance
      : 1000;

  const roiPercent = baselineCapital > 0 ? round2((netProfitUsd / baselineCapital) * 100) : 0;
  const activeStrategyIds = new Set(
    userSubs.filter((sub) => sub.status === 'ACTIVE').map((sub) => String(sub.strategyId))
  );
  const topStrategy = resolveTopStrategyForCopier(strategyProfitMap, userSubs, strategyMetaMap);
  const { maskedName, handleTag } = maskCopierIdentity(copierUser.name, copierUserId);

  return {
    copierUserId,
    maskedName,
    handleTag,
    isCurrentUser: copierUserId === currentUserId,
    roiPercent,
    netProfitUsd,
    winRatePercent,
    totalCopiedTrades,
    winningTrades,
    activeStrategiesCount: activeStrategyIds.size,
    topStrategy,
    joinedAt: (copierUser.createdAt || new Date()).toISOString(),
  };
}

export async function buildLeaderboardResponse(
  currentUserId: string,
  period: LeaderboardPeriod
): Promise<LeaderboardResponse> {
  const cutoffDate = getCutoffDate(period);

  const [
    allStrategiesDocs,
    copierUsersDocs,
    subscriptionDocs,
    copierAccountDocs,
    tradeLogDocs,
    snapshotDocs,
  ] = await Promise.all([
    Strategy.find({})
      .select('-encryptedInvestorPassword -iv -tag -fleetSyncKey -reviews -ownershipChallenge')
      .lean() as unknown as Promise<LeanStrategy[]>,
    User.find({ role: 'COPIER', isSuspended: { $ne: true } })
      .select('_id name createdAt mt5Account.login mt5Account.balance mt5Account.equity mt5Account.connectedAt')
      .lean() as unknown as Promise<LeanUser[]>,
    Subscription.find({})
      .select('-encryptedPassword -iv -tag')
      .lean() as unknown as Promise<LeanSubscription[]>,
    CopierAccount.find({})
      .select('-encryptedPassword -iv -tag -fleetSyncKey')
      .lean() as unknown as Promise<LeanCopierAccount[]>,
    TradeLog.find({}).lean() as unknown as Promise<ITradeLog[]>,
    mongoose.connection.db
      ?.collection<LeanSnapshotWithUser>('copier_snapshots')
      ?.find({})
      ?.toArray()
      .catch(() => []) ?? Promise.resolve([]),
  ]);

  const strategyMetaMap = new Map<string, StrategyMeta>();
  for (const strat of allStrategiesDocs) {
    strategyMetaMap.set(String(strat._id), {
      strategyTitle: strat.strategyTitle,
      traderName: strat.traderName,
      traderUserId: String(strat.userId),
    });
  }

  const activeSubsByStrategy = new Map<string, number>();
  for (const sub of subscriptionDocs) {
    if (sub.status === 'ACTIVE') {
      const stratId = String(sub.strategyId);
      activeSubsByStrategy.set(stratId, (activeSubsByStrategy.get(stratId) ?? 0) + 1);
    }
  }

  const subsByCopier = groupByKey(subscriptionDocs, (sub) => String(sub.copierUserId));
  const tradeLogsByStrategy = groupByKey(tradeLogDocs, (log) => String(log.strategyId));
  const tradeLogsByCopier = groupByKey(tradeLogDocs, (log) => String(log.copierUserId));
  const accountsByCopier = groupByKey(copierAccountDocs, (acc) => String(acc.userId));
  const snapshotsByCopier = groupByKey(snapshotDocs || [], (snap) =>
    snap.copierUserId ? String(snap.copierUserId) : null
  );

  const traders: TraderLeaderboardEntry[] = allStrategiesDocs
    .filter((s) => s.verifiedStatus === 'VERIFIED')
    .map((strat) =>
      buildMasterTraderEntry(
        strat,
        currentUserId,
        period,
        cutoffDate,
        activeSubsByStrategy,
        tradeLogsByStrategy
      )
    );

  const copiers: CopierLeaderboardEntry[] = [];
  for (const copierUser of copierUsersDocs) {
    const uid = String(copierUser._id);
    const entry = buildCopierEntry(
      copierUser,
      currentUserId,
      cutoffDate,
      subsByCopier.get(uid) ?? [],
      accountsByCopier.get(uid) ?? [],
      tradeLogsByCopier.get(uid) ?? [],
      snapshotsByCopier.get(uid) ?? [],
      strategyMetaMap
    );
    if (entry) {
      copiers.push(entry);
    }
  }

  traders.sort((a, b) => b.roiPercent - a.roiPercent || b.netProfitUsd - a.netProfitUsd);
  copiers.sort((a, b) => b.roiPercent - a.roiPercent || b.netProfitUsd - a.netProfitUsd);

  return {
    period,
    traders,
    copiers,
    summary: {
      totalVerifiedTraders: traders.length,
      totalActiveCopiers: copiers.length,
      totalCopiedProfitUsd: round2(copiers.reduce((sum, c) => sum + c.netProfitUsd, 0)),
      bestTraderRoiPercent:
        traders.length > 0 ? round2(Math.max(...traders.map((t) => t.roiPercent))) : 0,
      bestCopierRoiPercent:
        copiers.length > 0 ? round2(Math.max(...copiers.map((c) => c.roiPercent))) : 0,
    },
  };
}
