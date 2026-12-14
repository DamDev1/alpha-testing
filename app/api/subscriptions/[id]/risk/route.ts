import { withAudit } from '@/lib/audit';
import { NextRequest, NextResponse } from 'next/server';
import mongoose from 'mongoose';
import connectToDatabase from '@/lib/mongodb';
import Subscription from '@/models/Subscription';
import { verifyToken } from '@/lib/auth';
import { syncFleetCopierConfig } from '@/lib/fleet';

interface RouteContext {
  params: Promise<{ id: string }>;
}

async function handlePATCH(req: NextRequest, context: RouteContext) {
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
      return NextResponse.json(
        { error: 'Subscription not found in database.' },
        { status: 404 }
      );
    }

    if (String(sub.copierUserId) !== user.userId && user.role !== 'ADMIN') {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
    }

    const body = await req.json();
    const {
      lotSizingMode,
      lotSize,
      lotMultiplier,
      emergencyStopEquity,
      maxOpenTrades,
    } = body;

    const updateFields: Record<string, unknown> = {};

    if (lotSizingMode === 'PROPORTIONAL' || lotSizingMode === 'FIXED') {
      updateFields.lotSizingMode = lotSizingMode;
    }
    if (typeof lotSize === 'number' && Number.isFinite(lotSize)) {
      updateFields.lotSize = Math.min(100, Math.max(0.01, lotSize));
    }
    if (typeof lotMultiplier === 'number' && Number.isFinite(lotMultiplier)) {
      updateFields.lotMultiplier = Math.min(20, Math.max(0.1, lotMultiplier));
    }
    if (typeof emergencyStopEquity === 'number' && Number.isFinite(emergencyStopEquity)) {
      updateFields.emergencyStopEquity = Math.max(0, emergencyStopEquity);
    }
    if (typeof maxOpenTrades === 'number' && Number.isFinite(maxOpenTrades)) {
      updateFields.maxOpenTrades = Math.min(100, Math.max(1, Math.round(maxOpenTrades)));
    }

    if (Object.keys(updateFields).length === 0) {
      return NextResponse.json(
        { error: 'No valid risk parameters provided.' },
        { status: 400 }
      );
    }

    const updated = await Subscription.findByIdAndUpdate(id, updateFields, { new: true });
    if (!updated) {
      return NextResponse.json(
        { error: 'Subscription not found in database.' },
        { status: 404 }
      );
    }

    await syncFleetCopierConfig({
      accountKey: updated.fleetAccountKey || undefined,
      copierUserId: String(updated.copierUserId),
      mt5Login: updated.mt5Login,
      mt5Server: updated.mt5Server,
    }).catch(() => null);

    return NextResponse.json({
      success: true,
      message: 'Risk parameters and lot sizing updated successfully in cloud engine.',
      subscription: {
        id: String(updated._id),
        lotSizingMode: updated.lotSizingMode,
        lotSize: updated.lotSize,
        lotMultiplier: updated.lotMultiplier,
        emergencyStopEquity: updated.emergencyStopEquity,
        maxOpenTrades: updated.maxOpenTrades,
      },
    });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Failed to update risk parameters';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

export const PATCH = withAudit(handlePATCH);
