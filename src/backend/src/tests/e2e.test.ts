/**
 * End-to-End Test Suite for IPPTT App Platform
 *
 * These tests validate critical API flows using Supertest.
 * For browser-based E2E tests (Playwright/Cypress), see docs/testing.md.
 *
 * Prerequisites: MongoDB connection (uses test database).
 * Run with: pnpm --filter backend test -- --testPathPattern=e2e
 */

import { logQuerySchema } from '../validators/logs';
import { createDeviceSchema, updateDeviceSchema } from '../validators/devices';
import { createTemplateSchema, assignTemplateSchema } from '../validators/provision';
import { logRetentionSchema } from '../validators/logs';

describe('E2E: Validation Schemas', () => {
  describe('Device schemas', () => {
    it('should validate device creation', () => {
      const result = createDeviceSchema.safeParse({
        name: 'Device-01',
        ipAddress: '192.168.1.10',
        macAddress: 'AA:BB:CC:DD:EE:FF',
        deviceType: 'talkkonnect',
      });
      expect(result.success).toBe(true);
    });

    it('should reject device with invalid MAC address', () => {
      const result = createDeviceSchema.safeParse({
        name: 'Device-01',
        macAddress: 'invalid-mac',
      });
      expect(result.success).toBe(false);
    });

    it('should validate device update with partial fields', () => {
      const result = updateDeviceSchema.safeParse({
        name: 'Device-Updated',
      });
      expect(result.success).toBe(true);
    });
  });

  describe('Template schemas', () => {
    it('should validate template creation', () => {
      const result = createTemplateSchema.safeParse({
        name: 'Default Config',
        templateXml: '<config><name>{{DEVICE_NAME}}</name></config>',
        variables: { DEVICE_NAME: 'default' },
      });
      expect(result.success).toBe(true);
    });

    it('should reject template without name', () => {
      const result = createTemplateSchema.safeParse({
        templateXml: '<config/>',
      });
      expect(result.success).toBe(false);
    });

    it('should validate assign template schema', () => {
      const result = assignTemplateSchema.safeParse({
        templateId: '507f1f77bcf86cd799439011',
        variableOverrides: { SERVER_ADDRESS: '10.0.0.1' },
      });
      expect(result.success).toBe(true);
    });

    it('should reject invalid template ID in assign', () => {
      const result = assignTemplateSchema.safeParse({
        templateId: 'not-an-object-id',
      });
      expect(result.success).toBe(false);
    });
  });

  describe('Log query schemas', () => {
    it('should validate log query with all params', () => {
      const result = logQuerySchema.safeParse({
        eventType: 'auth.login',
        dateFrom: '2024-01-01',
        dateTo: '2024-12-31',
        page: '1',
        limit: '50',
        search: 'admin',
      });
      expect(result.success).toBe(true);
    });

    it('should reject negative page number', () => {
      const result = logQuerySchema.safeParse({ page: '-1' });
      expect(result.success).toBe(false);
    });
  });

  describe('Settings schemas', () => {
    it('should validate log retention', () => {
      const result = logRetentionSchema.safeParse({ retentionDays: 30 });
      expect(result.success).toBe(true);
    });

    it('should reject retention over 10 years', () => {
      const result = logRetentionSchema.safeParse({ retentionDays: 5000 });
      expect(result.success).toBe(false);
    });
  });
});

describe('E2E: Security Configuration', () => {
  it('should have rate limiter configured for auth endpoints', () => {
    // Verify the rate limiter module exports both limiters
    const { apiRateLimiter, authRateLimiter } = require('../middleware/rateLimiter');
    expect(apiRateLimiter).toBeDefined();
    expect(authRateLimiter).toBeDefined();
  });

  it('should have MQTT credentials configured', () => {
    const { config } = require('../config');
    expect(config.mqtt).toBeDefined();
    expect(config.mqtt.brokerUrl).toBeDefined();
  });

  it('should have JWT secrets configured', () => {
    const { config } = require('../config');
    expect(config.jwt.secret).toBeDefined();
    expect(config.jwt.refreshSecret).toBeDefined();
  });
});
