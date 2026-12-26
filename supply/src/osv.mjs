// Known-vulnerability check of an app's dependencies against OSV (https://osv.dev).
// Reads npm package-lock.json (v2/v3) and Cargo.lock, asks the OSV batch API, and returns
// a result for the record's "vulnerabilities" field. The network call is injectable for tests.

export const OSV_BATCH_URL = 'https://api.osv.dev/v1/querybatch';
const BATCH = 1000;

/** npm packages from package-lock.json v2/v3 ("packages" map). Own/linked packages are skipped. */
export function packagesFromNpmLock(lock) {
  if (!lock || typeof lock.packages !== 'object') throw new Error('package-lock.json v2 or v3 expected ("packages" missing)');
  const seen = new Set();
  const out = [];
  for (const [key, p] of Object.entries(lock.packages)) {
    if (!key || p.link || !p.version) continue;
    const name = p.name || key.slice(key.lastIndexOf('node_modules/') + 'node_modules/'.length);
    const id = `${name}@${p.version}`;
    if (seen.has(id)) continue;
    seen.add(id);
    out.push({ ecosystem: 'npm', name, version: p.version });
  }
  return out;
}

/** crates from Cargo.lock. Crates without a "source" (the workspace's own) are skipped. */
export function packagesFromCargoLock(text) {
  const out = [];
  for (const block of text.split(/^\[\[package\]\]\s*$/m).slice(1)) {
    const get = k => (new RegExp(`^${k}\\s*=\\s*"([^"]*)"`, 'm').exec(block) || [])[1];
    const name = get('name'), version = get('version'), source = get('source');
    if (name && version && source && source.startsWith('registry+')) out.push({ ecosystem: 'crates.io', name, version });
  }
  return out;
}

/**
 * @param {{ecosystem:string,name:string,version:string}[]} packages
 * @param {{ fetch?: typeof fetch, now?: () => Date }} [deps]
 */
export async function checkOsv(packages, deps = {}) {
  const doFetch = deps.fetch || globalThis.fetch;
  const now = deps.now || (() => new Date());
  const ids = new Set();
  const affected = [];
  let pending = packages.map(p => ({ pkg: p, token: undefined }));
  while (pending.length) {
    const next = [];
    for (let i = 0; i < pending.length; i += BATCH) {
      const chunk = pending.slice(i, i + BATCH);
      const body = { queries: chunk.map(({ pkg, token }) => ({
        package: { name: pkg.name, ecosystem: pkg.ecosystem }, version: pkg.version, ...(token ? { page_token: token } : {}),
      })) };
      const res = await doFetch(OSV_BATCH_URL, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) });
      if (!res.ok) throw new Error(`OSV answered HTTP ${res.status}`);
      const data = await res.json();
      if (!Array.isArray(data.results) || data.results.length !== chunk.length) throw new Error('OSV answer does not match the query');
      data.results.forEach((r, j) => {
        const vulns = r.vulns || [];
        if (vulns.length) affected.push({ ...chunk[j].pkg, ids: vulns.map(v => v.id) });
        vulns.forEach(v => ids.add(v.id));
        if (r.next_page_token) next.push({ pkg: chunk[j].pkg, token: r.next_page_token });
      });
    }
    pending = next;
  }
  const scope = [...new Set(packages.map(p => p.ecosystem))].sort();
  return {
    result: {
      source: 'OSV',
      scope,
      status: ids.size ? 'known' : 'no-known',
      checkedAt: now().toISOString().replace(/\.\d{3}Z$/, 'Z'),
      packagesChecked: packages.length,
      ...(ids.size ? { ids: [...ids].sort() } : {}),
    },
    affected,
  };
}
