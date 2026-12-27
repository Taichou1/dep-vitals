import { parseArgs } from "node:util";
import { writeFile } from "node:fs/promises";
import { readProject } from "./lockfile.js";
import { fetchMany, fetchDownloads } from "./registry.js";
import { runChecks, typosquatFindings } from "./checks.js";
import { toCycloneDX } from "./sbom.js";
import { render } from "./report.js";

const HELP = `dep-vitals — supply-chain health check for npm projects (skeleton)

Usage:
  dep-vitals [options]

Options:
  --path <dir>        Project directory (default: current directory)
  --format <fmt>      console | json | markdown (default: console)
  --sbom <file>       Also write a CycloneDX 1.5 SBOM JSON to <file>
  --offline           Skip registry lookups (typosquat heuristic still runs)
  --include-dev       Also run license/staleness checks on devDependencies
                      (default: production only; deprecation always checked)
  --fail-on <level>   Exit 1 if findings at this level or worse: high | warn | never
                      (default: high)
  --help, --version

Privacy: runs locally; only public registry metadata is fetched. No telemetry.
`;

export async function run(argv) {
  const { values } = parseArgs({
    args: argv,
    options: {
      path: { type: "string", default: "." },
      format: { type: "string", default: "console" },
      sbom: { type: "string" },
      offline: { type: "boolean", default: false },
      "include-dev": { type: "boolean", default: false },
      "fail-on": { type: "string", default: "high" },
      help: { type: "boolean", default: false },
      version: { type: "boolean", default: false }
    }
  });

  if (values.help) { console.log(HELP); return; }
  if (values.version) { console.log("0.0.2-dev"); return; }
  if (!["console", "json", "markdown"].includes(values.format)) {
    throw new Error(`unknown format "${values.format}"`);
  }

  const { pkg, deps } = await readProject(values.path);

  let findings;
  if (values.offline) {
    findings = await typosquatFindings(deps.map((d) => d.name), { offline: true });
  } else {
    const uniqueNames = [...new Set(deps.map((d) => d.name))];
    const meta = await fetchMany(uniqueNames);
    findings = await runChecks(deps, meta, {
      includeDev: values["include-dev"],
      offline: false,
      getDownloads: fetchDownloads
    });
  }

  const result = {
    project: { name: pkg.name || "unknown", version: pkg.version || "0.0.0" },
    deps,
    findings,
    offline: values.offline
  };

  console.log(render(values.format, result));

  if (values.sbom) {
    const sbom = toCycloneDX(deps, result.project);
    await writeFile(values.sbom, JSON.stringify(sbom, null, 2), "utf8");
    console.error(`SBOM written to ${values.sbom} (${deps.length} components)`);
  }

  const failOn = values["fail-on"];
  const bad = findings.some((f) =>
    failOn === "never" ? false : failOn === "warn" ? f.severity !== "info" : f.severity === "high"
  );
  if (bad) process.exitCode = 1;
}