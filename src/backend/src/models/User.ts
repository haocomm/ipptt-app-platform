import mongoose, { Schema, Document } from 'mongoose';

export interface IUserDocument extends Document {
  mumbleId: number;
  serverId: number;
  name: string;
  email?: string;
  groups: string[];
  isActive: boolean;
  createdAt: Date;
  updatedAt: Date;
}

const userSchema = new Schema<IUserDocument>(
  {
    mumbleId: {
      type: Number,
      sparse: true,
    },
    serverId: {
      type: Number,
      default: 1,
    },
    name: {
      type: String,
      required: true,
      trim: true,
    },
    email: {
      type: String,
      lowercase: true,
      trim: true,
    },
    groups: {
      type: [String],
      default: [],
    },
    isActive: {
      type: Boolean,
      default: true,
    },
  },
  { timestamps: true }
);

// Unique per server — same mumbleId can exist on different servers
userSchema.index({ mumbleId: 1, serverId: 1 }, { unique: true, sparse: true });
userSchema.index({ name: 'text', email: 'text' });

export const User = mongoose.model<IUserDocument>('User', userSchema);
