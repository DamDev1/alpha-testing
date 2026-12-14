import { withAudit } from '@/lib/audit';
import { NextRequest, NextResponse } from 'next/server';
import mongoose from 'mongoose';
import connectToDatabase from '@/lib/mongodb';
import User from '@/models/User';
import SyncAgent, { getUserSyncAgentsSummary } from '@/models/SyncAgent';
import WalletTransaction from '@/models/WalletTransaction';
import { getPlatformSettings } from '@/models/PlatformSettings';
import { verifyToken } from '@/lib/auth';
import { dispatchNotification } from '@/lib/notifications';

const AGENT_CYCLE_DAYS = 30;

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
    const [user, settings, summary] = await Promise.all([
      User.findById(decoded.userId).select('walletBalance').lean(),
      getPlatformSettings(),
      getUserSyncAgentsSummary(decoded.userId),
    ]);

    if (!user) {
      return NextResponse.json({ error: 'User not found' }, { status: 404 });
    }

    return NextResponse.json({
      agents: summary.agents,
      activeCount: summary.activeCount,
      agentPrice: settings.syncAgentMonthlyPrice ?? 10,
      walletBalance: user.walletBalance || 0,
    });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Failed to fetch Sync Agents';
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
        { error: 'Only Copy Trader accounts can purchase Sync Agents.' },
        { status: 403 }
      );
    }

    await connectToDatabase();
    const body = await req.json().catch(() => ({}));
    const action = String(body.action || 'BUY').toUpperCase();
    const agentId = typeof body.agentId === 'string' ? body.agentId.trim() : '';

    const settings = await getPlatformSettings();
    const agentPrice = Number((settings.syncAgentMonthlyPrice ?? 10).toFixed(2));

    const existingUser = await User.findById(decoded.userId).select('walletBalance email').lean();
    if (!existingUser) {
      return NextResponse.json({ error: 'User account not found' }, { status: 404 });
    }

    if (action === 'RENEW') {
      if (!agentId || !mongoose.Types.ObjectId.isValid(agentId)) {
        return NextResponse.json({ error: 'Valid Sync Agent ID is required for renewal.' }, { status: 400 });
      }
      const targetAgent = await SyncAgent.findOne({ _id: agentId, userId: decoded.userId });
      if (!targetAgent) {
        return NextResponse.json({ error: 'Sync Agent not found.' }, { status: 404 });
      }

      const debitedUser = await User.findOneAndUpdate(
        { _id: decoded.userId, walletBalance: { $gte: agentPrice } },
        { $inc: { walletBalance: -agentPrice } },
        { new: true }
      );
      if (!debitedUser) {
        return NextResponse.json(
          {
            error: `Insufficient wallet balance ($${(existingUser.walletBalance || 0).toFixed(2)} available; $${agentPrice.toFixed(2)} required). Please fund your wallet first.`,
            insufficientBalance: true,
          },
          { status: 400 }
        );
      }

      const now = new Date();
      const baseDate = new Date(targetAgent.expiryDate) > now ? new Date(targetAgent.expiryDate) : now;
      const nextExpiry = new Date(baseDate);
      nextExpiry.setDate(nextExpiry.getDate() + AGENT_CYCLE_DAYS);

      const txRef = `AGENT-RENEW-${String(targetAgent._id)}-${Date.now()}`;
      try {
        targetAgent.status = 'ACTIVE';
        targetAgent.priceUsd = agentPrice;
        targetAgent.expiryDate = nextExpiry;
        targetAgent.walletTxRef = txRef;
        await targetAgent.save();
      } catch (err) {
        await User.findByIdAndUpdate(decoded.userId, { $inc: { walletBalance: agentPrice } });
        throw err;
      }

      await WalletTransaction.create({
        userId: decoded.userId,
        userRole: 'COPIER',
        type: 'AGENT_PURCHASE',
        direction: 'DEBIT',
        amount: agentPrice,
        balanceAfter: debitedUser.walletBalance || 0,
        description: `Renewed ${targetAgent.label} (${AGENT_CYCLE_DAYS} days)`,
        reference: txRef,
        status: 'COMPLETED',
      });

      await dispatchNotification({
        userId: decoded.userId,
        email: existingUser.email,
        title: `Sync Agent Renewed ($${agentPrice.toFixed(2)})`,
        message: `${targetAgent.label} has been extended for ${AGENT_CYCLE_DAYS} days (active until ${nextExpiry.toLocaleDateString()}).`,
        traderName: 'Phollo Cloud',
        type: 'SUB_RENEW',
        profit: agentPrice,
      });

      const summary = await getUserSyncAgentsSummary(decoded.userId);
      return NextResponse.json({
        success: true,
        walletBalance: debitedUser.walletBalance || 0,
        activeCount: summary.activeCount,
        agents: summary.agents,
        message: `${targetAgent.label} renewed for 30 days.`,
      });
    }

    // Default action: BUY a new 30-day Sync Agent
    const debitedUser = await User.findOneAndUpdate(
      { _id: decoded.userId, walletBalance: { $gte: agentPrice } },
      { $inc: { walletBalance: -agentPrice } },
      { new: true }
    );
    if (!debitedUser) {
      return NextResponse.json(
        {
          error: `Insufficient Subscription Wallet balance ($${(existingUser.walletBalance || 0).toFixed(2)} available; $${agentPrice.toFixed(2)} required). Please fund your wallet first.`,
          insufficientBalance: true,
        },
        { status: 400 }
      );
    }

    const totalOwned = await SyncAgent.countDocuments({ userId: decoded.userId });
    const label = `Sync Agent #${totalOwned + 1}`;
    const startDate = new Date();
    const expiryDate = new Date();
    expiryDate.setDate(expiryDate.getDate() + AGENT_CYCLE_DAYS);
    const txRef = `AGENT-BUY-${decoded.userId}-${Date.now()}`;

    let createdAgent;
    try {
      createdAgent = await SyncAgent.create({
        userId: decoded.userId,
        label,
        status: 'ACTIVE',
        priceUsd: agentPrice,
        startDate,
        expiryDate,
        walletTxRef: txRef,
      });
    } catch (err) {
      await User.findByIdAndUpdate(decoded.userId, { $inc: { walletBalance: agentPrice } });
      throw err;
    }

    await WalletTransaction.create({
      userId: decoded.userId,
      userRole: 'COPIER',
      type: 'AGENT_PURCHASE',
      direction: 'DEBIT',
      amount: agentPrice,
      balanceAfter: debitedUser.walletBalance || 0,
      description: `Purchased ${label} (${AGENT_CYCLE_DAYS}-day MT5 cloud worker)`,
      reference: txRef,
      status: 'COMPLETED',
    });

    await dispatchNotification({
      userId: decoded.userId,
      email: existingUser.email,
      title: `${label} Activated ($${agentPrice.toFixed(2)}/mo)`,
      message: `Your ${label} is live for 30 days (until ${expiryDate.toLocaleDateString()}). You can now connect an MT5 account to it.`,
      traderName: 'Phollo Cloud',
      type: 'SUB_RENEW',
      profit: agentPrice,
    });

    const summary = await getUserSyncAgentsSummary(decoded.userId);
    return NextResponse.json(
      {
        success: true,
        agent: {
          id: String(createdAgent._id),
          label: createdAgent.label,
          status: createdAgent.status,
          priceUsd: createdAgent.priceUsd,
          startDate: createdAgent.startDate.toISOString(),
          expiryDate: createdAgent.expiryDate.toISOString(),
        },
        walletBalance: debitedUser.walletBalance || 0,
        activeCount: summary.activeCount,
        agents: summary.agents,
        message: `${label} purchased! You can now connect an MT5 account.`,
      },
      { status: 201 }
    );
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Failed to purchase Sync Agent';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

export const GET = withAudit(handleGET);
export const POST = withAudit(handlePOST);
