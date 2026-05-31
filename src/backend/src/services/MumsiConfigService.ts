import fs from 'fs';
import path from 'path';
import { ISipGatewayDocument } from '../models/SipGateway';
import { logger } from '../utils/logger';

const MUMSI_DATA_DIR = process.env.MUMSI_DATA_DIR || '/data/mumsi';

class MumsiConfigService {
  generateConfigIni(gateway: ISipGatewayDocument): string {
    const { sip, mumble, app } = gateway;

    return `[general]
logLevel = NOTICE

[sip]
validUriExpression = ${sip.validUriExpression}
host = ${sip.host}
port = ${sip.port}
user = ${sip.user}
password = ${sip.password}
frameLength = ${sip.frameLength}
max_calls = ${sip.maxCalls}

[mumble]
host = ${mumble.host}
port = ${mumble.port}
user = ${mumble.user}
password = ${mumble.password}
channelNameExpression = ${mumble.channelNameExpression}
autodeaf = ${mumble.autodeaf ? 1 : 0}
opusEncoderBitrate = ${mumble.opusEncoderBitrate}
use_certs = 0

[app]
channel = ${app.channel}
pin = ${app.pin}

[files]
welcome = /app/media/welcome.wav
prompt_pin = /app/media/prompt-pin.wav
entering_channel = /app/media/entering-channel.wav
announce_new_caller = /app/media/announce-new-caller.wav
invalid_pin = /app/media/invalid-pin.wav
goodbye = /app/media/goodbye.wav
mute_on = /app/media/mute-on.wav
mute_off = /app/media/mute-off.wav
menu = /app/media/menu.wav
`;
  }

  async writeConfig(gateway: ISipGatewayDocument): Promise<string> {
    const configDir = path.join(MUMSI_DATA_DIR, gateway._id.toString());
    const configPath = path.join(configDir, 'config.ini');

    await fs.promises.mkdir(configDir, { recursive: true });

    const content = this.generateConfigIni(gateway);
    await fs.promises.writeFile(configPath, content, 'utf-8');

    logger.info(`Wrote mumsi config for gateway ${gateway.name}`, { configPath });
    return configPath;
  }

  async removeConfig(gatewayId: string): Promise<void> {
    const configDir = path.join(MUMSI_DATA_DIR, gatewayId);
    try {
      await fs.promises.rm(configDir, { recursive: true, force: true });
      logger.info(`Removed mumsi config directory`, { configDir });
    } catch (error) {
      logger.warn('Failed to remove mumsi config directory', { configDir, error: (error as Error).message });
    }
  }

  getConfigDir(gatewayId: string): string {
    return path.join(MUMSI_DATA_DIR, gatewayId);
  }
}

export const mumsiConfigService = new MumsiConfigService();
