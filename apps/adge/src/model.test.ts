import { test } from 'node:test';
import assert from 'node:assert/strict';
import { generate, clip, wrap, hashtags, az, validBrief, PLATFORMS, type Brief } from './model.ts';

const b: Brief = { brand: 'Moisend', offer: 'Gépbeállítás távolról', audience: 'kisvállalkozók', benefits: ['gyors', 'megbízható'], cta: '', extra: '', tone: 'friendly', platform: 'fbPost', lang: 'hu' };

test('generate gives 3 variants within platform limits', () => {
  for (const tone of ['friendly', 'formal', 'energetic'] as const) for (const platform of Object.keys(PLATFORMS) as (keyof typeof PLATFORMS)[]) for (const lang of ['hu', 'en'] as const) {
    const r = generate({ ...b, tone, platform, lang, extra: 'x'.repeat(300) });
    assert.equal(r.length, 3);
    for (const a of r) { assert.ok(a.headline.length <= PLATFORMS[platform].head); assert.ok(a.body.length <= PLATFORMS[platform].body); assert.ok(a.cta); }
  }
});
test('default CTA and benefits', () => {
  const r = generate(b)[0];
  assert.equal(r.cta, 'Nézz be hozzánk!');
  assert.match(r.body, /✓ Gyors ✓ Megbízható/);
});
test('Hungarian article', () => { assert.equal(az('Opel'), 'Az'); assert.equal(az('Moisend'), 'A'); });
test('clip on word boundary', () => { assert.equal(clip('egy kettő három négy', 12), 'egy kettő…'); assert.equal(clip('rövid', 10), 'rövid'); });
test('wrap', () => {
  const m = (s: string) => s.length;
  assert.deepEqual(wrap('aa bb cc dd', 5, m, 5), ['aa bb', 'cc dd']);
  assert.deepEqual(wrap('aa bb cc dd ee', 5, m, 2), ['aa bb', 'cc…']);
});
test('hashtags dedupe', () => { assert.deepEqual(hashtags({ ...b, offer: 'Moisend gép, gép' }), ['#Moisend', '#gép']); });
test('validBrief', () => { assert.equal(validBrief({ ...b, brand: '' }), 'brand'); assert.equal(validBrief(b), null); });
