export type VerificationStatus = 'PENDING_REVIEW' | 'VERIFIED' | 'REJECTED' | 'PAUSED';

export type ProbationStatus =
  | 'OWNERSHIP_PENDING'
  | 'MONITORING'
  | 'PASSED_WAITING_ADMIN'
  | 'VERIFIED';

export interface OwnershipChallenge {
  symbol: string;
  orderType: 'BUY_LIMIT';
  volume: number;
  targetPrice: number;
  otpDigits: string;
  brokerChallengeTime: number;
  createdAt: string;
  expiresAt: string;
}

export type UserRole = 'COPIER' | 'TRADER' | 'ADMIN';

export interface AuditScorecard {
  isLiveAccount: boolean;
  trades90d: number; // Target: >= 25 (min 20-30 over 3 months)
  maxDrawdownPercent: number; // Target: <= 25% optimal, <= 30% max allowed
  winRatePercent: number;
  profitFactor: number;
  netProfit90d: number;
  activeWeeks: number;
  martingaleDetected: boolean;
  passedAutomatedChecks: boolean;
  flags: string[];
  auditedAt: string;
}

export interface User {
  id: string;
  email: string;
  name: string;
  role: UserRole;
  emailVerified?: boolean;
  createdAt: string;
  isSuspended?: boolean;
  walletBalance?: number; // Copier: Fund-only subscription credits | Trader: Withdraw-only earnings
  escrowBalance?: number; // Legacy escrow field retained for backward compatibility
  totalWithdrawn?: number;
  payoutBank?: string;
  payoutAccount?: string;
  mt5Account?: {
    server: string;
    login: string;
    accountType: 'INVESTOR' | 'MASTER';
    connectedAt: string;
  };
}

export interface PayoutRequestItem {
  id: string;
  traderUserId: string;
  traderName: string;
  traderEmail: string;
  amount: number;
  bankName: string;
  accountNumber: string;
  status: 'PENDING' | 'PAID' | 'REJECTED';
  adminNote?: string;
  createdAt: string;
  processedAt?: string;
}

export interface WalletTransactionItem {
  id: string;
  userId: string;
  userRole: 'COPIER' | 'TRADER';
  type:
    | 'DEPOSIT'
    | 'SUBSCRIPTION_PAYMENT'
    | 'REFUND'
    | 'SUBSCRIBER_EARNING'
    | 'SUBSCRIBER_REFUND_DEDUCTION'
    | 'AGENT_PURCHASE'
    | 'WITHDRAWAL_REQUEST'
    | 'WITHDRAWAL_PAID'
    | 'WITHDRAWAL_REJECTED';
  direction: 'CREDIT' | 'DEBIT';
  amount: number;
  balanceAfter: number;
  description: string;
  reference?: string;
  status: 'COMPLETED' | 'PENDING' | 'REJECTED';
  createdAt: string;
}

export interface SyncAgentItem {
  id: string;
  label: string;
  status: 'ACTIVE' | 'EXPIRED';
  priceUsd: number;
  startDate: string;
  expiryDate: string;
}

export type AnnouncementTone = 'info' | 'warning' | 'success';

export interface PlatformSettingsConfig {
  platformFeePercent: number;
  maxCopiersPerTrader: number;
  maxAllowedDrawdownPercent: number;
  minProbationTrades: number;
  minProbationGainPercent: number;
  autoApproveAfterHours: number;
  minTrades90Days?: number;
  usdToNgnRate?: number;
  syncAgentMonthlyPrice?: number;
  announcementEnabled?: boolean;
  announcementTitle?: string;
  announcementMessage?: string;
  announcementTone?: AnnouncementTone;
  announcementUpdatedAt?: string;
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
  rejectionReason?: string;
  isPublic?: boolean;
  isFeatured: boolean;
  createdAt: string;
  // Metrics populated upon MT5 connection verification
  initialBalance?: number;
  balance?: number;
  equity?: number;
  gainPercent?: number;
  drawdownPercent?: number;
  winRatePercent?: number;
  totalTrades?: number;
  subscribersCount: number;
  activeCopiers?: number;
  ownershipVerified?: boolean;
  ownershipVerifiedAt?: string;
  ownershipChallenge?: OwnershipChallenge;
  probationStatus?: ProbationStatus;
  probationStartedAt?: string;
  probationBaselineBalance?: number;
  probationTradesCount?: number;
  probationNetProfit?: number;
  probationGainPercent?: number;
  probationPassedAt?: string;
  autoApproveAt?: string;
  verifiedAt?: string;
  auditScorecard?: AuditScorecard;
  lastTrade?: ClosedTrade;
  recentTrades?: ClosedTrade[];
  reviews?: CopierReview[];
}

