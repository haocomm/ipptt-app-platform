jest.mock('../models/EventLog', () => ({
  EventLog: {
    create: jest.fn(),
  },
}));
jest.mock('../utils/logger', () => ({
  logger: { info: jest.fn(), warn: jest.fn(), error: jest.fn(), debug: jest.fn() },
}));

import { EventLog } from '../models/EventLog';
import { logger } from '../utils/logger';

// We need to test the class directly, not the singleton
// Re-import after mocks are set up
const { eventLogService } = require('./EventLogService');

describe('EventLogService', () => {
  beforeEach(() => jest.clearAllMocks());

  it('creates event log in database', async () => {
    (EventLog.create as jest.Mock).mockResolvedValue({
      _id: 'log1',
      eventType: 'auth.login',
      actorId: 'user1',
      actorType: 'manager',
      timestamp: new Date(),
    });

    await eventLogService.logEvent({
      eventType: 'auth.login',
      actorId: 'user1',
      actorType: 'manager',
    });

    expect(EventLog.create).toHaveBeenCalledWith(
      expect.objectContaining({ eventType: 'auth.login', actorId: 'user1' })
    );
  });

  it('emits to Socket.IO when io is set', async () => {
    const mockEmit = jest.fn();
    const mockIo = { to: jest.fn().mockReturnValue({ emit: mockEmit }) };

    eventLogService.setSocketServer(mockIo);

    (EventLog.create as jest.Mock).mockResolvedValue({
      _id: 'log2',
      eventType: 'device.registered',
      timestamp: new Date(),
    });

    await eventLogService.logEvent({ eventType: 'device.registered' });

    expect(mockIo.to).toHaveBeenCalled();
    expect(mockEmit).toHaveBeenCalled();

    // Clean up
    eventLogService.setSocketServer(null);
  });

  it('does not throw when io is null', async () => {
    eventLogService.setSocketServer(null);

    (EventLog.create as jest.Mock).mockResolvedValue({
      _id: 'log3',
      eventType: 'test',
      timestamp: new Date(),
    });

    await expect(eventLogService.logEvent({ eventType: 'test' })).resolves.not.toThrow();
  });

  it('handles DB error gracefully', async () => {
    (EventLog.create as jest.Mock).mockRejectedValue(new Error('DB error'));

    await expect(eventLogService.logEvent({ eventType: 'test' })).resolves.not.toThrow();
    expect(logger.error).toHaveBeenCalled();
  });
});
