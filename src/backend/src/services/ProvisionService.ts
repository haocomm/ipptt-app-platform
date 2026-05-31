import { parseStringPromise } from 'xml2js';
import { DeviceConfig } from '../models/DeviceConfig';
import { ConfigTemplate } from '../models/ConfigTemplate';
import { Device } from '../models/Device';

class ProvisionService {
  /**
   * Substitute template variables (e.g., {{DEVICE_NAME}}) with device-specific values.
   */
  renderConfig(templateXml: string, variables: Record<string, string>): string {
    let rendered = templateXml;
    for (const [key, value] of Object.entries(variables)) {
      const pattern = new RegExp(`\\{\\{${key}\\}\\}`, 'g');
      rendered = rendered.replace(pattern, value);
    }
    return rendered;
  }

  /**
   * Validate that XML string is well-formed.
   */
  async validateXml(xmlString: string): Promise<{ valid: boolean; error?: string }> {
    try {
      await parseStringPromise(xmlString);
      return { valid: true };
    } catch (err: any) {
      return { valid: false, error: err.message || 'Invalid XML' };
    }
  }

  /**
   * Get the next version number for a device's config.
   */
  async getNextVersion(deviceId: string): Promise<number> {
    const latest = await DeviceConfig.findOne({ deviceId })
      .sort({ version: -1 })
      .select('version')
      .lean();
    return latest ? latest.version + 1 : 1;
  }

  /**
   * Assign a template to a device, render config with variables, and save a new version.
   */
  async assignTemplate(
    deviceId: string,
    templateId: string,
    variableOverrides: Record<string, string>,
    createdBy: string,
  ) {
    const template = await ConfigTemplate.findById(templateId);
    if (!template) {
      throw new Error('Template not found');
    }

    const device = await Device.findById(deviceId);
    if (!device) {
      throw new Error('Device not found');
    }

    // Merge template default variables with overrides
    const variables: Record<string, string> = {
      ...template.variables,
      DEVICE_NAME: device.name,
      ...variableOverrides,
    };

    const renderedXml = this.renderConfig(template.templateXml, variables);

    // Validate rendered XML
    const validation = await this.validateXml(renderedXml);
    if (!validation.valid) {
      throw new Error(`Rendered config is not valid XML: ${validation.error}`);
    }

    const version = await this.getNextVersion(deviceId);

    const config = await DeviceConfig.create({
      deviceId,
      configXml: renderedXml,
      templateId,
      version,
      createdBy,
    });

    return config;
  }

  /**
   * Get the latest config for a device.
   */
  async getLatestConfig(deviceId: string) {
    return DeviceConfig.findOne({ deviceId })
      .sort({ version: -1 })
      .lean();
  }

  /**
   * Get config version history for a device.
   */
  async getConfigHistory(deviceId: string) {
    return DeviceConfig.find({ deviceId })
      .sort({ version: -1 })
      .populate('templateId', 'name')
      .populate('createdBy', 'name email')
      .lean();
  }

  /**
   * Rollback to a previous config version by copying its XML into a new version.
   */
  async rollbackToVersion(deviceId: string, version: number, createdBy: string) {
    const oldConfig = await DeviceConfig.findOne({ deviceId, version }).lean();
    if (!oldConfig) {
      throw new Error(`Config version ${version} not found for this device`);
    }

    const nextVersion = await this.getNextVersion(deviceId);

    const newConfig = await DeviceConfig.create({
      deviceId,
      configXml: oldConfig.configXml,
      templateId: oldConfig.templateId,
      version: nextVersion,
      createdBy,
    });

    return newConfig;
  }
}

export const provisionService = new ProvisionService();
export { ProvisionService };
