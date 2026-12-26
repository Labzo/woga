import { test } from 'node:test';
import assert from 'node:assert/strict';
import { buildIndex } from '../src/bundle.mjs';
import { baseRecord } from './helpers.mjs';

test('index is sorted, CC0, deterministic, and rejects duplicate ids', () => {
  const a = baseRecord(); a.id = 'b'; a.$schema = 'x.json'; a.updatedAt = '2026-12-20';
  const b = baseRecord(); b.id = 'a'; b.license.spdx = 'CC-BY-NC-SA-4.0';
  const idx = buildIndex([a, b]);
  assert.deepEqual(idx.records.map(r => r.id), ['a', 'b']);
  assert.equal(idx.license, 'CC0-1.0');
  assert.equal(idx.updatedAt, '2026-12-26');
  assert.equal('$schema' in idx.records[1], false);
  assert.equal(idx.records[0].licenseOsiApproved, false);
  assert.equal(idx.records[1].licenseOsiApproved, true);
  assert.deepEqual(buildIndex([a, b]), idx);
  assert.throws(() => buildIndex([a, a]), /duplicate id/);
});
