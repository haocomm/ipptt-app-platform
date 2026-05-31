import mongoose, { Schema, Document } from 'mongoose';

export interface ITelegramConfig extends Document {
  botToken: string;
  chatId: string;
  isEnabled: boolean;
  iv: string;
  updatedBy: mongoose.Types.ObjectId;
  createdAt: Date;
  updatedAt: Date;
}

const telegramConfigSchema = new Schema<ITelegramConfig>(
  {
    botToken: { type: String, required: true },
    chatId: { type: String, required: true },
    isEnabled: { type: Boolean, default: true },
    iv: { type: String, required: true },
    updatedBy: { type: Schema.Types.ObjectId, ref: 'Manager', required: true },
  },
  { timestamps: true },
);

export const TelegramConfig = mongoose.model<ITelegramConfig>('TelegramConfig', telegramConfigSchema);
