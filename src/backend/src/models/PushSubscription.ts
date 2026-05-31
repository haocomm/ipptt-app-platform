import mongoose, { Schema, Document } from 'mongoose';

export interface IPushSubscriptionDocument extends Document {
  managerId: string;
  endpoint: string;
  keys: {
    p256dh: string;
    auth: string;
  };
  userAgent?: string;
  createdAt: Date;
  updatedAt: Date;
}

const pushSubscriptionSchema = new Schema<IPushSubscriptionDocument>(
  {
    managerId: {
      type: String,
      required: true,
      index: true,
    },
    endpoint: {
      type: String,
      required: true,
    },
    keys: {
      p256dh: { type: String, required: true },
      auth: { type: String, required: true },
    },
    userAgent: {
      type: String,
      trim: true,
    },
  },
  { timestamps: true }
);

// Compound unique: one subscription per manager per endpoint
pushSubscriptionSchema.index({ managerId: 1, endpoint: 1 }, { unique: true });

export const PushSubscription = mongoose.model<IPushSubscriptionDocument>(
  'PushSubscription',
  pushSubscriptionSchema
);
