import mongoose, { Schema, Document, Model } from 'mongoose';

export interface ICopierAccount extends Document {
  userId: mongoose.Types.ObjectId;
  accountName?: string;
  server: string;
  login: string;
  defaultSymbol?: string;
  encryptedPassword?: string;
  iv?: string;
  tag?: string;
  initialBalance?: number;
  balance?: number;
  equity?: number;
  marginFree?: number;
  margin?: number;
  currency?: string;
  leverage?: number;
  connectedStrategyId?: mongoose.Types.ObjectId;
  connectedStrategyTitle?: string;
  connectedTraderName?: string;
  connectedSubscriptionId?: mongoose.Types.ObjectId;
  status: 'ONLINE' | 'OFFLINE' | 'AUTH_ERROR';
  lastSyncTime?: Date;
  fleetSyncKey?: string;
  fleetNodeId?: string;
  fleetContainerId?: string;
  fleetStatus?: 'NONE' | 'PROVISIONING' | 'RUNNING' | 'STOPPED' | 'ERROR';
  fleetLastHeartbeatAt?: Date;
  createdAt: Date;
  updatedAt: Date;
}

const CopierAccountSchema = new Schema<ICopierAccount>(
  {
    userId: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    accountName: { type: String, trim: true },
    server: { type: String, required: true, trim: true },
    login: { type: String, required: true, trim: true },
    defaultSymbol: { type: String, trim: true },
    encryptedPassword: { type: String },
    iv: { type: String },
    tag: { type: String },
    initialBalance: { type: Number, default: 0 },
    balance: { type: Number, default: 0 },
    equity: { type: Number, default: 0 },
    marginFree: { type: Number, default: 0 },
    margin: { type: Number, default: 0 },
    currency: { type: String, default: 'USD' },
    leverage: { type: Number, default: 500 },
    connectedStrategyId: { type: Schema.Types.ObjectId, ref: 'Strategy' },
    connectedStrategyTitle: { type: String },
    connectedTraderName: { type: String },
    connectedSubscriptionId: { type: Schema.Types.ObjectId, ref: 'Subscription' },
    status: { type: String, enum: ['ONLINE', 'OFFLINE', 'AUTH_ERROR'], default: 'ONLINE' },
    lastSyncTime: { type: Date },
    fleetSyncKey: { type: String, index: true },
    fleetNodeId: { type: String, trim: true },
    fleetContainerId: { type: String, trim: true },
    fleetStatus: {
      type: String,
      enum: ['NONE', 'PROVISIONING', 'RUNNING', 'STOPPED', 'ERROR'],
      default: 'NONE',
    },
    fleetLastHeartbeatAt: { type: Date },
  },
  { timestamps: true }
);

CopierAccountSchema.index({ userId: 1, login: 1, server: 1 }, { unique: true });
CopierAccountSchema.index({ userId: 1, status: 1 }, { name: 'copier_user_status' });

if (
  mongoose.models.CopierAccount &&
  !mongoose.models.CopierAccount.schema.path('defaultSymbol')
) {
  delete mongoose.models.CopierAccount;
}

const CopierAccount: Model<ICopierAccount> =
  mongoose.models.CopierAccount || mongoose.model<ICopierAccount>('CopierAccount', CopierAccountSchema);

export default CopierAccount;
