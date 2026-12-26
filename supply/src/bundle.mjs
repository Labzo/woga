// Joins validated records into one catalogue file that app centres (and WoGA) can load.
// The output is deterministic (no clock), so a committed copy can be checked in CI.
import { isOsiApproved } from './validate.mjs';

export function buildIndex(records) {
  const ids = new Set();
  for (const r of records) {
    if (ids.has(r.id)) throw new Error(`duplicate id ${r.id}`);
    ids.add(r.id);
  }
  const updatedAt = records.map(r => r.updatedAt).sort().at(-1) || null;
  return {
    format: 'woga-supply-index',
    schemaVersion: '1',
    updatedAt,
    license: 'CC0-1.0',
    records: [...records]
      .map(({ $schema, ...rest }) => ({ ...rest, licenseOsiApproved: isOsiApproved(rest.license.spdx) }))
      .sort((a, b) => a.id.localeCompare(b.id)),
  };
}
