/**
 * Health checks. Each check returns findings:
 * { check, severity: "info"|"warn"|"high", package, message }
 * Skeleton scope: license buckets, maintenance staleness, deprecation,
 * naive typosquat heuristic. See docs/ROADMAP.md for what comes next.
 */

const PERMISSIVE = new Set(["MIT", "ISC", "Apache-2.0", "0BSD", "Unlicense", "CC0-1.0", "WTFPL", "BlueOak-1.0.0"]);
const WEAK_COPYLEFT = new Set(["MPL-2.0", "LGPL-2.1-only", "LGPL-2.1-or-later", "LGPL-3.0-only", "LGPL-3.0-or-later", "EPL-1.0", "EPL-2.0", "CDDL-1.0"]);

/**
 * Classify a license string into a risk bucket.
 * @param {string|null} license
 * @returns {{category: "permissive"|"weak-copyleft"|"strong-copyleft"|"unknown", risk: "info"|"warn"|"high"}}
 */
export function classifyLicense(license) {
  if (!license) return { category: "unknown", risk: "high" };
  const s = String(license).trim();
  if (PERMISSIVE.has(s)) return { category: "permissive", risk: "info" };
  if (WEAK_COPYLEFT.has(s)) return { category: "weak-copyleft", risk: "warn" };
  if (/^BSD/i.test(s)) return { category: "permissive", risk: "info" };
  if (/^(A?GPL)/i.test(s)) return { category: "strong-copyleft", risk: "warn" };
  if (/^LGPL/i.test(s)) return { category: "weak-copyleft", risk: "warn" };
  if (/^MPL/i.test(s)) return { category: "weak-copyleft", risk: "warn" };
  // SPDX expressions like "(MIT OR Apache-2.0)": best-effort, flag for review.
  if (/\bOR\b/i.test(s)) return { category: "unknown", risk: "warn" };
  return { category: "unknown", risk: "warn" };
}

/**
 * Maintenance finding from registry metadata.
 * @param {{name:string, lastPublish:string|null, deprecated:string|null, error?:string}} meta
 */
export function maintenanceFinding(meta) {
  if (meta.error) {
    return { check: "maintenance", severity: "warn", package: meta.name, message: `registry lookup failed: ${meta.error}` };
  }
  if (meta.deprecated) {
    return { check: "maintenance", severity: "high", package: meta.name, message: `deprecated: ${meta.deprecated}` };
  }
  if (!meta.lastPublish) return null;
  const years = (Date.now() - new Date(meta.lastPublish).getTime()) / (365.25 * 24 * 3600 * 1000);
  if (years > 2) {
    return { check: "maintenance", severity: "high", package: meta.name, message: `no release for ${years.toFixed(1)} years` };
  }
  if (years > 1) {
    return { check: "maintenance", severity: "warn", package: meta.name, message: `no release for ${years.toFixed(1)} years` };
  }
  return null;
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

// Small seed list of widely-used packages. ROADMAP M1: replace with a
// data-driven top-N list and scope-aware rules.
const POPULAR = [
  "lodash", "express", "react", "react-dom", "axios", "chalk", "commander",
  "debug", "typescript", "webpack", "vite", "eslint", "prettier", "jest",
  "mocha", "uuid", "moment", "dayjs", "dotenv", "ws", "socket.io", "undici",
  "zod", "yargs", "inquirer", "semver", "glob", "minimatch", "mkdirp", "rimraf"
];

/**
 * Naive typosquat heuristic: distance <= 2 from a popular name (and not equal).
 * High false-positive rate by design; severity stays "warn".
 * @param {string[]} names dependency names in the project
 */
export function typosquatFindings(names) {
  const out = [];
  const popularSet = new Set(POPULAR);
  for (const name of names) {
    if (name.startsWith("@") || popularSet.has(name) || name.length < 4) continue;
    for (const pop of POPULAR) {
      if (Math.abs(name.length - pop.length) > 2) continue;
      const d = levenshtein(name, pop);
      if (d > 0 && d <= 2) {
        out.push({
          check: "typosquat", severity: "warn", package: name,
          message: `name is ${d} edit(s) away from popular package "${pop}" — verify it is the intended package`
        });
        break;
      }
    }
  }
  return out;
}

/**
 * Run all checks over deps + registry metadata.
 * @param {{name:string, dev:boolean}[]} deps
 * @param {Map<string, object>} metaByName
 */
export function runChecks(deps, metaByName) {
  const findings = [];
  for (const dep of deps) {
    const meta = metaByName.get(dep.name) || { name: dep.name, error: "no metadata (offline?)" };
    if (!meta.error) {
      const lic = classifyLicense(meta.license);
      if (lic.risk !== "info") {
        findings.push({
          check: "license", severity: lic.risk, package: dep.name,
          message: meta.license ? `${lic.category}: ${meta.license}` : "no license declared in registry metadata"
        });
      }
    }
    const m = maintenanceFinding(meta);
    if (m) findings.push(m);
  }
  findings.push(...typosquatFindings(deps.map((d) => d.name)));
  const order = { high: 0, warn: 1, info: 2 };
  findings.sort((a, b) => order[a.severity] - order[b.severity] || a.package.localeCompare(b.package));
  return findings;
}