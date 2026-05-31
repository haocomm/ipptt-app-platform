import mongoose, { Schema, Document } from 'mongoose';

export interface IAiBotDocument extends Document {
  name: string;
  enabled: boolean;
  containerName: string;
  mumbleHost: string;
  mumblePort: number;
  mumbleUser: string;
  mumblePassword: string;
  mumbleChannel: string;
  geminiApiKey: string;
  botPrompt: string;
  sttLanguage: string;
  ttsLanguage: string;
  createdAt: Date;
  updatedAt: Date;
}

const aiBotSchema = new Schema<IAiBotDocument>(
  {
    name: { type: String, required: true, trim: true },
    enabled: { type: Boolean, default: true },
    containerName: { type: String, required: true, unique: true },
    mumbleHost: { type: String, default: 'mumble' },
    mumblePort: { type: Number, default: 64738 },
    mumbleUser: { type: String, default: 'AI-Bot' },
    mumblePassword: { type: String, default: '' },
    mumbleChannel: { type: String, default: '' },
    geminiApiKey: { type: String, required: true },
    botPrompt: {
      type: String,
      default: 'You are a helpful AI assistant. Answer briefly and politely in Thai.',
    },
    sttLanguage: { type: String, default: 'th-TH' },
    ttsLanguage: { type: String, default: 'th' },
  },
  { timestamps: true },
);

export const AiBot = mongoose.model<IAiBotDocument>('AiBot', aiBotSchema);
