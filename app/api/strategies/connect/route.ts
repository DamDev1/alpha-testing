import { withAudit } from '@/lib/audit';
import { NextRequest, NextResponse } from 'next/server';
import mongoose from 'mongoose';
import connectToDatabase from '@/lib/mongodb';
import Strategy, { findConflictingStrategyByMT5, IStrategy } from '@/models/Strategy';
import User from '@/models/User';
import { getPlatformSettings } from '@/models/PlatformSettings';
import { verifyToken } from '@/lib/auth';
import { encryptPassword, decryptPassword } from '@/lib/crypto';
import {
  requestMT5OwnershipChallenge,
  verifyRealMT5Credentials,
} from '@/lib/mt5';
import { dispatchNotification } from '@/lib/notifications';
import { sendMt5ConnectedEmail } from '@/lib/email';
import { triggerStrategyCircuitBreaker } from '@/lib/escrow';
import { formatStrategyDto } from '@/lib/strategyVerification';
import {
  deprovisionMasterContainer,
  generateFleetSyncKey,
  isFleetExecutionEnabled,
  provisionMasterContainer,
} from '@/lib/fleet';
import { OwnershipChallenge, ProbationStatus, VerificationStatus } from '@/types';

async function handlePOST(req: NextRequest) {
  try {
    const token = req.cookies.get('token')?.value;
    const authHeader = req.headers.get('authorization');
    const actualToken = token || (authHeader?.startsWith('Bearer ') ? authHeader.slice(7) : null);

    const user = actualToken ? verifyToken(actualToken) : null;
    if (!user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }
    if (user.role !== 'TRADER') {
      return NextResponse.json(
        { error: 'Only Real Trader accounts can connect a master MT5 strategy.' },
        { status: 403 }
      );
    }

    const body = await req.json();
    const {
      strategyId,
      strategyTitle,
      description,
      mt5Server,
      mt5Login,
      mt5InvestorPassword,
      monthlyPrice,
      payoutBank,
      payoutAccount,
      traderName: customTraderName,
    } = body;

    if (!strategyTitle || !mt5Server || !mt5Login) {
      return NextResponse.json(
        {
          error:
            'Missing required fields. Please provide Strategy Title, MT5 Server, Login ID, and Read-Only Investor Password.',
        },
        { status: 400 }
      );
    }

    await connectToDatabase();
    const settings = await getPlatformSettings();

    const normalizedLogin = String(mt5Login).trim();
    const normalizedServer = String(mt5Server).trim();

    let existingStrategy: IStrategy | null = null;
    if (strategyId) {
      if (!mongoose.Types.ObjectId.isValid(String(strategyId))) {
        return NextResponse.json({ error: 'Invalid strategy ID.' }, { status: 400 });
      }
      existingStrategy = await Strategy.findOne({ _id: String(strategyId), userId: user.userId });
      if (!existingStrategy) {
        return NextResponse.json({ error: 'Strategy not found.' }, { status: 404 });
      }
      if (existingStrategy.verifiedStatus === 'PAUSED') {
        return NextResponse.json(
          {
            error:
              'This strategy is paused. Please reach out to Phollo Support to resume it, or add a new strategy instead.',
          },
          { status: 403 }
        );
      }
      if (existingStrategy.verifiedStatus === 'REJECTED') {
        return NextResponse.json(
          { error: 'Declined strategies cannot be edited. Please add a new strategy instead.' },
          { status: 400 }
        );
      }
      if (
        existingStrategy.verifiedStatus === 'VERIFIED' &&
        (normalizedLogin !== existingStrategy.mt5Login ||
          normalizedServer.toLowerCase() !== existingStrategy.mt5Server.toLowerCase())
      ) {
        return NextResponse.json(
          {
            error:
              'MT5 account cannot be changed on an approved strategy. You can update the title, description, fee, or investor password.',
          },
          { status: 400 }
        );
      }
    } else if (user?.userId) {
      const blockingStrategy = await Strategy.findOne({
        userId: user.userId,
        verifiedStatus: { $in: ['VERIFIED', 'PENDING_REVIEW'] },
      })
        .select('verifiedStatus')
        .lean();

      if (blockingStrategy?.verifiedStatus === 'VERIFIED') {
        return NextResponse.json(
          {
            error:
              'You already have an approved strategy live on the Marketplace. Only 1 active strategy is allowed per trader.',
          },
          { status: 409 }
        );
      }
      if (blockingStrategy?.verifiedStatus === 'PENDING_REVIEW') {
        return NextResponse.json(
          {
            error:
              'You already have a strategy under verification. Please wait until it is approved or declined before submitting another one.',
          },
          { status: 409 }
        );
      }
    }

    const excludeId = existingStrategy ? String(existingStrategy._id) : undefined;

    const existingOwnerConflict = await findConflictingStrategyByMT5(
      normalizedLogin,
      normalizedServer,
      excludeId
    );
    if (existingOwnerConflict) {
      return NextResponse.json(
        {
          error: `MT5 account #${normalizedLogin} on '${normalizedServer}' is already registered to another strategy ("${existingOwnerConflict.strategyTitle}"). Each MT5 investor account can only be linked to one strategy.`,
        },
        { status: 409 }
      );
    }

    if (!mt5InvestorPassword && !existingStrategy?.encryptedInvestorPassword) {
      return NextResponse.json(
        {
          error: 'Please provide your Read-Only MT5 Investor Password to verify your live account.',
        },
        { status: 400 }
      );
    }

    const price = Number(monthlyPrice) >= 0 ? Number(monthlyPrice) : 49;
    const traderDisplayName =
      customTraderName || user?.name || `Trader #${String(mt5Login).slice(-4)}`;

    const encrypted = mt5InvestorPassword
      ? encryptPassword(String(mt5InvestorPassword))
      : {
          encrypted: existingStrategy?.encryptedInvestorPassword || '',
          iv: existingStrategy?.iv || '',
          tag: existingStrategy?.tag || '',
        };

    const plainPassword = mt5InvestorPassword
      ? String(mt5InvestorPassword)
      : existingStrategy?.encryptedInvestorPassword &&
        existingStrategy.iv &&
        existingStrategy.tag
      ? decryptPassword(
          existingStrategy.encryptedInvestorPassword,
          existingStrategy.iv,
          existingStrategy.tag
        )
      : '';

    const isSameMT5Account = Boolean(
      existingStrategy &&
        existingStrategy.mt5Login === normalizedLogin &&
        existingStrategy.mt5Server.toLowerCase() === normalizedServer.toLowerCase()
    );

    let balance = existingStrategy?.balance ?? 0;
    let equity = existingStrategy?.equity ?? 0;
    let drawdownPercent = existingStrategy?.drawdownPercent ?? 0;
    let resolvedLogin = normalizedLogin;
    let resolvedServer = normalizedServer;
    let defaultSymbol: string | undefined;

    // Live check (any real balance allowed; Demo/Contest rejected instantly!)
    if (mt5InvestorPassword || !existingStrategy) {
      const liveBrokerData = await verifyRealMT5Credentials(
        normalizedServer,
        normalizedLogin,
        plainPassword
      );

      if (!liveBrokerData || !liveBrokerData.success) {
        return NextResponse.json(
          {
            isDemo: Boolean(liveBrokerData?.isDemo),
            error:
              liveBrokerData?.error ||
              `Failed to authenticate MT5 account on broker server '${normalizedServer}'. Please verify your Login ID and Read-Only Investor Password.`,
          },
          { status: 400 }
        );
      }

      const canonicalLogin = liveBrokerData.login
        ? String(liveBrokerData.login).trim()
        : normalizedLogin;
      const canonicalServer = liveBrokerData.brokerServer
        ? String(liveBrokerData.brokerServer).trim()
        : normalizedServer;

      const allowDemoMt5 = process.env.ALLOW_DEMO_MT5 !== 'false';
      const serverLower = canonicalServer.toLowerCase();
      const isLiveAccount =
        allowDemoMt5 ||
        (liveBrokerData.isLiveAccount ??
          (!liveBrokerData.isDemo &&
            !serverLower.includes('demo') &&
            !serverLower.includes('contest')));

      if (!isLiveAccount) {
        return NextResponse.json(
          {
            isDemo: true,
            error: `Only live MT5 broker accounts are supported (${canonicalServer} is a demo/contest server). Please connect a live MT5 account.`,
          },
          { status: 400 }
        );
      }

      if (
        canonicalLogin !== normalizedLogin ||
        canonicalServer.toLowerCase() !== normalizedServer.toLowerCase()
      ) {
        const canonicalConflict = await findConflictingStrategyByMT5(
          canonicalLogin,
          canonicalServer,
          excludeId
        );
        if (canonicalConflict) {
          return NextResponse.json(
            {
              error: `MT5 account #${canonicalLogin} on '${canonicalServer}' is already registered to another strategy ("${canonicalConflict.strategyTitle}").`,
            },
            { status: 409 }
          );
        }
      }

      resolvedLogin = canonicalLogin;
      resolvedServer = canonicalServer;
      balance = liveBrokerData.balance ?? 0;
      equity = liveBrokerData.equity ?? balance;
      drawdownPercent = liveBrokerData.drawdownPercent ?? 0;
      defaultSymbol = liveBrokerData.defaultSymbol;
    }

    // Preserve ownership & probation state if updating settings on the same MT5 account
    let targetStatus: VerificationStatus = 'PENDING_REVIEW';
    let isPublic = false;
    let ownershipVerified = isSameMT5Account ? Boolean(existingStrategy?.ownershipVerified) : false;
    let probationStatus: ProbationStatus = isSameMT5Account
      ? (existingStrategy?.probationStatus as ProbationStatus) || 'OWNERSHIP_PENDING'
      : 'OWNERSHIP_PENDING';
    let ownershipChallenge: OwnershipChallenge | undefined = isSameMT5Account
      ? existingStrategy?.ownershipChallenge
      : undefined;

    if (existingStrategy && isSameMT5Account && existingStrategy.verifiedStatus === 'VERIFIED') {
      if (drawdownPercent > settings.maxAllowedDrawdownPercent) {
        targetStatus = 'PAUSED';
        isPublic = false;
      } else {
        targetStatus = 'VERIFIED';
        isPublic = true;
        ownershipVerified = true;
        probationStatus = 'VERIFIED';
      }
    }

    // Auto-generate phone ownership challenge when connecting a fresh/changed account
    let challengeWarning: string | undefined;
    if (!ownershipVerified && plainPassword) {
      const challengeRes = await requestMT5OwnershipChallenge({
        server: resolvedServer,
        login: resolvedLogin,
        password: plainPassword,
      });
      if (challengeRes.success && challengeRes.symbol && challengeRes.targetPrice !== undefined) {
        const now = new Date();
        ownershipChallenge = {
          symbol: challengeRes.symbol,
          orderType: 'BUY_LIMIT',
          volume: challengeRes.volume ?? 0.01,
          targetPrice: challengeRes.targetPrice,
          otpDigits: challengeRes.otpDigits || '000',
          brokerChallengeTime: challengeRes.brokerChallengeTime || Math.floor(now.getTime() / 1000),
          createdAt: now.toISOString(),
          expiresAt: new Date(now.getTime() + 30 * 60 * 1000).toISOString(),
        };
      } else {
        challengeWarning = challengeRes.error;
      }
    }

    const resolvedDefaultSymbol =
      defaultSymbol || ownershipChallenge?.symbol || existingStrategy?.defaultSymbol;

    let savedStrategy;
    const traderUserDoc = user?.userId
      ? await User.findById(user.userId).select('payoutBank payoutAccount').lean()
      : null;
    const existingBankValid =
      existingStrategy?.payoutBank &&
      !['Pending Bank', 'Default Bank'].includes(existingStrategy.payoutBank)
        ? existingStrategy.payoutBank
        : '';
    const existingAcctValid =
      existingStrategy?.payoutAccount && existingStrategy.payoutAccount !== '0000000000'
        ? existingStrategy.payoutAccount
        : '';
    const resolvedPayoutBank =
      payoutBank || traderUserDoc?.payoutBank || existingBankValid || 'Pending Bank';
    const resolvedPayoutAccount =
      payoutAccount || traderUserDoc?.payoutAccount || existingAcctValid || '0000000000';

    if (existingStrategy) {
      const resetAccountState = !isSameMT5Account;
      existingStrategy.strategyTitle = strategyTitle;
      existingStrategy.description = description || '';
      existingStrategy.mt5Server = resolvedServer;
      existingStrategy.mt5Login = resolvedLogin;
      if (resolvedDefaultSymbol) {
        existingStrategy.defaultSymbol = resolvedDefaultSymbol;
      }
      existingStrategy.monthlyPrice = price;
      existingStrategy.payoutBank = resolvedPayoutBank;
      existingStrategy.payoutAccount = resolvedPayoutAccount;
      existingStrategy.verifiedStatus = targetStatus;
      existingStrategy.isPublic = isPublic;
      existingStrategy.balance = balance;
      existingStrategy.equity = equity;
      existingStrategy.drawdownPercent = drawdownPercent;
      existingStrategy.encryptedInvestorPassword = encrypted.encrypted;
      existingStrategy.iv = encrypted.iv;
      existingStrategy.tag = encrypted.tag;
      existingStrategy.ownershipVerified = ownershipVerified;
      existingStrategy.probationStatus = probationStatus;
      existingStrategy.ownershipChallenge = ownershipChallenge;

      if (resetAccountState) {
        existingStrategy.initialBalance = balance;
        existingStrategy.ownershipVerifiedAt = undefined;
        existingStrategy.probationStartedAt = undefined;
        existingStrategy.probationBaselineBalance = balance;
        existingStrategy.probationTradesCount = 0;
        existingStrategy.probationNetProfit = 0;
        existingStrategy.probationGainPercent = 0;
        existingStrategy.probationPassedAt = undefined;
        existingStrategy.autoApproveAt = undefined;
        existingStrategy.verifiedAt = undefined;
        existingStrategy.totalTrades = 0;
        existingStrategy.gainPercent = 0;
        existingStrategy.winRatePercent = 0;
        existingStrategy.lastTrade = undefined;
        existingStrategy.recentTrades = [];
      }

      if (!existingStrategy.fleetSyncKey) {
        existingStrategy.fleetSyncKey = generateFleetSyncKey();
      }
      await existingStrategy.save();
      savedStrategy = existingStrategy;

      if (targetStatus === 'PAUSED') {
        await triggerStrategyCircuitBreaker(
          String(existingStrategy._id),
          `Live drawdown (${drawdownPercent}%) breached the ${settings.maxAllowedDrawdownPercent}% maximum allowed risk threshold`
        );
      }
    } else {
      savedStrategy = await Strategy.create({
        userId: user ? user.userId : undefined,
        traderName: traderDisplayName,
        strategyTitle,
        description: description || '',
        mt5Server: resolvedServer,
        mt5Login: resolvedLogin,
        defaultSymbol: resolvedDefaultSymbol,
        fleetSyncKey: generateFleetSyncKey(),
        monthlyPrice: price,
        payoutBank: resolvedPayoutBank,
        payoutAccount: resolvedPayoutAccount,
        verifiedStatus: 'PENDING_REVIEW',
        isPublic: false,
        isFeatured: false,
        ownershipVerified: false,
        probationStatus: 'OWNERSHIP_PENDING',
        ownershipChallenge,
        initialBalance: balance,
        probationBaselineBalance: balance,
        balance,
        equity,
        gainPercent: 0,
        drawdownPercent,
        winRatePercent: 0,
        totalTrades: 0,
        subscribersCount: 0,
        encryptedInvestorPassword: encrypted.encrypted,
        iv: encrypted.iv,
        tag: encrypted.tag,
      });
    }

    if (isFleetExecutionEnabled() && savedStrategy) {
      if (targetStatus === 'PAUSED') {
        await deprovisionMasterContainer(resolvedLogin, resolvedServer).catch(() => null);
        savedStrategy.fleetStatus = 'STOPPED';
        await savedStrategy.save().catch(() => null);
      } else if (plainPassword && savedStrategy.fleetSyncKey) {
        const prov = await provisionMasterContainer({
          strategyId: String(savedStrategy._id),
          mt5Login: resolvedLogin,
          mt5Server: resolvedServer,
          mt5InvestorPassword: plainPassword,
          syncKey: savedStrategy.fleetSyncKey,
          traderUserId: user?.userId,
          startupSymbol: resolvedDefaultSymbol,
        }).catch(() => null);
        if (prov && !prov.skipped) {
          savedStrategy.fleetNodeId = prov.nodeId;
          savedStrategy.fleetContainerId = prov.containerId;
          savedStrategy.fleetStatus = prov.ok ? prov.status || 'RUNNING' : 'ERROR';
          await savedStrategy.save().catch(() => null);
        }
      }
    }

    if (user?.userId) {
      await User.findByIdAndUpdate(user.userId, { role: 'TRADER' });

      const didVerifyCredentials = Boolean(mt5InvestorPassword || !existingStrategy);

      if (targetStatus === 'PENDING_REVIEW' && !ownershipVerified) {
        await dispatchNotification({
          userId: user.userId,
          email: user.email,
          title: '🔐 Live MT5 Connected — Confirm Account Ownership',
          message: `Your MT5 account ${resolvedServer} (#${resolvedLogin}) is connected ($${balance.toFixed(2)}). Complete the quick MT5 ownership check to begin live verification.`,
          traderName: traderDisplayName,
          type: 'MT5_CONNECTED',
          skipEmail: didVerifyCredentials,
        });
      }

      if (didVerifyCredentials && user.email) {
        await sendMt5ConnectedEmail({
          to: user.email,
          name: traderDisplayName,
          role: 'TRADER',
          server: resolvedServer,
          login: resolvedLogin,
          balance,
          strategyTitle,
        }).catch(() => null);
      }
    }

    return NextResponse.json(
      {
        success: true,
        challengeWarning,
        message:
          targetStatus === 'PAUSED'
            ? 'Strategy auto-paused: Drawdown exceeded safety limit. Active copiers have been refunded.'
            : !ownershipVerified
            ? 'Live MT5 account connected! Next, complete the quick MT5 ownership check below.'
            : targetStatus === 'VERIFIED'
            ? 'Verified strategy settings updated successfully.'
            : 'Strategy settings saved.',
        isRealBrokerData: true,
        strategy: formatStrategyDto(savedStrategy.toObject(), true),
      },
      { status: 201 }
    );
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Failed to connect MT5 investor account';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

export const POST = withAudit(handlePOST);
