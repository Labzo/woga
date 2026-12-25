import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  addDays, available, counts, csvCell, daysBetween, emptyData, expireDigital, loanStatus, sanitize, toCsv,
  validateItem, validateLoan, validateMember, type Data,
} from './model.ts';

function sample(): Data {
  return {
    v: 1,
    items: [
      { id: 'aaaa1111', name: 'Laptop', kind: 'physical', category: 'device', copies: 2, code: 'L-1', note: '' },
      { id: 'bbbb2222', name: 'E-könyv', kind: 'digital', category: 'ebook', copies: 1, code: '', note: '' },
    ],
    members: [{ id: 'mmmm0001', name: 'Anna', contact: '', note: '' }],
    loans: [],
  };
}

test('dátumok', () => {
  assert.equal(addDays('2026-12-25', 14), '2027-01-08');
  assert.equal(addDays('2028-02-28', 1), '2028-02-29');
  assert.equal(daysBetween('2026-12-25', '2026-12-20'), -5);
  assert.equal(daysBetween('2026-02-30', '2026-03-01'), null);
});

test('kölcsönzés és szabad példány', () => {
  const d = sample();
  const r = validateLoan({ itemId: 'aaaa1111', memberId: 'mmmm0001', start: '2026-12-25', due: '2027-01-08' }, d);
  assert.ok(r.ok);
  if (r.ok) d.loans.push({ id: 'llll0001', ...r.loan });
  assert.equal(available(d.items[0], d.loans), 1);
  const r2 = validateLoan({ itemId: 'bbbb2222', memberId: 'mmmm0001', start: '2026-12-25', due: '2026-12-24' }, d);
  assert.deepEqual(r2, { ok: false, error: 'due' });
  d.loans.push({ id: 'llll0002', itemId: 'bbbb2222', memberId: 'mmmm0001', start: '2026-12-01', due: '2026-12-10', returned: '', expired: false });
  assert.deepEqual(validateLoan({ itemId: 'bbbb2222', memberId: 'mmmm0001', start: '2026-12-25', due: '2026-12-30' }, d), { ok: false, error: 'none' });
});

test('állapot: késés, hamarosan, lejárt digitális', () => {
  const l = { id: 'x1x1x1x1', itemId: 'aaaa1111', memberId: 'mmmm0001', start: '2026-12-01', due: '2026-12-20', returned: '', expired: false };
  assert.equal(loanStatus(l, '2026-12-25'), 'overdue');
  assert.equal(loanStatus(l, '2026-12-18'), 'soon');
  assert.equal(loanStatus(l, '2026-12-02'), 'out');
  const d = sample();
  d.loans = [l, { ...l, id: 'y1y1y1y1', itemId: 'bbbb2222' }];
  const r = expireDigital(d, '2026-12-25');
  assert.equal(r.changed, 1);
  assert.equal(r.data.loans[1].returned, '2026-12-20');
  assert.equal(loanStatus(r.data.loans[1], '2026-12-25'), 'expired');
  assert.equal(counts(r.data, '2026-12-25').overdue, 1);
});

test('tárgy és tag ellenőrzése', () => {
  const d = sample();
  assert.deepEqual(validateItem({ name: 'X', kind: 'physical', category: 'book', copies: '1', code: '', note: '' }, d, null), { ok: false, error: 'name' });
  assert.deepEqual(validateItem({ name: 'Fúró', kind: 'physical', category: 'tool', copies: '0', code: '', note: '' }, d, null), { ok: false, error: 'copies' });
  d.loans.push({ id: 'llll0001', itemId: 'aaaa1111', memberId: 'mmmm0001', start: '2026-12-01', due: '2026-12-30', returned: '', expired: false },
    { id: 'llll0002', itemId: 'aaaa1111', memberId: 'mmmm0001', start: '2026-12-01', due: '2026-12-30', returned: '', expired: false });
  assert.deepEqual(validateItem({ name: 'Laptop', kind: 'physical', category: 'device', copies: '1', code: '', note: '' }, d, 'aaaa1111'), { ok: false, error: 'copiesLow' });
  const ok = validateItem({ name: ' Licenc ', kind: 'zzz', category: 'nincs', copies: '5', code: '', note: '' }, d, null);
  assert.ok(ok.ok && ok.item.name === 'Licenc' && ok.item.kind === 'physical' && ok.item.category === 'other');
  assert.deepEqual(validateMember({ name: 'B', contact: '', note: '' }, d, false), { ok: false, error: 'name' });
});

test('sanitize: gazdátlan és túlfoglalt kölcsönzés kiesik', () => {
  const d = sample();
  const raw = { ...d, loans: [
    { id: 'l1l1l1l1', itemId: 'bbbb2222', memberId: 'mmmm0001', start: '2026-12-01', due: '2026-12-31', returned: '' },
    { id: 'l2l2l2l2', itemId: 'bbbb2222', memberId: 'mmmm0001', start: '2026-12-01', due: '2026-12-31', returned: '' },
    { id: 'l3l3l3l3', itemId: 'nincs000', memberId: 'mmmm0001', start: '2026-12-01', due: '2026-12-31', returned: '' },
    { id: 'l4l4l4l4', itemId: 'aaaa1111', memberId: 'mmmm0001', start: '2026-12-10', due: '2026-12-01', returned: '' },
  ], items: [...d.items, { name: '' }, null] };
  const s = sanitize(raw);
  assert.equal(s.items.length, 2);
  assert.equal(s.loans.length, 1);
  assert.deepEqual(sanitize('szemét'), emptyData());
});

test('CSV: idézés és képlet-semlegesítés', () => {
  assert.equal(csvCell('a;b'), '"a;b"');
  assert.equal(csvCell('=SUM(A1)'), "'=SUM(A1)");
  assert.equal(csvCell('mond "hé"'), '"mond ""hé"""');
  assert.ok(toCsv([['a', 1]]).startsWith('\uFEFFa;1\r\n'));
});
