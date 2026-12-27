/**
 * Health checks. Each finding: { check, severity: "info"|"warn"|"high", package, message }
 *
 * M1 design (see docs/BASELINE-2026-12-27.md):
 * - deprecated: always reported (unambiguous signal), dev included
 * - staleness: production deps by default; >3y threshold; high download
 *   volume means "finished/stable", not abandoned
 * - license: SPDX expressions parsed (OR = least risky, AND = most risky);
 *   platform binary variants grouped into one finding
 * - typosquat: length-scaled edit distance + download-volume sanity check
 */
import { classifyLicense } from "./spdx.js";
export { classifyLicense };

const YEARS_MS = 365.25 * 24 * 3600 * 1000;
const STABLE_DOWNLOADS = 100000; // per month: widely used => "finished", not dead
const LOW_DOWNLOADS = 10000;

function yearsSince(iso) {
  return (Date.now() - new Date(iso).getTime()) / YEARS_MS;
}

function fmtDownloads(n) {
  if (n >= 1000000) return (n / 1000000).toFixed(1) + "M";
  if (n >= 1000) return Math.round(n / 1000) + "k";
  return String(n);
}

/**
 * Maintenance finding.
 * @param {{name:string, lastPublish?:string|null, deprecated?:string|null, error?:string}} meta
 * @param {{isDev?:boolean, includeDev?:boolean, downloads?:number|null, offline?:boolean}} [opts]
 */
export function maintenanceFinding(meta, opts = {}) {
  const { isDev = false, includeDev = false, downloads = null, offline = false } = opts;
  if (meta.error) {
    return { check: "maintenance", severity: "warn", package: meta.name, message: `registry lookup failed after retries: ${meta.error}` };
  }
  if (meta.deprecated) {
    return { check: "maintenance", severity: "high", package: meta.name, message: `deprecated: ${meta.deprecated}` };
  }
  if (isDev && !includeDev) return null; // staleness of dev deps is noise by default
  if (!meta.lastPublish) return null;
  const years = yearsSince(meta.lastPublish);
  if (years <= 3) return null;
  if (!offline && downloads !== null && downloads >= STABLE_DOWNLOADS) return null; // stable & widely used
  const dlNote = downloads !== null ? `; ${fmtDownloads(downloads)} downloads/month` : "";
  if (!offline && downloads !== null && downloads < LOW_DOWNLOADS && years > 4) {
    return { check: "maintenance", severity: "high", package: meta.name, message: `possibly abandoned: no release for ${years.toFixed(1)} years${dlNote}` };
  }
  return { check: "maintenance", severity: "warn", package: meta.name, message: `no release for ${years.toFixed(1)} years${dlNote}${offline ? " (offline: popularity unverified)" : ""}` };
}

/** Classic Levenshtein distance (iterative, O(n*m)). */
export function levenshtein(a, b) {
  if (a === b) return 0;
  const m = a.length, n = b.length;
  if (!m) return n;
  if (!n) return m;
  let prev = Array.from({ length: n + 1 }, (_, j) => j);
  for (let i = 1; i <= m; i++) {
    const cur = [i];
    for (let j = 1; j <= n; j++) {
      cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    }
    prev = cur;
  }
  return prev[n];
}

// Seed list of widely-used packages. ROADMAP: replace with data-driven top-N.
const POPULAR = [
  "lodash", "express", "react", "react-dom", "axios", "chalk", "commander",
  "debug", "typescript", "webpack", "vite", "eslint", "prettier", "jest",
  "mocha", "uuid", "moment", "dayjs", "dotenv", "ws", "socket.io", "undici",
  "zod", "yargs", "inquirer", "semver", "glob", "minimatch", "mkdirp", "rimraf"
];
const POPULAR_SET = new Set(POPULAR);
const ESTABLISHED_DOWNLOADS = 50000; // per month: package is itself established

/**
 * Typosquat heuristic v2:
 * - names shorter than 5 chars are skipped (too many legitimate collisions)
 * - allowed edit distance: 1 for short names, 2 for names >= 8 chars
 * - online: skip candidates with >= 50k downloads/month, or >= 10% of the
 *   matched popular package's volume (it is established in its own right)
 * @param {string[]} names
 * @param {{getDownloads?: (name:string)=>Promise<number|null>, offline?:boolean}} [opts]
 */
