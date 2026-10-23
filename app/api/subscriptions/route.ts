import { NextRequest, NextResponse } from 'next/server';
import connectToDatabase from '@/lib/mongodb';
import Subscription from '@/models/Subscription';
import Strategy from '@/models/Strategy';
import User from '@/models/User';
import CopierAccount from '@/models/CopierAccount';
import { verifyToken } from '@/lib/auth';
import { encryptPassword } from '@/lib/crypto';
import { verifyRealMT5Credentials } from '@/lib/mt5';

export async function GET(req: NextRequest) {
  try {
    const token = req.cookies.get('token')?.value;
    if (!token) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const user = verifyToken(token);
    if (!user) {
      return NextResponse.json({ error: 'Invalid session' }, { status: 401 });
    }

    await connectToDatabase();

    const filter =
      user.role === 'TRADER'
        ? { traderUserId: user.userId }
        : { copierUserId: user.userId };

    const subs = await Subscription.find(filter).sort({ createdAt: -1 }).lean();

    const formatted = subs.map((s) => ({
      id: String(s._id),
      copierUserId: String(s.copierUserId),
      copierEmail: s.copierEmail,
      strategyId: String(s.strategyId),
      strategyTitle: s.strategyTitle,
      traderName: s.traderName,
      mt5Server: s.mt5Server,
      mt5Login: s.mt5Login,
      lotSize: s.lotSize,
      lotSizingMode: s.lotSizingMode,
      lotMultiplier: s.lotMultiplier,
      emergencyStopEquity: s.emergencyStopEquity,
      maxOpenTrades: s.maxOpenTrades,
      monthlyPrice: s.monthlyPrice,
      platformFee: s.platformFee,
      traderPayout: s.traderPayout,
      status: s.status,
      startDate: s.startDate.toISOString(),
      expiryDate: s.expiryDate.toISOString(),
      flutterwaveRef: s.flutterwaveRef,
    }));

    return NextResponse.json({ subscriptions: formatted });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Failed to fetch subscriptions';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const token = req.cookies.get('token')?.value;
    const authHeader = req.headers.get('authorization');
    const actualToken = token || (authHeader?.startsWith('Bearer ') ? authHeader.slice(7) : null);

    const user = actualToken ? verifyToken(actualToken) : null;
    if (!user) {
      return NextResponse.json({ error: 'Unauthorized. Please sign in.' }, { status: 401 });
    }

    await connectToDatabase();

    const body = await req.json();
    const {
      strategyId,
      mt5Server,
      mt5Login,
      mt5MasterPassword,
      lotSizingMode,
      lotSize,
      lotMultiplier,
      emergencyStopEquity,
      maxOpenTrades,
      flutterwaveRef,
    } = body;

    if (!strategyId) {
      return NextResponse.json({ error: 'Strategy ID is required' }, { status: 400 });
    }

    if (!mt5Server || !mt5Login || !mt5MasterPassword) {
      return NextResponse.json(
        {
          error:
            'Please provide your MT5 Broker Server, Account Login ID, and Master Password.',
        },
        { status: 400 }
      );
    }

    const strategy = await Strategy.findById(strategyId);
    if (!strategy) {
      return NextResponse.json({ error: 'Strategy not found' }, { status: 404 });
    }

    if (strategy.verifiedStatus !== 'VERIFIED') {
      return NextResponse.json(
        { error: 'Cannot subscribe to an unverified strategy' },
        { status: 400 }
      );
    }

    // Phase 1 testing: 5-copier guardrail limit
    if ((strategy.subscribersCount || 0) >= 5) {
      return NextResponse.json(
        {
          error:
            'This strategy has reached its maximum quota of 5 active copiers during Phase 1 testing.',
        },
        { status: 400 }
      );
    }

    // STRICT BROKER AUTHENTICATION FOR COPIER:
    // Only real, verified credentials can connect!
    const liveBrokerData = await verifyRealMT5Credentials(
      mt5Server,
      String(mt5Login),
      String(mt5MasterPassword)
    );

    if (!liveBrokerData || !liveBrokerData.success) {
      return NextResponse.json(
        {
          error:
            liveBrokerData?.error ||
            `Failed to authenticate MT5 copier account on broker server '${mt5Server}'. Please verify your Login ID and Master Password.`,
        },
        { status: 400 }
      );
    }

    // Check CopierAccount capacity (enforce standard limit of 3 accounts)
    const existingAccount = await CopierAccount.findOne({
      userId: user.userId,
      login: String(mt5Login).trim(),
      server: mt5Server.trim(),
    });

    if (!existingAccount) {
      const userDoc = await User.findById(user.userId).lean();
      const maxAllowed = (userDoc as any)?.maxAccountsLimit || 3;
      const currentCount = await CopierAccount.countDocuments({ userId: user.userId });
      if (currentCount >= maxAllowed) {
        return NextResponse.json(
          {
            error: `You have reached your limit of ${maxAllowed} MT5 copier accounts. Please upgrade your plan to connect more accounts or use one of your existing accounts.`,
            upgradeRequired: true,
          },
          { status: 403 }
        );
      }
    }

    // 90% Trader / 10% Platform fee calculation
    const monthlyPrice = strategy.monthlyPrice;
    const platformFee = Number((monthlyPrice * 0.10).toFixed(2));
    const traderPayout = Number((monthlyPrice * 0.90).toFixed(2));

    const startDate = new Date();
    const expiryDate = new Date();
    expiryDate.setDate(expiryDate.getDate() + 30); // 30 days active subscription

    // Encrypt verified copier MT5 password
    const enc = encryptPassword(String(mt5MasterPassword));
    const encryptedCreds = {
      encrypted: enc.encrypted,
      iv: enc.iv,
      tag: enc.tag,
    };

    // Update User model with verified MT5 copier account
    await User.findByIdAndUpdate(user.userId, {
      mt5Account: {
        server: mt5Server.trim(),
        login: String(mt5Login).trim(),
        accountType: 'MASTER',
        encryptedPassword: encryptedCreds.encrypted,
        iv: encryptedCreds.iv,
        tag: encryptedCreds.tag,
        connectedAt: new Date(),
      },
    });

    const subscription = await Subscription.create({
      copierUserId: user.userId,
      copierEmail: user.email,
      strategyId: strategy._id,
      strategyTitle: strategy.strategyTitle,
      traderName: strategy.traderName,
      traderUserId: strategy.userId,
      mt5Server: mt5Server || strategy.mt5Server,
      mt5Login: mt5Login ? String(mt5Login) : 'Pending MT5 setup',
      lotSize: lotSize ? Number(lotSize) : 0.05,
      lotSizingMode: lotSizingMode || 'PROPORTIONAL',
      lotMultiplier: lotMultiplier ? Number(lotMultiplier) : 1.0,
      emergencyStopEquity: emergencyStopEquity ? Number(emergencyStopEquity) : undefined,
      maxOpenTrades: maxOpenTrades ? Number(maxOpenTrades) : 3,
      encryptedPassword: encryptedCreds.encrypted,
      iv: encryptedCreds.iv,
      tag: encryptedCreds.tag,
      monthlyPrice,
      platformFee,
      traderPayout,
      status: 'ACTIVE',
      startDate,
      expiryDate,
      flutterwaveRef: flutterwaveRef || `FLW-SUB-${Date.now()}`,
    });

    // Increment strategy subscriber count
    await Strategy.findByIdAndUpdate(strategy._id, {
      $inc: { subscribersCount: 1 },
    });

    // Create or update CopierAccount card
    if (existingAccount) {
      existingAccount.encryptedPassword = encryptedCreds.encrypted;
      existingAccount.iv = encryptedCreds.iv;
      existingAccount.tag = encryptedCreds.tag;
      existingAccount.connectedStrategyId = strategy._id;
      existingAccount.connectedStrategyTitle = strategy.strategyTitle;
      existingAccount.connectedTraderName = strategy.traderName;
      existingAccount.connectedSubscriptionId = subscription._id;
      existingAccount.status = 'ONLINE';
      if (liveBrokerData.balance) existingAccount.balance = liveBrokerData.balance;
      if (liveBrokerData.equity) existingAccount.equity = liveBrokerData.equity;
      await existingAccount.save();
    } else {
      await CopierAccount.create({
        userId: user.userId,
        accountName: `Account #${mt5Login}`,
        server: mt5Server.trim(),
        login: String(mt5Login).trim(),
        encryptedPassword: encryptedCreds.encrypted,
        iv: encryptedCreds.iv,
        tag: encryptedCreds.tag,
        balance: liveBrokerData.balance || 0,
        equity: liveBrokerData.equity || 0,
        currency: liveBrokerData.currency || 'USD',
        leverage: liveBrokerData.leverage || 500,
        connectedStrategyId: strategy._id,
        connectedStrategyTitle: strategy.strategyTitle,
        connectedTraderName: strategy.traderName,
        connectedSubscriptionId: subscription._id,
        status: 'ONLINE',
      });
    }

    return NextResponse.json(
      {
        success: true,
        subscription: {
          id: String(subscription._id),
          strategyTitle: subscription.strategyTitle,
          lotSize: subscription.lotSize,
          status: subscription.status,
          expiryDate: subscription.expiryDate.toISOString(),
          revenueSplit: {
            total: monthlyPrice,
            platformFee,
            traderPayout,
          },
        },
      },
      { status: 201 }
    );
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Subscription failed';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
