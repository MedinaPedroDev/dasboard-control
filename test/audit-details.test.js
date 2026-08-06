import test from 'node:test';
import assert from 'node:assert/strict';
import { formatAuditDetails, formatVpnAuditDetails } from '../src/modules/vpns/service.js';

test('convierte metadata JSON en detalles legibles', () => {
  assert.equal(
    formatAuditDetails({ vpnName: 'VPN Central', startsOn: '2026-08-05', note: 'Guardia nocturna' }),
    'VPN: VPN Central · Inicio: 2026-08-05 · Nota: Guardia nocturna'
  );
});

test('acepta metadata serializada sin mostrar object Object', () => {
  const details = formatAuditDetails('{"username":"ana","role":"admin"}');
  assert.equal(details, 'Usuario: ana · Rol: admin');
  assert.equal(details.includes('[object Object]'), false);
});

test('los detalles VPN solo incluyen fechas y nota', () => {
  const details = formatVpnAuditDetails({ vpnId: 12, vpnName: 'VPN Central', startsOn: '2026-08-05', endsOn: '2026-08-08', note: 'Guardia' });
  assert.equal(details, 'Inicio: 2026-08-05 · Fin: 2026-08-08 · Nota: Guardia');
  assert.equal(details.includes('12'), false);
  assert.equal(details.includes('VPN Central'), false);
});
