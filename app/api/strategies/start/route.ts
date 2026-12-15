import { withAudit } from '@/lib/audit';
import { NextRequest, NextResponse } from 'next/server';
import connectToDatabase from '@/lib/mongodb';
import Strategy from '@/models/Strategy';
import { verifyToken } from '@/lib/auth';
import { decryptPassword } from '@/lib/crypto';
import {
  generateFleetSyncKey,
  isFleetExecutionEnabled,
  provisionMasterContainer,
} from '@/lib/fleet';

async function handlePOST(req: NextRequest) {
  try {
    const token = req.cookies.get('token')?.value;
    const authHeader = req.headers.get('authorization');
    const actualToken =
      token || (authHeader?.startsWith('Bearer ') ? authHeader.slice(7) : null);

    const decoded = actualToken ? verifyToken(actualToken) : null;
    if (!decoded) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }
    if (decoded.role !== 'TRADER' && decoded.role !== 'ADMIN') {
      return NextResponse.json(
        { error: 'Only Leader accounts can start a strategy MT5 terminal.' },
        { status: 403 }
      );
    }

    await connectToDatabase();
    const body = await req.json().catch(() => ({}));
    const requestedStrategyId =
      typeof body.strategyId === 'string' ? body.strategyId.trim() : '';

    const strategy = requestedStrategyId
      ? await Strategy.findOne({
          _id: requestedStrategyId,
          ...(decoded.role === 'ADMIN' ? {} : { userId: decoded.userId }),
        })
      : await Strategy.findOne({ userId: decoded.userId }).sort({
          createdAt: -1,
        });

    if (!strategy) {
      return NextResponse.json(
        { error: 'Strategy not found.' },
        { status: 404 }
      );
    }

    if (
      !strategy.encryptedInvestorPassword ||
      !strategy.iv ||
      !strategy.tag
    ) {
      return NextResponse.json(
        {
          error:
            'Saved investor password is missing. Reconnect your MT5 account from My Strategy.',
        },
        { status: 400 }
      );
    }

    let plainInvestorPassword: string;
    try {
      plainInvestorPassword = decryptPassword(
        strategy.encryptedInvestorPassword,
        strategy.iv,
        strategy.tag
      );
    } catch {
      return NextResponse.json(
        {
          error:
            'Could not decrypt saved investor password. Please reconnect your MT5 account.',
        },
        { status: 400 }
      );
    }

    const syncKey = strategy.fleetSyncKey || generateFleetSyncKey();
    if (!strategy.fleetSyncKey) {
      strategy.fleetSyncKey = syncKey;
    }

    if (isFleetExecutionEnabled()) {
      const prov = await provisionMasterContainer({
        strategyId: String(strategy._id),
        mt5Login: strategy.mt5Login,
        mt5Server: strategy.mt5Server,
        mt5InvestorPassword: plainInvestorPassword,
        syncKey,
        traderUserId: String(strategy.userId),
        startupSymbol:
          strategy.defaultSymbol || strategy.ownershipChallenge?.symbol,
      });

      if (!prov.ok && !prov.skipped) {
        strategy.fleetStatus = 'ERROR';
        await strategy.save().catch(() => null);
        return NextResponse.json(
          {
            error:
              prov.error ||
              'Could not reach the MT5 Fleet server to start your strategy listener.',
          },
          { status: 502 }
        );
      }

      strategy.fleetNodeId = prov.nodeId || strategy.fleetNodeId;
      strategy.fleetContainerId = prov.containerId || strategy.fleetContainerId;
      strategy.fleetStatus = prov.status || 'RUNNING';
      await strategy.save();

      return NextResponse.json({
        success: true,
        status: strategy.fleetStatus,
        message: `MT5 #${strategy.mt5Login} started and watching your trades again.`,
      });
    }

    return NextResponse.json({
      success: true,
      status: 'RUNNING',
      message: `MT5 #${strategy.mt5Login} sync triggered.`,
    });
  } catch (error: unknown) {
    const message =
      error instanceof Error ? error.message : 'Failed to start MT5 listener';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

export const POST = withAudit(handlePOST);
