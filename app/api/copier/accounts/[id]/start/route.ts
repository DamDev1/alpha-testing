import { withAudit } from '@/lib/audit';
import { NextRequest, NextResponse } from 'next/server';
import mongoose from 'mongoose';
import connectToDatabase from '@/lib/mongodb';
import CopierAccount from '@/models/CopierAccount';
import Subscription from '@/models/Subscription';
import { getActiveSyncAgentCount } from '@/models/SyncAgent';
import { verifyToken } from '@/lib/auth';
import { decryptPassword } from '@/lib/crypto';
import { verifyRealMT5Credentials } from '@/lib/mt5';
import {
  buildFleetAccountKey,
  generateFleetSyncKey,
  isFleetExecutionEnabled,
  provisionCopierContainer,
  syncFleetCopierConfig,
} from '@/lib/fleet';

interface RouteContext {
  params: Promise<{ id: string }>;
}

async function handlePOST(req: NextRequest, context: RouteContext) {
  try {
    const token = req.cookies.get('token')?.value;
    const authHeader = req.headers.get('authorization');
    const actualToken =
      token || (authHeader?.startsWith('Bearer ') ? authHeader.slice(7) : null);

    const decoded = actualToken ? verifyToken(actualToken) : null;
    if (!decoded) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const { id } = await context.params;
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return NextResponse.json({ error: 'Invalid account ID' }, { status: 400 });
    }

    await connectToDatabase();

    const account = await CopierAccount.findOne({
      _id: id,
      userId: decoded.userId,
    });
    if (!account) {
      return NextResponse.json(
        { error: 'MT5 account not found.' },
        { status: 404 }
      );
    }

    const activeAgents = await getActiveSyncAgentCount(decoded.userId);
    if (activeAgents === 0 && decoded.role !== 'ADMIN') {
      return NextResponse.json(
        {
          error:
            'Your Sync Agent license has expired. Renew a Sync Agent before starting MT5.',
          agentRequired: true,
        },
        { status: 403 }
      );
    }

    // Resolve encrypted password from CopierAccount or fallback to active Subscription
    let plainPassword: string | null = null;
    if (account.encryptedPassword && account.iv && account.tag) {
      try {
        plainPassword = decryptPassword(
          account.encryptedPassword,
          account.iv,
          account.tag
        );
      } catch {
        plainPassword = null;
      }
    }

    if (!plainPassword) {
      const subWithCreds = await Subscription.findOne({
        copierUserId: decoded.userId,
        mt5Login: account.login,
        mt5Server: account.server,
        encryptedPassword: { $exists: true, $ne: '' },
      })
        .sort({ updatedAt: -1 })
        .lean();

      if (
        subWithCreds?.encryptedPassword &&
        subWithCreds.iv &&
        subWithCreds.tag
      ) {
        try {
          plainPassword = decryptPassword(
            subWithCreds.encryptedPassword,
            subWithCreds.iv,
            subWithCreds.tag
          );
        } catch {
          plainPassword = null;
        }
      }
    }

    if (!plainPassword) {
      return NextResponse.json(
        {
          error:
            'Saved MT5 credentials were not found. Open Settings to re-enter your MT5 login password.',
        },
        { status: 400 }
      );
    }

    const accountKey = buildFleetAccountKey(
      'COPIER',
      account.login,
      account.server
    );
    const syncKey = account.fleetSyncKey || generateFleetSyncKey();
    if (!account.fleetSyncKey) {
      account.fleetSyncKey = syncKey;
    }

    await syncFleetCopierConfig({
      accountKey,
      copierUserId: decoded.userId,
      mt5Login: account.login,
      mt5Server: account.server,
    }).catch(() => null);

    if (isFleetExecutionEnabled()) {
      const prov = await provisionCopierContainer({
        copierUserId: decoded.userId,
        mt5Login: account.login,
        mt5Server: account.server,
        mt5MasterPassword: plainPassword,
        syncKey,
        accountKey,
        startupSymbol: account.defaultSymbol,
      });

      if (!prov.ok && !prov.skipped) {
        account.fleetStatus = 'ERROR';
        await account.save().catch(() => null);
        return NextResponse.json(
          {
            error:
              prov.error ||
              'Could not reach the MT5 Fleet server to start your agent. Please try again in a moment.',
          },
          { status: 502 }
        );
      }

      const nextStatus = prov.status || 'RUNNING';
      account.fleetNodeId = prov.nodeId || account.fleetNodeId;
      account.fleetContainerId = prov.containerId || account.fleetContainerId;
      account.fleetStatus = nextStatus;
      account.status = 'ONLINE';
      account.lastSyncTime = new Date();
      await account.save();

      await Subscription.updateMany(
        {
          copierUserId: decoded.userId,
          mt5Login: account.login,
          status: 'ACTIVE',
        },
        {
          $set: {
            fleetAccountKey: accountKey,
            fleetNodeId: account.fleetNodeId,
            fleetStatus: nextStatus,
          },
        }
      ).catch(() => null);

      return NextResponse.json({
        success: true,
        status: nextStatus,
        message: `Agent started! MT5 #${account.login} is booting back online.`,
      });
    }

    // Legacy worker fallback: re-verify MT5 handshake and mark ONLINE
    const live = await verifyRealMT5Credentials(
      account.server,
      account.login,
      plainPassword
    );
    if (!live || !live.success) {
      return NextResponse.json(
        {
          error:
            live?.error ||
            `Failed to reconnect MT5 #${account.login} on ${account.server}.`,
        },
        { status: 400 }
      );
    }

    account.status = 'ONLINE';
    account.balance = live.balance ?? account.balance;
    account.equity = live.equity ?? account.equity;
    account.lastSyncTime = new Date();
    await account.save();

    return NextResponse.json({
      success: true,
      status: 'RUNNING',
      message: `MT5 #${account.login} reconnected successfully.`,
    });
  } catch (error: unknown) {
    const message =
      error instanceof Error ? error.message : 'Failed to start agent';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

export const POST = withAudit(handlePOST);
