import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { sha256File, sha256sums, parseSha256sums, applySums, verifyFile } from '../src/checksum.mjs';
import { addArtifacts, classify } from '../src/artifacts.mjs';
import { validateRecord } from '../src/validate.mjs';
import { baseRecord } from './helpers.mjs';

const dir = mkdtempSync(join(tmpdir(), 'woga-supply-'));
const deb = join(dir, 'demo_1.0.0_amd64.deb');
writeFileSync(deb, 'hello');
const HELLO = '2cf24dba5fb0a30e26e83b2ac5b9e29e1b161e5c1fa7425e73043362938b9824';

test('sha256 of a file', async () => assert.equal(await sha256File(deb), HELLO));

test('sha256sums output round-trips', async () => {
  const text = await sha256sums([deb]);
  assert.equal(text, `${HELLO}  demo_1.0.0_amd64.deb\n`);
  assert.equal(parseSha256sums(text).get('demo_1.0.0_amd64.deb'), HELLO);
  assert.throws(() => parseSha256sums('nonsense line'), /not a sha256sum line/);
});

test('verify: unrecorded, match, mismatch, unknown file', async () => {
  const r = baseRecord();
  assert.equal((await verifyFile(r, '1.0.0', deb)).status, 'unrecorded');
  applySums(r, '1.0.0', new Map([['demo_1.0.0_amd64.deb', HELLO]]));
  assert.equal((await verifyFile(r, '1.0.0', deb)).status, 'match');
  const tampered = join(dir, 'x', '..', 'demo_1.0.0_amd64.deb');
  writeFileSync(tampered, 'hello!');
  assert.equal((await verifyFile(r, '1.0.0', tampered)).status, 'mismatch');
  const other = join(dir, 'other.deb'); writeFileSync(other, 'x');
  assert.equal((await verifyFile(r, '1.0.0', other)).status, 'unknown-file');
  writeFileSync(deb, 'hello');
});

test('applySums refuses to overwrite a different recorded hash', () => {
  const r = baseRecord();
  r.releases[0].artifacts[0].sha256 = 'a'.repeat(64);
  assert.throws(() => applySums(r, '1.0.0', new Map([['demo_1.0.0_amd64.deb', HELLO]])), /refusing to overwrite/);
  assert.throws(() => applySums(r, '9.9.9', new Map()), /not in record/);
});

test('classify installer names', () => {
  assert.deepEqual(classify('Szo-Fi_0.2.0_amd64.deb'), { platform: 'linux-x64', format: 'deb' });
  assert.deepEqual(classify('Szo-Fi-0.2.0-1.x86_64.rpm'), { platform: 'linux-x64', format: 'rpm' });
  assert.deepEqual(classify('Szo-Fi_0.2.0_x64-setup.exe'), { platform: 'windows-x64', format: 'exe' });
  assert.deepEqual(classify('Szo-Fi_0.2.0_x64_hu-HU.msi'), { platform: 'windows-x64', format: 'msi' });
  assert.deepEqual(classify('WoGA_0.1.0_aarch64.dmg'), { platform: 'macos-arm64', format: 'dmg' });
  assert.deepEqual(classify('app-release.apk'), { platform: 'android-arm64', format: 'apk' });
  assert.equal(classify('notes.txt'), null);
  assert.equal(classify('bundle.zip'), null);
});

test('addArtifacts creates a release with hashes and stays valid', async () => {
  const r = baseRecord(); r.releases = [];
  const added = await addArtifacts(r, { version: '1.0.0', channel: 'developer-beta', date: '2026-12-26', urlBase: 'https://example.org/dl/' }, [deb]);
  assert.deepEqual(added, ['demo_1.0.0_amd64.deb']);
  const a = r.releases[0].artifacts[0];
  assert.equal(a.sha256, HELLO); assert.equal(a.size, 5);
  assert.equal(a.url, 'https://example.org/dl/demo_1.0.0_amd64.deb');
  assert.deepEqual(validateRecord(r), []);
  writeFileSync(deb, 'changed');
  await assert.rejects(addArtifacts(r, { version: '1.0.0', channel: 'developer-beta' }, [deb]), /refusing to overwrite/);
  writeFileSync(deb, 'hello');
});
