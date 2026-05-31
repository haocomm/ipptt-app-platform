import { createTemplateSchema, assignTemplateSchema, rollbackParamSchema, deviceIdParamSchema } from './provision';

describe('Provision Validators', () => {
  describe('createTemplateSchema', () => {
    it('accepts valid template', () => {
      const result = createTemplateSchema.safeParse({
        name: 'Default', templateXml: '<config/>',
      });
      expect(result.success).toBe(true);
      if (result.success) expect(result.data.variables).toEqual({});
    });

    it('rejects missing name', () => {
      expect(createTemplateSchema.safeParse({ templateXml: '<c/>' }).success).toBe(false);
    });

    it('rejects missing templateXml', () => {
      expect(createTemplateSchema.safeParse({ name: 'T' }).success).toBe(false);
    });
  });

  describe('assignTemplateSchema', () => {
    it('accepts valid assignment', () => {
      const result = assignTemplateSchema.safeParse({
        templateId: '507f1f77bcf86cd799439011',
        variableOverrides: { SERVER: '10.0.0.1' },
      });
      expect(result.success).toBe(true);
    });

    it('rejects invalid templateId', () => {
      expect(assignTemplateSchema.safeParse({ templateId: 'bad' }).success).toBe(false);
    });

    it('defaults variableOverrides to empty object', () => {
      const result = assignTemplateSchema.safeParse({ templateId: '507f1f77bcf86cd799439011' });
      expect(result.success).toBe(true);
      if (result.success) expect(result.data.variableOverrides).toEqual({});
    });
  });

  describe('rollbackParamSchema', () => {
    it('transforms version to number', () => {
      const result = rollbackParamSchema.safeParse({
        deviceId: '507f1f77bcf86cd799439011', version: '3',
      });
      expect(result.success).toBe(true);
      if (result.success) expect(result.data.version).toBe(3);
    });
  });

  describe('deviceIdParamSchema', () => {
    it('accepts valid deviceId', () => {
      expect(deviceIdParamSchema.safeParse({ deviceId: '507f1f77bcf86cd799439011' }).success).toBe(true);
    });
  });
});
