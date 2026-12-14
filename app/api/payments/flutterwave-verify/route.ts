import { withAudit } from '@/lib/audit';
import { NextRequest, NextResponse } from 'next/server';
import connectToDatabase from '@/lib/mongodb';
import Strategy from '@/models/Strategy';
import { getPlatformSettings } from '@/models/PlatformSettings';
import { verifyToken } from '@/lib/auth';

async function handlePOST(req: NextRequest) {
  try {
    const token = req.cookies.get('token')?.value;
    const authHeader = req.headers.get('authorization');
    const actualToken = token || (authHeader?.startsWith('Bearer ') ? authHeader.slice(7) : null);
    const user = actualToken ? verifyToken(actualToken) : null;

    if (!user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const body = await req.json();
    const { transaction_id, tx_ref, strategyId } = body;

    if (!transaction_id && !tx_ref) {
      return NextResponse.json(
        { error: 'Missing transaction_id or tx_ref parameter' },
        { status: 400 }
      );
    }

    await connectToDatabase();

    // Verify strategy exists and hasn't exceeded configured max copiers limit
    if (strategyId) {
      const [strategy, settings] = await Promise.all([
        Strategy.findById(strategyId),
        getPlatformSettings(),
      ]);
      if (strategy && (strategy.subscribersCount || 0) >= settings.maxCopiersPerTrader) {
        return NextResponse.json(
          {
            error: `This strategy has reached its ${settings.maxCopiersPerTrader}-copier maximum capacity.`,
          },
          { status: 400 }
        );
      }
    }

    const secretKey = process.env.FLUTTERWAVE_SECRET_KEY?.trim();

    if (secretKey) {
      if (!transaction_id) {
        return NextResponse.json(
          { verified: false, error: 'Missing Flutterwave transaction_id' },
          { status: 400 }
        );
      }

      try {
        const txIdClean = encodeURIComponent(String(transaction_id).trim());
        const flwResponse = await fetch(
          `https://api.flutterwave.com/v3/transactions/${txIdClean}/verify`,
          {
            method: 'GET',
            headers: {
              'Content-Type': 'application/json',
              Authorization: `Bearer ${secretKey}`,
            },
          }
        );

        const flwData = await flwResponse.json();

        if (
          flwResponse.ok &&
          flwData.status === 'success' &&
          flwData.data?.status === 'successful'
        ) {
          return NextResponse.json({
            verified: true,
            transaction_id: flwData.data.id,
            tx_ref: flwData.data.tx_ref,
            amount: flwData.data.amount,
            currency: flwData.data.currency,
            customer: flwData.data.customer,
            message: 'Flutterwave payment verified successfully',
          });
        }

        return NextResponse.json(
          {
            verified: false,
            error: flwData.message || 'Payment verification failed at Flutterwave gateway',
          },
          { status: 400 }
        );
      } catch (err: unknown) {
        console.error('Flutterwave API connection error:', err);
        return NextResponse.json(
          {
            verified: false,
            error: 'Could not reach Flutterwave verification gateway.',
          },
          { status: 502 }
        );
      }
    }

    if (process.env.NODE_ENV === 'production') {
      return NextResponse.json(
        { verified: false, error: 'Flutterwave secret key is not configured.' },
        { status: 503 }
      );
    }

    // Development sandbox mode only when FLUTTERWAVE_SECRET_KEY is not configured
    return NextResponse.json({
      verified: true,
      transaction_id: transaction_id || `sim_${Date.now()}`,
      tx_ref: tx_ref || `FLW-TX-${Date.now()}`,
      status: 'successful',
      isSandbox: true,
      message: 'Verified via development sandbox / test mode',
    });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Verification failed';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

export const POST = withAudit(handlePOST);
