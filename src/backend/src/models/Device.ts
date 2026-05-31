import mongoose, { Schema, Document } from 'mongoose';

export interface IHwInfo {
  cpuTemp?: number;
  uptime?: number;
  softwareVersion?: string;
}

export interface IDeviceDocument extends Document {
  name: string;
  ipAddress?: string;
  macAddress?: string;
  deviceType: string;
  status: 'online' | 'offline';
  isMuted: boolean;
  lastSeen?: Date;
  traccarId?: number;
  apiKey?: string;
  mqttUsername?: string;
  mqttPassword?: string;
  hwInfo?: IHwInfo;
  linkQuality?: string;
  signalLevel?: string;
  createdAt: Date;
  updatedAt: Date;
}

const deviceSchema = new Schema<IDeviceDocument>(
  {
    name: {
      type: String,
      required: true,
      trim: true,
    },
    ipAddress: {
      type: String,
      trim: true,
    },
    macAddress: {
      type: String,
      trim: true,
    },
    deviceType: {
      type: String,
      default: 'talkkonnect',
    },
    status: {
      type: String,
      enum: ['online', 'offline'],
      default: 'offline',
    },
    isMuted: {
      type: Boolean,
      default: false,
    },
    lastSeen: {
      type: Date,
    },
    traccarId: {
      type: Number,
    },
    apiKey: {
      type: String,
      unique: true,
      sparse: true,
    },
    mqttUsername: {
      type: String,
      unique: true,
      sparse: true,
    },
    mqttPassword: {
      type: String,
    },
    hwInfo: {
      cpuTemp: Number,
      uptime: Number,
      softwareVersion: String,
    },
    linkQuality: {
      type: String,
    },
    signalLevel: {
      type: String,
    },
  },
  { timestamps: true }
);

deviceSchema.index({ status: 1 });
deviceSchema.index({ traccarId: 1 }, { sparse: true });

export const Device = mongoose.model<IDeviceDocument>('Device', deviceSchema);
