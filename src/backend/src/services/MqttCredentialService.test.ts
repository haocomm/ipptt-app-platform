jest.mock('fs');
jest.mock('child_process');
jest.mock('../utils/logger', () => ({
  logger: { info: jest.fn(), warn: jest.fn(), error: jest.fn(), debug: jest.fn() },
}));

import fs from 'fs';
import { mqttCredentialService } from './MqttCredentialService';

describe('MqttCredentialService', () => {
  beforeEach(() => jest.clearAllMocks());

  describe('generatePassword', () => {
    it('returns a 16-character string', () => {
      const pass = mqttCredentialService.generatePassword();
      expect(pass).toHaveLength(16);
      expect(typeof pass).toBe('string');
    });

    it('generates different passwords each time', () => {
      const p1 = mqttCredentialService.generatePassword();
      const p2 = mqttCredentialService.generatePassword();
      expect(p1).not.toBe(p2);
    });
  });

  describe('generateUsername', () => {
    it('generates slug from device name', () => {
      expect(mqttCredentialService.generateUsername('Device 01')).toBe('tk-device-01');
    });

    it('handles special characters', () => {
      expect(mqttCredentialService.generateUsername('My Device!@#$%')).toBe('tk-my-device');
    });

    it('handles leading/trailing special chars', () => {
      expect(mqttCredentialService.generateUsername('--test--')).toBe('tk-test');
    });
  });

  describe('addUser', () => {
    it('appends user to password file', async () => {
      (fs.appendFileSync as jest.Mock).mockImplementation(() => {});

      await mqttCredentialService.addUser('tk-device', 'password123');

      expect(fs.appendFileSync).toHaveBeenCalledWith(
        '/data/mqtt-passwords/password.txt',
        expect.stringContaining('tk-device:$7$'),
        'utf-8',
      );
    });
  });

  describe('removeUser', () => {
    it('removes correct user from file', async () => {
      (fs.existsSync as jest.Mock).mockReturnValue(true);
      (fs.readFileSync as jest.Mock).mockReturnValue('tk-device1:hash1\ntk-device2:hash2\n');
      (fs.writeFileSync as jest.Mock).mockImplementation(() => {});

      await mqttCredentialService.removeUser('tk-device1');

      expect(fs.writeFileSync).toHaveBeenCalledWith(
        '/data/mqtt-passwords/password.txt',
        expect.not.stringContaining('tk-device1'),
        'utf-8',
      );
    });

    it('does nothing when file does not exist', async () => {
      (fs.existsSync as jest.Mock).mockReturnValue(false);

      await mqttCredentialService.removeUser('tk-device');
      expect(fs.readFileSync).not.toHaveBeenCalled();
    });
  });

  describe('isAvailable', () => {
    it('returns true when file is writable', () => {
      (fs.accessSync as jest.Mock).mockImplementation(() => {});
      expect(mqttCredentialService.isAvailable()).toBe(true);
    });

    it('returns false when file is not writable', () => {
      (fs.accessSync as jest.Mock).mockImplementation(() => { throw new Error('EACCES'); });
      expect(mqttCredentialService.isAvailable()).toBe(false);
    });
  });
});
