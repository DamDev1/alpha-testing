import { withAudit } from '@/lib/audit';
import crypto from 'crypto';
import { NextRequest, NextResponse } from 'next/server';
import connectToDatabase from '@/lib/mongodb';
import User from '@/models/User';
import { comparePassword, hashPassword, signToken } from '@/lib/auth';
import {
  generateSixDigitOtp,
  hashOtp,
  sendVerificationOtpEmail,
} from '@/lib/email';

function safeStringEqual(a: string, b: string): boolean {
  const bufA = Buffer.from(a, 'utf8');
  const bufB = Buffer.from(b, 'utf8');
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

async function handlePOST(req: NextRequest) {
  try {
    const body = await req.json();
    const { email, password } = body;

    if (!email || !password) {
      return NextResponse.json(
        { error: 'Email and password are required' },
        { status: 400 }
      );
    }

    const normalizedEmail = email.toLowerCase().trim();

    // 1. Check dedicated Admin credentials only when explicitly configured via env
    const adminEmail = process.env.ADMIN_EMAIL?.toLowerCase().trim();
    const adminPassword = process.env.ADMIN_PASSWORD;

    if (
      adminEmail &&
      adminPassword &&
      normalizedEmail === adminEmail &&
      safeStringEqual(String(password), adminPassword)
    ) {
      let adminId = 'admin_master';
      let adminName = 'Platform Admin';

      try {
        await connectToDatabase();
        let adminUser = await User.findOne({ email: adminEmail });
        if (!adminUser) {
          const passwordHash = await hashPassword(adminPassword);
          adminUser = await User.create({
            name: 'Platform Admin',
            email: adminEmail,
            password: passwordHash,
            role: 'ADMIN',
          });
        } else if (adminUser.role !== 'ADMIN') {
          adminUser.role = 'ADMIN';
          await adminUser.save();
        }
        adminId = String(adminUser._id);
        adminName = adminUser.name;
      } catch {
        // Allow Admin login even if MongoDB is temporarily unreachable
      }

      const token = signToken({
        userId: adminId,
        email: adminEmail,
        name: adminName,
        role: 'ADMIN',
      });

      const response = NextResponse.json({
        success: true,
        user: {
          id: adminId,
          name: adminName,
          email: adminEmail,
          role: 'ADMIN',
          emailVerified: true,
          walletBalance: 0,
          escrowBalance: 0,
          totalWithdrawn: 0,
          notifications: [],
        },
      });

      response.cookies.set('token', token, {
        httpOnly: true,
        secure: process.env.NODE_ENV === 'production',
        sameSite: 'lax',
        path: '/',
        maxAge: 60 * 60 * 24 * 7,
      });

      return response;
    }

    // 2. Standard User (COPIER / TRADER) authentication via MongoDB
    try {
      await connectToDatabase();
    } catch {
      return NextResponse.json(
        { error: 'Database is not connected. Please verify your MONGODB_URI in .env.local to access your real account.' },
        { status: 503 }
      );
    }

    const user = await User.findOne({ email: normalizedEmail }).select('+password');

    if (!user) {
      return NextResponse.json(
        { error: 'No account found with this email. Please create an account first.' },
        { status: 404 }
      );
    }

    if (user.isSuspended) {
      return NextResponse.json(
        { error: 'Your account has been suspended by the platform administrator.' },
        { status: 403 }
      );
    }

    if (!user.password) {
      return NextResponse.json(
        { error: 'Account credentials invalid. Please reset your password.' },
        { status: 401 }
      );
    }

    const isMatch = await comparePassword(password, user.password);
    if (!isMatch) {
      return NextResponse.json(
        { error: 'Incorrect password. Please try again.' },
        { status: 401 }
      );
    }

    if (!user.emailVerified && user.role !== 'ADMIN') {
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

    const token = signToken({
      userId: String(user._id),
      email: user.email,
      name: user.name,
      role: user.role,
    });

    const isEmailVerified = user.role === 'ADMIN' ? true : Boolean(user.emailVerified);

    const response = NextResponse.json({
      success: true,
      requiresVerification: !isEmailVerified,
      user: {
        id: String(user._id),
        name: user.name,
        email: user.email,
        role: user.role,
        emailVerified: isEmailVerified,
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

    response.cookies.set('token', token, {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'lax',
      path: '/',
      maxAge: 60 * 60 * 24 * 7,
    });

    return response;
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Login failed';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

export const POST = withAudit(handlePOST);
