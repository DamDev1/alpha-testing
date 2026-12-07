import mongoose, { Schema, Document, Model } from 'mongoose';
import { SyncAgentItem } from '@/types';

export interface ISyncAgent extends Document {
  userId: mongoose.Types.ObjectId;
  label: string;
  status: 'ACTIVE' | 'EXPIRED';
  priceUsd: number;
  startDate: Date;
  expiryDate: Date;
  walletTxRef?: string;
  createdAt: Date;
  updatedAt: Date;
}

const SyncAgentSchema = new Schema<ISyncAgent>(
  {
    userId: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    label: {
      type: String,
      required: true,
      trim: true,
    },
    status: {
      type: String,
      enum: ['ACTIVE', 'EXPIRED'],
      default: 'ACTIVE',
      index: true,
    },
    priceUsd: {
      type: Number,
      required: true,
      min: 0,
      default: 10,
    },
    startDate: {
      type: Date,
      default: Date.now,
    },
    expiryDate: {
      type: Date,
      required: true,
      index: true,
    },
    walletTxRef: {
      type: String,
      trim: true,
    },
  },
  { timestamps: true }
);

SyncAgentSchema.index({ userId: 1, status: 1, expiryDate: 1 }, { name: 'sync_agent_user_active' });

const SyncAgent: Model<ISyncAgent> =
  mongoose.models.SyncAgent || mongoose.model<ISyncAgent>('SyncAgent', SyncAgentSchema);

/** Marks overdue Sync Agents as EXPIRED and returns active agent count + formatted list. */
export async function getUserSyncAgentsSummary(userId: string): Promise<{
  agents: SyncAgentItem[];
  activeCount: number;
}> {
  const now = new Date();
  await SyncAgent.updateMany(
    { userId, status: 'ACTIVE', expiryDate: { $lte: now } },
    { $set: { status: 'EXPIRED' } }
  );

  const docs = await SyncAgent.find({ userId }).sort({ createdAt: 1 }).lean();
  const agents: SyncAgentItem[] = docs.map((doc) => {
    const isActive = doc.status === 'ACTIVE' && new Date(doc.expiryDate) > now;
    return {
      id: String(doc._id),
      label: doc.label,
      status: isActive ? 'ACTIVE' : 'EXPIRED',
      priceUsd: doc.priceUsd,
      startDate: new Date(doc.startDate).toISOString(),
      expiryDate: new Date(doc.expiryDate).toISOString(),
    };
  });

  const activeCount = agents.filter((a) => a.status === 'ACTIVE').length;
  return { agents, activeCount };
}

/** Counts active, non-expired Sync Agent licenses owned by a user (default 0). */
export async function getActiveSyncAgentCount(userId: string): Promise<number> {
  const now = new Date();
  await SyncAgent.updateMany(
    { userId, status: 'ACTIVE', expiryDate: { $lte: now } },
    { $set: { status: 'EXPIRED' } }
  );
  return SyncAgent.countDocuments({
    userId,
    status: 'ACTIVE',
    expiryDate: { $gt: now },
  });
}

export default SyncAgent;
