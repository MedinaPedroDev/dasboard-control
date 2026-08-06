import test from 'node:test';
import assert from 'node:assert/strict';
import { getHistory } from '../src/modules/vpns/service.js';

test('pagina el historial en bloques de 25 por defecto', async () => {
  const calls = [];
  const pool = {
    async query(sql, values) {
      calls.push({ sql, values });
      return calls.length === 1 ? [{ total: 61 }] : [];
    }
  };
  const result = await getHistory(pool, { category: 'vpn', page: 2 });
  assert.equal(result.page, 2);
  assert.equal(result.pageSize, 25);
  assert.equal(result.totalPages, 3);
  assert.match(calls[1].sql, /LIMIT \? OFFSET \?/);
  assert.deepEqual(calls[1].values.slice(-2), [25, 25]);
});

test('el filtro mensual delimita un mes completo', async () => {
  const calls = [];
  const pool = { async query(sql, values) { calls.push({ sql, values }); return calls.length === 1 ? [{ total: 0 }] : []; } };
  await getHistory(pool, { category: 'auth', month: '2026-08', from: '2020-01-01' });
  assert.match(calls[0].sql, /INTERVAL 1 MONTH/);
  assert.deepEqual(calls[0].values, ['2026-08-01 00:00:00', '2026-08-01 00:00:00']);
});
