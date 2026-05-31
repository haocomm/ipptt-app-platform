import { ProvisionService } from './ProvisionService';

describe('ProvisionService', () => {
  let service: ProvisionService;

  beforeEach(() => {
    service = new ProvisionService();
  });

  describe('renderConfig', () => {
    it('should substitute template variables', () => {
      const template = '<config><name>{{DEVICE_NAME}}</name><server>{{SERVER_ADDRESS}}</server></config>';
      const variables = { DEVICE_NAME: 'Device-01', SERVER_ADDRESS: '192.168.1.1' };

      const result = service.renderConfig(template, variables);

      expect(result).toBe('<config><name>Device-01</name><server>192.168.1.1</server></config>');
    });

    it('should handle multiple occurrences of the same variable', () => {
      const template = '<config><a>{{NAME}}</a><b>{{NAME}}</b></config>';
      const result = service.renderConfig(template, { NAME: 'test' });

      expect(result).toBe('<config><a>test</a><b>test</b></config>');
    });

    it('should leave unmatched variables as-is', () => {
      const template = '<config>{{KNOWN}} {{UNKNOWN}}</config>';
      const result = service.renderConfig(template, { KNOWN: 'value' });

      expect(result).toBe('<config>value {{UNKNOWN}}</config>');
    });
  });

  describe('validateXml', () => {
    it('should return valid for well-formed XML', async () => {
      const result = await service.validateXml('<root><child>text</child></root>');
      expect(result.valid).toBe(true);
      expect(result.error).toBeUndefined();
    });

    it('should return invalid for malformed XML', async () => {
      const result = await service.validateXml('<root><child>text</root>');
      expect(result.valid).toBe(false);
      expect(result.error).toBeDefined();
    });

    it('should return invalid for non-XML content', async () => {
      const result = await service.validateXml('this is not xml {{{');
      expect(result.valid).toBe(false);
    });
  });
});
