import test from 'node:test';
import assert from 'node:assert/strict';
import { createXlsHistory, createXlsxHistory } from '../src/shared/history-export.js';

const rows = [{ created_at: '2026-08-06 10:00:00', event_label: 'VPN asignada', vpn_name: 'VPN Central', actor_name: 'Ana', details: 'Inicio: 2026-08-06' }];

test('genera un archivo XLSX real', async () => {
  const file = Buffer.from(await createXlsxHistory(rows, 'vpn'));
  assert.equal(file.subarray(0, 2).toString(), 'PK');
  assert.ok(file.length > 1000);
});

test('genera una tabla XLS compatible con Excel', () => {
  const file = createXlsHistory(rows, 'vpn').toString('utf8');
  assert.match(file, /<table>/);
  assert.match(file, /VPN Central/);
});
