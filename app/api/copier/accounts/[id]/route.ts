import { NextRequest, NextResponse } from 'next/server';
import connectToDatabase from '@/lib/mongodb';
import CopierAccount from '@/models/CopierAccount';
import Subscription from '@/models/Subscription';
import TradeLog from '@/models/TradeLog';
import User from '@/models/User';
import { verifyToken } from '@/lib/auth';
import { encryptPassword, decryptPassword } from '@/lib/crypto';
import { verifyRealMT5Credentials } from '@/lib/mt5';
import mongoose from 'mongoose';

interface RouteContext {
  params: Promise<{ id: string }>;
}

export async function GET(req: NextRequest, context: RouteContext) {
  try {
    const token = req.cookies.get('token')?.value;
    const authHeader = req.headers.get('authorization');
    const actualToken = token || (authHeader?.startsWith('Bearer ') ? authHeader.slice(7) : null);

    const decoded = actualToken ? verifyToken(actualToken) : null;
    if (!decoded) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const { id } = await context.params;

    await connectToDatabase();

    const account = await CopierAccount.findOne({
      _id: id,
      userId: decoded.userId,
    }).lean();

    if (!account) {
      return NextResponse.json({ error: 'Account not found' }, { status: 404 });
    }

    // 1. Fetch connected strategy/subscription info
    let connectedTrader: any = null;
    if (account.connectedSubscriptionId) {
      const sub = await Subscription.findById(account.connectedSubscriptionId)
        .populate('strategyId', 'traderName strategyTitle balance gainPercent monthlyPrice')
        .lean();
      if (sub) {
        connectedTrader = {
          subscriptionId: String(sub._id),
          strategyId: String((sub.strategyId as any)?._id || sub.strategyId),
          traderName: (sub.strategyId as any)?.traderName || sub.traderName,
          strategyTitle: (sub.strategyId as any)?.strategyTitle || sub.strategyTitle,
          lotSizingMode: sub.lotSizingMode || 'PROPORTIONAL',
          lotMultiplier: sub.lotMultiplier || 1.0,
          lotSize: sub.lotSize || 0.05,
          emergencyStopEquity: sub.emergencyStopEquity || 10,
          maxOpenTrades: sub.maxOpenTrades || 3,
          expiryDate: sub.expiryDate,
        };
      }
    }

    // 2. Fetch live metrics from snapshot
    let snapshot: any = null;
    try {
      const snapshotCollection = mongoose.connection.db?.collection('copier_snapshots');
      snapshot = await snapshotCollection?.findOne({
        copierUserId: new mongoose.Types.ObjectId(decoded.userId),
        copierLogin: String(account.login),
      });
      if (!snapshot) {
        snapshot = await snapshotCollection?.findOne({
          copierUserId: new mongoose.Types.ObjectId(decoded.userId),
          $or: [{ copierLogin: { $exists: false } }, { copierLogin: String(account.login) }],
        });
      }
    } catch {
      // ignore
    }

    let balance = snapshot?.balance ?? account.balance ?? 0;
    let equity = snapshot?.equity ?? account.equity ?? 0;
    let marginFree = snapshot?.marginFree ?? account.marginFree ?? 0;
    let margin = snapshot?.margin ?? account.margin ?? 0;
    let leverage = account.leverage || 500;
    let currency = account.currency || 'USD';
    let brokerRecentTrades: any[] = [];

    const isRefresh = req.nextUrl.searchParams.get('refresh') === 'true';

    // If balance is 0 or manual refresh requested, query live broker data directly
    if ((balance === 0 || isRefresh) && account.encryptedPassword && account.iv && account.tag) {
      try {
        const plainPass = decryptPassword(account.encryptedPassword, account.iv, account.tag);
        const live = await verifyRealMT5Credentials(account.server, account.login, plainPass);
        if (live && live.success && typeof live.balance === 'number') {
          balance = live.balance;
          equity = live.equity ?? live.balance;
          marginFree = live.equity ?? live.balance;
          leverage = live.leverage || leverage;
          currency = live.currency || currency;
          brokerRecentTrades = live.recentTrades || [];

          // Save to CopierAccount
          await CopierAccount.findByIdAndUpdate(account._id, {
            balance: live.balance,
            equity: live.equity,
            marginFree: live.equity,
            currency,
            leverage,
            lastSyncTime: new Date(),
          });

          // Save to copier_snapshots
          const snapshotCol = mongoose.connection.db?.collection('copier_snapshots');
          await snapshotCol?.updateOne(
            { copierUserId: new mongoose.Types.ObjectId(decoded.userId), copierLogin: String(account.login) },
            {
              $set: {
                copierUserId: new mongoose.Types.ObjectId(decoded.userId),
                copierLogin: String(account.login),
                balance: live.balance,
                equity: live.equity,
                marginFree: live.equity,
                margin: 0,
                currency,
                leverage,
                updatedAt: new Date(),
              }
            },
            { upsert: true }
          );

          // Update User.mt5Account
          await User.findByIdAndUpdate(decoded.userId, {
            'mt5Account.balance': live.balance,
            'mt5Account.equity': live.equity,
            'mt5Account.currency': currency,
            'mt5Account.leverage': leverage,
          });
        }
      } catch {
        // fallback to default
      }
    }

    // 3. Format open positions (AlphaSync + manual)
    const positions: any[] = [];
    if (snapshot && Array.isArray(snapshot.positions)) {
      for (const pos of snapshot.positions) {
        positions.push({
          id: String(pos.ticket),
          ticket: pos.ticket,
          symbol: pos.symbol,
          type: pos.type,
          lots: pos.lots,
          openPrice: pos.openPrice,
          currentPrice: pos.currentPrice || pos.openPrice,
          floatingProfit: pos.floatingProfit || 0,
          isAlphaSync: Boolean(pos.isAlphaSync),
          source: pos.isAlphaSync ? 'ALPHASYNC' : 'MANUAL',
          traderName: pos.isAlphaSync ? (connectedTrader?.traderName || 'Master Trader') : 'Personal Manual Trade',
          openTime: pos.openTime ? new Date(pos.openTime).toISOString().replace('T', ' ').slice(0, 19) : '',
        });
      }
    }

    // 4. Fetch closed trade history for this copier account
    const closedLogs = await TradeLog.find({
      copierUserId: decoded.userId,
      status: 'CLOSED',
    })
      .sort({ closeTime: -1 })
      .limit(30)
      .populate('strategyId', 'traderName strategyTitle')
      .lean();

    // Helper to accurately extract broker profit or compute safe fallback
    const computeTradeProfit = (log: any): number => {
      if (log.profit !== undefined && log.profit !== null && !isNaN(Number(log.profit))) {
        return Number(Number(log.profit).toFixed(2));
      }
      if (log.realizedProfit !== undefined && log.realizedProfit !== null && !isNaN(Number(log.realizedProfit))) {
        return Number(Number(log.realizedProfit).toFixed(2));
      }
      const openP = Number(log.openPrice);
      const closeP = Number(log.closePrice);
      const lots = Number(log.lots) || 0;
      // If openPrice or closePrice is 0 or invalid, NEVER subtract 0 from closePrice!
      if (!openP || openP <= 0 || !closeP || closeP <= 0 || !lots || lots <= 0) {
        return 0.0;
      }
      const dir = log.type === 'BUY' ? 1 : -1;
      const sym = String(log.symbol || '').toUpperCase();
      // Crypto (BTC, ETH, etc.): 1 lot = 1 coin
      if (sym.includes('BTC') || sym.includes('ETH') || sym.includes('SOL') || sym.includes('USDT') || sym.includes('CRYPTO')) {
        return Number(((closeP - openP) * dir * lots).toFixed(2));
      }
      // Standard Forex (EURUSD, GBPUSD, etc.): 1 lot = 100,000 units
      if (sym.includes('EUR') || sym.includes('GBP') || sym.includes('AUD') || sym.includes('NZD') || sym.includes('USD') || sym.includes('JPY') || sym.includes('CAD') || sym.includes('CHF')) {
        return Number(((closeP - openP) * dir * lots * 100000).toFixed(2));
      }
      // Gold / Metals (XAUUSD): 1 lot = 100 oz
      if (sym.includes('XAU') || sym.includes('GOLD')) {
        return Number(((closeP - openP) * dir * lots * 100).toFixed(2));
      }
      return Number(((closeP - openP) * dir * lots).toFixed(2));
    };

    const history = closedLogs.length > 0
      ? closedLogs.map((log: any) => ({
          id: String(log._id),
          ticket: log.copierTicket || 0,
          traderName: log.strategyId?.traderName || 'Master Trader',
          strategyTitle: log.strategyId?.strategyTitle || 'Strategy',
          symbol: log.symbol,
          type: log.type,
          lots: log.lots,
          openPrice: log.openPrice,
          closePrice: log.closePrice || log.openPrice,
          profit: computeTradeProfit(log),
          openTime: log.openTime ? new Date(log.openTime).toISOString().replace('T', ' ').slice(0, 19) : '',
          closeTime: log.closeTime ? new Date(log.closeTime).toISOString().replace('T', ' ').slice(0, 19) : '',
          isAlphaSync: true,
        }))
      : brokerRecentTrades.map((rt: any) => ({
          id: String(rt.id),
          ticket: Number(rt.id),
          traderName: connectedTrader?.traderName || 'Master Trader',
          strategyTitle: connectedTrader?.strategyTitle || 'Strategy',
          symbol: rt.symbol,
          type: rt.type,
          lots: rt.lots,
          openPrice: rt.openPrice,
          closePrice: rt.closePrice,
          profit: rt.profit,
          openTime: '',
          closeTime: rt.closeTime,
          isAlphaSync: false,
        }));

    return NextResponse.json({
      account: {
        id: String(account._id),
        accountName: account.accountName || `Account #${account.login}`,
        server: account.server,
        login: account.login,
        balance,
        equity,
        marginFree,
        margin,
        currency: account.currency || 'USD',
        leverage: account.leverage || 500,
        status: account.status || 'ONLINE',
        connectedTrader,
        connectedAt: account.createdAt,
      },
      positions,
      history,
    });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Failed to fetch account details';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

export async function PUT(req: NextRequest, context: RouteContext) {
  try {
    const token = req.cookies.get('token')?.value;
    const authHeader = req.headers.get('authorization');
    const actualToken = token || (authHeader?.startsWith('Bearer ') ? authHeader.slice(7) : null);

    const decoded = actualToken ? verifyToken(actualToken) : null;
    if (!decoded) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const { id } = await context.params;
    const body = await req.json();
    const { mt5Server, mt5Login, mt5MasterPassword, accountName } = body;

    await connectToDatabase();
    const account = await CopierAccount.findOne({ _id: id, userId: decoded.userId });
    if (!account) {
      return NextResponse.json({ error: 'Account not found' }, { status: 404 });
    }

    if (mt5Server && mt5Login && mt5MasterPassword) {
      const liveBrokerData = await verifyRealMT5Credentials(
        mt5Server.trim(),
        String(mt5Login).trim(),
        String(mt5MasterPassword).trim()
      );

      if (!liveBrokerData || !liveBrokerData.success) {
        return NextResponse.json(
          { error: liveBrokerData?.error || 'Authentication failed on broker server.' },
          { status: 400 }
        );
      }

      const enc = encryptPassword(String(mt5MasterPassword).trim());
      account.server = mt5Server.trim();
      account.login = String(mt5Login).trim();
      account.encryptedPassword = enc.encrypted;
      account.iv = enc.iv;
      account.tag = enc.tag;
      account.balance = liveBrokerData.balance || 0;
      account.equity = liveBrokerData.equity || 0;
    }

    if (accountName) {
      account.accountName = accountName.trim();
    }

    await account.save();

    return NextResponse.json({
      success: true,
      message: 'Account updated successfully',
      account: {
        id: String(account._id),
        accountName: account.accountName,
        server: account.server,
        login: account.login,
      },
    });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Failed to update account';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

export async function DELETE(req: NextRequest, context: RouteContext) {
  try {
    const token = req.cookies.get('token')?.value;
    const authHeader = req.headers.get('authorization');
    const actualToken = token || (authHeader?.startsWith('Bearer ') ? authHeader.slice(7) : null);

    const decoded = actualToken ? verifyToken(actualToken) : null;
    if (!decoded) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const { id } = await context.params;
    await connectToDatabase();

    await CopierAccount.deleteOne({ _id: id, userId: decoded.userId });

    return NextResponse.json({ success: true, message: 'Account removed successfully' });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Failed to remove account';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
