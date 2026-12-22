import crypto from 'node:crypto';

const EPHEMERAL_SESSION_SECRET = crypto.randomBytes(32);

export function getSessionSigningKey(): Buffer {
  const configured = process.env.SESSION_SECRET?.trim();
  if (configured) {
    return crypto.createHash('sha256').update(configured).digest();
  }
  return EPHEMERAL_SESSION_SECRET;
}

function getFieldEncryptionKey(): Buffer {
  const configured = process.env.DATA_ENCRYPTION_KEY?.trim();
  const seed = configured || `mlms-preview-field-key-${process.cwd()}`;
  return crypto.scryptSync(seed, 'meridian-mlms-aes256gcm-v1', 32);
}

export function isProductionEncryptionKeyConfigured(): boolean {
  return Boolean(process.env.DATA_ENCRYPTION_KEY?.trim());
}

export function encryptField(plaintext: string): string {
  if (!plaintext) return '';
  const key = getFieldEncryptionKey();
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv('aes-256-gcm', key, iv);
  const encrypted = Buffer.concat([cipher.update(plaintext, 'utf8'), cipher.final()]);
  const tag = cipher.getAuthTag();
  return `enc:v1:${iv.toString('base64')}:${tag.toString('base64')}:${encrypted.toString('base64')}`;
}

export function decryptField(payload: string): string {
  if (!payload) return '';
  if (!payload.startsWith('enc:v1:')) return payload;
  const parts = payload.split(':');
  if (parts.length !== 5) return '';
  const iv = Buffer.from(parts[2], 'base64');
  const tag = Buffer.from(parts[3], 'base64');
  const ciphertext = Buffer.from(parts[4], 'base64');
  const key = getFieldEncryptionKey();
  const decipher = crypto.createDecipheriv('aes-256-gcm', key, iv);
  decipher.setAuthTag(tag);
  return Buffer.concat([decipher.update(ciphertext), decipher.final()]).toString('utf8');
}

export function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64, { N: 16384, r: 8, p: 1 }).toString('hex');
  return `scrypt$${salt}$${derived}`;
}

export function verifyPassword(password: string, storedHash: string): boolean {
  const parts = storedHash.split('$');
  if (parts.length !== 3 || parts[0] !== 'scrypt') return false;
  const [, salt, expectedHex] = parts;
  const derived = crypto.scryptSync(password, salt, 64, { N: 16384, r: 8, p: 1 });
  const expected = Buffer.from(expectedHex, 'hex');
  if (derived.length !== expected.length) return false;
  return crypto.timingSafeEqual(derived, expected);
}

export function hashToken(token: string): string {
  return crypto.createHmac('sha256', getSessionSigningKey()).update(token).digest('hex');
}

export function generateOpaqueToken(bytes = 32): string {
  return crypto.randomBytes(bytes).toString('base64url');
}

export function sha256Hex(input: string): string {
  return crypto.createHash('sha256').update(input).digest('hex');
}

export function maskIdentifier(value: string, visibleEnd = 4): string {
  if (!value) return '';
  if (value.length <= visibleEnd) return '*'.repeat(value.length);
  return `${'*'.repeat(Math.max(4, value.length - visibleEnd))}${value.slice(-visibleEnd)}`;
}
