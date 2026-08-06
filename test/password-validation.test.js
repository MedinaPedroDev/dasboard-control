import test from 'node:test';
import assert from 'node:assert/strict';
import { passwordValidationError } from '../src/shared/passwords.js';

test('acepta una contraseña que cumple todas las reglas', () => {
  assert.equal(passwordValidationError('Segura#2026'), null);
});

test('rechaza contraseñas sin longitud, mayúscula, minúscula, número o símbolo', () => {
  assert.match(passwordValidationError('Aa1!'), /10 caracteres/);
  assert.match(passwordValidationError('SEGURA#2026'), /minúscula/);
  assert.match(passwordValidationError('segura#2026'), /mayúscula/);
  assert.match(passwordValidationError('Segura####'), /número/);
  assert.match(passwordValidationError('Segura2026'), /símbolo/);
});

test('rechaza símbolos fuera de la lista permitida', () => {
  assert.match(passwordValidationError('Segura#2026€'), /no permitidos/);
});
