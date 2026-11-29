import bcrypt from 'bcryptjs';

const BCRYPT_COST = 10;

/**
 * Hashes a plaintext password using bcrypt.
 *
 * @param password Plaintext password.
 * @returns Bcrypt password hash.
 */
export async function hashPassword(password: string): Promise<string> {
  return bcrypt.hash(password, BCRYPT_COST);
}

/**
 * Verifies a plaintext password against a stored bcrypt hash.
 *
 * @param password Plaintext candidate password.
 * @param passwordHash Stored bcrypt hash.
 * @returns True if the password matches.
 */
export async function verifyPassword(password: string, passwordHash: string): Promise<boolean> {
  return bcrypt.compare(password, passwordHash);
}
