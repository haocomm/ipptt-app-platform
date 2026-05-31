import axios from 'axios';

jest.mock('axios');
jest.mock('ws', () => {
  return jest.fn().mockImplementation(() => ({
    on: jest.fn(),
    close: jest.fn(),
  }));
});
jest.mock('../models/Device', () => ({
  Device: {
    find: jest.fn().mockReturnValue({
      lean: jest.fn().mockResolvedValue([
        { _id: 'dev1', name: 'Device 1', status: 'online', traccarId: 101 },
        { _id: 'dev2', name: 'Device 2', status: 'offline', traccarId: 102 },
      ]),
    }),
    updateOne: jest.fn().mockReturnValue({ exec: jest.fn().mockResolvedValue({}) }),
  },
}));

const mockGeofenceDeviceLink = {
  find: jest.fn(),
  deleteOne: jest.fn(),
  updateOne: jest.fn(),
};
jest.mock('../models/GeofenceDeviceLink', () => ({
  GeofenceDeviceLink: mockGeofenceDeviceLink,
}));

const mockAxiosCreate = axios.create as jest.Mock;
const mockClient = {
  get: jest.fn(),
  post: jest.fn(),
  delete: jest.fn(),
};
mockAxiosCreate.mockReturnValue(mockClient);

import { traccarService } from './TraccarService';

