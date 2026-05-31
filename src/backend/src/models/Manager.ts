import mongoose, { Schema, Document } from 'mongoose';

export interface IManagerDocument extends Document {
  email: string;
  name: string;
  avatarUrl?: string;
  role: 'admin' | 'user';
  status: 'pending' | 'approved' | 'rejected';
  oauthProvider: 'google' | 'azure' | 'line';
  oauthId: string;
  refreshToken?: string;
  notificationPreferences?: {
    geofenceAlert: boolean;
    deviceOffline: boolean;
    securityAlert: boolean;
    masterDisabled: boolean;
  };
  createdAt: Date;
  updatedAt: Date;
}

const managerSchema = new Schema<IManagerDocument>(
  {
    email: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true,
    },
    name: {
      type: String,
      required: true,
      trim: true,
    },
    avatarUrl: {
      type: String,
    },
    role: {
      type: String,
      enum: ['admin', 'user'],
      default: 'user',
    },
    status: {
      type: String,
      enum: ['pending', 'approved', 'rejected'],
      default: 'pending',
    },
    oauthProvider: {
      type: String,
      enum: ['google', 'azure', 'line'],
      required: true,
    },
    oauthId: {
      type: String,
      required: true,
    },
    refreshToken: {
      type: String,
    },
    notificationPreferences: {
      type: new Schema({
        geofenceAlert: { type: Boolean, default: true },
        deviceOffline: { type: Boolean, default: true },
        securityAlert: { type: Boolean, default: true },
        masterDisabled: { type: Boolean, default: false },
      }, { _id: false }),
      default: { geofenceAlert: true, deviceOffline: true, securityAlert: true, masterDisabled: false },
    },
  },
  {
    timestamps: true,
  }
);

managerSchema.index({ oauthProvider: 1, oauthId: 1 }, { unique: true });

export const Manager = mongoose.model<IManagerDocument>('Manager', managerSchema);
