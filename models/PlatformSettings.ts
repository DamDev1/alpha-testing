import mongoose, { Schema, Document, Model } from 'mongoose';
import { PlatformSettingsConfig } from '@/types';

export interface IPlatformSettings extends Document {
  key: string;
  platformFeePercent: number;
  maxCopiersPerTrader: number;
  maxAllowedDrawdownPercent: number;
  minTrades90Days: number;
  updatedAt: Date;
}

const PlatformSettingsSchema = new Schema<IPlatformSettings>(
  {
    key: { type: String, default: 'GLOBAL', unique: true, index: true },
    platformFeePercent: { type: Number, default: 10, min: 0, max: 50 },
    maxCopiersPerTrader: { type: Number, default: 5, min: 1, max: 100 },
    maxAllowedDrawdownPercent: { type: Number, default: 30, min: 5, max: 80 },
    minTrades90Days: { type: Number, default: 20, min: 1, max: 500 },
  },
  { timestamps: true }
);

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
        minTrades90Days: 20,
      });
    }
    return {
      platformFeePercent: doc.platformFeePercent,
      maxCopiersPerTrader: doc.maxCopiersPerTrader,
      maxAllowedDrawdownPercent: doc.maxAllowedDrawdownPercent,
      minTrades90Days: doc.minTrades90Days,
    };
  } catch {
    return {
      platformFeePercent: 10,
      maxCopiersPerTrader: 5,
      maxAllowedDrawdownPercent: 30,
      minTrades90Days: 20,
    };
  }
}

export default PlatformSettings;

