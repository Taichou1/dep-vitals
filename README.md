# dep-vitals

**Supply-chain health check for npm projects. Zero dependencies. Local-only. No telemetry.**

> 中文简介：给 npm 项目做「依赖供应链体检」的命令行工具——许可证风险、维护状态、疑似仿冒包（typosquatting）检测，并导出 CycloneDX SBOM。零依赖、纯本地运行，不上传任何项目数据。面向欧盟 CRA / SBOM 合规场景。

[![CI](https://github.com/taichou1/dep-vitals/actions/workflows/ci.yml/badge.svg)](https://github.com/taichou1/dep-vitals/actions/workflows/ci.yml)
[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](LICENSE)

## Why

`npm audit` only checks known CVEs. Commercial scanners (Snyk, Socket) are SaaS: your dependency graph leaves your machine, and the useful features sit behind paywalls. **dep-vitals runs entirely on your machine, has zero runtime dependencies itself** (a supply-chain tool shouldn't drag in 200 packages), and answers the questions auditors and the EU Cyber Resilience Act actually ask:

- What licenses am I shipping, and are they compatible?
- Which dependencies are abandoned or deprecated?
- Did a typosquatted package sneak into my lockfile?
- Can I produce a machine-readable SBOM (CycloneDX 1.5)?

## Status

**v0.1.0 — first usable release.** Lockfile parsing, SPDX-expression license analysis, download-aware staleness detection, popularity-aware typosquat heuristics and CycloneDX 1.5 SBOM export. Benchmarked on axios/express/hexo (1,797 locked packages): 30 findings, all registry-confirmed deprecations, zero false positives in the typosquat check — see the published [baseline](docs/BASELINE-2026-12-27.md) and [re-test](docs/M1-PROGRESS-2026-12-27.md). Known limits: npm only, seed-list typosquat model, no CVE data (complements `npm audit`), no tarball license fallback yet. Feedback and issues welcome — especially false positives. Roadmap: [docs/ROADMAP.md](docs/ROADMAP.md).

## Usage

Requires Node.js >= 20. No install step needed to try it:

```bash
# in any npm project that has a package-lock.json
npx dep-vitals            # once published; from source: node bin/dep-vitals.js

# options
node bin/dep-vitals.js --path ../my-app --format markdown
node bin/dep-vitals.js --sbom sbom.json        # also write CycloneDX 1.5 SBOM
node bin/dep-vitals.js --offline               # no network at all
node bin/dep-vitals.js --include-dev           # also check devDependencies
node bin/dep-vitals.js --fail-on warn          # stricter CI gate
```

Exit codes: `0` clean (per `--fail-on`), `1` findings at/above threshold, `2` error.

## Checks (v0.1.0)

| Check | What it does | Severity |
|---|---|---|
| `license` | Full SPDX expression parsing (`OR` = least risky branch, `AND` = most risky, `WITH` exceptions); permissive / weak-copyleft / strong-copyleft / data-license buckets; missing license = high; platform binary variants grouped into one finding. Production deps by default. | warn–high |
| `maintenance` | Deprecated packages (always, dev included); staleness only for production deps: >3y without release, suppressed when download volume shows a stable, widely-used package; >4y + low volume = possibly abandoned | warn–high |
| `typosquat` | Length-scaled edit distance against popular packages, with download-volume sanity check (established packages are never flagged) | warn |

Registry lookups retry with backoff and cache to `~/.cache/dep-vitals` (24h TTL). Use `--include-dev` to also check devDependencies' licenses/staleness.

Measured baseline & M1 targets: [docs/BASELINE-2026-12-27.md](docs/BASELINE-2026-12-27.md).

Planned (see roadmap): license compatibility matrix, data-driven typosquat top-N, license-from-tarball fallback, install-script & provenance checks, PyPI support.

## Privacy model

- Your `package.json` / lockfile **never leave your machine**.
- The only network calls are public metadata lookups to `registry.npmjs.org` (one per unique package name). `--offline` disables even those.
- No telemetry, no accounts, no API keys.

## Development

```bash
git clone https://github.com/taichou1/dep-vitals
cd dep-vitals
node --test              # zero dev dependencies too
node bin/dep-vitals.js --path test/fixtures --offline   # or point it at any npm project
```

The codebase is plain ESM JavaScript with JSDoc types — deliberately no build step, no transpiler, no dependency tree to audit.

## Funding & AI disclosure

This project is developed in the open as part of a public experiment applying to open-source funding programs (FUTO microgrants; NLnet CodeSupply). In the interest of transparency, matching NLnet's GenAI policy:

- The initial v0.0.1 skeleton was written with AI assistance (human-reviewed and tested).
- Any work funded by NLnet will be developed under their GenAI policy v2.0 (read-only AI use during development; human-written proposals).
- Grant applications and their outcomes are tracked publicly.

## License

MIT — see [LICENSE](LICENSE).