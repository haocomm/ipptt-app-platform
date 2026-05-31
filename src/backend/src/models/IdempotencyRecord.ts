import mongoose, { Schema, Document } from 'mongoose';

export interface IIdempotencyRecordDocument extends Document {
  key: string;
  bodyHash: string;
  managerId: string;
  statusCode: number | null;
  responseBody: any;
  createdAt: Date;
  updatedAt: Date;
}

const idempotencySchema = new Schema<IIdempotencyRecordDocument>(
  {
    key: {
      type: String,
      required: true,
      unique: true,
    },
    bodyHash: {
      type: String,
      required: true,
    },
    managerId: {
      type: String,
      required: true,
    },
    statusCode: {
      type: Number,
      default: null,
    },
    responseBody: {
      type: Schema.Types.Mixed,
      default: null,
    },
  },
  { timestamps: true }
);

idempotencySchema.index({ createdAt: 1 }, { expireAfterSeconds: 86400 });

export const IdempotencyRecord = mongoose.model<IIdempotencyRecordDocument>(
  'IdempotencyRecord',
  idempotencySchema
);
