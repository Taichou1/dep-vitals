import test from "node:test";
import assert from "node:assert/strict";
import { classifyLicense, maintenanceFinding, typosquatFindings, levenshtein } from "../src/checks.js";
import { toCycloneDX } from "../src/sbom.js";

test("classifyLicense buckets", () => {
  assert.equal(classifyLicense("MIT").category, "permissive");
  assert.equal(classifyLicense("BSD-3-Clause").category, "permissive");
  assert.equal(classifyLicense("GPL-3.0-only").category, "strong-copyleft");
  assert.equal(classifyLicense("AGPL-3.0").category, "strong-copyleft");
  assert.equal(classifyLicense("MPL-2.0").category, "weak-copyleft");
  assert.equal(classifyLicense(null).risk, "high");
  assert.equal(classifyLicense("(MIT OR Apache-2.0)").risk, "warn");
});

test("maintenanceFinding: deprecated and stale", () => {
  assert.equal(maintenanceFinding({ name: "x", deprecated: "use y" }).severity, "high");
  const old = new Date(Date.now() - 3 * 365.25 * 24 * 3600 * 1000).toISOString();
  assert.equal(maintenanceFinding({ name: "x", lastPublish: old }).severity, "high");
  const fresh = new Date().toISOString();
  assert.equal(maintenanceFinding({ name: "x", lastPublish: fresh }), null);
});

test("levenshtein basics", () => {
  assert.equal(levenshtein("express", "express"), 0);
  assert.equal(levenshtein("expres", "express"), 1);
  assert.equal(levenshtein("", "abc"), 3);
});

test("typosquat: flags near-miss of popular name, skips exact popular", () => {
  const findings = typosquatFindings(["expres", "express", "lodash"]);
  assert.equal(findings.length, 1);
  assert.equal(findings[0].package, "expres");
  assert.equal(findings[0].severity, "warn");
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
  assert.equal(sbom.components[0].hashes[0].content.length, 128); // 64 bytes hex
  assert.equal(sbom.components[1].purl, "pkg:npm/%40scope/pkg@1.0.0");
  assert.equal(sbom.components[1].scope, "optional");
  assert.ok(sbom.serialNumber.startsWith("urn:uuid:"));
});