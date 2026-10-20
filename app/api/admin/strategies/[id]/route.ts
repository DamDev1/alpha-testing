import { NextRequest, NextResponse } from 'next/server';
import connectToDatabase from '@/lib/mongodb';
import Strategy from '@/models/Strategy';
import { verifyToken } from '@/lib/auth';

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const token = req.cookies.get('token')?.value;
    if (!token) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const user = verifyToken(token);
    if (!user || user.role !== 'ADMIN') {
      return NextResponse.json({ error: 'Forbidden: Admin access required' }, { status: 403 });
    }

    const { id } = await context.params;
    const body = await req.json();
    const { action, rejectionReason } = body;

    if (!action || !['APPROVE', 'REJECT'].includes(action)) {
      return NextResponse.json(
        { error: 'Action must be either APPROVE or REJECT' },
        { status: 400 }
      );
    }

    await connectToDatabase();

    const updatedStatus = action === 'APPROVE' ? 'VERIFIED' : 'REJECTED';

    const strategy = await Strategy.findByIdAndUpdate(
      id,
      {
        verifiedStatus: updatedStatus,
        rejectionReason: action === 'REJECT' ? rejectionReason || 'Failed verification checks' : undefined,
      },
      { new: true }
    );

    if (!strategy) {
      return NextResponse.json({ error: 'Strategy not found' }, { status: 404 });
    }

    return NextResponse.json({
      success: true,
      strategy: {
        id: String(strategy._id),
        strategyTitle: strategy.strategyTitle,
        verifiedStatus: strategy.verifiedStatus,
        traderName: strategy.traderName,
      },
    });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Failed to update strategy';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
