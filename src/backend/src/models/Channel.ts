import mongoose, { Schema, Document, Types } from 'mongoose';

export interface IChannelDocument extends Document {
  mumbleId: number;
  name: string;
  description?: string;
  parentId?: Types.ObjectId;
  position: number;
  createdAt: Date;
  updatedAt: Date;
}

const channelSchema = new Schema<IChannelDocument>(
  {
    mumbleId: {
      type: Number,
      unique: true,
    },
    name: {
      type: String,
      required: true,
      trim: true,
    },
    description: {
      type: String,
      trim: true,
    },
    parentId: {
      type: Schema.Types.ObjectId,
      ref: 'Channel',
    },
    position: {
      type: Number,
      default: 0,
    },
  },
  { timestamps: true }
);

export const Channel = mongoose.model<IChannelDocument>('Channel', channelSchema);