export async function typosquatFindings(names, opts = {}) {
  const { getDownloads = null, offline = false } = opts;
  const out = [];
  for (const name of names) {
    if (name.startsWith("@") || POPULAR_SET.has(name) || name.length < 5) continue;
    const maxDist = name.length >= 8 ? 2 : 1;
    let best = null;
    for (const pop of POPULAR) {
      if (Math.abs(name.length - pop.length) > maxDist) continue;
      const d = levenshtein(name, pop);
      if (d > 0 && d <= maxDist && (!best || d < best.d)) best = { pop, d };
    }
    if (!best) continue;
    if (!offline && getDownloads) {
      const dl = await getDownloads(name);
      if (dl !== null && dl >= ESTABLISHED_DOWNLOADS) continue;
      const popDl = await getDownloads(best.pop);
      if (dl !== null && popDl !== null && popDl > 0 && dl >= popDl * 0.1) continue;
    }
    out.push({
      check: "typosquat", severity: "warn", package: name,
      message: `name is ${best.d} edit(s) from popular "${best.pop}"${offline ? " (offline: popularity unverified)" : " and low download volume"} — verify it is the intended package`
    });
  }
  return out;
}

// e.g. lightningcss-linux-x64-gnu, @swc/core-darwin-arm64
const PLATFORM_RE = /-(darwin|linux|win32|android|freebsd|netbsd|openbsd|sunos|aix)-(arm64|x64|arm|ia32|ppc64|s390x|riscv64|loong64|mips64el)(-(gnu|musl|msvc))?$/;

/** Group license findings for platform binary variants into one per base package. */
function groupPlatformVariants(findings) {
  const bases = new Set();
  for (const f of findings) {
    if (f.check === "license" && PLATFORM_RE.test(f.package)) bases.add(f.package.replace(PLATFORM_RE, ""));
  }
  const groups = new Map();
  const out = [];
  for (const f of findings) {
    const isVariant = f.check === "license" && PLATFORM_RE.test(f.package);
    const isBase = f.check === "license" && bases.has(f.package);
    if (isVariant || isBase) {
      const base = isVariant ? f.package.replace(PLATFORM_RE, "") : f.package;
      if (!groups.has(base)) groups.set(base, []);
      groups.get(base).push(f);
    } else {
      out.push(f);
    }
  }
  for (const [base, list] of groups) {
    const first = list[0];
    out.push(list.length > 1
      ? { ...first, package: base, message: `${first.message} (${list.length} platform variants)` }
      : first);
  }
  return out;
}

/**
 * Run all checks over deps + registry metadata.
 * @param {{name:string, dev:boolean}[]} deps
 * @param {Map<string, object>} metaByName
 * @param {{includeDev?:boolean, offline?:boolean, getDownloads?: (name:string)=>Promise<number|null>}} [opts]
 */
export async function runChecks(deps, metaByName, opts = {}) {
  const { includeDev = false, offline = false, getDownloads = null } = opts;
  const findings = [];
  for (const dep of deps) {
    const meta = metaByName.get(dep.name) || { name: dep.name, error: "no metadata (offline?)" };
    if (!meta.error && (!dep.dev || includeDev)) {
      const lic = classifyLicense(meta.license);
      if (lic.risk !== "info") {
        findings.push({
          check: "license", severity: lic.risk, package: dep.name,
          message: meta.license ? `${lic.category}: ${meta.license}` : "no license declared in registry metadata"
        });
      }
    }
    let downloads = null;
    if (!meta.error && !meta.deprecated && meta.lastPublish && (!dep.dev || includeDev) && !offline && getDownloads) {
      if (yearsSince(meta.lastPublish) > 3) downloads = await getDownloads(dep.name);
    }
    const m = maintenanceFinding(meta, { isDev: dep.dev, includeDev, downloads, offline });
    if (m) findings.push(m);
  }
  findings.push(...await typosquatFindings(deps.map((d) => d.name), { getDownloads, offline }));
  const grouped = groupPlatformVariants(findings);
  const order = { high: 0, warn: 1, info: 2 };
  grouped.sort((a, b) => order[a.severity] - order[b.severity] || a.package.localeCompare(b.package));
  return grouped;
}