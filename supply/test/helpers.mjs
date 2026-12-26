export function baseRecord() {
  return {
    schemaVersion: '1', id: 'demo', name: 'Demo',
    purl: 'pkg:github/example/demo',
    license: { spdx: 'MIT', evidence: 'LICENSE' },
    source: { repository: 'https://github.com/example/demo', ref: 'main' },
    build: { system: 'github-actions', workflow: '.github/workflows/build.yml', provenance: 'none' },
    releases: [{
      version: '1.0.0', channel: 'stable', date: '2026-12-01',
      artifacts: [{ platform: 'linux-x64', format: 'deb', file: 'demo_1.0.0_amd64.deb', url: null, sha256: null, signature: { method: 'none' } }],
    }],
    vulnerabilities: { source: 'OSV', status: 'not-checked', checkedAt: null },
    updatedAt: '2026-12-26',
  };
}
export const clone = o => JSON.parse(JSON.stringify(o));
