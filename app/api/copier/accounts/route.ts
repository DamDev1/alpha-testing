import { withAudit } from '@/lib/audit';
import { NextRequest, NextResponse } from 'next/server';
import connectToDatabase from '@/lib/mongodb';
import User from '@/models/User';
import Subscription, { ISubscription } from '@/models/Subscription';
import CopierAccount from '@/models/CopierAccount';
import { getActiveSyncAgentCount, getUserSyncAgentsSummary } from '@/models/SyncAgent';
import { getPlatformSettings } from '@/models/PlatformSettings';
import { verifyToken } from '@/lib/auth';
import { encryptPassword, decryptPassword } from '@/lib/crypto';
import { verifyRealMT5Credentials } from '@/lib/mt5';
import { dispatchNotification } from '@/lib/notifications';
import { sendMt5ConnectedEmail } from '@/lib/email';
import {
  buildFleetAccountKey,
  ensureUserFleetRoomsRunning,
  generateFleetSyncKey,
  getRunningFleetAccountKeys,
  isFleetExecutionEnabled,
  provisionCopierContainer,
  syncFleetCopierConfig,
} from '@/lib/fleet';
import { CopierSnapshotDoc } from '@/types';
import mongoose from 'mongoose';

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
    if (!user) {
      return NextResponse.json({ error: 'User not found' }, { status: 404 });
    }

    const [agentSummary, settings, activeSubsCount] = await Promise.all([
      getUserSyncAgentsSummary(decoded.userId),
      getPlatformSettings(),
      Subscription.countDocuments({
        copierUserId: decoded.userId,
        status: 'ACTIVE',
        expiryDate: { $gt: new Date() },
      }),
    ]);
    const maxAllowed = agentSummary.activeCount;
    const openAgentSlots = Math.max(0, maxAllowed - activeSubsCount);
    const agentPrice = settings.syncAgentMonthlyPrice ?? 10;

    // 1. Fetch user's copier accounts
    let accounts = await CopierAccount.find({ userId: decoded.userId }).lean();

    const fleetEnabled = isFleetExecutionEnabled();
    const runningFleetKeys = fleetEnabled
      ? await getRunningFleetAccountKeys(false).catch(() => null)
      : null;

    if (fleetEnabled) {
      void ensureUserFleetRoomsRunning(decoded.userId, decoded.role).catch(() => null);
    }

    // 2. Auto-seed from existing subscriptions/user.mt5Account if CopierAccount is empty
    if (accounts.length === 0) {
      const activeSubs = await Subscription.find({
        copierUserId: decoded.userId,
        mt5Login: { $exists: true, $ne: 'Pending MT5 setup' },
      }).lean();

      const snapshotCollection = mongoose.connection.db?.collection('copier_snapshots');
      const userSnap = await snapshotCollection?.findOne({
        copierUserId: new mongoose.Types.ObjectId(decoded.userId),
      });

      for (const sub of activeSubs) {
        try {
          const subSnap = (await snapshotCollection?.findOne({
            copierUserId: new mongoose.Types.ObjectId(decoded.userId),
            copierLogin: String(sub.mt5Login),
          })) || userSnap;

          await CopierAccount.create({
            userId: decoded.userId,
            accountName: `${sub.mt5Server} Account`,
            server: sub.mt5Server,
            login: sub.mt5Login,
            encryptedPassword: sub.encryptedPassword,
            iv: sub.iv,
            tag: sub.tag,
            balance: subSnap?.balance ?? user.mt5Account?.balance ?? 0,
            equity: subSnap?.equity ?? user.mt5Account?.equity ?? 0,
            marginFree: subSnap?.marginFree ?? user.mt5Account?.marginFree ?? 0,
            currency: subSnap?.currency ?? user.mt5Account?.currency ?? 'USD',
            leverage: subSnap?.leverage ?? user.mt5Account?.leverage ?? 500,
            connectedStrategyId: sub.strategyId,
            connectedStrategyTitle: sub.strategyTitle,
            connectedTraderName: sub.traderName,
            connectedSubscriptionId: sub._id,
            status: 'ONLINE',
          });
        } catch {
          // ignore duplicate
        }
      }

      // Also check user.mt5Account
      if (user.mt5Account?.login && user.mt5Account?.server) {
        try {
          await CopierAccount.create({
            userId: decoded.userId,
            accountName: 'Primary MT5 Account',
            server: user.mt5Account.server,
            login: user.mt5Account.login,
            encryptedPassword: user.mt5Account.encryptedPassword,
            iv: user.mt5Account.iv,
            tag: user.mt5Account.tag,
            balance: userSnap?.balance ?? user.mt5Account.balance ?? 0,
            equity: userSnap?.equity ?? user.mt5Account.equity ?? 0,
            marginFree: userSnap?.marginFree ?? user.mt5Account.marginFree ?? 0,
            margin: userSnap?.margin ?? user.mt5Account.margin ?? 0,
            currency: userSnap?.currency ?? user.mt5Account.currency ?? 'USD',
            leverage: userSnap?.leverage ?? user.mt5Account.leverage ?? 500,
            status: 'ONLINE',
          });
        } catch {
          // ignore duplicate
        }
      }

      accounts = await CopierAccount.find({ userId: decoded.userId }).lean();
    }

    // 3. Enrich each account with latest live snapshot from worker
    const snapshotCollection =
      mongoose.connection.db?.collection<CopierSnapshotDoc>('copier_snapshots');
    const enriched = await Promise.all(
      accounts.map(async (acc) => {
        let snap: CopierSnapshotDoc | null = null;
        try {
          snap =
            (await snapshotCollection?.findOne({
              copierUserId: new mongoose.Types.ObjectId(decoded.userId),
              copierLogin: String(acc.login),
            })) || null;
          // Only fall back to legacy snapshot if it has no copierLogin or matches this login
          if (!snap) {
            const legacySnap = await snapshotCollection?.findOne({
              copierUserId: new mongoose.Types.ObjectId(decoded.userId),
              $or: [{ copierLogin: { $exists: false } }, { copierLogin: String(acc.login) }],
            });
            snap = legacySnap || null;
          }
        } catch {
          // ignore
        }

        let balance = snap?.balance ?? acc.balance ?? 0;
        let equity = snap?.equity ?? acc.equity ?? 0;
        let marginFree = snap?.marginFree ?? acc.marginFree ?? 0;
        const margin = snap?.margin ?? acc.margin ?? 0;
        let leverage = acc.leverage || snap?.leverage || 500;
        let currency = acc.currency || snap?.currency || 'USD';

        const isRefresh = req.nextUrl.searchParams.get('refresh') === 'true';

        // If balance is unpopulated (0) or manual refresh requested, perform real live broker sync
        if ((balance === 0 || isRefresh) && acc.encryptedPassword && acc.iv && acc.tag) {
          try {
            const plainPass = decryptPassword(acc.encryptedPassword, acc.iv, acc.tag);
            const live = await verifyRealMT5Credentials(acc.server, acc.login, plainPass);
            if (live && live.success && typeof live.balance === 'number') {
              balance = live.balance;
              equity = live.equity ?? live.balance;
              marginFree = live.equity ?? live.balance;
              leverage = live.leverage || leverage;
              currency = live.currency || currency;

              // Save to CopierAccount (preserve initialBalance)
              await CopierAccount.findByIdAndUpdate(acc._id, {
                initialBalance:
                  acc.initialBalance && acc.initialBalance > 0
                    ? acc.initialBalance
                    : live.balance,
                balance: live.balance,
                equity: live.equity,
                marginFree: live.equity,
                currency,
                leverage,
                lastSyncTime: new Date(),
              });

              // Also update linked Subscription's currentBalance & currentEquity
              await Subscription.updateMany(
                { copierUserId: decoded.userId, mt5Login: String(acc.login) },
                {
                  $set: {
                    currentBalance: live.balance,
                    currentEquity: live.equity ?? live.balance,
                  },
                }
              );

              // Save to copier_snapshots
              await snapshotCollection?.updateOne(
                { copierUserId: new mongoose.Types.ObjectId(decoded.userId), copierLogin: String(acc.login) },
                {
                  $set: {
                    copierUserId: new mongoose.Types.ObjectId(decoded.userId),
                    copierLogin: String(acc.login),
                    balance: live.balance,
                    equity: live.equity,
                    marginFree: live.equity,
                    margin: 0,
                    currency,
                    leverage,
                    updatedAt: new Date(),
                  }
                },
                { upsert: true }
              );

              // Update User.mt5Account
              await User.findByIdAndUpdate(decoded.userId, {
                'mt5Account.balance': live.balance,
                'mt5Account.equity': live.equity,
                'mt5Account.currency': currency,
                'mt5Account.leverage': leverage,
              });
            }
          } catch {
            // fallback to default
          }
        }

        const openPositionsCount = snap?.positions ? snap.positions.length : 0;
        const alphaSyncPositionsCount = snap?.positions
          ? snap.positions.filter((p) => p.isAlphaSync).length
          : 0;

        const accountKey = buildFleetAccountKey('COPIER', acc.login, acc.server);
        const hbMs = acc.fleetLastHeartbeatAt
          ? new Date(acc.fleetLastHeartbeatAt).getTime()
          : 0;
        const freshHeartbeat = hbMs > 0 && Date.now() - hbMs <= 3 * 60 * 1000;
        const fleetLiveRunning = fleetEnabled
          ? runningFleetKeys !== null
            ? runningFleetKeys.has(accountKey) || freshHeartbeat
            : freshHeartbeat || acc.fleetStatus === 'RUNNING'
          : (acc.status || 'ONLINE') === 'ONLINE';

        return {
          id: String(acc._id),
          accountName: acc.accountName || `Account #${acc.login}`,
          server: acc.server,
          login: acc.login,
          initialBalance: acc.initialBalance || balance,
          balance,
          equity,
          marginFree,
          margin,
          currency,
          leverage,
          connectedStrategyId: acc.connectedStrategyId ? String(acc.connectedStrategyId) : null,
          connectedStrategyTitle: acc.connectedStrategyTitle || null,
          connectedTraderName: acc.connectedTraderName || null,
          connectedSubscriptionId: acc.connectedSubscriptionId ? String(acc.connectedSubscriptionId) : null,
          status: acc.status || 'ONLINE',
          fleetStatus: acc.fleetStatus || 'NONE',
          fleetLiveRunning,
          openPositionsCount,
          alphaSyncPositionsCount,
          createdAt: acc.createdAt,
        };
      })
    );

    return NextResponse.json({
      accounts: enriched,
      count: enriched.length,
      maxAllowed,
      activeSubsCount,
      openAgentSlots,
      canAddMore: enriched.length < maxAllowed,
      agentPrice,
      agents: agentSummary.agents,
    });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Failed to fetch MT5 accounts';
    return NextResponse.json({ error: message, accounts: [] }, { status: 500 });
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
        { error: 'Only Copy Trader accounts can add copier MT5 accounts.' },
        { status: 403 }
      );
    }

    await connectToDatabase();
    const user = await User.findById(decoded.userId).lean();
    if (!user) {
      return NextResponse.json({ error: 'User not found' }, { status: 404 });
    }

    const [activeAgentsCount, settings, currentCount] = await Promise.all([
      getActiveSyncAgentCount(decoded.userId),
      getPlatformSettings(),
      CopierAccount.countDocuments({ userId: decoded.userId }),
    ]);
    const agentPrice = settings.syncAgentMonthlyPrice ?? 10;

    // GUARDRAIL: 0 free Sync Agents — require an active monthly Sync Agent ($10/mo) per MT5 account
    if (currentCount >= activeAgentsCount) {
      return NextResponse.json(
        {
          error:
            activeAgentsCount === 0
              ? `You need an active Sync Agent ($${agentPrice.toFixed(2)}/month) before connecting an MT5 account.`
              : `All ${activeAgentsCount} Sync Agent${activeAgentsCount === 1 ? ' is' : 's are'} currently in use. Buy another Sync Agent ($${agentPrice.toFixed(2)}/month) to connect more MT5 accounts.`,
          upgradeRequired: true,
          agentRequired: true,
          agentPrice,
        },
        { status: 403 }
      );
    }

    const body = await req.json();
    const { mt5Server, mt5Login, mt5MasterPassword, accountName, strategyId } = body;

    if (!mt5Server || !mt5Login || !mt5MasterPassword) {
      return NextResponse.json(
        { error: 'Please provide MT5 Broker Server, Account Login ID, and Master Password.' },
        { status: 400 }
      );
    }

    const existingSameMt5 = await CopierAccount.findOne({
      userId: decoded.userId,
      login: String(mt5Login).trim(),
      server: mt5Server.trim(),
    }).lean();

    if (existingSameMt5) {
      return NextResponse.json(
        {
          error: `MT5 #${String(mt5Login).trim()} on ${mt5Server.trim()} is already connected. You can reuse it across multiple Sync Agents when subscribing to additional leaders.`,
        },
        { status: 400 }
      );
    }

    // STRICT BROKER HANDSHAKE
    const liveBrokerData = await verifyRealMT5Credentials(
      mt5Server.trim(),
      String(mt5Login).trim(),
      String(mt5MasterPassword).trim()
    );

    if (!liveBrokerData || !liveBrokerData.success) {
      return NextResponse.json(
        {
          error:
            liveBrokerData?.error ||
            `Failed to authenticate MT5 account #${mt5Login} on '${mt5Server}'. Please verify your credentials.`,
        },
        { status: 400 }
      );
    }

    // Encrypt password
    const enc = encryptPassword(String(mt5MasterPassword).trim());

    // Optional connected strategy
    let subDoc: ISubscription | null = null;
    if (strategyId) {
      subDoc = await Subscription.findOne({
        copierUserId: decoded.userId,
        strategyId,
        status: 'ACTIVE',
      });
      if (subDoc) {
        subDoc.mt5Server = mt5Server.trim();
        subDoc.mt5Login = String(mt5Login).trim();
        if (liveBrokerData.defaultSymbol) {
          subDoc.defaultSymbol = liveBrokerData.defaultSymbol;
        }
        subDoc.encryptedPassword = enc.encrypted;
        subDoc.iv = enc.iv;
        subDoc.tag = enc.tag;
        await subDoc.save();
      }
    }

    const fleetSyncKey = generateFleetSyncKey();
    const fleetAccountKey = buildFleetAccountKey('COPIER', String(mt5Login), mt5Server.trim());

    const newAccount = await CopierAccount.create({
      userId: decoded.userId,
      accountName: accountName?.trim() || `Account #${mt5Login}`,
      server: mt5Server.trim(),
      login: String(mt5Login).trim(),
      defaultSymbol: liveBrokerData.defaultSymbol,
      encryptedPassword: enc.encrypted,
      iv: enc.iv,
      tag: enc.tag,
      fleetSyncKey,
      initialBalance: liveBrokerData.balance || 0,
      balance: liveBrokerData.balance || 0,
      equity: liveBrokerData.equity || 0,
      currency: liveBrokerData.currency || 'USD',
      leverage: liveBrokerData.leverage || 500,
      connectedStrategyId: subDoc ? subDoc.strategyId : undefined,
      connectedStrategyTitle: subDoc ? subDoc.strategyTitle : undefined,
      connectedTraderName: subDoc ? subDoc.traderName : undefined,
      connectedSubscriptionId: subDoc ? subDoc._id : undefined,
      status: 'ONLINE',
      lastSyncTime: new Date(),
    });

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
        mt5MasterPassword: String(mt5MasterPassword).trim(),
        syncKey: fleetSyncKey,
        accountKey: fleetAccountKey,
        startupSymbol: liveBrokerData.defaultSymbol,
      }).catch(() => null);
      if (prov && !prov.skipped) {
        newAccount.fleetNodeId = prov.nodeId;
        newAccount.fleetContainerId = prov.containerId;
        newAccount.fleetStatus = prov.ok ? prov.status || 'RUNNING' : 'ERROR';
        await newAccount.save().catch(() => null);
      }
    }

    await dispatchNotification({
      userId: decoded.userId,
      email: decoded.email,
      title: '✅ Live MT5 Copier Account Connected',
      message: `Your MT5 copier account #${mt5Login} on ${mt5Server.trim()} ($${(liveBrokerData.balance || 0).toFixed(2)}) is verified and ready for sub-second trade copying.`,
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
        strategyTitle: subDoc?.strategyTitle,
      }).catch(() => null);
    }

    return NextResponse.json({
      success: true,
      message: `Account #${mt5Login} verified and connected successfully!`,
      account: {
        id: String(newAccount._id),
        accountName: newAccount.accountName,
        server: newAccount.server,
        login: newAccount.login,
        balance: newAccount.balance,
        equity: newAccount.equity,
        status: newAccount.status,
      },
    });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Failed to connect MT5 account';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

export const GET = withAudit(handleGET);
export const POST = withAudit(handlePOST);
