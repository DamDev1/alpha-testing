import mongoose, { Document, Model, Schema } from 'mongoose';

export type AuditCategory =
  | 'API'
  | 'FLEET'
  | 'PAYMENT'
  | 'ADMIN'
  | 'AUTH'
  | 'SYSTEM';

export type AuditLevel = 'INFO' | 'WARN' | 'ERROR';

export type AuditActorRole =
  | 'ADMIN'
  | 'TRADER'
  | 'COPIER'
  | 'SYSTEM'
  | 'GUEST';

export interface IAuditLog extends Document {
  category: AuditCategory;
  level: AuditLevel;
  method: string;
  route: string;
  statusCode: number;
  durationMs: number;
  actorId?: string;
  actorEmail?: string;
  actorRole: AuditActorRole;
  ip?: string;
  summary: string;
  errorMessage?: string;
  metadata?: Record<string, unknown>;
  createdAt: Date;
}

const THIRTY_DAYS_SECONDS = 60 * 60 * 24 * 30;

const AuditLogSchema = new Schema<IAuditLog>(
  {
    category: {
      type: String,
      enum: ['API', 'FLEET', 'PAYMENT', 'ADMIN', 'AUTH', 'SYSTEM'],
      default: 'API',
      index: true,
    },
    level: {
      type: String,
      enum: ['INFO', 'WARN', 'ERROR'],
      default: 'INFO',
      index: true,
    },
    method: {
      type: String,
      required: true,
      trim: true,
      uppercase: true,
    },
    route: {
      type: String,
      required: true,
      trim: true,
      index: true,
    },
    statusCode: {
      type: Number,
      default: 200,
      index: true,
    },
    durationMs: {
      type: Number,
      default: 0,
    },
    actorId: {
      type: String,
      trim: true,
    },
    actorEmail: {
      type: String,
      trim: true,
      index: true,
    },
    actorRole: {
      type: String,
      enum: ['ADMIN', 'TRADER', 'COPIER', 'SYSTEM', 'GUEST'],
      default: 'GUEST',
    },
    ip: {
      type: String,
      trim: true,
    },
    summary: {
      type: String,
      required: true,
      trim: true,
    },
    errorMessage: {
      type: String,
      trim: true,
    },
    metadata: {
      type: Schema.Types.Mixed,
    },
    createdAt: {
      type: Date,
      default: Date.now,
      expires: THIRTY_DAYS_SECONDS,
    },
  },
  {
    versionKey: false,
  }
);

AuditLogSchema.index({ createdAt: -1 });
AuditLogSchema.index({ level: 1, createdAt: -1 });
AuditLogSchema.index({ category: 1, createdAt: -1 });
AuditLogSchema.index({ statusCode: 1, createdAt: -1 });

const AuditLog: Model<IAuditLog> =
  mongoose.models.AuditLog ||
  mongoose.model<IAuditLog>('AuditLog', AuditLogSchema);

export default AuditLog;
