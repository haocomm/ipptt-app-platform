import fs from 'fs';
import crypto from 'crypto';
import { execSync } from 'child_process';
import { logger } from '../utils/logger';

const PASSWORD_FILE = '/data/mqtt-passwords/password.txt';
const PBKDF2_ITERATIONS = 101;
const KEY_LENGTH = 64;
const SALT_LENGTH = 12;

class MqttCredentialService {
  /**
   * Generate a random password (16 chars, alphanumeric).
   */
  generatePassword(): string {
    return crypto.randomBytes(12).toString('base64url').slice(0, 16);
  }

  /**
   * Generate a username from device name (lowercase, alphanumeric + dash).
   */
  generateUsername(deviceName: string): string {
    const slug = deviceName
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '');
    return `tk-${slug}`;
  }

  /**
   * Create a Mosquitto PBKDF2-SHA512 password hash.
   * Format: $7$iterations$salt_base64$key_base64
   */
  private hashPassword(password: string): string {
    const salt = crypto.randomBytes(SALT_LENGTH);
    const key = crypto.pbkdf2Sync(password, salt, PBKDF2_ITERATIONS, KEY_LENGTH, 'sha512');
    const saltB64 = salt.toString('base64');
    const keyB64 = key.toString('base64');
    return `$7$${PBKDF2_ITERATIONS}$${saltB64}$${keyB64}`;
  }

  /**
   * Add a user to the Mosquitto password file and reload the broker.
   */
  async addUser(username: string, password: string): Promise<void> {
    try {
      const hash = this.hashPassword(password);
      const entry = `${username}:${hash}\n`;

      // Append to password file
      fs.appendFileSync(PASSWORD_FILE, entry, 'utf-8');
      logger.info(`MQTT user added: ${username}`);
      this.reloadBroker();
    } catch (error) {
      logger.error('Failed to add MQTT user', { error: (error as Error).message });
      throw new Error(`Failed to add MQTT user: ${(error as Error).message}`);
    }
  }

  /**
   * Remove a user from the Mosquitto password file and reload the broker.
   */
  async removeUser(username: string): Promise<void> {
    try {
      if (!fs.existsSync(PASSWORD_FILE)) return;

      const content = fs.readFileSync(PASSWORD_FILE, 'utf-8');
      const lines = content.split('\n').filter((line) => {
        const [user] = line.split(':');
        return user !== username;
      });
      fs.writeFileSync(PASSWORD_FILE, lines.join('\n'), 'utf-8');
      logger.info(`MQTT user removed: ${username}`);
      this.reloadBroker();
    } catch (error) {
      logger.warn('Failed to remove MQTT user', {
        username,
        error: (error as Error).message,
      });
    }
  }

  /**
   * Reload Mosquitto by sending SIGHUP to the broker container.
   */
  private reloadBroker(): void {
    try {
      execSync('docker kill --signal=SIGHUP ipptt-mosquitto', {
        stdio: 'pipe',
        timeout: 5000,
      });
      logger.info('Mosquitto broker reloaded (SIGHUP)');
    } catch (error) {
      logger.warn('Could not reload Mosquitto, credentials will apply on next restart', {
        error: (error as Error).message,
      });
    }
  }

  /**
   * Check if the password file exists and is writable.
   */
  isAvailable(): boolean {
    try {
      fs.accessSync(PASSWORD_FILE, fs.constants.W_OK);
      return true;
    } catch {
      return false;
    }
  }
}

export const mqttCredentialService = new MqttCredentialService();
