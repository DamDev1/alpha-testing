import { withAudit } from '@/lib/audit';
import { NextRequest, NextResponse } from 'next/server';
import connectToDatabase from '@/lib/mongodb';
import User from '@/models/User';
import { signToken, verifyToken } from '@/lib/auth';
import { sendWelcomeEmail, verifyOtpHash } from '@/lib/email';
import { dispatchNotification } from '@/lib/notifications';

function serializeAuthUser(user: {
  _id: unknown;
  name: string;
  email: string;
  role: 'COPIER' | 'TRADER' | 'ADMIN';
  emailVerified?: boolean;
  walletBalance?: number;
  escrowBalance?: number;
  totalWithdrawn?: number;
  payoutBank?: string;
  payoutAccount?: string;
  notifications?: unknown[];
  mt5Account?: {
    server?: string;
    login?: string;
    accountType?: 'INVESTOR' | 'MASTER';
    connectedAt?: Date;
  };
}) {
  return {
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
    mt5Account: user.mt5Account?.server
      ? {
          server: user.mt5Account.server,
          login: user.mt5Account.login,
          accountType: user.mt5Account.accountType,
          connectedAt: user.mt5Account.connectedAt?.toISOString(),
        }
      : undefined,
  };
}

async function handlePOST(req: NextRequest) {
  try {
    const body = await req.json().catch(() => ({}));
    const rawOtp = String(body.otp || '').replace(/\s+/g, '').trim();
    const rawEmail = typeof body.email === 'string' ? body.email.toLowerCase().trim() : '';

    if (!/^\d{6}$/.test(rawOtp)) {
      return NextResponse.json(
        { error: 'Please enter the 6-digit verification code sent to your email.' },
        { status: 400 }
      );
    }

    const cookieToken = req.cookies.get('token')?.value;
    const authHeader = req.headers.get('authorization');
    const actualToken =
      cookieToken || (authHeader?.startsWith('Bearer ') ? authHeader.slice(7) : null);
    const payload = actualToken ? verifyToken(actualToken) : null;

    if (!payload && !rawEmail) {
      return NextResponse.json(
        { error: 'Your session expired. Please sign in again to verify your email.' },
        { status: 401 }
      );
    }

    await connectToDatabase();

    const user = payload
      ? await User.findById(payload.userId).select(
          '+emailVerificationOtpHash +emailVerificationExpiresAt'
        )
      : await User.findOne({ email: rawEmail }).select(
          '+emailVerificationOtpHash +emailVerificationExpiresAt'
        );

    if (!user) {
      return NextResponse.json({ error: 'Account not found.' }, { status: 404 });
    }

    if (user.isSuspended) {
      return NextResponse.json(
        { error: 'Your account has been suspended by the platform administrator.' },
        { status: 403 }
      );
    }

    if (user.emailVerified) {
      const token = signToken({
        userId: String(user._id),
        email: user.email,
        name: user.name,
        role: user.role,
      });
      const res = NextResponse.json({
        success: true,
        alreadyVerified: true,
        user: serializeAuthUser(user),
      });
      res.cookies.set('token', token, {
        httpOnly: true,
        secure: process.env.NODE_ENV === 'production',
        sameSite: 'lax',
        path: '/',
        maxAge: 60 * 60 * 24 * 7,
      });
      return res;
    }

    if (!user.emailVerificationOtpHash || !user.emailVerificationExpiresAt) {
      return NextResponse.json(
        { error: 'No active verification code found. Please click Resend Code.' },
        { status: 400 }
      );
    }

    if (new Date() > user.emailVerificationExpiresAt) {
      return NextResponse.json(
        { error: 'This verification code has expired. Please request a new 6-digit code.' },
        { status: 400 }
      );
    }

    if (!verifyOtpHash(rawOtp, user.emailVerificationOtpHash)) {
      return NextResponse.json(
        { error: 'Invalid verification code. Please check your inbox and try again.' },
        { status: 400 }
      );
    }

    user.emailVerified = true;
    user.emailVerifiedAt = new Date();
    user.emailVerificationOtpHash = undefined;
    user.emailVerificationExpiresAt = undefined;
    await user.save();

    await Promise.all([
      sendWelcomeEmail({
        to: user.email,
        name: user.name,
        role: user.role,
      }).catch(() => null),
      dispatchNotification({
        userId: String(user._id),
        email: user.email,
        title: '🎉 Welcome to Phollo!',
        message:
          user.role === 'TRADER'
            ? 'Your email is verified! Connect your live MT5 account via read-only investor credentials to start verification.'
            : 'Your email is verified! Connect your MT5 copier account and start following verified traders.',
        traderName: 'Phollo Team',
        type: 'WELCOME',
        skipEmail: true,
      }).catch(() => null),
    ]);

    const token = signToken({
      userId: String(user._id),
      email: user.email,
      name: user.name,
      role: user.role,
    });

    const response = NextResponse.json({
      success: true,
      message: 'Email verified! Welcome to Phollo.',
      user: serializeAuthUser(user),
    });

    response.cookies.set('token', token, {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'lax',
      path: '/',
      maxAge: 60 * 60 * 24 * 7,
    });

    return response;
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Email verification failed';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

export const POST = withAudit(handlePOST);
