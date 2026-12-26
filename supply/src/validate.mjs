// Validates WoGA Supply records: JSON Schema first, then rules a schema cannot express.
// Every finding is { level: 'error' | 'warning', path, message }.
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';
import Ajv2020 from 'ajv/dist/2020.js';
import addFormats from 'ajv-formats';

const require = createRequire(import.meta.url);
const parseSpdx = require('spdx-expression-parse');
const spdxList = require('spdx-license-list');
const { PackageURL } = require('packageurl-js');

const schemaPath = fileURLToPath(new URL('../schema/woga-supply-v1.schema.json', import.meta.url));
export const schema = JSON.parse(readFileSync(schemaPath, 'utf8'));

const ajv = new Ajv2020({ allErrors: true, strict: true });
addFormats(ajv);
const checkSchema = ajv.compile(schema);

/** Licence ids used in an SPDX expression, or throws if the expression is not valid SPDX. */
export function spdxLicenses(expression) {
  const ids = [];
  const walk = node => {
    if (node.license) ids.push(node.license);
    if (node.left) walk(node.left);
    if (node.right) walk(node.right);
  };
  walk(parseSpdx(expression));
  return ids;
}

/** True when every licence in the expression is OSI-approved (LicenseRef-* never is). */
export function isOsiApproved(expression) {
  const ids = spdxLicenses(expression);
  return ids.length > 0 && ids.every(id => spdxList[id]?.osiApproved === true);
}

function checkLicense(expr, path, out, { requireOsi }) {
  try {
    if (!isOsiApproved(expr)) {
      out.push({ level: requireOsi ? 'error' : 'warning', path, message: `"${expr}" is not an OSI-approved open source licence` });
    }
  } catch {
    out.push({ level: 'error', path, message: `"${expr}" is not a valid SPDX licence expression` });
  }
}

function repoSlug(url) {
  const m = /^https:\/\/github\.com\/([^/]+)\/([^/#?]+?)(?:\.git)?\/?$/i.exec(url);
  return m ? `${m[1]}/${m[2]}`.toLowerCase() : null;
}

/**
 * @param {unknown} record parsed JSON
 * @param {{ requireOsi?: boolean }} [opts] requireOsi turns a non-open licence into an error
 */
export function validateRecord(record, opts = {}) {
  const out = [];
  if (!checkSchema(record)) {
    for (const e of checkSchema.errors) {
      out.push({ level: 'error', path: e.instancePath || '/', message: e.message + (e.params?.additionalProperty ? `: ${e.params.additionalProperty}` : '') });
    }
    return out; // semantic rules assume a schema-valid shape
  }
  const r = record;
  checkLicense(r.license.spdx, '/license/spdx', out, { requireOsi: opts.requireOsi === true });
  (r.upstream || []).forEach((u, i) => checkLicense(u.license, `/upstream/${i}/license`, out, { requireOsi: false }));

  if (r.purl) {
    try {
      const p = PackageURL.fromString(r.purl);
      const slug = repoSlug(r.source.repository);
      if (p.type === 'github' && slug && `${p.namespace}/${p.name}`.toLowerCase() !== slug) {
        out.push({ level: 'error', path: '/purl', message: `purl ${p.namespace}/${p.name} does not match source repository ${slug}` });
      }
    } catch (e) {
      out.push({ level: 'error', path: '/purl', message: `invalid package URL: ${e.message}` });
    }
  }

  const v = r.vulnerabilities;
  if (v.status === 'not-checked' && v.checkedAt !== null) out.push({ level: 'error', path: '/vulnerabilities/checkedAt', message: 'must be null when status is not-checked' });
  if (v.status !== 'not-checked' && v.checkedAt === null) out.push({ level: 'error', path: '/vulnerabilities/checkedAt', message: `required when status is ${v.status}` });
  if (v.status === 'known' && !(v.ids && v.ids.length)) out.push({ level: 'error', path: '/vulnerabilities/ids', message: 'status known needs at least one OSV id' });
  if (v.status !== 'known' && v.ids && v.ids.length) out.push({ level: 'error', path: '/vulnerabilities/ids', message: `ids given but status is ${v.status}` });

  const versions = new Set();
  r.releases.forEach((rel, i) => {
    if (versions.has(rel.version)) out.push({ level: 'error', path: `/releases/${i}/version`, message: `duplicate version ${rel.version}` });
    versions.add(rel.version);
    const files = new Set();
    rel.artifacts.forEach((a, j) => {
      const p = `/releases/${i}/artifacts/${j}`;
      if (files.has(a.file)) out.push({ level: 'error', path: `${p}/file`, message: `duplicate file ${a.file}` });
      files.add(a.file);
      if (a.signature.method !== 'none' && a.sha256 === null) out.push({ level: 'error', path: `${p}/sha256`, message: 'a signed artifact must also have its SHA-256 recorded' });
      if (['minisign', 'gpg', 'sigstore'].includes(a.signature.method) && !a.signature.url) out.push({ level: 'error', path: `${p}/signature/url`, message: `${a.signature.method} signature needs the signature file URL` });
      if (a.url && a.sha256 === null) out.push({ level: 'warning', path: `${p}/sha256`, message: 'downloadable artifact without a recorded SHA-256' });
    });
  });
  return out;
}

export function hasErrors(findings) {
  return findings.some(f => f.level === 'error');
}
