/**
 * Minimal npm registry client. Only public metadata is requested;
 * no project data ever leaves the machine.
 */
const REGISTRY = "https://registry.npmjs.org";
const cache = new Map();

/**
 * Fetch and distill public metadata for one package.
 * @param {string} name package name (scoped names supported)
 * @returns {Promise<{name:string, license:string|null, latest:string|null, lastPublish:string|null, deprecated:string|null, maintainers:number}>}
 */
export async function fetchMeta(name) {
  if (cache.has(name)) return cache.get(name);
  const url = `${REGISTRY}/${name.replace("/", "%2f")}`;
  const res = await fetch(url, {
    signal: AbortSignal.timeout(10000),
    headers: { accept: "application/json" }
  });
  if (!res.ok) throw new Error(`registry ${res.status} for ${name}`);
  const doc = await res.json();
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
  cache.set(name, meta);
  return meta;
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
 * @param {string[]} names
 * @param {number} [concurrency]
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