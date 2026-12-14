import { withAudit } from '@/lib/audit';
import crypto from 'crypto';
import { NextRequest, NextResponse } from 'next/server';
import connectToDatabase from '@/lib/mongodb';
import Subscription from '@/models/Subscription';
import Strategy from '@/models/Strategy';
import CopierAccount from '@/models/CopierAccount';
import { forcePromoteOverdueVerifiedStrategies } from '@/lib/strategyVerification';
import {
  bootstrapActiveFleetRooms,
  deprovisionCopierContainerIfIdle,
  isFleetExecutionEnabled,
  syncFleetCopierConfig,
} from '@/lib/fleet';

export const dynamic = 'force-dynamic';

function isAuthorizedCron(req: NextRequest): { ok: boolean; misconfigured?: boolean } {
  const expected = process.env.CRON_SECRET?.trim();
  if (!expected) {
    return { ok: false, misconfigured: true };
  }

  const authHeader = req.headers.get('authorization');
  const bearerToken = authHeader?.startsWith('Bearer ') ? authHeader.slice(7).trim() : '';
  const customHeader = req.headers.get('x-cron-secret')?.trim() || '';
  const provided = bearerToken || customHeader;

  if (!provided) {
    return { ok: false };
  }

  const a = Buffer.from(provided, 'utf8');
  const b = Buffer.from(expected, 'utf8');
  if (a.length !== b.length) {
    return { ok: false };
  }

  return { ok: crypto.timingSafeEqual(a, b) };
}

async function runMaintenance(req: NextRequest) {
  const auth = isAuthorizedCron(req);
  if (auth.misconfigured) {
    return NextResponse.json(
      { error: 'CRON_SECRET is not configured on the server.' },
      { status: 503 }
    );
  }
  if (!auth.ok) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  await connectToDatabase();

  const now = new Date();
  const promotedStrategies = await forcePromoteOverdueVerifiedStrategies();

  // Sweep active subscriptions whose 30-day cycle has expired
  const expiredSubs = await Subscription.find({
    status: 'ACTIVE',
    expiryDate: { $lte: now },
  })
    .select('_id strategyId copierUserId mt5Login mt5Server')
    .lean();

  let expiredSubscriptions = 0;
  let deprovisionedContainers = 0;

  if (expiredSubs.length > 0) {
    const expiredIds = expiredSubs.map((s) => s._id);
    const updateRes = await Subscription.updateMany(
      { _id: { $in: expiredIds }, status: 'ACTIVE' },
      { $set: { status: 'EXPIRED' } }
    );
    expiredSubscriptions = updateRes.modifiedCount ?? expiredIds.length;

    await CopierAccount.updateMany(
      { connectedSubscriptionId: { $in: expiredIds } },
      {
        $unset: {
          connectedStrategyId: '',
          connectedStrategyTitle: '',
          connectedTraderName: '',
          connectedSubscriptionId: '',
        },
      }
    );

    // Recompute subscribersCount per affected strategy
    const affectedStrategyIds = Array.from(
      new Set(expiredSubs.map((s) => String(s.strategyId)).filter(Boolean))
    );
    await Promise.all(
      affectedStrategyIds.map(async (sid) => {
        const activeCount = await Subscription.countDocuments({
          strategyId: sid,
          status: 'ACTIVE',
        });
        await Strategy.findByIdAndUpdate(sid, { subscribersCount: activeCount });
      })
    );

    // Notify Signal Server & deprovision idle copier containers in fleet mode
    const uniqueAccounts = new Map<
      string,
      { copierUserId: string; mt5Login: string; mt5Server: string }
    >();
    for (const sub of expiredSubs) {
      const key = `${String(sub.copierUserId)}|${sub.mt5Login}|${sub.mt5Server}`;
      if (!uniqueAccounts.has(key)) {
        uniqueAccounts.set(key, {
          copierUserId: String(sub.copierUserId),
          mt5Login: sub.mt5Login,
          mt5Server: sub.mt5Server,
        });
      }
    }

    for (const acc of uniqueAccounts.values()) {
      await syncFleetCopierConfig(acc).catch(() => null);
      if (isFleetExecutionEnabled()) {
        const res = await deprovisionCopierContainerIfIdle(acc).catch(() => ({
          deprovisioned: false,
          activeRemaining: 0,
        }));
        if (res.deprovisioned) {
          deprovisionedContainers += 1;
        }
      }
    }
  }

  const fleetBootstrap = isFleetExecutionEnabled()
    ? await bootstrapActiveFleetRooms().catch(() => null)
    : null;

  return NextResponse.json({
    ok: true,
    promotedStrategies,
    expiredSubscriptions,
    deprovisionedContainers,
    ...(fleetBootstrap ? { fleetBootstrap } : {}),
    timestamp: now.toISOString(),
  });
}

async function handleGET(req: NextRequest) {
  try {
    return await runMaintenance(req);
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Maintenance cron failed';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

async function handlePOST(req: NextRequest) {
  try {
    return await runMaintenance(req);
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Maintenance cron failed';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

export const GET = withAudit(handleGET);
export const POST = withAudit(handlePOST);
