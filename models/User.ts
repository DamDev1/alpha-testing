import mongoose, { Schema, Document, Model } from 'mongoose';
import { UserRole } from '@/types';

export interface IUser extends Document {
  name: string;
  email: string;
  password?: string;
  role: UserRole;
  isSuspended: boolean;
  emailVerified: boolean;
  emailVerifiedAt?: Date;
  emailVerificationOtpHash?: string;
  emailVerificationExpiresAt?: Date;
  passwordResetOtpHash?: string;
  passwordResetExpiresAt?: Date;
  walletBalance: number;
  escrowBalance: number;
  totalWithdrawn: number;
  payoutBank?: string;
  payoutAccount?: string;
  notifications?: Array<{
    id: string;
    title: string;
    message: string;
    traderName: string;
    type: string;
    profit?: number;
    emailSent?: boolean;
    timestamp: string;
    read: boolean;
  }>;
  mt5Account?: {
    server: string;
    login: string;
    accountType: 'INVESTOR' | 'MASTER';
    encryptedPassword?: string;
    iv?: string;
    tag?: string;
    balance?: number;
    equity?: number;
    marginFree?: number;
    margin?: number;
    currency?: string;
    leverage?: number;
    connectedAt: Date;
  };
  createdAt: Date;
  updatedAt: Date;
}

const UserSchema = new Schema<IUser>(
  {
    name: {
      type: String,
      required: [true, 'Please provide a name'],
      trim: true,
    },
    email: {
      type: String,
      required: [true, 'Please provide an email'],
      unique: true,
      lowercase: true,
      trim: true,
      index: true,
    },
    password: {
      type: String,
      required: [true, 'Please provide a password'],
      select: false, // Prevents returning hashed password in queries by default
    },
    role: {
      type: String,
      enum: ['COPIER', 'TRADER', 'ADMIN'],
      default: 'COPIER',
    },
    isSuspended: {
      type: Boolean,
      default: false,
    },
    emailVerified: {
      type: Boolean,
      default: false,
    },
    emailVerifiedAt: {
      type: Date,
    },
    emailVerificationOtpHash: {
      type: String,
      select: false,
    },
    emailVerificationExpiresAt: {
      type: Date,
      select: false,
    },
    passwordResetOtpHash: {
      type: String,
      select: false,
    },
    passwordResetExpiresAt: {
      type: Date,
      select: false,
    },
    walletBalance: {
      type: Number,
      default: 0,
      min: 0,
    },
    escrowBalance: {
      type: Number,
      default: 0,
      min: 0,
    },
    totalWithdrawn: {
      type: Number,
      default: 0,
      min: 0,
    },
    payoutBank: {
      type: String,
      trim: true,
    },
    payoutAccount: {
      type: String,
      trim: true,
    },
    notifications: [
      {
        id: { type: String },
        title: { type: String },
        message: { type: String },
        traderName: { type: String },
        type: { type: String },
        profit: { type: Number },
        emailSent: { type: Boolean, default: true },
        timestamp: { type: String },
        read: { type: Boolean, default: false },
      },
    ],
    mt5Account: {
      server: { type: String, trim: true },
      login: { type: String, trim: true },
      accountType: { type: String, enum: ['INVESTOR', 'MASTER'] },
      encryptedPassword: { type: String },
      iv: { type: String },
      tag: { type: String },
      balance: { type: Number },
      equity: { type: Number },
      marginFree: { type: Number },
      margin: { type: Number },
      currency: { type: String },
      leverage: { type: Number },
      connectedAt: { type: Date, default: Date.now },
    },
  },
  {
    timestamps: true,
  }
);

UserSchema.index({ role: 1, createdAt: -1 }, { name: 'user_role_created' });

if (
  mongoose.models.User &&
  (!mongoose.models.User.schema.path('emailVerificationOtpHash') ||
    !mongoose.models.User.schema.path('passwordResetOtpHash'))
) {
  delete mongoose.models.User;
}

const User: Model<IUser> =
  mongoose.models.User || mongoose.model<IUser>('User', UserSchema);

export default User;
