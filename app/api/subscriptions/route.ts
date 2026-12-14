import { withAudit } from '@/lib/audit';
import { NextRequest, NextResponse } from 'next/server';
import connectToDatabase from '@/lib/mongodb';
import Subscription from '@/models/Subscription';
import Strategy from '@/models/Strategy';
import User from '@/models/User';
import CopierAccount from '@/models/CopierAccount';
import { getActiveSyncAgentCount } from '@/models/SyncAgent';
import WalletTransaction from '@/models/WalletTransaction';
import { getPlatformSettings } from '@/models/PlatformSettings';
import { verifyToken } from '@/lib/auth';
import { encryptPassword } from '@/lib/crypto';
import { verifyRealMT5Credentials } from '@/lib/mt5';
import { dispatchNotification } from '@/lib/notifications';
import {
  buildFleetAccountKey,
  generateFleetSyncKey,
  isFleetExecutionEnabled,
  provisionCopierContainer,
  syncFleetCopierConfig,
} from '@/lib/fleet';

async function handleGET(req: NextRequest) {
  try {
    const token = req.cookies.get('token')?.value;
    if (!token) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const user = verifyToken(token);
    if (!user) {
      return NextResponse.json({ error: 'Invalid session' }, { status: 401 });
    }

    await connectToDatabase();

    const filter =
      user.role === 'ADMIN'
        ? {}
        : user.role === 'TRADER'
        ? { traderUserId: user.userId }
        : { copierUserId: user.userId };

    const subs = await Subscription.find(filter).sort({ createdAt: -1 }).lean();

    // Enrich with latest live balance/equity from CopierAccount
    const copierIds = Array.from(
      new Set(subs.map((s) => String(s.copierUserId)).filter(Boolean))
    );
    const copierAccounts = await CopierAccount.find({
      userId: { $in: copierIds },
    }).lean();

    const accountMap = new Map<string, { initialBalance: number; balance: number; equity: number }>();
    for (const acc of copierAccounts) {
      const key = `${String(acc.userId)}_${String(acc.login).trim()}`;
      accountMap.set(key, {
        initialBalance: acc.initialBalance || acc.balance || 0,
        balance: acc.balance || 0,
        equity: acc.equity || acc.balance || 0,
      });
    }

    const formatted = subs.map((s) => {
      const key = `${String(s.copierUserId)}_${String(s.mt5Login).trim()}`;
      const liveAcc = accountMap.get(key);
      const initialBalance = s.initialBalance || liveAcc?.initialBalance || liveAcc?.balance || 0;
      const currentBalance = liveAcc?.balance ?? s.currentBalance ?? initialBalance;
      const currentEquity = liveAcc?.equity ?? s.currentEquity ?? currentBalance;

      return {
        id: String(s._id),
        copierUserId: String(s.copierUserId),
        copierEmail: s.copierEmail,
        strategyId: String(s.strategyId),
        strategyTitle: s.strategyTitle,
        traderName: s.traderName,
        mt5Server: s.mt5Server,
        mt5Login: s.mt5Login,
        initialBalance,
        currentBalance,
        currentEquity,
        lotSize: s.lotSize,
        lotSizingMode: s.lotSizingMode,
        lotMultiplier: s.lotMultiplier,
        emergencyStopEquity: s.emergencyStopEquity,
        maxOpenTrades: s.maxOpenTrades,
        monthlyPrice: s.monthlyPrice,
        platformFee: s.platformFee,
        traderPayout: s.traderPayout,
        status: s.status,
        escrowStatus: s.escrowStatus || 'LOCKED',
        cycleNetProfit: s.cycleNetProfit || 0,
        refundedAt: s.refundedAt ? new Date(s.refundedAt).toISOString() : undefined,
        refundReason: s.refundReason,
        startDate: s.startDate.toISOString(),
        expiryDate: s.expiryDate.toISOString(),
        flutterwaveRef: s.flutterwaveRef,
      };
    });

    return NextResponse.json({ subscriptions: formatted });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Failed to fetch subscriptions';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

async function handlePOST(req: NextRequest) {
  try {
    const token = req.cookies.get('token')?.value;
    const authHeader = req.headers.get('authorization');
    const actualToken = token || (authHeader?.startsWith('Bearer ') ? authHeader.slice(7) : null);

    const user = actualToken ? verifyToken(actualToken) : null;
    if (!user) {
      return NextResponse.json({ error: 'Unauthorized. Please sign in.' }, { status: 401 });
    }
    if (user.role !== 'COPIER' && user.role !== 'ADMIN') {
      return NextResponse.json(
        { error: 'Only Copy Trader accounts can subscribe to strategies.' },
        { status: 403 }
      );
    }

    await connectToDatabase();

    const body = await req.json();
    const {
      strategyId,
      mt5Server,
      mt5Login,
      mt5MasterPassword,
      lotSizingMode,
      lotSize,
      lotMultiplier,
      emergencyStopEquity,
      maxOpenTrades,
      flutterwaveRef,
    } = body;

    if (!strategyId) {
      return NextResponse.json({ error: 'Strategy ID is required' }, { status: 400 });
    }

    if (!mt5Server || !mt5Login || !mt5MasterPassword) {
      return NextResponse.json(
        {
          error:
            'Please provide your MT5 Broker Server, Account Login ID, and Master Password.',
        },
        { status: 400 }
      );
    }

    const strategy = await Strategy.findById(strategyId);
    if (!strategy) {
      return NextResponse.json({ error: 'Strategy not found' }, { status: 404 });
    }

    if (strategy.verifiedStatus !== 'VERIFIED') {
      return NextResponse.json(
        { error: 'Cannot subscribe to an unverified strategy' },
        { status: 400 }
      );
    }

    const settings = await getPlatformSettings();

    // Enforce global Max Copiers per Trader limit configured by Admin
    if ((strategy.subscribersCount || 0) >= settings.maxCopiersPerTrader) {
      return NextResponse.json(
        {
          error: `This strategy has reached its maximum quota of ${settings.maxCopiersPerTrader} active copiers.`,
        },
        { status: 400 }
      );
    }

    // Enforce Sync Agent ownership unconditionally before dialing broker or charging wallet (0 free Sync Agents)
    // Option 1 model: 1 active Sync Agent = 1 active Leader copying slot (can share 1 MT5 account or use separate MT5 accounts)
    const agentPrice = settings.syncAgentMonthlyPrice ?? 10;
    const now = new Date();
    const cleanLogin = String(mt5Login).trim();
    const cleanServer = mt5Server.trim();

    const [existingAccount, maxAllowed, activeSubsCount, duplicateSameMt5] = await Promise.all([
      CopierAccount.findOne({
        userId: user.userId,
        login: cleanLogin,
        server: cleanServer,
      }),
      getActiveSyncAgentCount(user.userId),
      Subscription.countDocuments({
        copierUserId: user.userId,
        status: 'ACTIVE',
        expiryDate: { $gt: now },
      }),
      Subscription.findOne({
        copierUserId: user.userId,
        strategyId: strategy._id,
        mt5Login: cleanLogin,
        mt5Server: cleanServer,
        status: 'ACTIVE',
        expiryDate: { $gt: now },
      }).lean(),
    ]);

    if (maxAllowed === 0) {
      return NextResponse.json(
        {
          error: `You need an active Sync Agent ($${agentPrice.toFixed(2)}/month) before copying a strategy.`,
          upgradeRequired: true,
          agentRequired: true,
          agentPrice,
        },
        { status: 403 }
      );
    }

    if (duplicateSameMt5) {
      return NextResponse.json(
        {
          error: `MT5 #${cleanLogin} is already copying ${strategy.traderName}. Choose a different leader or a different MT5 account.`,
        },
        { status: 400 }
      );
    }

    if (activeSubsCount >= maxAllowed) {
      return NextResponse.json(
        {
          error: `All ${maxAllowed} Sync Agent${maxAllowed === 1 ? ' is' : 's are'} currently copying a leader. Buy another Sync Agent ($${agentPrice.toFixed(2)}/month) or stop an existing leader first.`,
          upgradeRequired: true,
          agentRequired: true,
          agentPrice,
        },
        { status: 403 }
      );
    }

    // STRICT BROKER AUTHENTICATION FOR COPIER:
    // Only real, verified credentials can connect!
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

    // Dynamic Platform Fee & Trader Payout calculation from Admin PlatformSettings
    const monthlyPrice = strategy.monthlyPrice;
    const feeRatio = Math.min(0.5, Math.max(0, (settings.platformFeePercent || 10) / 100));
    const platformFee = Number((monthlyPrice * feeRatio).toFixed(2));
    const traderPayout = Number((monthlyPrice - platformFee).toFixed(2));

    // Subscriptions are strictly funded atomically from the Copy Trader's Wallet balance
    const existingCopier = await User.findById(user.userId).lean();
    if (!existingCopier) {
      return NextResponse.json({ error: 'User account not found' }, { status: 404 });
    }

    const copierUser = await User.findOneAndUpdate(
      { _id: user.userId, walletBalance: { $gte: monthlyPrice } },
      { $inc: { walletBalance: -monthlyPrice } },
      { new: true }
    );
    if (!copierUser) {
      return NextResponse.json(
        {
          error: `Insufficient Subscription Wallet balance ($${(existingCopier.walletBalance || 0).toFixed(2)} available; $${monthlyPrice.toFixed(2)} required). Please fund your wallet first.`,
        },
        { status: 400 }
      );
    }

    const startDate = new Date();
    const expiryDate = new Date();
    expiryDate.setDate(expiryDate.getDate() + 30); // 30 days active subscription

    // Encrypt verified copier MT5 password
    const enc = encryptPassword(String(mt5MasterPassword));
    const encryptedCreds = {
      encrypted: enc.encrypted,
      iv: enc.iv,
      tag: enc.tag,
    };

    const copierConnectedBalance = liveBrokerData.balance || 0;
    const copierConnectedEquity = liveBrokerData.equity || copierConnectedBalance;
    const fleetAccountKey = buildFleetAccountKey('COPIER', String(mt5Login), String(mt5Server));
    const resolvedDefaultSymbol =
      liveBrokerData.defaultSymbol || existingAccount?.defaultSymbol;

    const rawEmergencyStop =
      emergencyStopEquity !== undefined && emergencyStopEquity !== null && emergencyStopEquity !== ''
        ? Number(emergencyStopEquity)
        : undefined;
    const clampedEmergencyStop =
      rawEmergencyStop !== undefined && Number.isFinite(rawEmergencyStop) && rawEmergencyStop > 0
        ? copierConnectedEquity > 0 && rawEmergencyStop >= copierConnectedEquity
          ? Number((copierConnectedEquity * 0.5).toFixed(2))
          : rawEmergencyStop
        : undefined;

    let subscription;
    try {
      subscription = await Subscription.create({
        copierUserId: user.userId,
        copierEmail: user.email,
        strategyId: strategy._id,
        strategyTitle: strategy.strategyTitle,
        traderName: strategy.traderName,
        traderUserId: strategy.userId,
        mt5Server: mt5Server || strategy.mt5Server,
        mt5Login: mt5Login ? String(mt5Login) : 'Pending MT5 setup',
        defaultSymbol: resolvedDefaultSymbol,
        fleetAccountKey,
        initialBalance: copierConnectedBalance,
        currentBalance: copierConnectedBalance,
        currentEquity: copierConnectedEquity,
        lotSize: lotSize ? Number(lotSize) : 0.05,
        lotSizingMode: lotSizingMode || 'PROPORTIONAL',
        lotMultiplier: lotMultiplier ? Number(lotMultiplier) : 1.0,
        emergencyStopEquity: clampedEmergencyStop,
        maxOpenTrades: maxOpenTrades ? Number(maxOpenTrades) : 3,
        encryptedPassword: encryptedCreds.encrypted,
        iv: encryptedCreds.iv,
        tag: encryptedCreds.tag,
        monthlyPrice,
        platformFee,
        traderPayout,
        status: 'ACTIVE',
        escrowStatus: 'RELEASED_TO_TRADER',
        cycleNetProfit: 0,
        startDate,
        expiryDate,
        flutterwaveRef: flutterwaveRef || `WALLET-SUB-${Date.now()}`,
      });
    } catch (createErr) {
      await User.findByIdAndUpdate(user.userId, { $inc: { walletBalance: monthlyPrice } });
      throw createErr;
    }

    // Update User model with verified MT5 copier account (using $set to avoid clobbering walletBalance)
    await User.findByIdAndUpdate(user.userId, {
      $set: {
        mt5Account: {
          server: mt5Server.trim(),
          login: String(mt5Login).trim(),
          accountType: 'MASTER',
          encryptedPassword: encryptedCreds.encrypted,
          iv: encryptedCreds.iv,
          tag: encryptedCreds.tag,
          connectedAt: new Date(),
        },
      },
    });

    // Credit Real Trader payout directly to withdrawable Trader Wallet balance
    let updatedTraderWalletBalance = traderPayout;
    if (strategy.userId) {
      const updatedTrader = await User.findByIdAndUpdate(
        strategy.userId,
        { $inc: { walletBalance: traderPayout } },
        { new: true }
      ).lean();
      updatedTraderWalletBalance = updatedTrader?.walletBalance ?? traderPayout;
    }

    // Record Copy Trader Wallet Debit
    await WalletTransaction.create({
      userId: String(user.userId),
      userRole: 'COPIER',
      type: 'SUBSCRIPTION_PAYMENT',
      direction: 'DEBIT',
      amount: monthlyPrice,
      balanceAfter: copierUser.walletBalance || 0,
      description: `Subscribed to ${strategy.traderName} (${strategy.strategyTitle})`,
      reference: `SUB-PAY-${String(subscription._id)}`,
      status: 'COMPLETED',
    });

    // Record Real Trader Direct Wallet Credit
    if (strategy.userId) {
      await WalletTransaction.create({
        userId: String(strategy.userId),
        userRole: 'TRADER',
        type: 'SUBSCRIBER_EARNING',
        direction: 'CREDIT',
        amount: traderPayout,
        balanceAfter: updatedTraderWalletBalance,
        description: `Subscriber payout from ${strategy.strategyTitle} (MT5 #${mt5Login})`,
        reference: `TRADER-EARN-${String(subscription._id)}`,
        status: 'COMPLETED',
      });
    }

    // Notify Copy Trader & Real Trader (In-App + Email)
    await dispatchNotification({
      userId: user.userId,
      email: user.email,
      title: '🛡️ Subscription Active',
      message: `Your $${monthlyPrice.toFixed(2)} subscription to ${strategy.traderName} (${strategy.strategyTitle}) is now active for 30 days on MT5 #${mt5Login}.`,
      traderName: strategy.traderName,
      type: 'SUB_RENEW',
      profit: monthlyPrice,
    });

    if (strategy.userId) {
      await dispatchNotification({
        userId: String(strategy.userId),
        title: '🎉 New Subscriber Connected',
        message: `A new copy trader subscribed to "${strategy.strategyTitle}". $${traderPayout.toFixed(2)} has been credited to your Trader Wallet.`,
        traderName: strategy.traderName,
        type: 'SUB_RENEW',
        profit: traderPayout,
      });
    }

    // Increment strategy subscriber count
    await Strategy.findByIdAndUpdate(strategy._id, {
      $inc: { subscribersCount: 1 },
    });

    // Create or update CopierAccount card
    let fleetSyncKey = existingAccount?.fleetSyncKey || generateFleetSyncKey();
    let copierAccountDoc;
    if (existingAccount) {
      if (!existingAccount.initialBalance || existingAccount.initialBalance <= 0) {
        existingAccount.initialBalance = copierConnectedBalance;
      }
      if (!existingAccount.fleetSyncKey) {
        existingAccount.fleetSyncKey = fleetSyncKey;
      } else {
        fleetSyncKey = existingAccount.fleetSyncKey;
      }
      existingAccount.encryptedPassword = encryptedCreds.encrypted;
      existingAccount.iv = encryptedCreds.iv;
      existingAccount.tag = encryptedCreds.tag;
      if (resolvedDefaultSymbol) {
        existingAccount.defaultSymbol = resolvedDefaultSymbol;
      }
      existingAccount.connectedStrategyId = strategy._id;
      existingAccount.connectedStrategyTitle = strategy.strategyTitle;
      existingAccount.connectedTraderName = strategy.traderName;
      existingAccount.connectedSubscriptionId = subscription._id;
      existingAccount.status = 'ONLINE';
      if (liveBrokerData.balance) existingAccount.balance = liveBrokerData.balance;
      if (liveBrokerData.equity) existingAccount.equity = liveBrokerData.equity;
      await existingAccount.save();
      copierAccountDoc = existingAccount;
    } else {
      copierAccountDoc = await CopierAccount.create({
        userId: user.userId,
        accountName: `Account #${mt5Login}`,
        server: mt5Server.trim(),
        login: String(mt5Login).trim(),
        defaultSymbol: resolvedDefaultSymbol,
        encryptedPassword: encryptedCreds.encrypted,
        iv: encryptedCreds.iv,
        tag: encryptedCreds.tag,
        fleetSyncKey,
        initialBalance: copierConnectedBalance,
        balance: copierConnectedBalance,
        equity: copierConnectedEquity,
        currency: liveBrokerData.currency || 'USD',
        leverage: liveBrokerData.leverage || 500,
        connectedStrategyId: strategy._id,
        connectedStrategyTitle: strategy.strategyTitle,
        connectedTraderName: strategy.traderName,
        connectedSubscriptionId: subscription._id,
        status: 'ONLINE',
      });
    }

    // Push updated subscription config to Signal Server and provision copier MT5 container in fleet mode
    await syncFleetCopierConfig({
      accountKey: fleetAccountKey,
      copierUserId: user.userId,
      mt5Login: String(mt5Login),
      mt5Server: mt5Server.trim(),
    }).catch(() => null);

    if (isFleetExecutionEnabled()) {
      const prov = await provisionCopierContainer({
        copierUserId: user.userId,
        mt5Login: String(mt5Login),
        mt5Server: mt5Server.trim(),
        mt5MasterPassword: String(mt5MasterPassword),
        syncKey: fleetSyncKey,
        accountKey: fleetAccountKey,
        startupSymbol: resolvedDefaultSymbol,
      }).catch(() => null);
      if (prov && !prov.skipped) {
        const nextStatus = prov.ok ? prov.status || 'RUNNING' : 'ERROR';
        copierAccountDoc.fleetNodeId = prov.nodeId;
        copierAccountDoc.fleetContainerId = prov.containerId;
        copierAccountDoc.fleetStatus = nextStatus;
        await copierAccountDoc.save().catch(() => null);

        await Subscription.findByIdAndUpdate(subscription._id, {
          fleetNodeId: prov.nodeId,
          fleetStatus: nextStatus,
        }).catch(() => null);
      }
    }

    return NextResponse.json(
      {
        success: true,
        subscription: {
          id: String(subscription._id),
          strategyTitle: subscription.strategyTitle,
          lotSize: subscription.lotSize,
          status: subscription.status,
          expiryDate: subscription.expiryDate.toISOString(),
          revenueSplit: {
            total: monthlyPrice,
            platformFee,
            traderPayout,
          },
        },
      },
      { status: 201 }
    );
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Subscription failed';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

export const GET = withAudit(handleGET);
export const POST = withAudit(handlePOST);
