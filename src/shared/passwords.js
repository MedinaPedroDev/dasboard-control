import crypto from 'node:crypto';
import bcrypt from 'bcryptjs';

export const PASSWORD_ROUNDS = 12;

export async function hashPassword(password) {
  return bcrypt.hash(password, PASSWORD_ROUNDS);
}

export async function comparePassword(password, hash) {
  return bcrypt.compare(password, hash);
}

export function generatePassword() {
  return crypto.randomBytes(18).toString('base64url');
}
