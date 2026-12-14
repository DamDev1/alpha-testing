import { withAudit } from '@/lib/audit';
import { NextRequest, NextResponse } from 'next/server';
import connectToDatabase from '@/lib/mongodb';
import User from '@/models/User';
import { verifyToken } from '@/lib/auth';
import {
  generateSixDigitOtp,
  hashOtp,
  sendVerificationOtpEmail,
} from '@/lib/email';

async function handlePOST(req: NextRequest) {
  try {
    const body = await req.json().catch(() => ({}));
    const rawEmail = typeof body.email === 'string' ? body.email.toLowerCase().trim() : '';

    const cookieToken = req.cookies.get('token')?.value;
    const authHeader = req.headers.get('authorization');
    const actualToken =
      cookieToken || (authHeader?.startsWith('Bearer ') ? authHeader.slice(7) : null);
    const payload = actualToken ? verifyToken(actualToken) : null;

    if (!payload && !rawEmail) {
      return NextResponse.json(
        { error: 'Email or active session is required to resend your code.' },
        { status: 400 }
      );
    }

    await connectToDatabase();

    const user = payload
      ? await User.findById(payload.userId)
      : await User.findOne({ email: rawEmail });

    if (!user) {
      return NextResponse.json({ error: 'No account found for that email.' }, { status: 404 });
    }

    if (user.isSuspended) {
      return NextResponse.json(
        { error: 'Your account has been suspended by the platform administrator.' },
        { status: 403 }
      );
    }

    if (user.emailVerified) {
      return NextResponse.json({
        success: true,
        alreadyVerified: true,
        message: 'Your email address is already verified.',
      });
    }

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

    return NextResponse.json({
      success: true,
      message: `A fresh 6-digit verification code has been sent to ${user.email}.`,
    });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Failed to resend verification code';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

export const POST = withAudit(handlePOST);
