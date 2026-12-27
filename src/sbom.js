import { Buffer } from "node:buffer";
import { randomUUID } from "node:crypto";

/**
 * Minimal CycloneDX 1.5 SBOM from parsed lockfile entries.
 * ROADMAP M1: add license ids, externalReferences and component scope.
 * @param {{name:string, version:string, integrity:string, dev:boolean}[]} deps
 * @param {{name:string, version:string}} root
 */
export function toCycloneDX(deps, root) {
  return {
    bomFormat: "CycloneDX",
    specVersion: "1.5",
    serialNumber: "urn:uuid:" + randomUUID(),
    version: 1,
    metadata: {
      timestamp: new Date().toISOString(),
      tools: [{ vendor: "dep-vitals", name: "dep-vitals", version: "0.0.2-dev" }],
      component: {
        type: "application",
        name: root.name || "unknown",
        version: root.version || "0.0.0"
      }
    },
    components: deps.map((d) => {
      const c = {
        type: "library",
        "bom-ref": `pkg:npm/${d.name}@${d.version}`,
        name: d.name,
        version: d.version,
        purl: `pkg:npm/${d.name.replace("@", "%40")}@${d.version}`,
        scope: d.dev ? "optional" : "required"
      };
      const hex = integrityToHex(d.integrity);
      if (hex) c.hashes = [{ alg: "SHA-512", content: hex }];
      return c;
    })
  };
}

/** "sha512-<base64>" -> hex string, or null. */
function integrityToHex(integrity) {
  if (!integrity || !integrity.startsWith("sha512-")) return null;
  try {
    return Buffer.from(integrity.slice("sha512-".length), "base64").toString("hex");
  } catch {
    return null;
  }
}