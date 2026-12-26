// Joins validated records into one catalogue file that app centres (and WoGA) can load.
export function buildIndex(records, generatedAt = new Date()) {
  const ids = new Set();
  for (const r of records) {
    if (ids.has(r.id)) throw new Error(`duplicate id ${r.id}`);
    ids.add(r.id);
  }
  return {
    format: 'woga-supply-index',
    schemaVersion: '1',
    generatedAt: generatedAt.toISOString().replace(/\.\d{3}Z$/, 'Z'),
    license: 'CC0-1.0',
    records: [...records]
      .map(({ $schema, ...rest }) => rest)
      .sort((a, b) => a.id.localeCompare(b.id)),
  };
}
