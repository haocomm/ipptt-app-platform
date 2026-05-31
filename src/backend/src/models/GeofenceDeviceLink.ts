import mongoose, { Schema, Document } from 'mongoose';

export interface IGeofenceDeviceLink {
  geofenceId: number;
  deviceId: number;
}

export interface IGeofenceDeviceLinkDocument extends IGeofenceDeviceLink, Document {}

const GeofenceDeviceLinkSchema = new Schema<IGeofenceDeviceLinkDocument>(
  {
    geofenceId: { type: Number, required: true },
    deviceId: { type: Number, required: true },
  },
  { timestamps: true },
);

GeofenceDeviceLinkSchema.index({ geofenceId: 1 });
GeofenceDeviceLinkSchema.index({ deviceId: 1 });
GeofenceDeviceLinkSchema.index({ geofenceId: 1, deviceId: 1 }, { unique: true });

export const GeofenceDeviceLink = mongoose.model<IGeofenceDeviceLinkDocument>(
  'GeofenceDeviceLink',
  GeofenceDeviceLinkSchema,
);
