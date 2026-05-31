const mockInspect = jest.fn();
const mockStart = jest.fn();
const mockStop = jest.fn();
const mockRestart = jest.fn();
const mockRemove = jest.fn();
const mockLogs = jest.fn();
const mockGetContainer = jest.fn().mockReturnValue({
  inspect: mockInspect,
  start: mockStart,
  stop: mockStop,
  restart: mockRestart,
  remove: mockRemove,
  logs: mockLogs,
});
const mockCreateContainer = jest.fn().mockReturnValue({ start: mockStart });
const mockListContainers = jest.fn();

jest.mock('dockerode', () => {
  return jest.fn().mockImplementation(() => ({
    getContainer: mockGetContainer,
    createContainer: mockCreateContainer,
    listContainers: mockListContainers,
  }));
});

jest.mock('./MumsiConfigService', () => ({
  mumsiConfigService: {
    writeConfig: jest.fn().mockResolvedValue(undefined),
    removeConfig: jest.fn().mockResolvedValue(undefined),
  },
}));

import { dockerService, ContainerStatus } from './DockerService';

const mockGateway = {
  _id: { toString: () => '507f1f77bcf86cd799439011' },
  containerName: 'ipptt-mumsi-test-gw',
  name: 'Test Gateway',
} as any;

describe('DockerService', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  describe('getContainerStatus', () => {
    it('returns running when container is running', async () => {
      mockInspect.mockResolvedValueOnce({
        Id: 'abc123',
        State: { Running: true, Status: 'running', StartedAt: '2026-03-20T00:00:00Z' },
      });

      const status = await dockerService.getContainerStatus(mockGateway);
      expect(status.status).toBe('running');
      expect(status.id).toBe('abc123');
      expect(status.startedAt).toBe('2026-03-20T00:00:00Z');
    });

    it('returns stopped when container is stopped', async () => {
      mockInspect.mockResolvedValueOnce({
        Id: 'abc123',
        State: { Running: false, Status: 'exited', StartedAt: '' },
      });

      const status = await dockerService.getContainerStatus(mockGateway);
      expect(status.status).toBe('stopped');
    });

    it('returns not_found when container does not exist', async () => {
      mockInspect.mockRejectedValueOnce({ statusCode: 404 });

      const status = await dockerService.getContainerStatus(mockGateway);
      expect(status.status).toBe('not_found');
    });

    it('returns error on unexpected error', async () => {
      mockInspect.mockRejectedValueOnce({ statusCode: 500, message: 'Docker daemon error' });

      const status = await dockerService.getContainerStatus(mockGateway);
      expect(status.status).toBe('error');
    });
  });

  describe('stopContainer', () => {
    it('stops a running container', async () => {
      mockStop.mockResolvedValueOnce(undefined);
      mockInspect.mockResolvedValueOnce({
        Id: 'abc123',
        State: { Running: false, Status: 'exited', StartedAt: '' },
      });

      const status = await dockerService.stopContainer(mockGateway);
      expect(mockStop).toHaveBeenCalled();
      expect(status.status).toBe('stopped');
    });

    it('returns not_found when container does not exist', async () => {
      mockStop.mockRejectedValueOnce({ statusCode: 404 });

      const status = await dockerService.stopContainer(mockGateway);
      expect(status.status).toBe('not_found');
    });

    it('returns stopped when already stopped (304)', async () => {
      mockStop.mockRejectedValueOnce({ statusCode: 304 });

      const status = await dockerService.stopContainer(mockGateway);
      expect(status.status).toBe('stopped');
    });
  });

  describe('removeContainer', () => {
    it('removes container and cleans up config', async () => {
      mockRemove.mockResolvedValueOnce(undefined);
      const { mumsiConfigService } = require('./MumsiConfigService');

      await dockerService.removeContainer(mockGateway);
      expect(mockRemove).toHaveBeenCalledWith({ force: true });
      expect(mumsiConfigService.removeConfig).toHaveBeenCalledWith('507f1f77bcf86cd799439011');
    });

    it('ignores 404 on remove', async () => {
      mockRemove.mockRejectedValueOnce({ statusCode: 404 });
      const { mumsiConfigService } = require('./MumsiConfigService');

      await dockerService.removeContainer(mockGateway);
      expect(mumsiConfigService.removeConfig).toHaveBeenCalled();
    });
  });

  describe('getContainerLogs', () => {
    it('returns logs from container', async () => {
      const logBuffer = Buffer.from('some log output');
      mockLogs.mockResolvedValueOnce(logBuffer);

      const logs = await dockerService.getContainerLogs(mockGateway);
      expect(typeof logs).toBe('string');
      expect(logs).toContain('some log output');
    });

    it('returns not found message for missing container', async () => {
      mockLogs.mockRejectedValueOnce({ statusCode: 404 });

      const logs = await dockerService.getContainerLogs(mockGateway);
      expect(logs).toContain('Container not found');
    });
  });
});
