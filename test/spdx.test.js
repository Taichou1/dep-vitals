import test from "node:test";
import assert from "node:assert/strict";
import { classifyLicense } from "../src/spdx.js";

test("single ids", () => {
  assert.equal(classifyLicense("MIT").category, "permissive");
  assert.equal(classifyLicense("BSD-3-Clause").category, "permissive");
  assert.equal(classifyLicense("PSF-2.0").risk, "info");
  assert.equal(classifyLicense("Artistic-2.0").risk, "info");
  assert.equal(classifyLicense("Zlib").risk, "info");
  assert.equal(classifyLicense("GPL-3.0-only").category, "strong-copyleft");
  assert.equal(classifyLicense("AGPL-3.0").category, "strong-copyleft");
  assert.equal(classifyLicense("MPL-2.0").risk, "info"); // file-level, low risk
  assert.equal(classifyLicense("LGPL-3.0-only").risk, "warn");
  assert.equal(classifyLicense("CC-BY-4.0").category, "data-license");
  assert.equal(classifyLicense(null).risk, "high");
  assert.equal(classifyLicense("").risk, "high");
});

test("OR takes least risky branch", () => {
  assert.equal(classifyLicense("(MIT OR Apache-2.0)").risk, "info");
  assert.equal(classifyLicense("(MIT OR CC0-1.0)").risk, "info");
  assert.equal(classifyLicense("(Unlicense OR Apache-2.0)").risk, "info");
  assert.equal(classifyLicense("(MPL-2.0 OR Apache-2.0)").risk, "info");
  assert.equal(classifyLicense("(GPL-3.0-only OR MIT)").risk, "info");
});

test("AND takes most risky branch", () => {
  assert.equal(classifyLicense("(MIT AND Zlib)").risk, "info");
  assert.equal(classifyLicense("(MIT AND BSD-3-Clause)").risk, "info");
  assert.equal(classifyLicense("(MIT AND GPL-3.0-only)").category, "strong-copyleft");
});

test("WITH exception keeps base risk; aliases work", () => {
  assert.equal(classifyLicense("GPL-2.0-only WITH Classpath-exception-2.0").category, "strong-copyleft");
  assert.equal(classifyLicense("Apache 2.0").risk, "info");
  assert.equal(classifyLicense("BSD").risk, "info");
});

test("nested expressions", () => {
  assert.equal(classifyLicense("(MIT OR (GPL-3.0-only AND MIT))").risk, "info");
  // inner OR allows choosing ISC, so MIT AND (GPL OR ISC) can be satisfied permissively
  assert.equal(classifyLicense("MIT AND (GPL-3.0-only OR ISC)").risk, "info");
  assert.equal(classifyLicense("(MIT AND GPL-3.0-only) OR ISC").risk, "info");
  assert.equal(classifyLicense("MIT AND (GPL-3.0-only AND ISC)").category, "strong-copyleft");
});