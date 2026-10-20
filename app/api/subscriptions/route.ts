import { NextRequest, NextResponse } from 'next/server';
import connectToDatabase from '@/lib/mongodb';
import Subscription from '@/models/Subscription';
import Strategy from '@/models/Strategy';
import { verifyToken } from '@/lib/auth';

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
      emergencyStopEquity: s.emergencyStopEquity,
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
    if (!token) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const user = verifyToken(token);
    if (!user) {
      return NextResponse.json({ error: 'Invalid session' }, { status: 401 });
    }

    await connectToDatabase();

    const body = await req.json();
    const { strategyId, lotSize, emergencyStopEquity, flutterwaveRef } = body;

    if (!strategyId || !lotSize) {
      return NextResponse.json(
        { error: 'Strategy ID and Lot Size are required' },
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

    // 80/20 Fee Calculation
    const monthlyPrice = strategy.monthlyPrice;
    const platformFee = Number((monthlyPrice * 0.20).toFixed(2));
    const traderPayout = Number((monthlyPrice * 0.80).toFixed(2));

    const startDate = new Date();
    const expiryDate = new Date();
    expiryDate.setDate(expiryDate.getDate() + 30); // 30 days active subscription

    const subscription = await Subscription.create({
      copierUserId: user.userId,
      copierEmail: user.email,
      strategyId: strategy._id,
      strategyTitle: strategy.strategyTitle,
      traderName: strategy.traderName,
      traderUserId: strategy.userId,
      mt5Server: strategy.mt5Server,
      mt5Login: strategy.mt5Login,
      lotSize: Number(lotSize),
      emergencyStopEquity: emergencyStopEquity ? Number(emergencyStopEquity) : undefined,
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
