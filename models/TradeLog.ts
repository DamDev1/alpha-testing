import mongoose, { Schema, Document, Model } from 'mongoose';

export interface ITradeLog extends Document {
  subscriptionId?: mongoose.Types.ObjectId;
  strategyId: mongoose.Types.ObjectId;
  copierUserId: mongoose.Types.ObjectId;
  symbol: string;
  type: 'BUY' | 'SELL';
  lots: number;
  openPrice: number;
  closePrice?: number;
  floatingProfit?: number;
  realizedProfit?: number;
  profit?: number;
  masterTicket: number;
  copierTicket: number;
  openTime: Date;
  closeTime?: Date;
  stopLoss?: number;
  takeProfit?: number;
  status: 'OPEN' | 'CLOSED' | 'FORCE_CLOSED_EXPIRY';
  createdAt: Date;
  updatedAt: Date;
}

const TradeLogSchema = new Schema<ITradeLog>(
  {
    subscriptionId: {
      type: Schema.Types.ObjectId,
      ref: 'Subscription',
      index: true,
    },
    strategyId: {
      type: Schema.Types.ObjectId,
      ref: 'Strategy',
      required: true,
      index: true,
    },
    copierUserId: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    symbol: {
      type: String,
      required: true,
      uppercase: true,
      trim: true,
    },
    type: {
      type: String,
      enum: ['BUY', 'SELL'],
      required: true,
    },
    lots: {
      type: Number,
      required: true,
    },
    openPrice: {
      type: Number,
      required: true,
    },
    closePrice: {
      type: Number,
    },
    floatingProfit: {
      type: Number,
      default: 0,
    },
    realizedProfit: {
      type: Number,
    },
    profit: {
      type: Number,
    },
    masterTicket: {
      type: Number,
      required: true,
    },
    copierTicket: {
      type: Number,
      required: true,
    },
    openTime: {
      type: Date,
      default: Date.now,
    },
    closeTime: {
      type: Date,
    },
    stopLoss: {
      type: Number,
    },
    takeProfit: {
      type: Number,
    },
    status: {
      type: String,
      enum: ['OPEN', 'CLOSED', 'FORCE_CLOSED_EXPIRY'],
      default: 'OPEN',
      index: true,
    },
  },
  {
    timestamps: true,
  }
);

TradeLogSchema.index(
  { strategyId: 1, copierUserId: 1, status: 1 },
  { name: 'strategy_copier_open_trades' }
);
TradeLogSchema.index(
  { copierUserId: 1, status: 1, closeTime: -1 },
  { name: 'copier_closed_history' }
);
TradeLogSchema.index(
  { copierUserId: 1, copierTicket: 1, status: 1 },
  { name: 'copier_ticket_lookup' }
);
TradeLogSchema.index(
  { masterTicket: 1, strategyId: 1, copierUserId: 1 },
  { name: 'master_ticket_fanout_lookup' }
);

const TradeLog: Model<ITradeLog> =
  mongoose.models.TradeLog ||
  mongoose.model<ITradeLog>('TradeLog', TradeLogSchema);

export default TradeLog;
