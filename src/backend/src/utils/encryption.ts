import { createCipheriv, createDecipheriv, randomBytes, createHash } from 'crypto';

function getEncryptionKey(): Buffer {
  const key = process.env.TELEGRAM_ENCRYPTION_KEY;
  if (!key) throw new Error('TELEGRAM_ENCRYPTION_KEY is not set');
  return createHash('sha256').update(key).digest();
}

export function encrypt(plaintext: string): { encryptedData: string; iv: string } {
  const iv = randomBytes(16);
  const cipher = createCipheriv('aes-256-gcm', getEncryptionKey(), iv);
  const encrypted = Buffer.concat([cipher.update(plaintext, 'utf8'), cipher.final()]);
  const authTag = cipher.getAuthTag();
  return {
    encryptedData: Buffer.concat([encrypted, authTag]).toString('hex'),
    iv: iv.toString('hex'),
  };
}

export function decrypt(encryptedData: string, ivHex: string): string {
  const iv = Buffer.from(ivHex, 'hex');
  const encrypted = Buffer.from(encryptedData, 'hex');
  const authTag = encrypted.subarray(encrypted.length - 16);
  const ciphertext = encrypted.subarray(0, encrypted.length - 16);
  const decipher = createDecipheriv('aes-256-gcm', getEncryptionKey(), iv);
  decipher.setAuthTag(authTag);
  return decipher.update(ciphertext) + decipher.final('utf8');
}
