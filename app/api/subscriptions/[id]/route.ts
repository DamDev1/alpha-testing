import { NextRequest, NextResponse } from 'next/server';
import mongoose from 'mongoose';
import connectToDatabase from '@/lib/mongodb';
import Subscription from '@/models/Subscription';
import Strategy from '@/models/Strategy';
import CopierAccount from '@/models/CopierAccount';
import { verifyToken } from '@/lib/auth';
import {
  deprovisionCopierContainerIfIdle,
  isFleetExecutionEnabled,
  syncFleetCopierConfig,
} from '@/lib/fleet';

interface RouteContext {
  params: Promise<{ id: string }>;
}

export async function PATCH(req: NextRequest, context: RouteContext) {
  try {
    const { id } = await context.params;

    const token = req.cookies.get('token')?.value;
    const authHeader = req.headers.get('authorization');
    const actualToken = token || (authHeader?.startsWith('Bearer ') ? authHeader.slice(7) : null);

    const user = actualToken ? verifyToken(actualToken) : null;
    if (!user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    if (!mongoose.Types.ObjectId.isValid(id)) {
      return NextResponse.json({ error: 'Invalid subscription ID.' }, { status: 400 });
    }

    await connectToDatabase();

    const sub = await Subscription.findById(id);
    if (!sub) {
      return NextResponse.json({ error: 'Subscription not found.' }, { status: 404 });
    }

    if (String(sub.copierUserId) !== user.userId && user.role !== 'ADMIN') {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
    }

    if (sub.status !== 'ACTIVE') {
      return NextResponse.json(
        { error: `Subscription is already ${sub.status.toLowerCase()}.` },
        { status: 400 }
      );
    }

    sub.status = 'CANCELLED';
    await sub.save();

    const activeCount = await Subscription.countDocuments({
      strategyId: sub.strategyId,
      status: 'ACTIVE',
    });
    await Strategy.findByIdAndUpdate(sub.strategyId, { subscribersCount: activeCount });

    await CopierAccount.updateMany(
      { connectedSubscriptionId: sub._id },
      {
        $unset: {
          connectedStrategyId: '',
          connectedStrategyTitle: '',
          connectedTraderName: '',
          connectedSubscriptionId: '',
        },
      }
    );

    await syncFleetCopierConfig({
      accountKey: sub.fleetAccountKey || undefined,
      copierUserId: String(sub.copierUserId),
      mt5Login: sub.mt5Login,
      mt5Server: sub.mt5Server,
    }).catch(() => null);

    if (isFleetExecutionEnabled()) {
      await deprovisionCopierContainerIfIdle({
        copierUserId: String(sub.copierUserId),
        mt5Login: sub.mt5Login,
        mt5Server: sub.mt5Server,
        excludeSubscriptionId: String(sub._id),
      }).catch(() => null);
    }

    return NextResponse.json({
      success: true,
      message: `Subscription for "${sub.strategyTitle}" cancelled. New master trades will no longer be copied; existing open positions remain open until closed.`,
      subscription: {
        id: String(sub._id),
        status: sub.status,
      },
    });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Failed to cancel subscription';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
