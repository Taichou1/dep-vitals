import { readFile } from "node:fs/promises";
import { join } from "node:path";

/**
 * Parse an npm package-lock.json (lockfileVersion 2 or 3) into a flat list.
 * @param {object} lock parsed JSON of package-lock.json
 * @returns {{name: string, version: string, resolved: string, integrity: string, dev: boolean, path: string}[]}
 */
export function parseLockfile(lock) {
  if (!lock || typeof lock !== "object") throw new Error("invalid lockfile: not an object");
  const v = lock.lockfileVersion;
  if (v !== 2 && v !== 3) {
    throw new Error(`unsupported lockfileVersion ${v}; run "npm install" with npm >= 7 to regenerate`);
  }
  const packages = lock.packages || {};
  const out = [];
  for (const [path, info] of Object.entries(packages)) {
    if (path === "") continue; // root project
    if (!path.startsWith("node_modules/")) continue;
    const name = info.name || path.slice(path.lastIndexOf("node_modules/") + "node_modules/".length);
    out.push({
      name,
      version: info.version || "0.0.0",
      resolved: info.resolved || "",
      integrity: info.integrity || "",
      dev: Boolean(info.dev),
      path
    });
  }
  out.sort((a, b) => a.name.localeCompare(b.name) || a.version.localeCompare(b.version));
  return out;
}

/**
 * Read package.json and package-lock.json from a project directory.
 * @param {string} dir project root
 */
export async function readProject(dir) {
  const pkgRaw = await readFile(join(dir, "package.json"), "utf8").catch(() => {
    throw new Error(`no package.json found in ${dir}`);
  });
  const pkg = JSON.parse(pkgRaw);
  const lockRaw = await readFile(join(dir, "package-lock.json"), "utf8").catch(() => {
    throw new Error(`no package-lock.json found in ${dir}; run "npm install --package-lock-only" first`);
  });
  const lock = JSON.parse(lockRaw);
  return { pkg, lock, deps: parseLockfile(lock) };
}