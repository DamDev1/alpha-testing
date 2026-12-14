import { withAudit } from '@/lib/audit';
import { NextRequest, NextResponse } from 'next/server';
import connectToDatabase from '@/lib/mongodb';
import User from '@/models/User';
import {
  generateSixDigitOtp,
  hashOtp,
  sendPasswordResetOtpEmail,
} from '@/lib/email';

async function handlePOST(req: NextRequest) {
  try {
    const body = await req.json().catch(() => ({}));
    const email = typeof body.email === 'string' ? body.email.toLowerCase().trim() : '';

    if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return NextResponse.json(
        { error: 'Please enter a valid email address.' },
        { status: 400 }
      );
    }

    await connectToDatabase();

    const user = await User.findOne({ email });

    if (user && !user.isSuspended) {
      const otp = generateSixDigitOtp();
      user.passwordResetOtpHash = hashOtp(otp);
      user.passwordResetExpiresAt = new Date(Date.now() + 15 * 60 * 1000);
      await user.save();

      await sendPasswordResetOtpEmail({
        to: user.email,
        name: user.name,
        otp,
      }).catch(() => null);
    }

    return NextResponse.json({
      success: true,
      message:
        'If an account exists for that email, a 6-digit password reset code has been sent.',
    });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Failed to initiate password reset';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

export const POST = withAudit(handlePOST);
