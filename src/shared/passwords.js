import crypto from 'node:crypto';
import bcrypt from 'bcryptjs';

export const PASSWORD_ROUNDS = 12;
export const PASSWORD_MIN_LENGTH = 10;
export const VALID_PASSWORD_SYMBOLS = '!@#$%^&*()_+-=[]{};:,.?/';

export async function hashPassword(password) {
  return bcrypt.hash(password, PASSWORD_ROUNDS);
}

export async function comparePassword(password, hash) {
  return bcrypt.compare(password, hash);
}

export function generatePassword() {
  return crypto.randomBytes(18).toString('base64url');
}

export function passwordValidationError(password) {
  if (typeof password !== 'string' || password.length < PASSWORD_MIN_LENGTH) return `La contraseña debe tener al menos ${PASSWORD_MIN_LENGTH} caracteres.`;
  if (!/[a-z]/.test(password)) return 'La contraseña debe incluir una letra minúscula.';
  if (!/[A-Z]/.test(password)) return 'La contraseña debe incluir una letra mayúscula.';
  if (!/[0-9]/.test(password)) return 'La contraseña debe incluir un número.';
  if (![...password].some((character) => VALID_PASSWORD_SYMBOLS.includes(character))) return 'La contraseña debe incluir un símbolo válido.';
  if (![...password].every((character) => /[A-Za-z0-9]/.test(character) || VALID_PASSWORD_SYMBOLS.includes(character))) return 'La contraseña contiene caracteres no permitidos.';
  return null;
}
