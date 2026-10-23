import mongoose, { Schema, Document, Model } from 'mongoose';
import { UserRole } from '@/types';

export interface IUser extends Document {
  name: string;
  email: string;
  password?: string;
  role: UserRole;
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

const User: Model<IUser> =
  mongoose.models.User || mongoose.model<IUser>('User', UserSchema);

export default User;