export type LotSizingMode = 'PROPORTIONAL' | 'FIXED';

export type EscrowStatus = 'LOCKED' | 'RELEASED_TO_TRADER' | 'REFUNDED_TO_COPIER';

export interface Subscription {
  id: string;
  copierUserId: string;
  copierEmail: string;
  strategyId: string;
  strategyTitle: string;
  traderName: string;
  mt5Server: string;
  mt5Login: string;
  initialBalance?: number;
  currentBalance?: number;
  currentEquity?: number;
  lotSizingMode?: LotSizingMode; // Proportional auto-scale vs Fixed lot
  lotSize: number; // Copier's custom fixed lot size or baseline
  lotMultiplier?: number; // e.g., 1.0x (100% balance proportion), 0.5x conservative
  emergencyStopEquity?: number; // Stop copying if account equity drops below this $
  maxOpenTrades?: number; // Max concurrent active trades
  monthlyPrice: number;
  platformFee: number; // 10-20%
  traderPayout: number; // 80-90%
  status: 'ACTIVE' | 'EXPIRED' | 'CANCELLED' | 'REFUNDED';
  escrowStatus?: EscrowStatus;
  cycleNetProfit?: number;
  refundedAt?: string;
  refundReason?: string;
  startDate: string;
  subscribedAt?: string;
  expiryDate: string;
  flutterwaveRef: string;
}

export interface OpenTradePosition {
  id: string;
  ticket?: number;
  copierLogin?: string;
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
  type:
    | 'TRADE_OPEN'
    | 'TRADE_CLOSE'
    | 'TP_HIT'
    | 'SL_HIT'
    | 'SUB_RENEW'
    | 'WELCOME'
    | 'MT5_CONNECTED'
    | 'VERIFICATION_APPROVED'
    | 'VERIFICATION_REJECTED'
    | 'CIRCUIT_BREAKER_PAUSED'
    | 'ESCROW_REFUNDED'
    | 'ESCROW_RELEASED';
  profit?: number;
  emailSent?: boolean;
  timestamp: string;
  read: boolean;
}

export interface SnapshotPosition {
  ticket: number;
  symbol: string;
  type: 'BUY' | 'SELL';
  lots: number;
  openPrice: number;
  currentPrice?: number;
  floatingProfit?: number;
  isAlphaSync?: boolean;
  magic?: number;
  comment?: string;
  openTime?: string | Date;
  _copierLogin?: string;
}

export interface CopierSnapshotDoc {
  copierLogin?: string;
  balance?: number;
  equity?: number;
  marginFree?: number;
  margin?: number;
  currency?: string;
  leverage?: number;
  positions?: SnapshotPosition[];
}

export interface PopulatedStrategySummary {
  _id?: unknown;
  traderName?: string;
  strategyTitle?: string;
  balance?: number;
  gainPercent?: number;
  monthlyPrice?: number;
}

export type LeaderboardPeriod = 'ALL_TIME' | '30D' | '7D';

export type LeaderboardMetric = 'ROI' | 'PROFIT';

export type LeaderboardTab = 'TRADERS' | 'COPIERS';

export interface TraderLeaderboardEntry {
  strategyId: string;
  userId: string;
  traderName: string;
  strategyTitle: string;
  isFeatured: boolean;
  isVerified: boolean;
  isCurrentUser: boolean;
  roiPercent: number;
  netProfitUsd: number;
  winRatePercent: number;
  maxDrawdownPercent: number;
  totalTrades: number;
  activeCopiers: number;
  monthlyPrice: number;
  joinedAt: string;
}

export interface CopierLeaderboardTopStrategy {
  strategyId: string;
  strategyTitle: string;
  traderName: string;
  traderUserId?: string;
  profitUsd: number;
}

export interface CopierLeaderboardEntry {
  copierUserId: string;
  maskedName: string;
  handleTag: string;
  isCurrentUser: boolean;
  roiPercent: number;
  netProfitUsd: number;
  winRatePercent: number;
  totalCopiedTrades: number;
  winningTrades: number;
  activeStrategiesCount: number;
  topStrategy?: CopierLeaderboardTopStrategy;
  joinedAt: string;
}

export interface LeaderboardSummary {
  totalVerifiedTraders: number;
  totalActiveCopiers: number;
  totalCopiedProfitUsd: number;
  bestTraderRoiPercent: number;
  bestCopierRoiPercent: number;
}

export interface LeaderboardResponse {
  period: LeaderboardPeriod;
  traders: TraderLeaderboardEntry[];
  copiers: CopierLeaderboardEntry[];
  summary: LeaderboardSummary;
}

