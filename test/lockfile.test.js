import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { parseLockfile } from "../src/lockfile.js";

const fixture = JSON.parse(
  await readFile(fileURLToPath(new URL("./fixtures/package-lock.json", import.meta.url)), "utf8")
);

test("parseLockfile: extracts packages, skips root, flags dev", () => {
  const deps = parseLockfile(fixture);
  assert.equal(deps.length, 3);
  const names = deps.map((d) => d.name);
  assert.deepEqual(names, ["chalk", "expres", "lodash"]); // sorted
  const expres = deps.find((d) => d.name === "expres");
  assert.equal(expres.dev, true);
  const lodash = deps.find((d) => d.name === "lodash");
  assert.equal(lodash.dev, false);
  assert.equal(lodash.version, "4.17.21");
  assert.ok(lodash.integrity.startsWith("sha512-"));
});

test("parseLockfile: rejects unsupported versions", () => {
  assert.throws(() => parseLockfile({ lockfileVersion: 1 }), /unsupported lockfileVersion/);
  assert.throws(() => parseLockfile(null), /invalid lockfile/);
});