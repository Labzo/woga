// "Origin and security" panel: shows an app's WoGA Supply record (public/supply.json) to the user.
// It states only what the record says, and says so plainly when something is unknown or missing.
import type { Lang } from './i18n';

export interface SupplyArtifact {
  platform: string; format: string; file: string; url: string | null; size?: number;
  sha256: string | null; signature: { method: string; url?: string };
}
export interface SupplyRecord {
  id: string; name: string;
  license: { spdx: string; evidence: string };
  licenseOsiApproved: boolean;
  source: { repository: string; path?: string; ref?: string };
  upstream?: { name: string; repository: string; license: string; relation: string }[];
  build?: { system: string; workflow?: string; provenance: string };
  releases: { version: string; channel: string; date?: string | null; artifacts: SupplyArtifact[] }[];
  vulnerabilities: { status: 'not-checked' | 'no-known' | 'known'; checkedAt: string | null; packagesChecked?: number; ids?: string[] };
}
export interface SupplyIndex { format: string; updatedAt: string | null; records: SupplyRecord[] }

export async function loadSupply(url = 'supply.json'): Promise<Map<string, SupplyRecord>> {
  const res = await fetch(url, { cache: 'no-cache' });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  const data = (await res.json()) as SupplyIndex;
  if (data.format !== 'woga-supply-index' || !Array.isArray(data.records)) throw new Error('not a WoGA Supply index');
  return new Map(data.records.map(r => [r.id, r]));
}

/** Safe https link to a repository path, or null for anything else. */
export function sourceUrl(s: SupplyRecord['source']): string | null {
  if (!/^https:\/\/github\.com\/[\w.-]+\/[\w.-]+\/?$/.test(s.repository)) return /^https:\/\//.test(s.repository) ? s.repository : null;
  const base = s.repository.replace(/\/$/, '');
  return s.path ? `${base}/tree/${encodeURIComponent(s.ref || 'main')}/${s.path.split('/').map(encodeURIComponent).join('/')}` : base;
}

const txt = {
  hu: {
    title: 'Eredet és biztonság',
    license: 'Licenc', open: 'nyílt forráskódú (OSI)', notOpen: 'nem OSI-jóváhagyott nyílt licenc',
    source: 'Forráskód', build: 'Build', ci: 'nyilvános GitHub Actions', local: 'helyi gépen', unknown: 'ismeretlen',
    provenance: { none: 'build-eredet igazolás nélkül', 'github-attestation': 'GitHub-igazolással', 'slsa-l1': 'SLSA 1. szint', 'slsa-l2': 'SLSA 2. szint', 'slsa-l3': 'SLSA 3. szint' } as Record<string, string>,
    releases: 'Telepítők', noRelease: 'Még nincs nyílt forráskódú kiadás.',
    sha: 'SHA-256', noSha: 'ellenőrzőösszeg még nincs rögzítve', sig: 'aláírás', noSig: 'aláírás nélkül',
    vuln: 'Ismert sérülékenységek (OSV)',
    notChecked: 'Még nem ellenőriztük.',
    noKnown: (d: string, n?: number) => `Nincs ismert bejegyzés (${d}${n ? `, ${n} függőség` : ''}). Ez nem jelenti, hogy a program hibátlan.`,
    known: (n: number) => `${n} ismert bejegyzés a függőségekben:`,
    upstream: 'Alapja', missing: 'Ehhez az apphoz még nincs eredetadat.',
  },
  en: {
    title: 'Origin and security',
    license: 'Licence', open: 'open source (OSI)', notOpen: 'not an OSI-approved open licence',
    source: 'Source code', build: 'Build', ci: 'public GitHub Actions', local: 'local machine', unknown: 'unknown',
    provenance: { none: 'no build provenance', 'github-attestation': 'GitHub attestation', 'slsa-l1': 'SLSA level 1', 'slsa-l2': 'SLSA level 2', 'slsa-l3': 'SLSA level 3' } as Record<string, string>,
    releases: 'Installers', noRelease: 'No open source release yet.',
    sha: 'SHA-256', noSha: 'checksum not recorded yet', sig: 'signature', noSig: 'not signed',
    vuln: 'Known vulnerabilities (OSV)',
    notChecked: 'Not checked yet.',
    noKnown: (d: string, n?: number) => `No known entries (${d}${n ? `, ${n} dependencies` : ''}). This does not mean the program is free of bugs.`,
    known: (n: number) => `${n} known entries in the dependencies:`,
    upstream: 'Based on', missing: 'No origin data for this app yet.',
  },
};

