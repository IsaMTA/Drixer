import { randomBytes, scrypt, timingSafeEqual } from 'node:crypto';

// OWASP's scrypt 32 MiB / p=3 configuration. No plaintext passwords are stored.
const settings = { N: 32768, r: 8, p: 3, maxmem: 64 * 1024 * 1024 };
function derive(password: string, salt: string): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    scrypt(password, salt, 64, settings, (error, key) => error ? reject(error) : resolve(key));
  });
}
export async function hashPassword(password: string): Promise<string> {
  const salt = randomBytes(16).toString('hex');
  return `scrypt-v1$${salt}$${(await derive(password, salt)).toString('hex')}`;
}
export async function verifyPassword(password: string, stored?: string): Promise<boolean> {
  const [, salt, digest] = (stored ?? `scrypt-v1$${'0'.repeat(32)}$${'0'.repeat(128)}`).split('$');
  const actual = await derive(password, salt);
  const expected = Buffer.from(digest, 'hex');
  return expected.length === actual.length && timingSafeEqual(actual, expected) && !!stored;
}
