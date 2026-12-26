# WoGA Supply

Open supply-chain metadata for app catalogues. For each application it records **where it comes from, under which licence, how it was built, the SHA-256 of every installer and whether its dependencies have known vulnerabilities**, in a small JSON format that any app centre can reuse. WoGA is its first user: the app details show this data in plain language ("Origin and security").

Status: **v0.1, developer preview.** The format and tools work and are tested. CI builds get a Sigstore build-provenance attestation; detached signatures and published open source releases are not there yet, and the records say so.

## Principles

- **Never guess.** Unknown values are explicit: `sha256: null`, `vulnerabilities.status: "not-checked"`, `build.provenance: "none"`.
- **"No known vulnerabilities" is not "safe".** `no-known` always carries the time of the check and the number of dependencies checked. A failed OSV query is an error, never `no-known`.
- **Reuse existing standards**: [SPDX](https://spdx.org/licenses/) licence expressions, [Package URL](https://github.com/package-url/purl-spec), [OSV](https://osv.dev), GNU `sha256sum` format. No own cryptography.
- **Open data**: the joined index (`public/supply.json`) is CC0-1.0.

## Format

One JSON file per app in `data/`, checked against [`schema/woga-supply-v1.schema.json`](schema/woga-supply-v1.schema.json) (JSON Schema 2020-12). Main fields: `license` (SPDX + where it was read from), `source`, `upstream` (projects it is based on, with their licence), `build` (CI workflow, provenance level), `releases[].artifacts[]` (platform, format, file, URL, size, SHA-256, signature method), `vulnerabilities` (OSV status, time, ids).

Rules beyond the schema (`src/validate.mjs`): valid SPDX expression and OSI check, purl matches the repository, a signed artifact must have a hash, detached signatures need a URL, status/date/id consistency, no duplicate versions or files.

## Command line

```sh
npm ci
node bin/woga-supply.mjs validate --require-osi data/*.json
node bin/woga-supply.mjs checksum dist/*.deb > SHA256SUMS
node bin/woga-supply.mjs add-artifacts data/szofi.json 0.2.0 developer-beta dist/*
node bin/woga-supply.mjs verify data/szofi.json 0.2.0 Szo-Fi_0.2.0_amd64.deb   # match | mismatch | unrecorded
node bin/woga-supply.mjs osv data/szofi.json ../apps/szofi/package-lock.json ../apps/szofi/src-tauri/Cargo.lock --write
node bin/woga-supply.mjs index data/*.json --out ../public/supply.json
```

Exit codes: 0 ok, 1 check failed, 2 usage error.

## CI

- `.github/workflows/supply.yml`: tests, `npm audit`, validation of every record, check that the committed index matches, and a weekly OSV run over the npm and Cargo dependencies of every app (job summary + artifact).
- Each app workflow has a `supply` job that hashes every installer of the build, creates a Sigstore build-provenance attestation for it with GitHub Actions (check it with `gh attestation verify <file> --repo Labzo/woga`), and writes a validated record (`<app>-supply` artifact).

## Tests

`npm test` runs 25 tests with `node:test`, including negative cases: wrong or upper-case hashes, paths in file names, `http://` URLs, invalid or non-open licences, OSV errors and paging.

---

## Magyarul röviden

A WoGA Supply nyílt formátum és eszközkészlet: minden apphoz rögzíti, **honnan jön, mi a licence, hogyan készült, mi a telepítők SHA-256 ellenőrzőösszege, és van-e ismert sérülékenység a függőségeiben** (OSV). Amit nem tudunk, azt kimondja („még nincs rögzítve”, „még nem ellenőriztük”), nem találgat. A „nincs ismert bejegyzés” nem azt jelenti, hogy a program hibátlan. A WoGA az app részleteinél „Eredet és biztonság” néven mutatja meg. Az összesített adat (`public/supply.json`) CC0, bárki szabadon felhasználhatja.

Licenc: GPL-3.0-or-later (kód), CC0-1.0 (összesített adat).