type Make = <K extends keyof HTMLElementTagNameMap>(tag: K, cls?: string, text?: string) => HTMLElementTagNameMap[K];

function link(el: Make, href: string, text: string): HTMLAnchorElement {
  const a = el('a', '', text); a.href = href; a.target = '_blank'; a.rel = 'noopener noreferrer';
  return a;
}

export function supplyPanel(rec: SupplyRecord | undefined, lang: Lang, el: Make): HTMLElement {
  const T = txt[lang];
  const box = el('section', 'supply');
  box.append(el('h3', '', T.title));
  if (!rec) { box.append(el('p', 'note', T.missing)); return box; }
  const dl = el('dl');
  const row = (k: string, v: Node | string) => { const dd = el('dd'); dd.append(v); dl.append(el('dt', '', k), dd); };

  row(T.license, `${rec.license.spdx} · ${rec.licenseOsiApproved ? T.open : T.notOpen}`);
  const src = sourceUrl(rec.source);
  row(T.source, src ? link(el, src, src.replace(/^https:\/\//, '')) : rec.source.repository);
  if (rec.upstream?.length) {
    const span = el('span');
    rec.upstream.forEach((u, i) => { if (i) span.append(', '); span.append(link(el, u.repository, u.name), ` (${u.license})`); });
    row(T.upstream, span);
  }
  if (rec.build) {
    const sys = rec.build.system === 'github-actions' ? T.ci : rec.build.system === 'local' ? T.local : T.unknown;
    row(T.build, `${sys} · ${T.provenance[rec.build.provenance] || rec.build.provenance}`);
  }
  box.append(dl);

  box.append(el('h4', '', T.releases));
  const latest = rec.releases.at(-1);
  if (!latest || !latest.artifacts.length) box.append(el('p', 'note', T.noRelease));
  else {
    const ul = el('ul', 'artifacts');
    for (const a of latest.artifacts) {
      const li = el('li');
      li.append(el('strong', '', `${a.platform} · ${a.format}`), ' ');
      li.append(a.url && /^https:\/\//.test(a.url) ? link(el, a.url, a.file) : a.file);
      li.append(el('br'), a.sha256 ? el('code', 'sha', `${T.sha} ${a.sha256}`) : el('span', 'muted', T.noSha));
      li.append(' · ', a.signature.method === 'none' ? T.noSig : `${T.sig}: ${a.signature.method}`);
      ul.append(li);
    }
    box.append(el('p', 'muted', `${latest.version} · ${latest.channel}`), ul);
  }

  box.append(el('h4', '', T.vuln));
  const v = rec.vulnerabilities;
  if (v.status === 'not-checked' || !v.checkedAt) box.append(el('p', 'note', T.notChecked));
  else if (v.status === 'no-known') box.append(el('p', 'ok', T.noKnown(v.checkedAt.slice(0, 10), v.packagesChecked)));
  else {
    const ids = v.ids || [];
    const p = el('p', 'warn', T.known(ids.length));
    const ul = el('ul', 'vulns');
    for (const id of ids) {
      const li = el('li');
      li.append(/^[\w.-]+$/.test(id) ? link(el, `https://osv.dev/vulnerability/${encodeURIComponent(id)}`, id) : id);
      ul.append(li);
    }
    box.append(p, ul);
  }
  return box;
}
