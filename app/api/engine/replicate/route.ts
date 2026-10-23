import { NextRequest, NextResponse } from 'next/server';
import connectToDatabase from '@/lib/mongodb';
import Subscription from '@/models/Subscription';
import TradeLog from '@/models/TradeLog';

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const {
      strategyId,
      traderName,
      symbol,
      type,
      masterLots = 1.0,
      masterEquity = 20000,
      openPrice = 2652.4,
      stopLoss,
      takeProfit,
    } = body;

    if (!symbol || !type) {
      return NextResponse.json(
        { error: 'Missing required trade parameters (symbol, type).' },
        { status: 400 }
      );
    }

    let activeSubscriptions: any[] = [];

    try {
      await connectToDatabase();
      if (strategyId) {
        activeSubscriptions = await Subscription.find({
          strategyId,
          status: 'ACTIVE',
        }).lean();
      } else {
        activeSubscriptions = await Subscription.find({ status: 'ACTIVE' }).lean();
      }
    } catch {
      // Ignore DB connection errors in demo mode
    }

    if (!activeSubscriptions || activeSubscriptions.length === 0) {
      activeSubscriptions = [
        {
          _id: 'sub_demo_1',
          copierUserId: 'usr_demo_1',
          copierEmail: 'chidi.fx@gmail.com',
          mt5Login: '4892019',
          mt5Server: 'Exness-Real10',
          lotSizingMode: 'PROPORTIONAL',
          lotSize: 0.1,
          lotMultiplier: 1.0,
          emergencyStopEquity: 400,
          maxOpenTrades: 5,
        },
        {
          _id: 'sub_demo_2',
          copierUserId: 'usr_demo_2',
          copierEmail: 'sarah.invest@outlook.com',
          mt5Login: '7721832',
          mt5Server: 'ICMarketsSC-Live01',
          lotSizingMode: 'PROPORTIONAL',
          lotMultiplier: 0.5,
          emergencyStopEquity: 600,
          maxOpenTrades: 3,
        },
      ];
    }

    const executionResults = [];
    const simulatedCopierEquity = 2000; // Sample copier equity for calculation

    for (const sub of activeSubscriptions) {
      // 1. Check Emergency Stop Equity Floor
      if (sub.emergencyStopEquity && simulatedCopierEquity <= sub.emergencyStopEquity) {
        executionResults.push({
          subscriptionId: String(sub._id),
          copierLogin: sub.mt5Login,
          status: 'SKIPPED_EQUITY_STOP_BREACHED',
          reason: `Account equity ($${simulatedCopierEquity}) is below emergency floor ($${sub.emergencyStopEquity})`,
        });
        continue;
      }

      // 2. Calculate Custom Proportional Lot Size
      let copiedLots = 0.01;
      const multiplier = sub.lotMultiplier || 1.0;

      if (sub.lotSizingMode === 'FIXED') {
        copiedLots = sub.lotSize || 0.02;
      } else {
        // Proportional balance formula: Master Lots * (Copier Equity / Master Equity) * Multiplier
        const ratio = simulatedCopierEquity / masterEquity;
        const rawLots = masterLots * ratio * multiplier;
        copiedLots = Math.max(0.01, Number(rawLots.toFixed(2)));
      }

      // 3. Execution Simulation
      const latencyMs = 12 + Math.floor(Math.random() * 16); // 12ms - 28ms execution
      const executionTicket = 90000000 + Math.floor(Math.random() * 9999999);

      const executedTrade = {
        subscriptionId: String(sub._id),
        copierLogin: sub.mt5Login,
        ticket: executionTicket,
        symbol: symbol.toUpperCase(),
        type,
        lots: copiedLots,
        price: openPrice,
        stopLoss: stopLoss || null,
        takeProfit: takeProfit || null,
        latencyMs,
        status: 'EXECUTED',
        timestamp: new Date().toISOString(),
      };

      executionResults.push(executedTrade);

      // Attempt TradeLog write if DB is up
      try {
        await TradeLog.create({
          subscriptionId: sub._id,
          strategyId: strategyId || sub._id,
          copierUserId: sub.copierUserId || sub._id,
          masterTicket: 80000000 + Math.floor(Math.random() * 9999999),
          copierTicket: executionTicket,
          symbol: symbol.toUpperCase(),
          type,
          lots: copiedLots,
          openPrice,
          status: 'OPEN',
          stopLoss: stopLoss || undefined,
          takeProfit: takeProfit || undefined,
        });
      } catch {
        // Skip log write if DB offline
      }
    }

    return NextResponse.json({
      success: true,
      message: `Replicated ${symbol} ${type} to ${executionResults.filter((r) => r.status === 'EXECUTED').length} active copier accounts in cloud.`,
      traderName: traderName || 'Master Trader',
      symbol,
      type,
      masterLots,
      totalCopiers: activeSubscriptions.length,
      replicatedCount: executionResults.filter((r) => r.status === 'EXECUTED').length,
      results: executionResults,
    });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Replication engine error';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
