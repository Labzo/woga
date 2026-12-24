import { test } from 'node:test';
import assert from 'node:assert/strict';
import { rollForward, daysUntil, totals, validate, sanitize, sortItems, type Item } from './model.ts';

const it = (p: Partial<Item>): Item => ({ id: 'aaaa', name: 'X', category: 'other', price: 0, period: 'month', renews: '', link: '', ...p });

test('rollForward keeps the original day across short months', () => {
  assert.equal(rollForward('2026-01-31', 'month', '2026-02-10'), '2026-02-28');
  assert.equal(rollForward('2026-01-31', 'month', '2026-03-01'), '2026-03-31');
  assert.equal(rollForward('2024-02-29', 'year', '2026-01-01'), '2026-02-28');
  assert.equal(rollForward('2026-12-24', 'month', '2026-12-24'), '2026-12-24');
  assert.equal(rollForward('2026-12-30', 'month', '2026-12-24'), '2026-12-30');
  assert.equal(rollForward('', 'month', '2026-12-24'), '');
});

test('daysUntil', () => {
  assert.equal(daysUntil('2026-12-31', '2026-12-24'), 7);
  assert.equal(daysUntil('2026-03-29', '2026-03-28'), 1);
  assert.equal(daysUntil('', '2026-12-24'), null);
});

test('totals convert yearly to monthly', () => {
  const t = totals([it({ price: 4490, category: 'streaming' }), it({ price: 12000, period: 'year', category: 'cloud' })]);
  assert.equal(t.month, 5490);
  assert.equal(t.year, 65880);
  assert.equal(t.byCategory.cloud, 1000);
});

test('validate', () => {
  const d = { name: 'Netflix', category: 'streaming', price: '4 490', period: 'month', renews: '2026-12-30', link: '' };
  assert.deepEqual(validate(d, 0, false), { ok: true, item: { name: 'Netflix', category: 'streaming', price: 4490, period: 'month', renews: '2026-12-30', link: '' } });
  assert.deepEqual(validate({ ...d, name: ' ' }, 0, false), { ok: false, error: 'name' });
  assert.deepEqual(validate({ ...d, price: '-1' }, 0, false), { ok: false, error: 'price' });
  assert.deepEqual(validate({ ...d, renews: '2026-02-30' }, 0, false), { ok: false, error: 'renews' });
  assert.deepEqual(validate({ ...d, link: 'javascript:alert(1)' }, 0, false), { ok: false, error: 'link' });
  assert.deepEqual(validate(d, 200, false), { ok: false, error: 'full' });
});

test('sanitize drops bad rows and fixes duplicate ids', () => {
  const s = sanitize({ items: [{ id: 'abcd', name: 'A1', price: 1, period: 'month' }, { id: 'abcd', name: 'B2', price: 2 }, { name: '' }, 5] });
  assert.equal(s.items.length, 2);
  assert.notEqual(s.items[0].id, s.items[1].id);
  assert.deepEqual(sanitize('junk'), { v: 1, items: [] });
});

test('sortItems puts undated last', () => {
  assert.deepEqual(sortItems([it({ name: 'b' }), it({ name: 'a', renews: '2027-01-01' })]).map(i => i.name), ['a', 'b']);
});
