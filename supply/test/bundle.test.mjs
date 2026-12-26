import { test } from 'node:test';
import assert from 'node:assert/strict';
import { buildIndex } from '../src/bundle.mjs';
import { baseRecord } from './helpers.mjs';

test('index is sorted, CC0, and rejects duplicate ids', () => {
  const a = baseRecord(); a.id = 'b'; a.$schema = 'x.json';
  const b = baseRecord(); b.id = 'a';
  const idx = buildIndex([a, b], new Date('2026-12-26T00:00:00Z'));
  assert.deepEqual(idx.records.map(r => r.id), ['a', 'b']);
  assert.equal(idx.license, 'CC0-1.0');
  assert.equal('$schema' in idx.records[1], false);
  assert.equal(idx.generatedAt, '2026-12-26T00:00:00Z');
  assert.throws(() => buildIndex([a, a]), /duplicate id/);
});
