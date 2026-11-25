import mongoose, { Schema, Document, Model } from 'mongoose';

export interface ISubscription extends Document {
  copierUserId: mongoose.Types.ObjectId;
  copierEmail: string;
  strategyId: mongoose.Types.ObjectId;
  strategyTitle: string;
  traderName: string;
  traderUserId?: mongoose.Types.ObjectId;
  mt5Server: string;
  mt5Login: string;
  defaultSymbol?: string;
  initialBalance?: number;
  currentBalance?: number;
  currentEquity?: number;
  lotSize: number; // Copier custom fixed lot size
  lotSizingMode?: 'PROPORTIONAL' | 'FIXED';
  lotMultiplier?: number;
  emergencyStopEquity?: number;
  maxOpenTrades?: number;
  encryptedPassword?: string;
  iv?: string;
  tag?: string;
  monthlyPrice: number;
  platformFee: number; // 20%
  traderPayout: number; // 80%
  status: 'ACTIVE' | 'EXPIRED' | 'CANCELLED' | 'REFUNDED';
  escrowStatus?: 'LOCKED' | 'RELEASED_TO_TRADER' | 'REFUNDED_TO_COPIER';
  cycleNetProfit?: number;
  refundedAt?: Date;
  refundReason?: string;
  cancelledAt?: Date;
  disconnectPositionPolicy?: 'CLOSE_ALL' | 'KEEP_OPEN';
  closedOnDisconnectCount?: number;
  startDate: Date;
  expiryDate: Date;
  flutterwaveRef: string;
  fleetAccountKey?: string;
  fleetNodeId?: string;
  fleetStatus?: 'NONE' | 'PROVISIONING' | 'RUNNING' | 'STOPPED' | 'ERROR';
  createdAt: Date;
  updatedAt: Date;
}

const SubscriptionSchema = new Schema<ISubscription>(
  {
    copierUserId: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    copierEmail: {
      type: String,
      required: true,
      lowercase: true,
      trim: true,
    },
    strategyId: {
      type: Schema.Types.ObjectId,
      ref: 'Strategy',
      required: true,
      index: true,
    },
    strategyTitle: {
      type: String,
      required: true,
    },
    traderName: {
      type: String,
      required: true,
    },
    traderUserId: {
      type: Schema.Types.ObjectId,
      ref: 'User',
    },
    mt5Server: {
      type: String,
      required: true,
    },
    mt5Login: {
      type: String,
      required: true,
    },
    defaultSymbol: {
      type: String,
      trim: true,
    },
    initialBalance: {
      type: Number,
      default: 0,
    },
    currentBalance: {
      type: Number,
      default: 0,
    },
    currentEquity: {
      type: Number,
      default: 0,
    },
    lotSize: {
      type: Number,
      required: true,
      min: [0.01, 'Minimum lot size is 0.01'],
      default: 0.02,
    },
    lotSizingMode: {
      type: String,
      enum: ['PROPORTIONAL', 'FIXED'],
      default: 'PROPORTIONAL',
    },
    lotMultiplier: {
      type: Number,
      default: 1.0,
      min: 0.1,
      max: 5.0,
    },
    emergencyStopEquity: {
      type: Number,
    },
    maxOpenTrades: {
      type: Number,
      default: 5,
    },
    encryptedPassword: {
      type: String,
    },
    iv: {
      type: String,
    },
    tag: {
      type: String,
    },
    monthlyPrice: {
      type: Number,
      required: true,
    },
    platformFee: {
      type: Number,
      required: true, // 20%
    },
    traderPayout: {
      type: Number,
      required: true, // 80%
    },
    status: {
      type: String,
      enum: ['ACTIVE', 'EXPIRED', 'CANCELLED', 'REFUNDED'],
      default: 'ACTIVE',
      index: true,
    },
    escrowStatus: {
      type: String,
      enum: ['LOCKED', 'RELEASED_TO_TRADER', 'REFUNDED_TO_COPIER'],
      default: 'LOCKED',
    },
    cycleNetProfit: {
      type: Number,
      default: 0,
    },
    refundedAt: {
      type: Date,
    },
    refundReason: {
      type: String,
    },
    cancelledAt: {
      type: Date,
    },
    disconnectPositionPolicy: {
      type: String,
      enum: ['CLOSE_ALL', 'KEEP_OPEN'],
    },
    closedOnDisconnectCount: {
      type: Number,
      default: 0,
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
    flutterwaveRef: {
      type: String,
      required: true,
      trim: true,
    },
    fleetAccountKey: {
      type: String,
      index: true,
      trim: true,
    },
    fleetNodeId: {
      type: String,
      trim: true,
    },
    fleetStatus: {
      type: String,
      enum: ['NONE', 'PROVISIONING', 'RUNNING', 'STOPPED', 'ERROR'],
      default: 'NONE',
    },
  },
  {
    timestamps: true,
  }
);

SubscriptionSchema.index(
  { strategyId: 1, status: 1, expiryDate: 1 },
  { name: 'active_strategy_subscribers' }
);
SubscriptionSchema.index(
  { status: 1, expiryDate: 1 },
  { name: 'expiry_sweep_lookup' }
);
SubscriptionSchema.index(
  { copierUserId: 1, status: 1, createdAt: -1 },
  { name: 'copier_active_subs' }
);
SubscriptionSchema.index(
  { traderUserId: 1, status: 1, createdAt: -1 },
  { name: 'trader_active_subs' }
);
SubscriptionSchema.index(
  { copierUserId: 1, mt5Login: 1, mt5Server: 1, status: 1 },
  { name: 'copier_mt5_active_lookup' }
);

if (
  mongoose.models.Subscription &&
  (!mongoose.models.Subscription.schema.path('defaultSymbol') ||
    !mongoose.models.Subscription.schema.path('disconnectPositionPolicy'))
) {
  delete mongoose.models.Subscription;
}

const Subscription: Model<ISubscription> =
  mongoose.models.Subscription ||
  mongoose.model<ISubscription>('Subscription', SubscriptionSchema);

export default Subscription;
