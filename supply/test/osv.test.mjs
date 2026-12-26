import { test } from 'node:test';
import assert from 'node:assert/strict';
import { packagesFromNpmLock, packagesFromCargoLock, checkOsv, OSV_BATCH_URL } from '../src/osv.mjs';
import { validateRecord } from '../src/validate.mjs';
import { baseRecord } from './helpers.mjs';

const lock = { lockfileVersion: 3, packages: {
  '': { name: 'app', version: '1.0.0' },
  'node_modules/lodash': { version: '4.17.15' },
  'node_modules/a/node_modules/lodash': { version: '4.17.15' },
  'node_modules/@scope/pkg': { version: '2.0.0' },
  'node_modules/local': { link: true, resolved: '../local' },
} };

test('npm lock: dedup, scoped names, links skipped', () => {
  assert.deepEqual(packagesFromNpmLock(lock), [
    { ecosystem: 'npm', name: 'lodash', version: '4.17.15' },
    { ecosystem: 'npm', name: '@scope/pkg', version: '2.0.0' },
  ]);
  assert.throws(() => packagesFromNpmLock({ lockfileVersion: 1, dependencies: {} }), /v2 or v3/);
});

test('Cargo.lock: registry crates only', () => {
  const text = `version = 3\n\n[[package]]\nname = "serde"\nversion = "1.0.200"\nsource = "registry+https://github.com/rust-lang/crates.io-index"\n\n[[package]]\nname = "my-app"\nversion = "0.1.0"\n`;
  assert.deepEqual(packagesFromCargoLock(text), [{ ecosystem: 'crates.io', name: 'serde', version: '1.0.200' }]);
});

function fakeFetch(answers) {
  const calls = [];
  const f = async (url, init) => {
    calls.push({ url, body: JSON.parse(init.body) });
    const next = answers.shift();
    return { ok: next.ok !== false, status: next.status || 200, json: async () => next.body };
  };
  f.calls = calls;
  return f;
}
const now = () => new Date('2026-12-26T10:00:00.123Z');

test('no known vulnerabilities', async () => {
  const f = fakeFetch([{ body: { results: [{}, {}] } }]);
  const { result } = await checkOsv(packagesFromNpmLock(lock), { fetch: f, now });
  assert.equal(f.calls[0].url, OSV_BATCH_URL);
  assert.deepEqual(f.calls[0].body.queries[0], { package: { name: 'lodash', ecosystem: 'npm' }, version: '4.17.15' });
  assert.deepEqual(result, { source: 'OSV', scope: ['npm'], status: 'no-known', checkedAt: '2026-12-26T10:00:00Z', packagesChecked: 2 });
  const r = baseRecord(); r.vulnerabilities = result;
  assert.deepEqual(validateRecord(r), []);
});

test('known vulnerabilities with paging', async () => {
  const f = fakeFetch([
    { body: { results: [{ vulns: [{ id: 'GHSA-1' }], next_page_token: 't1' }, {}] } },
    { body: { results: [{ vulns: [{ id: 'GHSA-2' }] }] } },
  ]);
  const { result, affected } = await checkOsv(packagesFromNpmLock(lock), { fetch: f, now });
  assert.equal(f.calls[1].body.queries[0].page_token, 't1');
  assert.equal(result.status, 'known');
  assert.deepEqual(result.ids, ['GHSA-1', 'GHSA-2']);
  assert.equal(affected.length, 2);
  const r = baseRecord(); r.vulnerabilities = result;
  assert.deepEqual(validateRecord(r), []);
});

test('OSV errors are not reported as "no known vulnerabilities"', async () => {
  await assert.rejects(checkOsv(packagesFromNpmLock(lock), { fetch: fakeFetch([{ ok: false, status: 503, body: {} }]), now }), /HTTP 503/);
  await assert.rejects(checkOsv(packagesFromNpmLock(lock), { fetch: fakeFetch([{ body: { results: [{}] } }]), now }), /does not match/);
});
