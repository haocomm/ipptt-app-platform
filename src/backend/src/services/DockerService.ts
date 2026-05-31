import Docker from 'dockerode';
import { ISipGatewayDocument } from '../models/SipGateway';
import { mumsiConfigService } from './MumsiConfigService';
import { logger } from '../utils/logger';

const MUMSI_IMAGE = process.env.MUMSI_IMAGE || 'haocomcloud/ipptt-demo:mumsi';
const DOCKER_NETWORK = process.env.DOCKER_NETWORK || 'ipptt-network';
// Host path for mumsi config bind mounts (must match the docker-compose host mount)
const MUMSI_HOST_DATA_DIR = process.env.MUMSI_HOST_DATA_DIR || '/data/mumsi';
const CONTAINER_PREFIX = 'ipptt-mumsi-';

export interface ContainerStatus {
  id?: string;
  status: 'running' | 'stopped' | 'not_found' | 'error';
  state?: string;
  startedAt?: string;
}

class DockerService {
  private docker: Docker;
  private hostDataDir: string | null = null;

  constructor() {
    this.docker = new Docker({ socketPath: '/var/run/docker.sock' });
  }

  /**
   * Resolve the host path for /data/mumsi by inspecting our own container's mounts.
   * Docker bind mounts require host paths, not container paths.
   */
  private async getHostDataDir(): Promise<string> {
    if (this.hostDataDir) return this.hostDataDir;

    if (MUMSI_HOST_DATA_DIR !== '/data/mumsi') {
      // Explicitly set via env var
      this.hostDataDir = MUMSI_HOST_DATA_DIR;
      return this.hostDataDir;
    }

    // Auto-detect by inspecting our own container
    try {
      const containers = await this.docker.listContainers({
        filters: { name: ['ipptt-app'] },
      });
      if (containers.length > 0) {
        const info = await this.docker.getContainer(containers[0].Id).inspect();
        const mount = info.Mounts.find((m: any) => m.Destination === '/data/mumsi');
        if (mount?.Source) {
          this.hostDataDir = mount.Source;
          logger.info(`Resolved mumsi host data dir: ${this.hostDataDir}`);
          return this.hostDataDir;
        }
      }
    } catch (error) {
      logger.warn('Could not auto-detect host data dir, using fallback', {
        error: (error as Error).message,
      });
    }

    this.hostDataDir = MUMSI_HOST_DATA_DIR;
    return this.hostDataDir;
  }

  private getContainerName(gateway: ISipGatewayDocument): string {
    return gateway.containerName;
  }

  async getContainerStatus(gateway: ISipGatewayDocument): Promise<ContainerStatus> {
    try {
      const container = this.docker.getContainer(this.getContainerName(gateway));
      const info = await container.inspect();
      return {
        id: info.Id,
        status: info.State.Running ? 'running' : 'stopped',
        state: info.State.Status,
        startedAt: info.State.StartedAt,
      };
    } catch (error: any) {
      if (error.statusCode === 404) {
        return { status: 'not_found' };
      }
      logger.error('Failed to get container status', { error: error.message });
      return { status: 'error', state: error.message };
    }
  }

  async startContainer(gateway: ISipGatewayDocument): Promise<ContainerStatus> {
    const containerName = this.getContainerName(gateway);

    // Write config file (writes inside container at /data/mumsi/{id}/config.ini)
    await mumsiConfigService.writeConfig(gateway);

    // Resolve the host path for Docker bind mount
    const hostDataDir = await this.getHostDataDir();
    const hostConfigPath = `${hostDataDir}/${gateway._id.toString()}/config.ini`;

    // Check if container already exists
    try {
      const existing = this.docker.getContainer(containerName);
      const info = await existing.inspect();

      if (info.State.Running) {
        // Already running — restart it with new config
        await existing.restart();
        logger.info(`Restarted existing mumsi container: ${containerName}`);
        return this.getContainerStatus(gateway);
      }

      // Exists but stopped — remove and recreate to pick up config changes
      await existing.remove({ force: true });
    } catch (error: any) {
      if (error.statusCode !== 404) throw error;
    }

    // Create new container with host network for SIP NAT compatibility
    const container = await this.docker.createContainer({
      Image: MUMSI_IMAGE,
      name: containerName,
      HostConfig: {
        Binds: [`${hostConfigPath}:/config/config.ini:ro`],
        RestartPolicy: { Name: 'unless-stopped' },
        NetworkMode: 'host',
      },
      Labels: {
        'ipptt.managed': 'true',
        'ipptt.gateway-id': gateway._id.toString(),
        'ipptt.gateway-name': gateway.name,
      },
    });

    await container.start();
    logger.info(`Started mumsi container: ${containerName}`);

    return this.getContainerStatus(gateway);
  }

