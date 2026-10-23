import { NextRequest, NextResponse } from 'next/server';
import connectToDatabase from '@/lib/mongodb';
import User from '@/models/User';
import Subscription from '@/models/Subscription';
import { verifyToken } from '@/lib/auth';
import { encryptPassword } from '@/lib/crypto';
import { verifyRealMT5Credentials } from '@/lib/mt5';

export async function GET(req: NextRequest) {
  try {
    const token = req.cookies.get('token')?.value;
    const authHeader = req.headers.get('authorization');
    const actualToken = token || (authHeader?.startsWith('Bearer ') ? authHeader.slice(7) : null);

    const decoded = actualToken ? verifyToken(actualToken) : null;
    if (!decoded) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    await connectToDatabase();
    const user = await User.findById(decoded.userId).lean();

    if (!user || !user.mt5Account?.server || !user.mt5Account?.login) {
      return NextResponse.json({ isConnected: false });
    }

    return NextResponse.json({
      isConnected: true,
      account: {
        server: user.mt5Account.server,
        login: user.mt5Account.login,
        connectedAt: user.mt5Account.connectedAt,
      },
    });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Failed to fetch MT5 account status';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const token = req.cookies.get('token')?.value;
    const authHeader = req.headers.get('authorization');
    const actualToken = token || (authHeader?.startsWith('Bearer ') ? authHeader.slice(7) : null);

    const decoded = actualToken ? verifyToken(actualToken) : null;
    if (!decoded) {
      return NextResponse.json({ error: 'Unauthorized. Please sign in.' }, { status: 401 });
    }

    const body = await req.json();
    const { mt5Server, mt5Login, mt5MasterPassword } = body;

    if (!mt5Server || !mt5Login || !mt5MasterPassword) {
      return NextResponse.json(
        {
          error:
            'Missing required fields. Please provide your MT5 Broker Server, Account Login ID, and Master Password.',
        },
        { status: 400 }
      );
    }

    // STRICT BROKER VALIDATION: Test credentials live on MT5 broker terminal
    const liveBrokerData = await verifyRealMT5Credentials(
      mt5Server,
      String(mt5Login),
      String(mt5MasterPassword)
    );

    if (!liveBrokerData || !liveBrokerData.success) {
      return NextResponse.json(
        {
          error:
            liveBrokerData?.error ||
            `Failed to authenticate MT5 copier account on broker server '${mt5Server}'. Please verify your Login ID and Master Password.`,
        },
        { status: 400 }
      );
    }

    await connectToDatabase();

    // Encrypt master password
    const enc = encryptPassword(String(mt5MasterPassword));

    // Save to user profile
    await User.findByIdAndUpdate(decoded.userId, {
      mt5Account: {
        server: mt5Server.trim(),
        login: String(mt5Login).trim(),
        accountType: 'MASTER',
        encryptedPassword: enc.encrypted,
        iv: enc.iv,
        tag: enc.tag,
        connectedAt: new Date(),
      },
    });

    // Also update any active subscriptions for this copier so they use the new verified credentials
    await Subscription.updateMany(
      { copierUserId: decoded.userId, status: 'ACTIVE' },
      {
        $set: {
          mt5Server: mt5Server.trim(),
          mt5Login: String(mt5Login).trim(),
          encryptedPassword: enc.encrypted,
          iv: enc.iv,
          tag: enc.tag,
        },
      }
    );

    return NextResponse.json({
      success: true,
      message: `Verified and connected to broker server '${mt5Server}'! Your copier account is ready to receive mirrored trades.`,
      account: {
        server: mt5Server.trim(),
        login: String(mt5Login).trim(),
        balance: liveBrokerData.balance,
        equity: liveBrokerData.equity,
        currency: liveBrokerData.currency,
        leverage: liveBrokerData.leverage,
      },
    });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Failed to connect MT5 copier account';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
