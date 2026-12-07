import mongoose, { Schema, Document, Model } from 'mongoose';

export type WalletTransactionType =
  | 'DEPOSIT'
  | 'SUBSCRIPTION_PAYMENT'
  | 'REFUND'
  | 'SUBSCRIBER_EARNING'
  | 'SUBSCRIBER_REFUND_DEDUCTION'
  | 'AGENT_PURCHASE'
  | 'WITHDRAWAL_REQUEST'
  | 'WITHDRAWAL_PAID'
  | 'WITHDRAWAL_REJECTED';

export interface IWalletTransaction extends Document {
  userId: string;
  userRole: 'COPIER' | 'TRADER';
  type: WalletTransactionType;
  direction: 'CREDIT' | 'DEBIT';
  amount: number;
  balanceAfter: number;
  description: string;
  reference?: string;
  status: 'COMPLETED' | 'PENDING' | 'REJECTED';
  createdAt: Date;
}

const WalletTransactionSchema: Schema<IWalletTransaction> = new Schema(
  {
    userId: { type: String, required: true, index: true },
    userRole: { type: String, enum: ['COPIER', 'TRADER'], required: true },
    type: {
      type: String,
      enum: [
        'DEPOSIT',
        'SUBSCRIPTION_PAYMENT',
        'REFUND',
        'SUBSCRIBER_EARNING',
        'SUBSCRIBER_REFUND_DEDUCTION',
        'AGENT_PURCHASE',
        'WITHDRAWAL_REQUEST',
        'WITHDRAWAL_PAID',
        'WITHDRAWAL_REJECTED',
      ],
      required: true,
    },
    direction: { type: String, enum: ['CREDIT', 'DEBIT'], required: true },
    amount: { type: Number, required: true },
    balanceAfter: { type: Number, default: 0 },
    description: { type: String, required: true },
    reference: { type: String },
    status: {
      type: String,
      enum: ['COMPLETED', 'PENDING', 'REJECTED'],
      default: 'COMPLETED',
    },
  },
  { timestamps: true }
);

WalletTransactionSchema.index({ userId: 1, createdAt: -1 }, { name: 'wallet_user_history' });
WalletTransactionSchema.index({ reference: 1 }, { name: 'wallet_reference_lookup' });

const WalletTransaction: Model<IWalletTransaction> =
  mongoose.models.WalletTransaction ||
  mongoose.model<IWalletTransaction>('WalletTransaction', WalletTransactionSchema);

export default WalletTransaction;

