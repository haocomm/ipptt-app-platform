import { createDeviceSchema, updateDeviceSchema, deviceIdParamSchema } from './devices';

describe('Device Validators', () => {
  describe('createDeviceSchema', () => {
    it('accepts valid device with name only', () => {
      const result = createDeviceSchema.safeParse({ name: 'Device-01' });
      expect(result.success).toBe(true);
      if (result.success) expect(result.data.deviceType).toBe('talkkonnect');
    });

    it('rejects empty name', () => {
      expect(createDeviceSchema.safeParse({ name: '' }).success).toBe(false);
    });

    it('accepts valid MAC address', () => {
      expect(createDeviceSchema.safeParse({ name: 'D1', macAddress: 'AA:BB:CC:DD:EE:FF' }).success).toBe(true);
    });

    it('rejects invalid MAC address', () => {
      expect(createDeviceSchema.safeParse({ name: 'D1', macAddress: 'invalid' }).success).toBe(false);
    });

    it('accepts valid IP address', () => {
      expect(createDeviceSchema.safeParse({ name: 'D1', ipAddress: '192.168.1.1' }).success).toBe(true);
    });

    it('rejects invalid IP address', () => {
      expect(createDeviceSchema.safeParse({ name: 'D1', ipAddress: '999.999.999.999' }).success).toBe(false);
    });
  });

  describe('updateDeviceSchema', () => {
    it('accepts partial update', () => {
      expect(updateDeviceSchema.safeParse({ name: 'Updated' }).success).toBe(true);
    });

    it('accepts empty object', () => {
      expect(updateDeviceSchema.safeParse({}).success).toBe(true);
    });
  });

  describe('deviceIdParamSchema', () => {
    it('accepts valid 24-char hex ObjectId', () => {
      expect(deviceIdParamSchema.safeParse({ id: '507f1f77bcf86cd799439011' }).success).toBe(true);
    });

    it('rejects invalid id', () => {
      expect(deviceIdParamSchema.safeParse({ id: 'not-valid' }).success).toBe(false);
    });
  });
});
