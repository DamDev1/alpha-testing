import { withAudit } from '@/lib/audit';
import { NextRequest, NextResponse } from 'next/server';
import connectToDatabase from '@/lib/mongodb';
import User from '@/models/User';
import Strategy from '@/models/Strategy';
import { verifyToken } from '@/lib/auth';

const PLACEHOLDER_BANK_NAMES = new Set(['pending bank', 'default bank']);
const PLACEHOLDER_ACCOUNTS = new Set(['0000000000', 'pending account']);

function cleanBankField(val: unknown, isAccount: boolean): string {
  const trimmed = String(val ?? '').trim();
  if (!trimmed) return '';
  const lower = trimmed.toLowerCase();
  if (isAccount ? PLACEHOLDER_ACCOUNTS.has(lower) : PLACEHOLDER_BANK_NAMES.has(lower)) {
    return '';
  }
  return trimmed;
}

async function handlePATCH(req: NextRequest) {
  try {
    const cookieToken = req.cookies.get('token')?.value;
    const authHeader = req.headers.get('authorization');
    const bearerToken = authHeader?.startsWith('Bearer ') ? authHeader.slice(7) : null;
    const token = cookieToken || bearerToken;

    const payload = token ? verifyToken(token) : null;
    if (!payload) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const body = await req.json().catch(() => ({}));
    const rawName = typeof body.name === 'string' ? body.name.trim() : undefined;
    const hasBankFields = body.payoutBank !== undefined || body.payoutAccount !== undefined;

    await connectToDatabase();
    const user = await User.findById(payload.userId);
    if (!user) {
      return NextResponse.json({ error: 'User not found' }, { status: 404 });
    }

    if (rawName !== undefined) {
      if (rawName.length < 2) {
        return NextResponse.json(
          { error: 'Full name must be at least 2 characters.' },
          { status: 400 }
        );
      }
      user.name = rawName;
    }

    if (user.role === 'TRADER' && hasBankFields) {
      const nextBank = cleanBankField(body.payoutBank, false);
      const nextAccount = cleanBankField(body.payoutAccount, true);

      if ((nextBank && !nextAccount) || (!nextBank && nextAccount)) {
        return NextResponse.json(
          { error: 'Please provide both Bank Name and Account Number.' },
          { status: 400 }
        );
      }

      user.payoutBank = nextBank;
      user.payoutAccount = nextAccount;

      await Strategy.updateMany(
        { userId: user._id },
        {
          $set: {
            payoutBank: nextBank || 'Pending Bank',
            payoutAccount: nextAccount || '0000000000',
          },
        }
      );
    }

    await user.save();

    return NextResponse.json({
      success: true,
      message: 'Settings updated successfully!',
      user: {
        id: String(user._id),
        name: user.name,
        email: user.email,
        role: user.role,
        payoutBank: user.payoutBank || '',
        payoutAccount: user.payoutAccount || '',
      },
    });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Failed to update settings';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

export const PATCH = withAudit(handlePATCH);
