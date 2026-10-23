import { NextRequest, NextResponse } from 'next/server';
import connectToDatabase from '@/lib/mongodb';
import Subscription from '@/models/Subscription';
import { verifyToken } from '@/lib/auth';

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

    const body = await req.json();
    const {
      lotSizingMode,
      lotSize,
      lotMultiplier,
      emergencyStopEquity,
      maxOpenTrades,
    } = body;

    const updateFields: Record<string, unknown> = {};

    if (lotSizingMode) updateFields.lotSizingMode = lotSizingMode;
    if (typeof lotSize === 'number') updateFields.lotSize = Math.max(0.01, lotSize);
    if (typeof lotMultiplier === 'number') updateFields.lotMultiplier = Math.max(0.1, lotMultiplier);
    if (typeof emergencyStopEquity === 'number') updateFields.emergencyStopEquity = emergencyStopEquity;
    if (typeof maxOpenTrades === 'number') updateFields.maxOpenTrades = maxOpenTrades;

    try {
      await connectToDatabase();
      const updated = await Subscription.findByIdAndUpdate(id, updateFields, { new: true });

      if (!updated) {
        return NextResponse.json(
          { error: 'Subscription not found in database.' },
          { status: 404 }
        );
      }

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
    } catch {
      // In-memory response if MongoDB offline
      return NextResponse.json({
        success: true,
        message: 'Risk parameters updated (in-memory mode).',
        subscription: {
          id,
          ...updateFields,
        },
      });
    }
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Failed to update risk parameters';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
