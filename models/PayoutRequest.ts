import mongoose, { Schema, Document, Model } from 'mongoose';

export interface IPayoutRequest extends Document {
  traderUserId: string;
  traderName: string;
  traderEmail: string;
  amount: number;
  bankName: string;
  accountNumber: string;
  status: 'PENDING' | 'PAID' | 'REJECTED';
  adminNote?: string;
  processedAt?: Date;
  createdAt: Date;
  updatedAt: Date;
}

const PayoutRequestSchema = new Schema<IPayoutRequest>(
  {
    traderUserId: { type: String, required: true, index: true },
    traderName: { type: String, required: true },
    traderEmail: { type: String, required: true },
    amount: { type: Number, required: true, min: 1 },
    bankName: { type: String, required: true },
    accountNumber: { type: String, required: true },
    status: {
      type: String,
      enum: ['PENDING', 'PAID', 'REJECTED'],
      default: 'PENDING',
      index: true,
    },
    adminNote: { type: String },
    processedAt: { type: Date },
  },
  { timestamps: true }
);

PayoutRequestSchema.index({ status: 1, createdAt: -1 }, { name: 'payout_status_created' });
PayoutRequestSchema.index({ traderUserId: 1, createdAt: -1 }, { name: 'payout_trader_created' });

const PayoutRequest: Model<IPayoutRequest> =
  mongoose.models.PayoutRequest ||
  mongoose.model<IPayoutRequest>('PayoutRequest', PayoutRequestSchema);

export default PayoutRequest;

