import mongoose, { Schema, Document, Model } from 'mongoose';
import { AnnouncementTone, PlatformSettingsConfig } from '@/types';

export interface IPlatformSettings extends Document {
  key: string;
  platformFeePercent: number;
  maxCopiersPerTrader: number;
  maxAllowedDrawdownPercent: number;
  minProbationTrades: number;
  minProbationGainPercent: number;
  autoApproveAfterHours: number;
  minTrades90Days: number;
  usdToNgnRate: number;
  syncAgentMonthlyPrice: number;
  announcementEnabled?: boolean;
  announcementTitle?: string;
  announcementMessage?: string;
  announcementTone?: AnnouncementTone;
  announcementUpdatedAt?: Date;
  updatedAt: Date;
}

const PlatformSettingsSchema = new Schema<IPlatformSettings>(
  {
    key: { type: String, default: 'GLOBAL', unique: true, index: true },
    platformFeePercent: { type: Number, default: 10, min: 0, max: 50 },
    maxCopiersPerTrader: { type: Number, default: 5, min: 1, max: 10000 },
    maxAllowedDrawdownPercent: { type: Number, default: 30, min: 5, max: 80 },
    minProbationTrades: { type: Number, default: 3, min: 1, max: 100 },
    minProbationGainPercent: { type: Number, default: 10, min: 1, max: 500 },
    autoApproveAfterHours: { type: Number, default: 24, min: 1, max: 168 },
    minTrades90Days: { type: Number, default: 3, min: 1, max: 500 },
    usdToNgnRate: { type: Number, default: 1600, min: 100 },
    syncAgentMonthlyPrice: { type: Number, default: 10, min: 1, max: 500 },
    announcementEnabled: { type: Boolean, default: false },
    announcementTitle: { type: String, default: '', trim: true, maxlength: 120 },
    announcementMessage: { type: String, default: '', trim: true, maxlength: 500 },
    announcementTone: {
      type: String,
      enum: ['info', 'warning', 'success'],
      default: 'warning',
    },
    announcementUpdatedAt: { type: Date },
  },
  { timestamps: true }
);

if (
  mongoose.models.PlatformSettings &&
  !mongoose.models.PlatformSettings.schema.path('announcementEnabled')
) {
  delete mongoose.models.PlatformSettings;
}

const PlatformSettings: Model<IPlatformSettings> =
  mongoose.models.PlatformSettings ||
  mongoose.model<IPlatformSettings>('PlatformSettings', PlatformSettingsSchema);

export async function getPlatformSettings(): Promise<PlatformSettingsConfig> {
  try {
    let doc = await PlatformSettings.findOne({ key: 'GLOBAL' });
    if (!doc) {
      doc = await PlatformSettings.create({
        key: 'GLOBAL',
        platformFeePercent: 10,
        maxCopiersPerTrader: 5,
        maxAllowedDrawdownPercent: 30,
        minProbationTrades: 3,
        minProbationGainPercent: 10,
        autoApproveAfterHours: 24,
        minTrades90Days: 3,
        usdToNgnRate: 1600,
        syncAgentMonthlyPrice: 10,
        announcementEnabled: false,
        announcementTitle: '',
        announcementMessage: '',
        announcementTone: 'warning',
      });
    }
    return {
      platformFeePercent: doc.platformFeePercent,
      maxCopiersPerTrader: doc.maxCopiersPerTrader,
      maxAllowedDrawdownPercent: doc.maxAllowedDrawdownPercent,
      minProbationTrades: doc.minProbationTrades ?? 3,
      minProbationGainPercent: doc.minProbationGainPercent ?? 10,
      autoApproveAfterHours: doc.autoApproveAfterHours ?? 24,
      minTrades90Days: doc.minProbationTrades ?? doc.minTrades90Days ?? 3,
      usdToNgnRate: doc.usdToNgnRate || 1600,
      syncAgentMonthlyPrice: doc.syncAgentMonthlyPrice ?? 10,
      announcementEnabled: Boolean(doc.announcementEnabled),
      announcementTitle: doc.announcementTitle || '',
      announcementMessage: doc.announcementMessage || '',
      announcementTone: doc.announcementTone || 'warning',
      announcementUpdatedAt: doc.announcementUpdatedAt
        ? doc.announcementUpdatedAt.toISOString()
        : undefined,
    };
  } catch {
    return {
      platformFeePercent: 10,
      maxCopiersPerTrader: 5,
      maxAllowedDrawdownPercent: 30,
      minProbationTrades: 3,
      minProbationGainPercent: 10,
      autoApproveAfterHours: 24,
      minTrades90Days: 3,
      usdToNgnRate: 1600,
      syncAgentMonthlyPrice: 10,
      announcementEnabled: false,
      announcementTitle: '',
      announcementMessage: '',
      announcementTone: 'warning',
    };
  }
}

export default PlatformSettings;
