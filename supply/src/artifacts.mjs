// Turns built installer files into artifact entries of a supply record (platform, format, size, SHA-256).
import { statSync } from 'node:fs';
import { basename } from 'node:path';
import { sha256File } from './checksum.mjs';

const FORMATS = [
  [/\.deb$/i, 'deb', 'linux'], [/\.rpm$/i, 'rpm', 'linux'], [/\.appimage$/i, 'appimage', 'linux'], [/\.flatpak$/i, 'flatpak', 'linux'],
  [/\.exe$/i, 'exe', 'windows'], [/\.msi$/i, 'msi', 'windows'], [/\.dmg$/i, 'dmg', 'macos'], [/\.apk$/i, 'apk', 'android'],
  [/\.tar\.gz$/i, 'tar.gz', null], [/\.zip$/i, 'zip', null],
];

/** Platform and format from an installer file name, or null when it cannot be told safely. */
export function classify(fileName) {
  const hit = FORMATS.find(([re]) => re.test(fileName));
  if (!hit) return null;
  const [, format, os] = hit;
  if (!os) return null;
  const arm = /(aarch64|arm64)/i.test(fileName);
  if (os === 'android') return { platform: 'android-arm64', format };
  if (os === 'windows') return arm ? null : { platform: 'windows-x64', format };
  return { platform: `${os}-${arm ? 'arm64' : 'x64'}`, format };
}

/**
 * Adds (or creates) a release with the given files. Existing files with a different hash are refused.
 * @returns {Promise<string[]>} names of files added
 */
export async function addArtifacts(record, { version, channel, date = null, urlBase = null }, paths) {
  let rel = record.releases.find(r => r.version === version);
  if (!rel) { rel = { version, channel, date, artifacts: [] }; record.releases.push(rel); }
  const added = [];
  for (const p of paths) {
    const file = basename(p);
    const kind = classify(file);
    if (!kind) throw new Error(`${file}: cannot tell platform and format from the file name`);
    const sha256 = await sha256File(p);
    const old = rel.artifacts.find(a => a.file === file);
    if (old) {
      if (old.sha256 && old.sha256 !== sha256) throw new Error(`${file}: already recorded with another SHA-256; refusing to overwrite`);
      old.sha256 = sha256; old.size = statSync(p).size;
      continue;
    }
    rel.artifacts.push({
      platform: kind.platform, format: kind.format, file,
      url: urlBase ? `${urlBase.replace(/\/$/, '')}/${encodeURIComponent(file)}` : null,
      size: statSync(p).size, sha256, signature: { method: 'none' },
    });
    added.push(file);
  }
  return added;
}
