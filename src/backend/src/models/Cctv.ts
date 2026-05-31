import mongoose, { Schema, Document } from 'mongoose';

export interface ICctv extends Document {
  cctvId: string;
  name: string;
  lat: number;
  lng: number;
  streamUrl: string;
  status: 'online' | 'offline' | 'unknown';
  source: string;
  tags: string[];
}

const cctvSchema = new Schema<ICctv>(
  {
    cctvId: { type: String, required: true, unique: true },
    name: { type: String, required: true },
    lat: { type: Number, required: true },
    lng: { type: Number, required: true },
    streamUrl: { type: String, required: true },
    status: { type: String, enum: ['online', 'offline', 'unknown'], default: 'unknown' },
    source: { type: String, required: true, index: true },
    tags: { type: [String], default: [] },
  },
  { timestamps: true },
);

cctvSchema.index({ lat: 1, lng: 1 });
cctvSchema.index({ name: 'text' });

export const Cctv = mongoose.model<ICctv>('Cctv', cctvSchema);
