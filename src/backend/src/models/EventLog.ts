import mongoose, { Schema, Document } from 'mongoose';

export interface IEventLogDocument extends Document {
  eventType: string;
  actorId?: string;
  actorType?: 'manager' | 'user' | 'device' | 'system';
  targetType?: string;
  targetId?: string;
  details?: Record<string, unknown>;
  timestamp: Date;
}

const eventLogSchema = new Schema<IEventLogDocument>({
  eventType: {
    type: String,
    required: true,
    index: true,
  },
  actorId: {
    type: String,
  },
  actorType: {
    type: String,
    enum: ['manager', 'user', 'device', 'system'],
  },
  targetType: {
    type: String,
  },
  targetId: {
    type: String,
  },
  details: {
    type: Schema.Types.Mixed,
  },
  timestamp: {
    type: Date,
    default: Date.now,
    index: true,
  },
});

// TTL index: auto-delete logs after 90 days (configurable via direct index update)
eventLogSchema.index({ timestamp: 1 }, { expireAfterSeconds: 90 * 24 * 60 * 60 });

export const EventLog = mongoose.model<IEventLogDocument>('EventLog', eventLogSchema);
