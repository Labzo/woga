#!/usr/bin/env node
// woga-supply: command line for WoGA Supply records. Exit codes: 0 ok, 1 check failed, 2 usage error.
import { readFileSync, writeFileSync } from 'node:fs';
import { validateRecord, hasErrors } from '../src/validate.mjs';
import { sha256sums, parseSha256sums, applySums, verifyFile } from '../src/checksum.mjs';
import { packagesFromNpmLock, packagesFromCargoLock, checkOsv } from '../src/osv.mjs';
import { buildIndex } from '../src/bundle.mjs';
import { addArtifacts } from '../src/artifacts.mjs';

const USAGE = `usage:
  woga-supply validate [--require-osi] <record.json>...
  woga-supply checksum <file>...                     print SHA256SUMS lines
  woga-supply apply-sums <record.json> <version> <SHA256SUMS>
  woga-supply verify <record.json> <version> <file>...
  woga-supply add-artifacts <record.json> <version> <channel> <file>... [--url-base=<https://...>] [--provenance=<level>]
  woga-supply osv <record.json> <lockfile>... [--write]
  woga-supply index <record.json>... --out <index.json>`;

const readJson = p => JSON.parse(readFileSync(p, 'utf8'));
const writeJson = (p, v) => writeFileSync(p, JSON.stringify(v, null, 2) + '\n');
function fail(msg) { process.stderr.write(msg + '\n'); process.exit(2); }

async function main(argv) {
  const [cmd, ...rest] = argv;
  const flags = new Set(rest.filter(a => a.startsWith('--')));
  const args = rest.filter(a => !a.startsWith('--'));
  const opt = name => (rest.find(a => a.startsWith(`--${name}=`)) || '').slice(name.length + 3) || null;
  switch (cmd) {
    case 'validate': {
      if (!args.length) fail(USAGE);
      let bad = false;
      for (const p of args) {
        let rec;
        try { rec = readJson(p); } catch (e) { console.log(`${p}: error: cannot read JSON (${e.message})`); bad = true; continue; }
        const f = validateRecord(rec, { requireOsi: flags.has('--require-osi') });
        for (const x of f) console.log(`${p}: ${x.level}: ${x.path} ${x.message}`);
        if (hasErrors(f)) bad = true; else console.log(`${p}: ok`);
      }
      return bad ? 1 : 0;
    }
    case 'checksum':
      if (!args.length) fail(USAGE);
      process.stdout.write(await sha256sums(args));
      return 0;
    case 'apply-sums': {
      if (args.length !== 3) fail(USAGE);
      const [recPath, version, sumsPath] = args;
      const rec = readJson(recPath);
      const updated = applySums(rec, version, parseSha256sums(readFileSync(sumsPath, 'utf8')));
      const f = validateRecord(rec);
      if (hasErrors(f)) { for (const x of f) console.log(`${recPath}: ${x.level}: ${x.path} ${x.message}`); return 1; }
      writeJson(recPath, rec);
      console.log(updated.length ? `updated: ${updated.join(', ')}` : 'nothing to update');
      return 0;
    }
    case 'add-artifacts': {
      if (args.length < 4) fail(USAGE);
      const [recPath, version, channel, ...files] = args;
      const rec = readJson(recPath);
      const added = await addArtifacts(rec, { version, channel, date: new Date().toISOString().slice(0, 10), urlBase: opt('url-base') }, files);
      const prov = opt('provenance');
      if (prov) rec.build = { ...(rec.build || { system: 'github-actions' }), provenance: prov };
      const f = validateRecord(rec);
      if (hasErrors(f)) { for (const x of f) console.log(`${recPath}: ${x.level}: ${x.path} ${x.message}`); return 1; }
      writeJson(recPath, rec);
      console.log(added.length ? `added: ${added.join(', ')}` : 'nothing added');
      return 0;
    }
    case 'verify': {
      if (args.length < 3) fail(USAGE);
      const [recPath, version, ...files] = args;
      const rec = readJson(recPath);
      let bad = false;
      for (const file of files) {
        const r = await verifyFile(rec, version, file);
        console.log(`${r.file}: ${r.status}`);
        if (r.status !== 'match') bad = true;
      }
      return bad ? 1 : 0;
    }
    case 'osv': {
      if (args.length < 2) fail(USAGE);
      const [recPath, ...locks] = args;
      const pkgs = locks.flatMap(l => l.endsWith('.lock') ? packagesFromCargoLock(readFileSync(l, 'utf8')) : packagesFromNpmLock(readJson(l)));
      const { result, affected } = await checkOsv(pkgs);
      for (const a of affected) console.log(`${a.ecosystem} ${a.name}@${a.version}: ${a.ids.join(', ')}`);
      console.log(`${result.packagesChecked} packages checked, status ${result.status}`);
      if (flags.has('--write')) {
        const rec = readJson(recPath);
        rec.vulnerabilities = result;
        rec.updatedAt = result.checkedAt.slice(0, 10);
        writeJson(recPath, rec);
      }
      return 0;
    }
    case 'index': {
      const i = rest.indexOf('--out');
      if (i < 0 || !rest[i + 1]) fail(USAGE);
      const out = rest[i + 1];
      const recs = rest.filter((a, k) => !a.startsWith('--') && k !== i + 1).map(readJson);
      for (const r of recs) if (hasErrors(validateRecord(r))) { console.log(`${r.id}: invalid record, run validate`); return 1; }
      writeJson(out, buildIndex(recs));
      console.log(`${recs.length} records -> ${out}`);
      return 0;
    }
    default:
      fail(USAGE);
  }
}

main(process.argv.slice(2)).then(code => process.exit(code), e => { process.stderr.write(`error: ${e.message}\n`); process.exit(1); });
