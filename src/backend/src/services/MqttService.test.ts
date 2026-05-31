jest.mock('../config/mqtt', () => {
  const mockClient = {
    on: jest.fn(),
    subscribe: jest.fn((_topic: string, cb: (err: Error | null) => void) => cb(null)),
    publish: jest.fn((_topic: string, _payload: string, cb: (err?: Error) => void) => cb()),
    connected: true,
  };
  return { getMqttClient: jest.fn(() => mockClient), _mockClient: mockClient };
});

jest.mock('../models/Device', () => {
  const mockDevice = {
    _id: 'dev1',
    name: 'Test Device',
    status: 'online',
    isMuted: false,
    lastSeen: new Date(),
    save: jest.fn().mockResolvedValue({}),
  };
  return {
    Device: {
      findOneAndUpdate: jest.fn().mockReturnValue({ lean: jest.fn().mockResolvedValue(mockDevice) }),
      find: jest.fn().mockResolvedValue([]),
      countDocuments: jest.fn().mockResolvedValue(0),
    },
    _mockDevice: mockDevice,
  };
});

jest.mock('../utils/logger', () => ({
  logger: { info: jest.fn(), error: jest.fn(), warn: jest.fn(), debug: jest.fn() },
}));

import { mqttService } from './MqttService';

// Access mock client
const mockModule = require('../config/mqtt');
const mockClient = mockModule._mockClient;

describe('MqttService', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    jest.useFakeTimers();
  });

  afterEach(() => {
    mqttService.shutdown();
    jest.useRealTimers();
  });

  it('subscribes to talkkonnect status topic on connect', () => {
    const mockIo = { to: jest.fn().mockReturnThis(), emit: jest.fn() } as any;
    mqttService.initialize(mockIo);

    // Simulate connect callback
    const connectCb = mockClient.on.mock.calls.find((c: any[]) => c[0] === 'connect')?.[1];
    if (connectCb) connectCb();

    expect(mockClient.subscribe).toHaveBeenCalledWith('media/intercom/status/+/+', expect.any(Function));
  });

  it('sends mute command to talkkonnect topic', async () => {
    const mockIo = { to: jest.fn().mockReturnThis(), emit: jest.fn() } as any;
    mqttService.initialize(mockIo);

    await mqttService.sendCommand('device-123', 'mute');

    expect(mockClient.publish).toHaveBeenCalledWith(
      'media/intercom/setup/device-123/deviceRole',
      'mute',
      expect.any(Function),
    );
  });

  it('sends channelup command', async () => {
    const mockIo = { to: jest.fn().mockReturnThis(), emit: jest.fn() } as any;
    mqttService.initialize(mockIo);

    await mqttService.sendCommand('device-123', 'channelup');

    expect(mockClient.publish).toHaveBeenCalledWith(
      'media/intercom/setup/device-123/deviceRole',
      'channelup',
      expect.any(Function),
    );
  });

  it('handles publish errors', async () => {
    mockClient.publish.mockImplementationOnce(
      (_topic: string, _payload: string, cb: (err?: Error) => void) => cb(new Error('Publish failed')),
    );

    const mockIo = { to: jest.fn().mockReturnThis(), emit: jest.fn() } as any;
    mqttService.initialize(mockIo);

    await expect(mqttService.sendCommand('device-123', 'mute')).rejects.toThrow('Failed to publish mute command');
  });

  it('rejects when MQTT client is not connected', async () => {
    mockClient.connected = false;
    const mockIo = { to: jest.fn().mockReturnThis(), emit: jest.fn() } as any;
    mqttService.initialize(mockIo);

    await expect(mqttService.sendCommand('device-123', 'mute')).rejects.toThrow('MQTT client not connected');
    mockClient.connected = true;
  });
});
