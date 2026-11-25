import mongoose, { Schema, Document, Model } from 'mongoose';
import { OwnershipChallenge, ProbationStatus, VerificationStatus } from '@/types';

export type FleetContainerStatus = 'NONE' | 'PROVISIONING' | 'RUNNING' | 'STOPPED' | 'ERROR';

export interface IStrategy extends Document {
  userId: mongoose.Types.ObjectId;
  traderName: string;
  strategyTitle: string;
  description: string;
  mt5Server: string;
  mt5Login: string;
  defaultSymbol?: string;
  fleetSyncKey?: string;
  fleetNodeId?: string;
  fleetContainerId?: string;
  fleetStatus?: FleetContainerStatus;
  fleetLastHeartbeatAt?: Date;
  monthlyPrice: number;
  payoutBank: string;
  payoutAccount: string;
  verifiedStatus: VerificationStatus;
  rejectionReason?: string;
  isPublic?: boolean;
  isFeatured: boolean;
  ownershipVerified?: boolean;
  ownershipVerifiedAt?: Date;
  ownershipChallenge?: OwnershipChallenge;
  probationStatus?: ProbationStatus;
  probationStartedAt?: Date;
  probationBaselineBalance?: number;
  probationTradesCount?: number;
  probationNetProfit?: number;
  probationGainPercent?: number;
  probationPassedAt?: Date;
  autoApproveAt?: Date;
  verifiedAt?: Date;
  initialBalance?: number;
  balance?: number;
  equity?: number;
  gainPercent?: number;
  drawdownPercent?: number;
  winRatePercent?: number;
  totalTrades?: number;
  subscribersCount: number;
  auditScorecard?: {
    isLiveAccount: boolean;
    trades90d: number;
    maxDrawdownPercent: number;
    winRatePercent: number;
    profitFactor: number;
    netProfit90d: number;
    activeWeeks: number;
    martingaleDetected: boolean;
    passedAutomatedChecks: boolean;
    flags: string[];
    auditedAt: string;
  };
  encryptedInvestorPassword?: string;
  iv?: string;
  tag?: string;
  reviews?: Array<{
    author: string;
    verifiedDuration: string;
    rating: number;
    date: string;
    comment: string;
  }>;
  lastTrade?: {
    symbol: string;
    type: 'BUY' | 'SELL';
    lots: number;
    openPrice: number;
    closePrice: number;
    profit: number;
    closeTime: string;
  };
  recentTrades?: Array<{
    symbol: string;
    type: 'BUY' | 'SELL';
    lots: number;
    openPrice: number;
    closePrice: number;
    profit: number;
    closeTime: string;
  }>;
  createdAt: Date;
  updatedAt: Date;
}

