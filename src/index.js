/**
 * dep-vitals — public API (skeleton).
 * The CLI is the primary interface; these exports allow programmatic use.
 */
export { parseLockfile, readProject } from "./lockfile.js";
export { fetchMeta, fetchDownloads } from "./registry.js";
export { classifyLicense } from "./spdx.js";
export { maintenanceFinding, typosquatFindings, levenshtein, runChecks } from "./checks.js";
export { toCycloneDX } from "./sbom.js";
export { render } from "./report.js";