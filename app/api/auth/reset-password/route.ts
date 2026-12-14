import { withAudit } from '@/lib/audit';
import { NextRequest, NextResponse } from 'next/server';
import connectToDatabase from '@/lib/mongodb';
import User from '@/models/User';
import { hashPassword } from '@/lib/auth';
import { verifyOtpHash } from '@/lib/email';

async function handlePOST(req: NextRequest) {
  try {
    const body = await req.json().catch(() => ({}));
    const email = typeof body.email === 'string' ? body.email.toLowerCase().trim() : '';
    const rawOtp = String(body.otp || '').replace(/\s+/g, '').trim();
    const newPassword = typeof body.newPassword === 'string' ? body.newPassword : '';

    if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return NextResponse.json({ error: 'Please provide a valid email address.' }, { status: 400 });
    }
    if (!/^\d{6}$/.test(rawOtp)) {
      return NextResponse.json(
        { error: 'Please enter the 6-digit security code from your email.' },
        { status: 400 }
      );
    }
    if (newPassword.length < 6) {
      return NextResponse.json(
        { error: 'New password must be at least 6 characters.' },
        { status: 400 }
      );
    }

    await connectToDatabase();

    const user = await User.findOne({ email }).select(
      '+passwordResetOtpHash +passwordResetExpiresAt'
    );

    if (!user || !user.passwordResetOtpHash || !user.passwordResetExpiresAt) {
      return NextResponse.json(
        { error: 'Invalid or expired reset code. Please request a new code.' },
        { status: 400 }
      );
    }

    if (user.isSuspended) {
      return NextResponse.json(
        { error: 'Your account has been suspended by the platform administrator.' },
        { status: 403 }
      );
    }

    if (new Date() > user.passwordResetExpiresAt) {
      return NextResponse.json(
        { error: 'This reset code has expired. Please request a new 6-digit code.' },
        { status: 400 }
      );
    }

    if (!verifyOtpHash(rawOtp, user.passwordResetOtpHash)) {
      return NextResponse.json(
        { error: 'Invalid reset code. Please double-check your inbox.' },
        { status: 400 }
      );
    }

    user.password = await hashPassword(newPassword);
    user.passwordResetOtpHash = undefined;
    user.passwordResetExpiresAt = undefined;
    user.emailVerificationOtpHash = undefined;
    user.emailVerificationExpiresAt = undefined;
    if (!user.emailVerified) {
      user.emailVerified = true;
      user.emailVerifiedAt = new Date();
    }
    await user.save();

    return NextResponse.json({
      success: true,
      message: 'Your password has been updated. You can now sign in.',
    });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Failed to reset password';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

export const POST = withAudit(handlePOST);
