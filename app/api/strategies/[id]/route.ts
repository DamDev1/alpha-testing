import { NextRequest, NextResponse } from 'next/server';
import mongoose from 'mongoose';
import connectToDatabase from '@/lib/mongodb';
import Strategy from '@/models/Strategy';
import { verifyToken } from '@/lib/auth';
import {
  formatStrategyDto,
  promoteOverdueVerifiedStrategies,
} from '@/lib/strategyVerification';

interface RouteContext {
  params: Promise<{ id: string }>;
}

export async function GET(req: NextRequest, context: RouteContext) {
  try {
    const { id } = await context.params;
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return NextResponse.json({ error: 'Invalid strategy ID' }, { status: 400 });
    }

    const token = req.cookies.get('token')?.value;
    const authHeader = req.headers.get('authorization');
    const actualToken = token || (authHeader?.startsWith('Bearer ') ? authHeader.slice(7) : null);
    const user = actualToken ? verifyToken(actualToken) : null;

    await connectToDatabase();
    await promoteOverdueVerifiedStrategies();

    const s = await Strategy.findById(id)
      .select('-encryptedInvestorPassword -iv -tag -fleetSyncKey')
      .lean();
    if (!s) {
      return NextResponse.json({ error: 'Strategy not found' }, { status: 404 });
    }

    const canViewPrivateFields = Boolean(
      user && (user.role === 'ADMIN' || String(s.userId) === user.userId)
    );

    return NextResponse.json({ strategy: formatStrategyDto(s, canViewPrivateFields) });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Failed to fetch strategy';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
