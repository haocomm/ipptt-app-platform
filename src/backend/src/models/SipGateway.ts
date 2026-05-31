import mongoose, { Schema, Document } from 'mongoose';

export interface ISipConfig {
  host: string;
  port: number;
  externalPort: number;
  user: string;
  password: string;
  validUriExpression: string;
  frameLength: number;
  maxCalls: number;
}

export interface IMumbleConfig {
  host: string;
  port: number;
  user: string;
  password: string;
  channelNameExpression: string;
  autodeaf: boolean;
  opusEncoderBitrate: number;
}

export interface IAppConfig {
  channel: string;
  pin: string;
}

export interface ISipGatewayDocument extends Document {
  name: string;
  enabled: boolean;
  containerName: string;
  sip: ISipConfig;
  mumble: IMumbleConfig;
  app: IAppConfig;
  createdAt: Date;
  updatedAt: Date;
}

const sipGatewaySchema = new Schema<ISipGatewayDocument>(
  {
    name: { type: String, required: true, trim: true },
    enabled: { type: Boolean, default: true },
    containerName: { type: String, required: true, unique: true },
    sip: {
      host: { type: String, required: true },
      port: { type: Number, default: 5060 },
      externalPort: { type: Number, default: 5060 },
      user: { type: String, required: true },
      password: { type: String, required: true },
      validUriExpression: { type: String, default: '*@*' },
      frameLength: { type: Number, default: 40 },
      maxCalls: { type: Number, default: 1, min: 1, max: 32 },
    },
    mumble: {
      host: { type: String, required: true },
      port: { type: Number, default: 64738 },
      user: { type: String, required: true },
      password: { type: String, default: '' },
      channelNameExpression: { type: String, required: true },
      autodeaf: { type: Boolean, default: true },
      opusEncoderBitrate: { type: Number, default: 16000 },
    },
    app: {
      channel: { type: String, required: true },
      pin: { type: String, default: '9999' },
    },
  },
  { timestamps: true },
);

// Don't return password fields in JSON by default
sipGatewaySchema.methods.toSafeJSON = function () {
  const obj = this.toObject();
  obj.sip.password = '••••••••';
  obj.mumble.password = obj.mumble.password ? '••••••••' : '';
  return obj;
};

export const SipGateway = mongoose.model<ISipGatewayDocument>('SipGateway', sipGatewaySchema);
