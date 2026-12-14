import { withAudit } from '@/lib/audit';
import crypto from 'crypto';
import { NextRequest, NextResponse } from 'next/server';
import connectToDatabase from '@/lib/mongodb';
import Subscription from '@/models/Subscription';
import TradeLog from '@/models/TradeLog';

function safeStringEqual(a: string, b: string): boolean {
  const bufA = Buffer.from(a, 'utf8');
  const bufB = Buffer.from(b, 'utf8');
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

async function handlePOST(req: NextRequest) {
  try {
    const signature = req.headers.get('verif-hash');
    const secretHash = process.env.FLUTTERWAVE_WEBHOOK_HASH?.trim();

    if (!secretHash) {
      return NextResponse.json(
        { error: 'Webhook signature verification is not configured.' },
        { status: 503 }
      );
    }

    if (!signature || !safeStringEqual(signature, secretHash)) {
      return NextResponse.json({ error: 'Invalid webhook signature' }, { status: 401 });
    }

    const payload = await req.json();
    const event = payload.event;
    const data = payload.data;

    await connectToDatabase();

    if (event === 'charge.completed' && data.status === 'successful') {
      const flwRef = data.tx_ref || data.flw_ref;

      const sub = await Subscription.findOne({ flutterwaveRef: flwRef });
      if (sub) {
        sub.status = 'ACTIVE';
        const newExpiry = new Date();
        newExpiry.setDate(newExpiry.getDate() + 30);
        sub.expiryDate = newExpiry;
        await sub.save();
      }

      return NextResponse.json({ status: 'success', message: 'Subscription renewed' });
    }

    if (event === 'charge.failed' || event === 'subscription.cancelled') {
      const flwRef = data.tx_ref || data.flw_ref;
      const sub = await Subscription.findOne({ flutterwaveRef: flwRef });

      if (sub) {
        sub.status = 'EXPIRED';
        await sub.save();

        await TradeLog.updateMany(
          {
            subscriptionId: sub._id,
            status: 'OPEN',
          },
          {
            $set: {
              status: 'FORCE_CLOSED_EXPIRY',
              closeTime: new Date(),
            },
          }
        );
      }

      return NextResponse.json({
        status: 'success',
        message: 'Option A executed: Subscription expired and open positions force-closed',
      });
    }
    return NextResponse.json({ status: 'ignored' });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Webhook error';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

export const POST = withAudit(handlePOST);
