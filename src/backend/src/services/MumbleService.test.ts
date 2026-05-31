import axios from 'axios';

jest.mock('axios');
jest.mock('../models/User', () => ({
  User: {
    countDocuments: jest.fn().mockResolvedValue(5),
    findOneAndUpdate: jest.fn().mockResolvedValue({}),
    findOne: jest.fn().mockReturnValue({
      lean: () => ({ mumbleId: 1, name: 'Test', email: 'test@test.com' }),
      sort: jest.fn().mockReturnValue({ lean: () => ({ mumbleId: 1 }) }),
    }),
    find: jest.fn().mockReturnValue({ lean: () => [] }),
    create: jest.fn().mockResolvedValue({}),
    deleteOne: jest.fn().mockResolvedValue({}),
    updateOne: jest.fn().mockResolvedValue({}),
  },
}));
jest.mock('../models/Channel', () => ({
  Channel: {
    findOneAndUpdate: jest.fn().mockResolvedValue({}),
    findOne: jest.fn().mockReturnValue({
      lean: () => ({ mumbleId: 1, name: 'Root', description: '', position: 0 }),
      sort: jest.fn().mockReturnValue({ lean: () => ({ mumbleId: 5 }) }),
    }),
    find: jest.fn().mockReturnValue({ lean: () => [] }),
    create: jest.fn().mockResolvedValue({}),
    deleteOne: jest.fn().mockResolvedValue({}),
  },
}));
jest.mock('../models/Device', () => ({
  Device: {
    countDocuments: jest.fn().mockResolvedValue(10),
  },
}));

const mockAxiosCreate = axios.create as jest.Mock;
const mockClient = {
  get: jest.fn(),
  post: jest.fn(),
  put: jest.fn(),
  delete: jest.fn(),
};
mockAxiosCreate.mockReturnValue(mockClient);

// Import after mocks
import { mumbleService } from './MumbleService';

describe('MumbleService', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockAxiosCreate.mockReturnValue(mockClient);
  });

  describe('getServerStatus', () => {
    it('returns aggregated status when servers are reachable', async () => {
      mockClient.get.mockResolvedValueOnce({
        data: [
          { id: 1, name: 'IPPTT-1', running: true, users: 3, maxusers: '100', uptime_seconds: 3600 },
          { id: 2, name: 'IPPTT-2', running: true, users: 2, maxusers: '50', uptime_seconds: 1800 },
          { id: 3, name: 'Stopped', running: false, users: 0, maxusers: '100', uptime_seconds: 0 },
        ],
      });

      const status = await mumbleService.getServerStatus();
      expect(status.uptime).toBe(3600); // max uptime among running
      expect(status.usersOnline).toBe(5); // 3 + 2
      expect(status.maxUsers).toBe(150); // 100 + 50
      expect(status.serversOnline).toBe(2); // only running servers
      expect(status.version).toBe('IPPTT-1'); // first running server's name
      expect(status.registeredUsers).toBe(5);
      expect(status.totalDevices).toBe(10);
    });

    it('returns defaults when server is unreachable', async () => {
      mockClient.get.mockRejectedValueOnce(new Error('Connection refused'));

      const status = await mumbleService.getServerStatus();
      expect(status.uptime).toBe(0);
      expect(status.serversOnline).toBe(0);
      expect(status.version).toBe('offline');
    });
  });

  describe('getChannels', () => {
    it('returns channels from server', async () => {
      mockClient.get.mockResolvedValueOnce({
        data: [
          { id: 0, name: 'Root', description: '', parent: -1, position: 0, users: [] },
          { id: 1, name: 'General', description: 'General chat', parent: 0, position: 1, users: [{}] },
        ],
      });

      const channels = await mumbleService.getChannels();
      expect(channels).toHaveLength(2);
      expect(channels[1].name).toBe('General');
      expect(channels[1].userCount).toBe(1);
    });
  });

  describe('createChannel', () => {
    it('creates channel on server via postForm', async () => {
      // postForm uses this.client.post with URLSearchParams
      mockClient.post.mockResolvedValueOnce({
        data: { id: 5, name: 'New Channel', description: '', parent: 0, position: 0 },
      });

      const channel = await mumbleService.createChannel({ name: 'New Channel', description: 'desc' });
      expect(channel.id).toBe(5);
      expect(channel.name).toBe('New Channel');
    });

    it('falls back to DB when server fails', async () => {
      mockClient.post.mockRejectedValueOnce(new Error('Server error'));
      const channel = await mumbleService.createChannel({ name: 'Fallback' });
      // Falls back to DB, assigns next mumbleId
      expect(channel.name).toBe('Fallback');
      expect(channel.id).toBe(6); // lastChannel mumbleId (5) + 1
    });
  });

  describe('registerUser', () => {
    it('registers user on server and DB', async () => {
      mockClient.post.mockResolvedValueOnce({
        data: { user_id: 10, username: 'NewUser' },
      });

      const user = await mumbleService.registerUser({ name: 'NewUser', email: 'new@test.com' });
      expect(user.id).toBe(10);
      expect(user.name).toBe('NewUser');
      expect(user.email).toBe('new@test.com');
    });
  });

  describe('session management', () => {
    it('kicks user via postForm', async () => {
      mockClient.post.mockResolvedValueOnce({});
      await expect(mumbleService.kickUser(1, 'test')).resolves.toBeUndefined();
    });

    it('mutes user', async () => {
      mockClient.post.mockResolvedValueOnce({});
      await expect(mumbleService.muteUser(1)).resolves.toBeUndefined();
    });

    it('unmutes user', async () => {
      mockClient.post.mockResolvedValueOnce({});
      await expect(mumbleService.unmuteUser(1)).resolves.toBeUndefined();
    });

    it('throws original error on kick failure', async () => {
      mockClient.post.mockRejectedValueOnce(new Error('Server error'));
      await expect(mumbleService.kickUser(1)).rejects.toThrow('Server error');
    });
  });
});
