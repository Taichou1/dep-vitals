import test from "node:test";
import assert from "node:assert/strict";
import { maintenanceFinding, typosquatFindings, levenshtein, runChecks } from "../src/checks.js";
import { toCycloneDX } from "../src/sbom.js";

const yearsAgo = (n) => new Date(Date.now() - n * 365.25 * 24 * 3600 * 1000).toISOString();

test("maintenance: deprecated always reported, dev included", () => {
  const f = maintenanceFinding({ name: "x", deprecated: "use y" }, { isDev: true });
  assert.equal(f.severity, "high");
});

test("maintenance: dev staleness skipped by default, included with flag", () => {
  const meta = { name: "x", lastPublish: yearsAgo(5) };
  assert.equal(maintenanceFinding(meta, { isDev: true }), null);
  assert.equal(maintenanceFinding(meta, { isDev: true, includeDev: true }).severity, "warn");
});

test("maintenance: 3-year threshold and stable-package suppression", () => {
  assert.equal(maintenanceFinding({ name: "x", lastPublish: yearsAgo(2.5) }), null);
  // old but widely used => finished/stable, not abandoned
  assert.equal(maintenanceFinding({ name: "x", lastPublish: yearsAgo(4) }, { downloads: 5000000 }), null);
  // old and low volume => possibly abandoned
  assert.equal(maintenanceFinding({ name: "x", lastPublish: yearsAgo(4.5) }, { downloads: 500 }).severity, "high");
  // old, unknown volume => warn only
  assert.equal(maintenanceFinding({ name: "x", lastPublish: yearsAgo(4.5) }, { downloads: null }).severity, "warn");
  // fresh => nothing
  assert.equal(maintenanceFinding({ name: "x", lastPublish: new Date().toISOString() }), null);
});

test("levenshtein basics", () => {
  assert.equal(levenshtein("express", "express"), 0);
  assert.equal(levenshtein("expres", "express"), 1);
  assert.equal(levenshtein("", "abc"), 3);
});

test("typosquat v2: short names skipped, distance scaled, established packages skipped", async () => {
  // chai/mime/util/walk are 4 chars -> skipped; vitest dist 2 but len 6 -> max 1 -> skipped
  const findings = await typosquatFindings(["chai", "mime", "util", "walk", "vitest", "express", "lodash"], { offline: true });
  assert.equal(findings.length, 0);
  // long near-miss still flagged offline
  const offline = await typosquatFindings(["commanderr"], { offline: true });
  assert.equal(offline.length, 1);
  // online: established candidate (>=50k/month) skipped
  const dl = async (n) => (n === "commondir" ? 2000000 : 10000000);
  assert.equal((await typosquatFindings(["commondir"], { getDownloads: dl })).length, 0);
  // online: obscure near-miss flagged (candidate 100/month vs popular 10M/month)
  const dl2 = async (n) => (n === "commanderr" ? 100 : 10000000);
  const flagged = await typosquatFindings(["commanderr"], { getDownloads: dl2 });
  assert.equal(flagged.length, 1);
  assert.equal(flagged[0].severity, "warn");
});

test("runChecks: platform variants grouped into one finding", async () => {
  const deps = [
    { name: "lightningcss", dev: false },
    { name: "lightningcss-linux-x64-gnu", dev: false },
    { name: "lightningcss-darwin-arm64", dev: false },
    { name: "lightningcss-win32-x64-msvc", dev: false }
  ];
  const meta = new Map(deps.map((d) => [d.name, { name: d.name, license: "MPL-2.0", lastPublish: new Date().toISOString() }]));
  // MPL is info now; force a warn license to exercise grouping
  for (const m of meta.values()) m.license = "LGPL-3.0-only";
  const findings = await runChecks(deps, meta, { offline: true });
  const lic = findings.filter((f) => f.check === "license");
  assert.equal(lic.length, 1);
  assert.equal(lic[0].package, "lightningcss");
  assert.match(lic[0].message, /4 platform variants/);
});

test("runChecks: dev license skipped by default, deprecated kept", async () => {
  const deps = [
    { name: "devtool", dev: true },
    { name: "prodlib", dev: false }
  ];
  const meta = new Map([
    ["devtool", { name: "devtool", license: "GPL-3.0-only", lastPublish: new Date().toISOString(), deprecated: "old" }],
    ["prodlib", { name: "prodlib", license: "MIT", lastPublish: new Date().toISOString() }]
  ]);
  const findings = await runChecks(deps, meta, { offline: true });
  assert.equal(findings.filter((f) => f.check === "license").length, 0); // dev GPL skipped
  assert.equal(findings.filter((f) => f.check === "maintenance" && f.severity === "high").length, 1); // deprecated kept
});

test("toCycloneDX: purl, hashes, dev scope", () => {
  const deps = [
    { name: "lodash", version: "4.17.21", dev: false, integrity: "sha512-v2kDEe57lecTulaDIuNTPy3Ry4gLGJ6Z1O3vE1krgXZNrsQ+LFTGHVxVjcXPs17LhbZVGedAJv8XZ1tvj5FvSg==" },
    { name: "@scope/pkg", version: "1.0.0", dev: true, integrity: "" }
  ];
  const sbom = toCycloneDX(deps, { name: "app", version: "1.0.0" });
  assert.equal(sbom.bomFormat, "CycloneDX");
  assert.equal(sbom.specVersion, "1.5");
  assert.equal(sbom.components.length, 2);
  assert.equal(sbom.components[0].purl, "pkg:npm/lodash@4.17.21");
  assert.equal(sbom.components[0].hashes[0].alg, "SHA-512");
  assert.equal(sbom.components[0].hashes[0].content.length, 128);
  assert.equal(sbom.components[1].purl, "pkg:npm/%40scope/pkg@1.0.0");
  assert.equal(sbom.components[1].scope, "optional");
  assert.ok(sbom.serialNumber.startsWith("urn:uuid:"));
});