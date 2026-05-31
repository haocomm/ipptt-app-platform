import Docker from 'dockerode';
import { IAiBotDocument } from '../models/AiBot';
import { mumbleService } from './MumbleService';
import { logger } from '../utils/logger';

const AI_BOT_IMAGE = process.env.AI_BOT_IMAGE || 'ipptt-ai-bot:latest';
const DOCKER_NETWORK = process.env.DOCKER_NETWORK || 'ipptt-network';
const MUMBLE_NETWORK = process.env.MUMBLE_NETWORK || 'ipptt-app-platform_ipptt-network';

export interface ContainerStatus {
  id?: string;
  status: 'running' | 'stopped' | 'not_found' | 'error';
  state?: string;
  startedAt?: string;
}

class AiBotDockerService {
  private docker: Docker;

  constructor() {
    this.docker = new Docker({ socketPath: '/var/run/docker.sock' });
  }

  private async clearMumbleUser(username: string): Promise<void> {
    try {
      const users = await mumbleService.getRegisteredUsers();
      const existing = users.find((u) => u.name === username);
      if (existing) {
        await mumbleService.unregisterUser(existing.id);
        logger.info(`Cleared Mumble registered user: ${username}`);
      }
    } catch (error) {
      logger.warn(`Failed to clear Mumble user ${username}`, { error: (error as Error).message });
    }
  }

  async getContainerStatus(bot: IAiBotDocument): Promise<ContainerStatus> {
    try {
      const container = this.docker.getContainer(bot.containerName);
      const info = await container.inspect();
      return {
        id: info.Id,
        status: info.State.Running ? 'running' : 'stopped',
        state: info.State.Status,
        startedAt: info.State.StartedAt,
      };
    } catch (error: any) {
      if (error.statusCode === 404) return { status: 'not_found' };
      return { status: 'error', state: error.message };
    }
  }

  async startContainer(bot: IAiBotDocument): Promise<ContainerStatus> {
    const containerName = bot.containerName;

    // Remove existing container if any
    try {
      const existing = this.docker.getContainer(containerName);
      await existing.remove({ force: true });
    } catch (error: any) {
      if (error.statusCode !== 404) throw error;
    }

    // Clear stale Mumble registered user to prevent cert mismatch
    await this.clearMumbleUser(bot.mumbleUser);

    const networks = DOCKER_NETWORK === MUMBLE_NETWORK
      ? [DOCKER_NETWORK]
      : [DOCKER_NETWORK, MUMBLE_NETWORK];

    const createOptions: Docker.ContainerCreateOptions = {
      Image: AI_BOT_IMAGE,
      name: containerName,
      Env: [
        `GEMINI_API_KEY=${bot.geminiApiKey}`,
        `MUMBLE_HOST=${bot.mumbleHost}`,
        `MUMBLE_PORT=${bot.mumblePort}`,
        `MUMBLE_USER=${bot.mumbleUser}`,
        `MUMBLE_PASSWORD=${bot.mumblePassword || ''}`,
        `MUMBLE_CHANNEL=${bot.mumbleChannel || ''}`,
        `BOT_PROMPT=${bot.botPrompt}`,
        `STT_LANGUAGE=${bot.sttLanguage}`,
        `TTS_LANGUAGE=${bot.ttsLanguage}`,
      ],
      HostConfig: {
        RestartPolicy: { Name: 'unless-stopped' },
        NetworkMode: networks.length === 1 ? networks[0] : '',
      },
      Labels: {
        'ipptt.managed': 'true',
        'ipptt.type': 'ai-bot',
        'ipptt.bot-id': bot._id.toString(),
        'ipptt.bot-name': bot.name,
      },
    };

    if (networks.length > 1) {
      createOptions.NetworkingConfig = {
        EndpointsConfig: Object.fromEntries(networks.map((n) => [n, {}])),
      };
    }

    const container = await this.docker.createContainer(createOptions);

    await container.start();
    logger.info(`Started AI Bot container: ${containerName}`);
    return this.getContainerStatus(bot);
  }

  async stopContainer(bot: IAiBotDocument): Promise<ContainerStatus> {
    try {
      const container = this.docker.getContainer(bot.containerName);
      await container.stop();
      logger.info(`Stopped AI Bot container: ${bot.containerName}`);
    } catch (error: any) {
      if (error.statusCode === 404) return { status: 'not_found' };
      if (error.statusCode === 304) return { status: 'stopped' };
      throw error;
    }
    return this.getContainerStatus(bot);
  }

  async restartContainer(bot: IAiBotDocument): Promise<ContainerStatus> {
    try {
      const container = this.docker.getContainer(bot.containerName);
      await container.inspect();
      return this.startContainer(bot);
    } catch (error: any) {
      if (error.statusCode === 404) return this.startContainer(bot);
      throw error;
    }
  }

  async removeContainer(bot: IAiBotDocument): Promise<void> {
    try {
      const container = this.docker.getContainer(bot.containerName);
      await container.remove({ force: true });
      logger.info(`Removed AI Bot container: ${bot.containerName}`);
    } catch (error: any) {
      if (error.statusCode !== 404) {
        logger.error('Failed to remove AI Bot container', { error: error.message });
      }
    }
  }

  async getContainerLogs(bot: IAiBotDocument, tail: number = 100): Promise<string> {
    try {
      const container = this.docker.getContainer(bot.containerName);
      const logs = await container.logs({
        stdout: true,
        stderr: true,
        tail,
        timestamps: true,
      });

      return this.demuxLogs(logs as unknown as Buffer);
    } catch (error: any) {
      if (error.statusCode === 404) return 'Container not found. Start the bot first.';
      throw error;
    }
  }

  private demuxLogs(buffer: Buffer): string {
    const lines: string[] = [];
    let offset = 0;
    while (offset < buffer.length) {
      if (offset + 8 > buffer.length) break;
      const size = buffer.readUInt32BE(offset + 4);
      offset += 8;
      if (offset + size > buffer.length) break;
      const line = buffer.subarray(offset, offset + size).toString('utf-8').trimEnd();
      if (line) lines.push(line);
      offset += size;
    }
    if (lines.length === 0 && buffer.length > 0) return buffer.toString('utf-8');
    return lines.join('\n');
  }
}

export const aiBotDockerService = new AiBotDockerService();