describe('TraccarService', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockAxiosCreate.mockReturnValue(mockClient);
    mockGeofenceDeviceLink.find.mockReset();
    mockGeofenceDeviceLink.deleteOne.mockReset();
    mockGeofenceDeviceLink.updateOne.mockReset();
  });

  describe('getPositions', () => {
    it('returns mapped positions with device names', async () => {
      // getPositions now calls both /positions and /devices in parallel
      mockClient.get
        .mockResolvedValueOnce({
          data: [
            { id: 1, deviceId: 101, latitude: 13.75, longitude: 100.50, speed: 0, course: 90, fixTime: '2026-03-20T00:00:00Z' },
            { id: 2, deviceId: 102, latitude: 14.00, longitude: 100.60, speed: 30, course: 180, fixTime: '2026-03-20T00:01:00Z' },
          ],
        })
        .mockResolvedValueOnce({
          data: [
            { id: 101, name: 'Device 1', status: 'online', lastUpdate: '2026-03-20T00:00:00Z' },
            { id: 102, name: 'Device 2', status: 'offline', lastUpdate: '2026-03-20T00:01:00Z' },
          ],
        });

      const positions = await traccarService.getPositions();
      expect(positions).toHaveLength(2);
      expect(positions[0].deviceName).toBe('Device 1');
      expect(positions[0].lat).toBe(13.75);
      expect(positions[1].deviceName).toBe('Device 2');
      expect(positions[1].speed).toBe(30);
    });

    it('returns empty array on API failure', async () => {
      mockClient.get.mockRejectedValueOnce(new Error('Connection refused'));
      const positions = await traccarService.getPositions();
      expect(positions).toEqual([]);
    });
  });

  describe('linkDeviceToGeofences', () => {
    it('calls POST /permissions for each specified geofenceId', async () => {
      mockClient.post.mockResolvedValue({});
      await traccarService.linkDeviceToGeofences(42, [1, 2, 3]);
      expect(mockClient.post).toHaveBeenCalledTimes(3);
      expect(mockClient.post).toHaveBeenCalledWith('/permissions', { deviceId: 42, geofenceId: 1 });
      expect(mockClient.post).toHaveBeenCalledWith('/permissions', { deviceId: 42, geofenceId: 2 });
      expect(mockClient.post).toHaveBeenCalledWith('/permissions', { deviceId: 42, geofenceId: 3 });
    });

    it('does nothing when called with no geofenceIds', async () => {
      await traccarService.linkDeviceToGeofences(42);
      expect(mockClient.post).not.toHaveBeenCalled();
    });

    it('does nothing when called with empty geofenceIds array', async () => {
      await traccarService.linkDeviceToGeofences(42, []);
      expect(mockClient.post).not.toHaveBeenCalled();
    });

    it('logs warning and does not throw when POST fails', async () => {
      mockClient.post.mockRejectedValue(new Error('Connection refused'));
      await expect(traccarService.linkDeviceToGeofences(42, [1])).resolves.toBeUndefined();
      expect(mockClient.post).toHaveBeenCalledWith('/permissions', { deviceId: 42, geofenceId: 1 });
    });
  });

  describe('getPermissionsByGeofence', () => {
    it('returns permissions for a given geofence ID from MongoDB', async () => {
      mockGeofenceDeviceLink.find.mockResolvedValue([
        { deviceId: 1, geofenceId: 5 },
        { deviceId: 2, geofenceId: 5 },
      ]);

      const result = await traccarService.getPermissionsByGeofence(5);
      expect(result).toEqual([
        { id: 0, deviceId: 1, geofenceId: 5 },
        { id: 0, deviceId: 2, geofenceId: 5 },
      ]);
      expect(mockGeofenceDeviceLink.find).toHaveBeenCalledWith({ geofenceId: 5 });
    });
  });

  describe('deletePermission', () => {
    it('deletes a permission by deviceId + geofenceId via JSON body', async () => {
      mockClient.delete.mockResolvedValue({});

      await traccarService.deletePermission(42, 5);
      expect(mockClient.delete).toHaveBeenCalledWith('/permissions', { data: { deviceId: 42, geofenceId: 5 } });
    });
  });

  describe('linkGeofenceToDevices', () => {
    it('creates a POST /permissions for each deviceId and stores in MongoDB', async () => {
      mockClient.post.mockResolvedValue({});
      mockGeofenceDeviceLink.updateOne.mockResolvedValue({});

      await traccarService.linkGeofenceToDevices(5, [1, 2]);
      expect(mockClient.post).toHaveBeenCalledTimes(2);
      expect(mockClient.post).toHaveBeenCalledWith('/permissions', { deviceId: 1, geofenceId: 5 });
      expect(mockClient.post).toHaveBeenCalledWith('/permissions', { deviceId: 2, geofenceId: 5 });
      expect(mockGeofenceDeviceLink.updateOne).toHaveBeenCalledTimes(2);
    });
  });

  describe('reconcileGeofenceAssignments', () => {
    it('removes stale devices and adds new devices based on diff', async () => {
      mockGeofenceDeviceLink.find.mockResolvedValue([
        { deviceId: 1, geofenceId: 5 },
        { deviceId: 2, geofenceId: 5 },
      ]);
      mockClient.delete.mockResolvedValue({});
      mockClient.post.mockResolvedValue({});
      mockGeofenceDeviceLink.deleteOne.mockResolvedValue({});
      mockGeofenceDeviceLink.updateOne.mockResolvedValue({});

      await traccarService.reconcileGeofenceAssignments(5, [1, 3]);

      // Should fetch current permissions from MongoDB
      expect(mockGeofenceDeviceLink.find).toHaveBeenCalledWith({ geofenceId: 5 });

      // Should try to remove device 2 from Traccar via DELETE /permissions with JSON body
      expect(mockClient.delete).toHaveBeenCalledWith('/permissions', { data: { deviceId: 2, geofenceId: 5 } });
      // Should clean up MongoDB
      expect(mockGeofenceDeviceLink.deleteOne).toHaveBeenCalledWith({ deviceId: 2, geofenceId: 5 });

      // Should add device 3 — new
      expect(mockClient.post).toHaveBeenCalledWith('/permissions', { deviceId: 3, geofenceId: 5 });
      expect(mockGeofenceDeviceLink.updateOne).toHaveBeenCalledWith({ deviceId: 3, geofenceId: 5 }, { deviceId: 3, geofenceId: 5 }, { upsert: true });

      // Should NOT remove device 1
      expect(mockGeofenceDeviceLink.deleteOne).not.toHaveBeenCalledWith({ deviceId: 1, geofenceId: 5 });
    });

    it('removes all permissions when desired device list is empty', async () => {
      mockGeofenceDeviceLink.find.mockResolvedValue([
        { deviceId: 1, geofenceId: 5 },
        { deviceId: 2, geofenceId: 5 },
      ]);
      mockClient.delete.mockResolvedValue({});
      mockGeofenceDeviceLink.deleteOne.mockResolvedValue({});

      await traccarService.reconcileGeofenceAssignments(5, []);

      expect(mockGeofenceDeviceLink.deleteOne).toHaveBeenCalledTimes(2);
      expect(mockGeofenceDeviceLink.deleteOne).toHaveBeenCalledWith({ deviceId: 1, geofenceId: 5 });
      expect(mockGeofenceDeviceLink.deleteOne).toHaveBeenCalledWith({ deviceId: 2, geofenceId: 5 });
      expect(mockClient.post).not.toHaveBeenCalled();
    });
  });

  describe('getPositionHistory', () => {
    it('returns history for a device', async () => {
      mockClient.get.mockResolvedValueOnce({
        data: [
          { id: 10, deviceId: 101, latitude: 13.75, longitude: 100.50, speed: 10, course: 45, fixTime: '2026-03-19T12:00:00Z' },
        ],
      });

      const history = await traccarService.getPositionHistory(101, '2026-03-19T00:00:00Z', '2026-03-20T00:00:00Z');
      expect(history).toHaveLength(1);
      expect(history[0].traccarDeviceId).toBe(101);
    });

    it('returns empty array on failure', async () => {
      mockClient.get.mockRejectedValueOnce(new Error('Timeout'));
      const history = await traccarService.getPositionHistory(101, '2026-03-19T00:00:00Z', '2026-03-20T00:00:00Z');
      expect(history).toEqual([]);
    });
  });
});
