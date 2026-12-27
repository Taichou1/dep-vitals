/**
 * Minimal npm registry client with retry + on-disk cache.
 * Only public metadata is requested; no project data ever leaves the machine.
 */
import { readFile, writeFile, mkdir } from "node:fs/promises";
import { join } from "node:path";
import { homedir } from "node:os";

const REGISTRY = "https://registry.npmjs.org";
const DOWNLOADS_API = "https://api.npmjs.org/downloads/point/last-month";
const CACHE_DIR = join(homedir(), ".cache", "dep-vitals");
const CACHE_TTL_MS = 24 * 3600 * 1000;
const mem = new Map();

async function cacheRead(key) {
  try {
    const raw = await readFile(join(CACHE_DIR, key + ".json"), "utf8");
    const entry = JSON.parse(raw);
    if (Date.now() - entry.ts < CACHE_TTL_MS) return entry.data;
  } catch { /* cache miss */ }
  return null;
}

async function cacheWrite(key, data) {
  try {
    await mkdir(CACHE_DIR, { recursive: true });
    await writeFile(join(CACHE_DIR, key + ".json"), JSON.stringify({ ts: Date.now(), data }), "utf8");
  } catch { /* cache is best-effort */ }
}

/** GET JSON with bounded retries and exponential backoff. */
async function fetchJson(url, attempts = 3) {
  let lastErr;
  for (let i = 0; i < attempts; i++) {
    try {
      const res = await fetch(url, {
        signal: AbortSignal.timeout(15000),
        headers: { accept: "application/json" }
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      return await res.json();
    } catch (err) {
      lastErr = err;
      if (i < attempts - 1) await new Promise((r) => setTimeout(r, 400 * 2 ** i));
    }
  }
  throw lastErr;
}

const cacheKey = (prefix, name) => prefix + "-" + encodeURIComponent(name);

/**
 * Fetch and distill public metadata for one package (cached 24h on disk).
 */
export async function fetchMeta(name) {
  const key = cacheKey("meta", name);
  if (mem.has(key)) return mem.get(key);
  const cached = await cacheRead(key);
  if (cached) { mem.set(key, cached); return cached; }
  const doc = await fetchJson(`${REGISTRY}/${name.replace("/", "%2f")}`);
  const latest = doc["dist-tags"] ? doc["dist-tags"].latest || null : null;
  const times = doc.time || {};
  const latestDoc = latest && doc.versions ? doc.versions[latest] || {} : {};
  const meta = {
    name,
    license: normalizeLicense(latestDoc.license ?? doc.license),
    latest,
    lastPublish: times.modified || (latest ? times[latest] : null) || null,
    deprecated: latestDoc.deprecated || null,
    maintainers: Array.isArray(doc.maintainers) ? doc.maintainers.length : 0
  };
  mem.set(key, meta);
  await cacheWrite(key, meta);
  return meta;
}

/**
 * Last-month download count for one package (cached 24h). null on failure.
 */
export async function fetchDownloads(name) {
  const key = cacheKey("dl", name);
  if (mem.has(key)) return mem.get(key);
  const cached = await cacheRead(key);
  if (cached !== null) { mem.set(key, cached); return cached; }
  let downloads = null;
  try {
    const doc = await fetchJson(`${DOWNLOADS_API}/${name.replace("/", "%2f")}`, 2);
    if (typeof doc.downloads === "number") downloads = doc.downloads;
  } catch { /* leave null */ }
  mem.set(key, downloads);
  await cacheWrite(key, downloads);
  return downloads;
}

function normalizeLicense(l) {
  if (!l) return null;
  if (typeof l === "string") return l;
  if (typeof l === "object" && l.type) return String(l.type); // legacy {type,url}
  return null;
}

/**
 * Fetch metadata for many packages with bounded concurrency.
 * Failures are returned as {error} instead of throwing.
 */
export async function fetchMany(names, concurrency = 8) {
  const results = new Map();
  let i = 0;
  async function worker() {
    while (i < names.length) {
      const name = names[i++];
      try {
        results.set(name, await fetchMeta(name));
      } catch (err) {
        results.set(name, { name, error: err.message });
      }
    }
  }
  await Promise.all(Array.from({ length: Math.min(concurrency, names.length) }, worker));
  return results;
}