import mongoose, { Schema, Document } from 'mongoose';

export interface IGeofenceAlert extends Document {
  traccarEventId: number;
  type: 'geofenceEnter' | 'geofenceExit';
  deviceName: string;
  traccarDeviceId: number;
  geofenceName: string;
  traccarGeofenceId: number;
  latitude: number;
  longitude: number;
  speed: number;
  eventTime: Date;
  notified: boolean;
}

const geofenceAlertSchema = new Schema<IGeofenceAlert>(
  {
    traccarEventId: { type: Number, required: true, unique: true },
    type: { type: String, enum: ['geofenceEnter', 'geofenceExit'], required: true },
    deviceName: { type: String, required: true },
    traccarDeviceId: { type: Number, required: true },
    geofenceName: { type: String, required: true },
    traccarGeofenceId: { type: Number, required: true },
    latitude: { type: Number, required: true },
    longitude: { type: Number, required: true },
    speed: { type: Number, default: 0 },
    eventTime: { type: Date, required: true },
    notified: { type: Boolean, default: false },
  },
  { timestamps: true },
);

geofenceAlertSchema.index({ eventTime: -1 });
geofenceAlertSchema.index({ traccarDeviceId: 1, eventTime: -1 });

export const GeofenceAlert = mongoose.model<IGeofenceAlert>('GeofenceAlert', geofenceAlertSchema);
