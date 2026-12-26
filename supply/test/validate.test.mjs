import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { validateRecord, hasErrors, isOsiApproved } from '../src/validate.mjs';
import { baseRecord, clone } from './helpers.mjs';

const errs = r => validateRecord(r).filter(f => f.level === 'error');
const warns = r => validateRecord(r).filter(f => f.level === 'warning');

test('base record is valid', () => assert.deepEqual(validateRecord(baseRecord()), []));

test('all committed records in data/ are valid with an OSI licence', () => {
  const dir = new URL('../data/', import.meta.url);
  const files = readdirSync(dir).filter(f => f.endsWith('.json'));
  assert.ok(files.length >= 5);
  for (const f of files) {
    const r = JSON.parse(readFileSync(new URL(f, dir), 'utf8'));
    assert.deepEqual(validateRecord(r, { requireOsi: true }), [], f);
  }
});

test('unknown field is rejected', () => {
  const r = baseRecord(); r.secure = true;
  assert.ok(hasErrors(validateRecord(r)));
});

test('invalid SPDX expression is an error', () => {
  const r = baseRecord(); r.license.spdx = 'AGPL-3.0 + CC BY-NC-SA';
  assert.match(errs(r)[0].message, /not a valid SPDX/);
});

test('non-OSI licence is a warning, or an error with requireOsi', () => {
  const r = baseRecord(); r.license.spdx = 'AGPL-3.0-only AND CC-BY-NC-SA-4.0';
  assert.equal(errs(r).length, 0);
  assert.match(warns(r)[0].message, /not an OSI-approved/);
  assert.ok(hasErrors(validateRecord(r, { requireOsi: true })));
});

test('OSI check on expressions', () => {
  assert.equal(isOsiApproved('MIT OR Apache-2.0'), true);
  assert.equal(isOsiApproved('GPL-3.0-or-later'), true);
  assert.equal(isOsiApproved('LicenseRef-Proprietary'), false);
  assert.equal(isOsiApproved('CC-BY-NC-SA-4.0'), false);
});

test('purl must match the source repository', () => {
  const r = baseRecord(); r.purl = 'pkg:github/other/demo';
  assert.match(errs(r)[0].message, /does not match/);
  const r2 = baseRecord(); r2.purl = 'pkg:';
  assert.ok(hasErrors(validateRecord(r2)));
});

test('bad SHA-256 values are rejected', () => {
  for (const bad of ['abc', 'A'.repeat(64), 'g'.repeat(64)]) {
    const r = baseRecord(); r.releases[0].artifacts[0].sha256 = bad;
    assert.ok(hasErrors(validateRecord(r)), bad);
  }
});

test('signed artifact needs a hash and, for detached signatures, a URL', () => {
  const r = baseRecord(); r.releases[0].artifacts[0].signature = { method: 'minisign' };
  const m = errs(r).map(e => e.message).join('|');
  assert.match(m, /must also have its SHA-256/);
  assert.match(m, /needs the signature file URL/);
});

test('download URL without hash is a warning; http URLs are rejected', () => {
  const r = baseRecord(); r.releases[0].artifacts[0].url = 'https://example.org/demo.deb';
  assert.match(warns(r)[0].message, /without a recorded SHA-256/);
  const r2 = baseRecord(); r2.releases[0].artifacts[0].url = 'http://example.org/demo.deb';
  assert.ok(hasErrors(validateRecord(r2)));
});

test('file names cannot contain paths', () => {
  const r = baseRecord(); r.releases[0].artifacts[0].file = '../evil.deb';
  assert.ok(hasErrors(validateRecord(r)));
});

test('vulnerability status rules', () => {
  const a = baseRecord(); a.vulnerabilities = { source: 'OSV', status: 'no-known', checkedAt: null };
  assert.ok(hasErrors(validateRecord(a)));
  const b = baseRecord(); b.vulnerabilities = { source: 'OSV', status: 'known', checkedAt: '2026-12-26T10:00:00Z' };
  assert.match(errs(b)[0].message, /at least one OSV id/);
  const c = baseRecord(); c.vulnerabilities = { source: 'OSV', status: 'no-known', checkedAt: '2026-12-26T10:00:00Z', ids: ['GHSA-x'] };
  assert.ok(hasErrors(validateRecord(c)));
  const d = baseRecord(); d.vulnerabilities = { source: 'OSV', status: 'not-checked', checkedAt: '2026-12-26T10:00:00Z' };
  assert.ok(hasErrors(validateRecord(d)));
  const ok = baseRecord(); ok.vulnerabilities = { source: 'OSV', status: 'known', checkedAt: '2026-12-26T10:00:00Z', ids: ['GHSA-xxxx'] };
  assert.equal(hasErrors(validateRecord(ok)), false);
});

test('duplicate versions and files are rejected', () => {
  const r = baseRecord(); r.releases.push(clone(r.releases[0]));
  assert.match(errs(r)[0].message, /duplicate version/);
  const r2 = baseRecord(); r2.releases[0].artifacts.push(clone(r2.releases[0].artifacts[0]));
  assert.match(errs(r2)[0].message, /duplicate file/);
});
