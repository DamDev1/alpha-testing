import { NextRequest, NextResponse } from 'next/server';
import connectToDatabase from '@/lib/mongodb';
import User from '@/models/User';
import { verifyToken } from '@/lib/auth';

export async function GET(req: NextRequest) {
  try {
    const token = req.cookies.get('token')?.value;

    if (!token) {
      return NextResponse.json({ user: null });
    }

    const payload = verifyToken(token);
    if (!payload) {
      return NextResponse.json({ user: null });
    }

    if (payload.role === 'ADMIN' && payload.userId === 'admin_master') {
      return NextResponse.json({
        user: {
          id: 'admin_master',
          name: payload.name || 'Platform Admin',
          email: payload.email,
          role: 'ADMIN',
          walletBalance: 0,
          escrowBalance: 0,
          totalWithdrawn: 0,
          notifications: [],
        },
      });
    }

    await connectToDatabase();
    const user = await User.findById(payload.userId);

    if (!user || user.isSuspended) {
      return NextResponse.json({ user: null });
    }

    return NextResponse.json({
      user: {
        id: String(user._id),
        name: user.name,
        email: user.email,
        role: user.role,
        walletBalance: user.walletBalance || 0,
        escrowBalance: user.escrowBalance || 0,
        totalWithdrawn: user.totalWithdrawn || 0,
        payoutBank: user.payoutBank || '',
        payoutAccount: user.payoutAccount || '',
        notifications: user.notifications || [],
        mt5Account: user.mt5Account
          ? {
              server: user.mt5Account.server,
              login: user.mt5Account.login,
              accountType: user.mt5Account.accountType,
              connectedAt: user.mt5Account.connectedAt?.toISOString(),
            }
          : undefined,
      },
    });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Auth verification error';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
