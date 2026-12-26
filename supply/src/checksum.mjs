// SHA-256 checksums for release artifacts, and their check against a supply record.
import { createHash } from 'node:crypto';
import { createReadStream } from 'node:fs';
import { basename } from 'node:path';

export function sha256File(path) {
  return new Promise((resolve, reject) => {
    const h = createHash('sha256');
    createReadStream(path).on('error', reject).on('data', d => h.update(d)).on('end', () => resolve(h.digest('hex')));
  });
}

/** Lines in the format of GNU sha256sum: "<hex>  <file name>". */
export async function sha256sums(paths) {
  const lines = [];
  for (const p of paths) lines.push(`${await sha256File(p)}  ${basename(p)}`);
  return lines.join('\n') + (lines.length ? '\n' : '');
}

/** Parses sha256sum output into Map(fileName -> hex). Rejects malformed lines. */
export function parseSha256sums(text) {
  const map = new Map();
  for (const [n, raw] of text.split(/\r?\n/).entries()) {
    const line = raw.trim();
    if (!line) continue;
    const m = /^([0-9a-fA-F]{64}) [ *](.+)$/.exec(line);
    if (!m) throw new Error(`line ${n + 1}: not a sha256sum line`);
    map.set(basename(m[2]), m[1].toLowerCase());
  }
  return map;
}

function findRelease(record, version) {
  const rel = record.releases.find(r => r.version === version);
  if (!rel) throw new Error(`release ${version} is not in record ${record.id}`);
  return rel;
}

/** Writes known checksums into the record's artifacts of one release. Returns the names updated. */
export function applySums(record, version, sums) {
  const rel = findRelease(record, version);
  const updated = [];
  for (const a of rel.artifacts) {
    const hex = sums.get(a.file);
    if (hex && a.sha256 !== hex) {
      if (a.sha256 !== null) throw new Error(`${a.file}: recorded SHA-256 differs from the new one; refusing to overwrite`);
      a.sha256 = hex; updated.push(a.file);
    }
  }
  return updated;
}

/**
 * Checks a downloaded file against the record. Result status:
 * 'match' | 'mismatch' | 'unrecorded' (no hash in the record) | 'unknown-file' (not listed).
 */
export async function verifyFile(record, version, path) {
  const rel = findRelease(record, version);
  const a = rel.artifacts.find(x => x.file === basename(path));
  if (!a) return { status: 'unknown-file', file: basename(path) };
  const actual = await sha256File(path);
  if (a.sha256 === null) return { status: 'unrecorded', file: a.file, actual };
  return { status: actual === a.sha256 ? 'match' : 'mismatch', file: a.file, expected: a.sha256, actual };
}
