import { createSipGatewaySchema, updateSipGatewaySchema, sipGatewayIdParamSchema } from './sipGateways';

const validCreate = {
  name: 'Test Gateway',
  sip: { host: 'sip.example.com', user: 'sipuser', password: 'sippass' },
  mumble: { host: 'mumble.local', user: 'mumbleuser', channelNameExpression: 'Root' },
  app: { channel: 'main' },
};

describe('SIP Gateway Validators', () => {
  describe('createSipGatewaySchema', () => {
    it('accepts valid full config with defaults', () => {
      const result = createSipGatewaySchema.safeParse(validCreate);
      expect(result.success).toBe(true);
      if (result.success) {
        expect(result.data.sip.port).toBe(5060);
        expect(result.data.sip.frameLength).toBe(40);
        expect(result.data.sip.maxCalls).toBe(1);
        expect(result.data.mumble.port).toBe(64738);
        expect(result.data.mumble.opusEncoderBitrate).toBe(16000);
        expect(result.data.app.pin).toBe('9999');
        expect(result.data.enabled).toBe(true);
      }
    });

    it('rejects invalid frameLength', () => {
      const data = { ...validCreate, sip: { ...validCreate.sip, frameLength: 30 } };
      expect(createSipGatewaySchema.safeParse(data).success).toBe(false);
    });

    it('rejects bitrate out of range', () => {
      const data = { ...validCreate, mumble: { ...validCreate.mumble, opusEncoderBitrate: 200000 } };
      expect(createSipGatewaySchema.safeParse(data).success).toBe(false);
    });

    it('rejects missing sip.host', () => {
      const data = { ...validCreate, sip: { user: 'u', password: 'p' } };
      expect(createSipGatewaySchema.safeParse(data).success).toBe(false);
    });

    it('rejects port out of range', () => {
      const data = { ...validCreate, sip: { ...validCreate.sip, port: 0 } };
      expect(createSipGatewaySchema.safeParse(data).success).toBe(false);
    });
  });

  describe('updateSipGatewaySchema', () => {
    it('accepts partial sip update', () => {
      expect(updateSipGatewaySchema.safeParse({ sip: { host: 'new.host' } }).success).toBe(true);
    });

    it('accepts name-only update', () => {
      expect(updateSipGatewaySchema.safeParse({ name: 'New Name' }).success).toBe(true);
    });
  });

  describe('sipGatewayIdParamSchema', () => {
    it('accepts valid ObjectId', () => {
      expect(sipGatewayIdParamSchema.safeParse({ id: '507f1f77bcf86cd799439011' }).success).toBe(true);
    });

    it('rejects invalid id', () => {
      expect(sipGatewayIdParamSchema.safeParse({ id: 'bad' }).success).toBe(false);
    });
  });
});
