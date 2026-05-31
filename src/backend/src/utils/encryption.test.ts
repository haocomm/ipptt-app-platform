import { encrypt, decrypt } from './encryption';

const TEST_KEY = 'test-encryption-key-12345';

describe('encryption', () => {
  const originalEnv = process.env.TELEGRAM_ENCRYPTION_KEY;

  beforeAll(() => {
    process.env.TELEGRAM_ENCRYPTION_KEY = TEST_KEY;
  });

  afterAll(() => {
    process.env.TELEGRAM_ENCRYPTION_KEY = originalEnv;
  });

  beforeEach(() => {
    jest.clearAllMocks();
  });

  describe('roundtrip', () => {
    it('should return original plaintext after encrypt and decrypt for any string', () => {
      const plaintext = 'test-token-12345';
      const { encryptedData, iv } = encrypt(plaintext);
      const decrypted = decrypt(encryptedData, iv);
      expect(decrypted).toBe(plaintext);
    });

    it('should handle special characters', () => {
      const plaintext = 'ABCdefGHIjklMNOpqrsTUVwxyz:1234567890_-!@#$%^&*()';
      const { encryptedData, iv } = encrypt(plaintext);
      const decrypted = decrypt(encryptedData, iv);
      expect(decrypted).toBe(plaintext);
    });

    it('should handle empty string', () => {
      const plaintext = '';
      const { encryptedData, iv } = encrypt(plaintext);
      const decrypted = decrypt(encryptedData, iv);
      expect(decrypted).toBe(plaintext);
    });

    it('should handle long bot tokens', () => {
      const plaintext = '1234567890:ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz-_';
      const { encryptedData, iv } = encrypt(plaintext);
      const decrypted = decrypt(encryptedData, iv);
      expect(decrypted).toBe(plaintext);
    });
  });

  describe('non-determinism', () => {
    it('should produce different ciphertext for the same plaintext on each call', () => {
      const plaintext = 'same-value';
      const result1 = encrypt(plaintext);
      const result2 = encrypt(plaintext);

      // Different IV ensures different ciphertext
      expect(result1.iv).not.toBe(result2.iv);
      expect(result1.encryptedData).not.toBe(result2.encryptedData);
    });

    it('should still decrypt both results correctly', () => {
      const plaintext = 'same-value';
      const result1 = encrypt(plaintext);
      const result2 = encrypt(plaintext);

      expect(decrypt(result1.encryptedData, result1.iv)).toBe(plaintext);
      expect(decrypt(result2.encryptedData, result2.iv)).toBe(plaintext);
    });
  });

  describe('auth tag validation', () => {
    it('should throw when ciphertext is corrupted', () => {
      const { encryptedData, iv } = encrypt('test-value');
      // Flip one hex character to corrupt the ciphertext
      const corrupted = encryptedData.slice(0, -1) + (encryptedData.slice(-1) === 'a' ? 'b' : 'a');
      expect(() => decrypt(corrupted, iv)).toThrow();
    });

    it('should throw when IV is wrong', () => {
      const { encryptedData } = encrypt('test-value');
      const wrongIv = '00000000000000000000000000000000'; // 32 hex chars of zeros
      expect(() => decrypt(encryptedData, wrongIv)).toThrow();
    });
  });

  describe('missing encryption key', () => {
    it('should throw a clear error when TELEGRAM_ENCRYPTION_KEY is not set', () => {
      delete process.env.TELEGRAM_ENCRYPTION_KEY;
      expect(() => encrypt('test')).toThrow(/TELEGRAM_ENCRYPTION_KEY/);
      // Restore key for other tests
      process.env.TELEGRAM_ENCRYPTION_KEY = TEST_KEY;
    });
  });

  describe('output format', () => {
    it('should return iv as 32 hex characters (16 bytes)', () => {
      const { iv } = encrypt('test');
      expect(iv).toMatch(/^[0-9a-f]{32}$/);
    });

    it('should return encryptedData as hex string longer than input', () => {
      const plaintext = 'test';
      const { encryptedData } = encrypt(plaintext);
      expect(encryptedData).toMatch(/^[0-9a-f]+$/);
      // encryptedData includes ciphertext + auth tag, both hex-encoded
      expect(encryptedData.length).toBeGreaterThan(plaintext.length * 2);
    });
  });
});