  async stopContainer(gateway: ISipGatewayDocument): Promise<ContainerStatus> {
    const containerName = this.getContainerName(gateway);
    try {
      const container = this.docker.getContainer(containerName);
      await container.stop();
      logger.info(`Stopped mumsi container: ${containerName}`);
    } catch (error: any) {
      if (error.statusCode === 404) {
        return { status: 'not_found' };
      }
      if (error.statusCode === 304) {
        // Already stopped
        return { status: 'stopped' };
      }
      throw error;
    }
    return this.getContainerStatus(gateway);
  }

  async restartContainer(gateway: ISipGatewayDocument): Promise<ContainerStatus> {
    // Write latest config before restarting
    await mumsiConfigService.writeConfig(gateway);

    const containerName = this.getContainerName(gateway);
    try {
      const container = this.docker.getContainer(containerName);
      const info = await container.inspect();

      if (!info.State.Running) {
        // Not running — do a full start
        return this.startContainer(gateway);
      }

      await container.restart();
      logger.info(`Restarted mumsi container: ${containerName}`);
      return this.getContainerStatus(gateway);
    } catch (error: any) {
      if (error.statusCode === 404) {
        // Doesn't exist — create it
        return this.startContainer(gateway);
      }
      throw error;
    }
  }

  async removeContainer(gateway: ISipGatewayDocument): Promise<void> {
    const containerName = this.getContainerName(gateway);
    try {
      const container = this.docker.getContainer(containerName);
      await container.remove({ force: true });
      logger.info(`Removed mumsi container: ${containerName}`);
    } catch (error: any) {
      if (error.statusCode !== 404) {
        logger.error('Failed to remove container', { containerName, error: error.message });
      }
    }

    await mumsiConfigService.removeConfig(gateway._id.toString());
  }

  async getContainerLogs(gateway: ISipGatewayDocument, tail: number = 100): Promise<string> {
    const containerName = this.getContainerName(gateway);
    try {
      const container = this.docker.getContainer(containerName);
      const logs = await container.logs({
        stdout: true,
        stderr: true,
        tail,
        timestamps: true,
      });

      // dockerode returns Buffer; strip Docker stream headers (8-byte prefix per frame)
      return this.demuxLogs(logs as unknown as Buffer);
    } catch (error: any) {
      if (error.statusCode === 404) {
        return 'Container not found. Start the gateway first.';
      }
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

    // If demux fails (plain text logs), return as-is
    if (lines.length === 0 && buffer.length > 0) {
      return buffer.toString('utf-8');
    }

    return lines.join('\n');
  }

  async pullImage(): Promise<void> {
    try {
      logger.info(`Pulling mumsi image: ${MUMSI_IMAGE}`);
      const stream = await this.docker.pull(MUMSI_IMAGE);
      await new Promise<void>((resolve, reject) => {
        this.docker.modem.followProgress(stream, (err: Error | null) => {
          if (err) reject(err);
          else resolve();
        });
      });
      logger.info(`Successfully pulled: ${MUMSI_IMAGE}`);
    } catch (error) {
      logger.warn('Failed to pull mumsi image (may already exist locally)', {
        error: (error as Error).message,
      });
    }
  }
}

export const dockerService = new DockerService();
