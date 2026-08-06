import test from 'node:test';
import assert from 'node:assert/strict';
import { dashboard } from '../src/modules/vpns/service.js';

const rows = [
  { id: 1, name: 'Normal libre', description: null, vpn_type: 'normal', is_enabled: 0, assignment_id: null },
  { id: 2, name: 'Permanente activa', description: null, vpn_type: 'permanent', is_enabled: 1, assignment_id: null },
  { id: 3, name: 'Permanente inactiva', description: null, vpn_type: 'permanent', is_enabled: 0, assignment_id: null }
];

test('el dashboard muestra todas por defecto y filtra por tipo y estado', async () => {
  const pool = { async query() { return rows; } };
  const all = await dashboard(pool);
  assert.equal(all.vpns.length, 3);
  assert.deepEqual(all.typeCounts, { normal: 1, permanent: 2 });
  const filtered = await dashboard(pool, { type: 'permanent', status: 'habilitada' });
  assert.deepEqual(filtered.vpns.map((vpn) => vpn.id), [2]);
});
