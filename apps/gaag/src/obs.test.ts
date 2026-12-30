import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { obsAuth } from './obs.ts';

test('obs-websocket 5 hitelesítés', async () => {
  const b = (s: string) => createHash('sha256').update(s).digest('base64');
  assert.equal(await obsAuth('jelszo', 'SALT', 'CHAL'), b(b('jelszoSALT') + 'CHAL'));
});
