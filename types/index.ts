export type VerificationStatus = 'PENDING_REVIEW' | 'VERIFIED' | 'REJECTED';

export type UserRole = 'COPIER' | 'TRADER' | 'ADMIN';

export interface User {
  id: string;
  email: string;
  name: string;
  role: UserRole;
  createdAt: string;
  mt5Account?: {
    server: string;
    login: string;
    accountType: 'INVESTOR' | 'MASTER';
    connectedAt: string;
  };
}

export interface ClosedTrade {
  id: string;
  symbol: string;
  type: 'BUY' | 'SELL';
  lots: number;
  openPrice: number;
  closePrice: number;
  profit: number; // positive = profit, negative = loss
  closeTime: string;
}

export interface CopierReview {
  id: string;
  author: string;
  verifiedDuration: string;
  rating: number; // 1-5
  date: string;
  comment: string;
}

export interface TraderStrategy {
  id: string;
  userId: string;
  traderName: string;
  strategyTitle: string;
  description: string;
  mt5Server: string;
  mt5Login: string;
  monthlyPrice: number; // USD per month
  payoutBank: string;
  payoutAccount: string;
  verifiedStatus: VerificationStatus;
  isFeatured: boolean;
  createdAt: string;
  // Metrics populated upon MT5 connection verification
  balance?: number;
  equity?: number;
  gainPercent?: number;
  drawdownPercent?: number;
  winRatePercent?: number;
  totalTrades?: number;
  subscribersCount: number;
  activeCopiers?: number;
  lastTrade?: ClosedTrade;
  recentTrades?: ClosedTrade[];
  reviews?: CopierReview[];
}

export type LotSizingMode = 'PROPORTIONAL' | 'FIXED';

export interface Subscription {
  id: string;
  copierUserId: string;
  copierEmail: string;
  strategyId: string;
  strategyTitle: string;
  traderName: string;
  mt5Server: string;
  mt5Login: string;
  lotSizingMode?: LotSizingMode; // Proportional auto-scale vs Fixed lot
  lotSize: number; // Copier's custom fixed lot size or baseline
  lotMultiplier?: number; // e.g., 1.0x (100% balance proportion), 0.5x conservative
  emergencyStopEquity?: number; // Stop copying if account equity drops below this $
  maxOpenTrades?: number; // Max concurrent active trades
  monthlyPrice: number;
  platformFee: number; // 20%
  traderPayout: number; // 80%
  status: 'ACTIVE' | 'EXPIRED' | 'CANCELLED';
  startDate: string;
  subscribedAt?: string;
  expiryDate: string;
  flutterwaveRef: string;
}

export interface OpenTradePosition {
  id: string;
  ticket?: number;
  subscriptionId?: string;
  strategyId?: string;
  traderName: string;
  strategyTitle?: string;
  symbol: string;
  type: 'BUY' | 'SELL';
  lots: number;
  openPrice: number;
  currentPrice: number;
  floatingProfit: number;
  openTime: string;
  stopLoss?: number;
  takeProfit?: number;
  isAlphaSync?: boolean;
  source?: 'ALPHASYNC' | 'MANUAL';
}

export interface TradeHistoryItem {
  id: string;
  ticket: number;
  traderName: string;
  strategyTitle?: string;
  symbol: string;
  type: 'BUY' | 'SELL';
  lots: number;
  openPrice: number;
  closePrice: number;
  profit: number;
  openTime: string;
  closeTime: string;
  isAlphaSync: boolean;
}

export interface CopyNotification {
  id: string;
  title: string;
  message: string;
  traderName: string;
  symbol?: string;
  type: 'TRADE_OPEN' | 'TRADE_CLOSE' | 'TP_HIT' | 'SL_HIT' | 'SUB_RENEW';
  profit?: number;
  timestamp: string;
  read: boolean;
}