const StrategySchema = new Schema<IStrategy>(
  {
    userId: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    traderName: {
      type: String,
      required: true,
      trim: true,
    },
    strategyTitle: {
      type: String,
      required: [true, 'Please provide a strategy title'],
      trim: true,
    },
    description: {
      type: String,
      required: [true, 'Please provide a description'],
      trim: true,
    },
    mt5Server: {
      type: String,
      required: true,
      trim: true,
    },
    mt5Login: {
      type: String,
      required: true,
      trim: true,
    },
    defaultSymbol: {
      type: String,
      trim: true,
    },
    fleetSyncKey: {
      type: String,
      index: true,
    },
    fleetNodeId: {
      type: String,
      trim: true,
    },
    fleetContainerId: {
      type: String,
      trim: true,
    },
    fleetStatus: {
      type: String,
      enum: ['NONE', 'PROVISIONING', 'RUNNING', 'STOPPED', 'ERROR'],
      default: 'NONE',
    },
    fleetLastHeartbeatAt: {
      type: Date,
    },
    monthlyPrice: {
      type: Number,
      required: true,
      min: [0, 'Price must be positive'],
    },
    payoutBank: {
      type: String,
      required: true,
      trim: true,
    },
    payoutAccount: {
      type: String,
      required: true,
      trim: true,
    },
    verifiedStatus: {
      type: String,
      enum: ['PENDING_REVIEW', 'VERIFIED', 'REJECTED', 'PAUSED'],
      default: 'PENDING_REVIEW',
      index: true,
    },
    rejectionReason: {
      type: String,
      trim: true,
    },
    isPublic: {
      type: Boolean,
      default: false,
      index: true,
    },
    isFeatured: {
      type: Boolean,
      default: false,
    },
    ownershipVerified: {
      type: Boolean,
      default: false,
    },
    ownershipVerifiedAt: { type: Date },
    ownershipChallenge: {
      symbol: { type: String },
      orderType: { type: String, enum: ['BUY_LIMIT'] },
      volume: { type: Number },
      targetPrice: { type: Number },
      otpDigits: { type: String },
      brokerChallengeTime: { type: Number },
      createdAt: { type: String },
      expiresAt: { type: String },
    },
    probationStatus: {
      type: String,
      enum: ['OWNERSHIP_PENDING', 'MONITORING', 'PASSED_WAITING_ADMIN', 'VERIFIED'],
      default: 'OWNERSHIP_PENDING',
      index: true,
    },
    probationStartedAt: { type: Date },
    probationBaselineBalance: { type: Number, default: 0 },
    probationTradesCount: { type: Number, default: 0 },
    probationNetProfit: { type: Number, default: 0 },
    probationGainPercent: { type: Number, default: 0 },
    probationPassedAt: { type: Date },
    autoApproveAt: { type: Date, index: true },
    verifiedAt: { type: Date },
    initialBalance: { type: Number, default: 0 },
    balance: { type: Number, default: 0 },
    equity: { type: Number, default: 0 },
    gainPercent: { type: Number, default: 0 },
    drawdownPercent: { type: Number, default: 0 },
    winRatePercent: { type: Number, default: 0 },
    totalTrades: { type: Number, default: 0 },
    subscribersCount: { type: Number, default: 0 },
    auditScorecard: {
      isLiveAccount: { type: Boolean, default: true },
      trades90d: { type: Number, default: 0 },
      maxDrawdownPercent: { type: Number, default: 0 },
      winRatePercent: { type: Number, default: 0 },
      profitFactor: { type: Number, default: 0 },
      netProfit90d: { type: Number, default: 0 },
      activeWeeks: { type: Number, default: 0 },
      martingaleDetected: { type: Boolean, default: false },
      passedAutomatedChecks: { type: Boolean, default: false },
      flags: [{ type: String }],
      auditedAt: { type: String },
    },
    encryptedInvestorPassword: { type: String },
    iv: { type: String },
    tag: { type: String },
    reviews: [
      {
        author: { type: String, required: true },
        verifiedDuration: { type: String, default: 'Verified Copier' },
        rating: { type: Number, required: true, min: 1, max: 5 },
        date: { type: String, default: 'Recent' },
        comment: { type: String, required: true },
      },
    ],
    lastTrade: {
      symbol: { type: String },
      type: { type: String, enum: ['BUY', 'SELL'] },
      lots: { type: Number },
      openPrice: { type: Number },
      closePrice: { type: Number },
      profit: { type: Number },
      closeTime: { type: String },
    },
    recentTrades: [
      {
        symbol: { type: String },
        type: { type: String, enum: ['BUY', 'SELL'] },
        lots: { type: Number },
        openPrice: { type: Number },
        closePrice: { type: Number },
        profit: { type: Number },
        closeTime: { type: String },
      },
    ],
  },
  {
    timestamps: true,
  }
);

StrategySchema.index({ mt5Login: 1, mt5Server: 1 }, { name: 'mt5_account_lookup' });
StrategySchema.index(
  { verifiedStatus: 1, isFeatured: -1, gainPercent: -1 },
  { name: 'marketplace_verified_sort' }
);
StrategySchema.index(
  { verifiedStatus: 1, probationStatus: 1, autoApproveAt: 1 },
  { name: 'probation_auto_approve_lookup' }
);
StrategySchema.index(
  { userId: 1, verifiedStatus: 1, createdAt: -1 },
  { name: 'trader_active_strategy_lookup' }
);

if (mongoose.models.Strategy && !mongoose.models.Strategy.schema.path('defaultSymbol')) {
  delete mongoose.models.Strategy;
}

const Strategy: Model<IStrategy> =
  mongoose.models.Strategy || mongoose.model<IStrategy>('Strategy', StrategySchema);

/**
 * Checks whether another active/pending/paused strategy already uses the same
 * MT5 login + server (case-insensitive on server name).
 */
export async function findConflictingStrategyByMT5(
  mt5Login: string,
  mt5Server: string,
  excludeStrategyId?: string
): Promise<{ _id: mongoose.Types.ObjectId; strategyTitle: string } | null> {
  const loginClean = String(mt5Login).trim();
  const serverClean = String(mt5Server).trim();
  if (!loginClean || !serverClean) return null;

  const escapedServer = serverClean.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const query: Record<string, unknown> = {
    mt5Login: loginClean,
    mt5Server: { $regex: new RegExp(`^${escapedServer}$`, 'i') },
    verifiedStatus: { $ne: 'REJECTED' },
  };
  if (excludeStrategyId && mongoose.Types.ObjectId.isValid(excludeStrategyId)) {
    query._id = { $ne: new mongoose.Types.ObjectId(excludeStrategyId) };
  }

  return Strategy.findOne(query).select('_id strategyTitle').lean();
}

export default Strategy;
