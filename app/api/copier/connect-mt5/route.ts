import { withAudit } from '@/lib/audit';
import { NextRequest, NextResponse } from 'next/server';
import connectToDatabase from '@/lib/mongodb';
import User from '@/models/User';
import Subscription from '@/models/Subscription';
import CopierAccount from '@/models/CopierAccount';
import { getActiveSyncAgentCount } from '@/models/SyncAgent';
import { getPlatformSettings } from '@/models/PlatformSettings';
import { verifyToken } from '@/lib/auth';
import { encryptPassword, decryptPassword } from '@/lib/crypto';
import { verifyRealMT5Credentials } from '@/lib/mt5';
import { dispatchNotification } from '@/lib/notifications';
import { sendMt5ConnectedEmail } from '@/lib/email';
import {
  buildFleetAccountKey,
  generateFleetSyncKey,
  isFleetExecutionEnabled,
  provisionCopierContainer,
  syncFleetCopierConfig,
} from '@/lib/fleet';
import { CopierSnapshotDoc, PopulatedStrategySummary } from '@/types';

async function handleGET(req: NextRequest) {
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

    // Fetch active subscription to see connected master trader
    const activeSub = await Subscription.findOne({
      copierUserId: decoded.userId,
      status: 'ACTIVE',
    })
      .populate('strategyId', 'traderName strategyTitle balance gainPercent monthlyPrice')
      .lean();

    // Fetch latest live snapshot from worker (includes real-time balance, equity, free margin)
    let snapshot: CopierSnapshotDoc | null = null;
    try {
      const mongoose = (await import('mongoose')).default;
      snapshot =
        (await mongoose.connection.db
          ?.collection<CopierSnapshotDoc>('copier_snapshots')
          ?.findOne({
            copierUserId: new mongoose.Types.ObjectId(decoded.userId),
          })) || null;
    } catch {
      // ignore
    }

    let balance = snapshot?.balance ?? user.mt5Account.balance ?? 0;
    let equity = snapshot?.equity ?? user.mt5Account.equity ?? 0;
    let marginFree = snapshot?.marginFree ?? user.mt5Account.marginFree ?? 0;
    const margin = snapshot?.margin ?? user.mt5Account.margin ?? 0;
    let currency = snapshot?.currency || user.mt5Account.currency || 'USD';
    let leverage = user.mt5Account.leverage || 500;

    // If balance is 0 and we have encrypted credentials, perform real live broker sync
    if (balance === 0 && user.mt5Account.encryptedPassword && user.mt5Account.iv && user.mt5Account.tag) {
      try {
        const plainPass = decryptPassword(user.mt5Account.encryptedPassword, user.mt5Account.iv, user.mt5Account.tag);
        const live = await verifyRealMT5Credentials(user.mt5Account.server, user.mt5Account.login, plainPass);
        if (live && live.success && typeof live.balance === 'number') {
          balance = live.balance;
          equity = live.equity ?? live.balance;
          marginFree = live.equity ?? live.balance;
          currency = live.currency || currency;
          leverage = live.leverage || leverage;

          await User.findByIdAndUpdate(decoded.userId, {
            'mt5Account.balance': live.balance,
            'mt5Account.equity': live.equity,
            'mt5Account.marginFree': live.equity,
            'mt5Account.currency': currency,
            'mt5Account.leverage': leverage,
          });
        }
      } catch {
        // fallback
      }
    }

    return NextResponse.json({
      isConnected: true,
      account: {
        server: user.mt5Account.server,
        login: user.mt5Account.login,
        balance,
        equity,
        marginFree,
        margin,
        currency,
        leverage,
        connectedAt: user.mt5Account.connectedAt,
        connectedTrader: activeSub ? (() => {
          const stratSummary = activeSub.strategyId as unknown as PopulatedStrategySummary | null;
          return {
            subscriptionId: String(activeSub._id),
            strategyId: String(stratSummary?._id || activeSub.strategyId),
            traderName: stratSummary?.traderName || activeSub.traderName || 'Master Trader',
            strategyTitle: stratSummary?.strategyTitle || activeSub.strategyTitle || 'Strategy',
            lotSizingMode: activeSub.lotSizingMode || 'PROPORTIONAL',
            lotMultiplier: activeSub.lotMultiplier || 1.0,
            lotSize: activeSub.lotSize || 0.05,
            emergencyStopEquity: activeSub.emergencyStopEquity || 500,
            maxOpenTrades: activeSub.maxOpenTrades || 3,
            expiryDate: activeSub.expiryDate,
          };
        })() : null,
      },
    });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Failed to fetch MT5 account status';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

async function handlePOST(req: NextRequest) {
  try {
    const token = req.cookies.get('token')?.value;
    const authHeader = req.headers.get('authorization');
    const actualToken = token || (authHeader?.startsWith('Bearer ') ? authHeader.slice(7) : null);

    const decoded = actualToken ? verifyToken(actualToken) : null;
    if (!decoded) {
      return NextResponse.json({ error: 'Unauthorized. Please sign in.' }, { status: 401 });
    }
    if (decoded.role !== 'COPIER' && decoded.role !== 'ADMIN') {
      return NextResponse.json(
        { error: 'Only Copy Trader accounts can link copier MT5 accounts.' },
        { status: 403 }
      );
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

    await connectToDatabase();

    // Enforce 0-free Sync Agent requirement before dialing broker if this is a brand-new MT5 account
    const existingPair = await CopierAccount.findOne({
      userId: decoded.userId,
      login: String(mt5Login).trim(),
      server: mt5Server.trim(),
    })
      .select('_id')
      .lean();

    if (!existingPair) {
      const [activeAgentsCount, currentCount, settings] = await Promise.all([
        getActiveSyncAgentCount(decoded.userId),
        CopierAccount.countDocuments({ userId: decoded.userId }),
        getPlatformSettings(),
      ]);
      const agentPrice = settings.syncAgentMonthlyPrice ?? 10;
      if (currentCount >= activeAgentsCount) {
        return NextResponse.json(
          {
            error:
              activeAgentsCount === 0
                ? `You need an active Sync Agent ($${agentPrice.toFixed(2)}/month) before connecting an MT5 account.`
                : `All ${activeAgentsCount} Sync Agent${activeAgentsCount === 1 ? ' is' : 's are'} currently in use. Buy another Sync Agent ($${agentPrice.toFixed(2)}/month) to connect another MT5 account.`,
            upgradeRequired: true,
            agentRequired: true,
            agentPrice,
          },
          { status: 403 }
        );
      }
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

    // Encrypt master password
    const enc = encryptPassword(String(mt5MasterPassword));

    // Save to user profile with real live broker balance
    await User.findByIdAndUpdate(decoded.userId, {
      mt5Account: {
        server: mt5Server.trim(),
        login: String(mt5Login).trim(),
        accountType: 'MASTER',
        encryptedPassword: enc.encrypted,
        iv: enc.iv,
        tag: enc.tag,
        balance: liveBrokerData.balance || 0,
        equity: liveBrokerData.equity || liveBrokerData.balance || 0,
        marginFree: liveBrokerData.equity || liveBrokerData.balance || 0,
        margin: 0,
        currency: liveBrokerData.currency || 'USD',
        leverage: liveBrokerData.leverage || 500,
        connectedAt: new Date(),
      },
    });

    // Also upsert into CopierAccount
    const existingCopierAcc = await CopierAccount.findOne({
      userId: decoded.userId,
      login: String(mt5Login).trim(),
      server: mt5Server.trim(),
    }).select('fleetSyncKey').lean();
    const fleetSyncKey = existingCopierAcc?.fleetSyncKey || generateFleetSyncKey();
    const fleetAccountKey = buildFleetAccountKey('COPIER', String(mt5Login), mt5Server.trim());

    const upsertedAcc = await CopierAccount.findOneAndUpdate(
      { userId: decoded.userId, login: String(mt5Login).trim(), server: mt5Server.trim() },
      {
        $set: {
          userId: decoded.userId,
          accountName: `Account #${mt5Login}`,
          server: mt5Server.trim(),
          login: String(mt5Login).trim(),
          ...(liveBrokerData.defaultSymbol ? { defaultSymbol: liveBrokerData.defaultSymbol } : {}),
          encryptedPassword: enc.encrypted,
          iv: enc.iv,
          tag: enc.tag,
          fleetSyncKey,
          balance: liveBrokerData.balance || 0,
          equity: liveBrokerData.equity || liveBrokerData.balance || 0,
          marginFree: liveBrokerData.equity || liveBrokerData.balance || 0,
          currency: liveBrokerData.currency || 'USD',
          leverage: liveBrokerData.leverage || 500,
          status: 'ONLINE',
          lastSyncTime: new Date(),
        }
      },
      { upsert: true, new: true }
    );

    // Also update any active subscriptions for this copier so they use the new verified credentials
    await Subscription.updateMany(
      { copierUserId: decoded.userId, status: 'ACTIVE' },
      {
        $set: {
          mt5Server: mt5Server.trim(),
          mt5Login: String(mt5Login).trim(),
          ...(liveBrokerData.defaultSymbol ? { defaultSymbol: liveBrokerData.defaultSymbol } : {}),
          encryptedPassword: enc.encrypted,
          iv: enc.iv,
          tag: enc.tag,
          fleetAccountKey,
        },
      }
    );

    await syncFleetCopierConfig({
      accountKey: fleetAccountKey,
      copierUserId: decoded.userId,
      mt5Login: String(mt5Login),
      mt5Server: mt5Server.trim(),
    }).catch(() => null);

    if (isFleetExecutionEnabled()) {
      const prov = await provisionCopierContainer({
        copierUserId: decoded.userId,
        mt5Login: String(mt5Login),
        mt5Server: mt5Server.trim(),
        mt5MasterPassword: String(mt5MasterPassword),
        syncKey: fleetSyncKey,
        accountKey: fleetAccountKey,
        startupSymbol: liveBrokerData.defaultSymbol || upsertedAcc?.defaultSymbol,
      }).catch(() => null);
      if (prov && !prov.skipped && upsertedAcc) {
        await CopierAccount.findByIdAndUpdate(upsertedAcc._id, {
          fleetNodeId: prov.nodeId,
          fleetContainerId: prov.containerId,
          fleetStatus: prov.ok ? prov.status || 'RUNNING' : 'ERROR',
        }).catch(() => null);
      }
    }

    await dispatchNotification({
      userId: decoded.userId,
      email: decoded.email,
      title: '✅ Live MT5 Copier Account Connected',
      message: `Your MT5 copier account #${mt5Login} on ${mt5Server.trim()} ($${(liveBrokerData.balance || 0).toFixed(2)}) is verified and ready for automated trade copying.`,
      traderName: 'Phollo Copier',
      type: 'MT5_CONNECTED',
      skipEmail: Boolean(decoded.email),
    }).catch(() => null);

    if (decoded.email) {
      await sendMt5ConnectedEmail({
        to: decoded.email,
        name: decoded.name || 'Copy Trader',
        role: 'COPIER',
        server: mt5Server.trim(),
        login: String(mt5Login).trim(),
        balance: liveBrokerData.balance || 0,
      }).catch(() => null);
    }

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

export const GET = withAudit(handleGET);
export const POST = withAudit(handlePOST);
