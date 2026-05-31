import mongoose, { Schema, Document, Types } from 'mongoose';

export interface IDeviceConfigDocument extends Document {
  deviceId: Types.ObjectId;
  configXml: string;
  templateId?: Types.ObjectId;
  version: number;
  createdBy: Types.ObjectId;
  createdAt: Date;
}

const deviceConfigSchema = new Schema<IDeviceConfigDocument>(
  {
    deviceId: {
      type: Schema.Types.ObjectId,
      ref: 'Device',
      required: true,
    },
    configXml: {
      type: String,
      required: true,
    },
    templateId: {
      type: Schema.Types.ObjectId,
      ref: 'ConfigTemplate',
    },
    version: {
      type: Number,
      required: true,
    },
    createdBy: {
      type: Schema.Types.ObjectId,
      ref: 'Manager',
    },
  },
  { timestamps: { createdAt: true, updatedAt: false } }
);

deviceConfigSchema.index({ deviceId: 1, version: -1 });

export const DeviceConfig = mongoose.model<IDeviceConfigDocument>('DeviceConfig', deviceConfigSchema);
