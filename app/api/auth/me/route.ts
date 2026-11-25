import { NextRequest, NextResponse } from 'next/server';
import connectToDatabase from '@/lib/mongodb';
import User from '@/models/User';
import { verifyToken } from '@/lib/auth';
import {
  generateSixDigitOtp,
  hashOtp,
  sendVerificationOtpEmail,
} from '@/lib/email';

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
          emailVerified: true,
          walletBalance: 0,
          escrowBalance: 0,
          totalWithdrawn: 0,
          notifications: [],
        },
      });
    }

    await connectToDatabase();
    const user = await User.findById(payload.userId).select(
      '+emailVerificationOtpHash +emailVerificationExpiresAt'
    );

    if (!user || user.isSuspended) {
      return NextResponse.json({ user: null });
    }

    if (
      user.role !== 'ADMIN' &&
      !user.emailVerified &&
      (!user.emailVerificationOtpHash ||
        !user.emailVerificationExpiresAt ||
        new Date() > new Date(user.emailVerificationExpiresAt))
    ) {
      const otp = generateSixDigitOtp();
      user.emailVerificationOtpHash = hashOtp(otp);
      user.emailVerificationExpiresAt = new Date(Date.now() + 15 * 60 * 1000);
      await user.save();
      await sendVerificationOtpEmail({
        to: user.email,
        name: user.name,
        role: user.role,
        otp,
      }).catch(() => null);
    }

    return NextResponse.json({
      user: {
        id: String(user._id),
        name: user.name,
        email: user.email,
        role: user.role,
        emailVerified: user.role === 'ADMIN' ? true : Boolean(user.emailVerified),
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
