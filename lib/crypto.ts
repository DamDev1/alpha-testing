import crypto from 'crypto';

const ALGORITHM = 'aes-256-gcm';

function getDerivedKey(): Buffer {
  const secret = process.env.AES_ENCRYPTION_KEY?.trim();
  if (!secret) {
    throw new Error('AES_ENCRYPTION_KEY environment variable is required.');
  }
  return crypto.createHash('sha256').update(String(secret)).digest();
}

export interface EncryptedData {
  encrypted: string;
  iv: string;
  tag: string;
}

export function encryptPassword(plainText: string): EncryptedData {
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv(ALGORITHM, getDerivedKey(), iv);
  
  let encrypted = cipher.update(plainText, 'utf8', 'hex');
  encrypted += cipher.final('hex');
  const tag = cipher.getAuthTag().toString('hex');

  return {
    encrypted,
    iv: iv.toString('hex'),
    tag,
  };
}

export function decryptPassword(encrypted: string, ivHex: string, tagHex: string): string {
  const decipher = crypto.createDecipheriv(
    ALGORITHM,
    getDerivedKey(),
    Buffer.from(ivHex, 'hex')
  );

  decipher.setAuthTag(Buffer.from(tagHex, 'hex'));

  let decrypted = decipher.update(encrypted, 'hex', 'utf8');
  decrypted += decipher.final('utf8');

  return decrypted;
}
