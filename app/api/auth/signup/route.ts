import { withAudit } from '@/lib/audit';
import { NextRequest, NextResponse } from 'next/server';
import connectToDatabase from '@/lib/mongodb';
import User from '@/models/User';
import { hashPassword, signToken } from '@/lib/auth';
import { encryptPassword } from '@/lib/crypto';
import {
  generateSixDigitOtp,
  hashOtp,
  sendVerificationOtpEmail,
} from '@/lib/email';
import { UserRole } from '@/types';

async function handlePOST(req: NextRequest) {
  try {
    await connectToDatabase();

    const body = await req.json();
    const { name, email, password, role, mt5Server, mt5Login, mt5Password } = body;

    if (!name || !email || !password || !role) {
      return NextResponse.json(
        { error: 'Name, email, password, and role are required' },
        { status: 400 }
      );
    }

    if (role === 'ADMIN') {
      return NextResponse.json(
        { error: 'Admin accounts cannot be created via public registration.' },
        { status: 403 }
      );
    }

    const normalizedEmail = email.toLowerCase().trim();

    // Check if user already exists
    const existingUser = await User.findOne({ email: normalizedEmail });
    if (existingUser) {
      return NextResponse.json(
        { error: 'An account with this email already exists' },
        { status: 409 }
      );
    }

    // Hash user account password
    const passwordHash = await hashPassword(password);

    // Prepare MT5 details if provided
    let mt5Account = undefined;
    if (mt5Server && mt5Login) {
      if (role === 'COPIER' && mt5Password) {
        // Encrypt Copier Master Password with AES-256-GCM
        const encrypted = encryptPassword(mt5Password);
        mt5Account = {
          server: mt5Server,
          login: String(mt5Login),
          accountType: 'MASTER' as const,
          encryptedPassword: encrypted.encrypted,
          iv: encrypted.iv,
          tag: encrypted.tag,
          connectedAt: new Date(),
        };
      } else {
        mt5Account = {
          server: mt5Server,
          login: String(mt5Login),
          accountType: 'INVESTOR' as const,
          connectedAt: new Date(),
        };
      }
    }

    const otp = generateSixDigitOtp();
    const otpExpiresAt = new Date(Date.now() + 15 * 60 * 1000);

    // Create user in MongoDB (unverified until 6-digit OTP is confirmed)
    const newUser = await User.create({
      name,
      email: normalizedEmail,
      password: passwordHash,
      role: role as UserRole,
      emailVerified: false,
      emailVerificationOtpHash: hashOtp(otp),
      emailVerificationExpiresAt: otpExpiresAt,
      mt5Account,
    });

    await sendVerificationOtpEmail({
      to: newUser.email,
      name: newUser.name,
      role: newUser.role,
      otp,
    }).catch(() => null);

    // Generate JWT token
    const token = signToken({
      userId: String(newUser._id),
      email: newUser.email,
      name: newUser.name,
      role: newUser.role,
    });

    const response = NextResponse.json(
      {
        success: true,
        requiresVerification: true,
        user: {
          id: String(newUser._id),
          name: newUser.name,
          email: newUser.email,
          role: newUser.role,
          emailVerified: false,
          walletBalance: newUser.walletBalance || 0,
          escrowBalance: newUser.escrowBalance || 0,
          totalWithdrawn: newUser.totalWithdrawn || 0,
          mt5Account: newUser.mt5Account
            ? {
                server: newUser.mt5Account.server,
                login: newUser.mt5Account.login,
                accountType: newUser.mt5Account.accountType,
                connectedAt: newUser.mt5Account.connectedAt.toISOString(),
              }
            : undefined,
        },
      },
      { status: 201 }
    );

    // Set secure HTTP-only cookie
    response.cookies.set('token', token, {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'lax',
      path: '/',
      maxAge: 60 * 60 * 24 * 7, // 7 days
    });

    return response;
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Registration failed';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

export const POST = withAudit(handlePOST);
