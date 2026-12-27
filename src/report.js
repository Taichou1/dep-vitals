/**
 * Report renderers: console (default), json, markdown.
 */
const useColor = !process.env.NO_COLOR && process.stdout.isTTY;
const paint = (code, s) => (useColor ? `\x1b[${code}m${s}\x1b[0m` : s);
const SEV_COLOR = { high: "31", warn: "33", info: "36" };

/**
 * @param {"console"|"json"|"markdown"} format
 * @param {{project:{name:string,version:string}, deps:object[], findings:object[], offline:boolean}} result
 */
export function render(format, result) {
  if (format === "json") return JSON.stringify(result, null, 2);
  if (format === "markdown") return markdown(result);
  return consoleReport(result);
}

function counts(findings) {
  const c = { high: 0, warn: 0, info: 0 };
  for (const f of findings) c[f.severity] = (c[f.severity] || 0) + 1;
  return c;
}

function consoleReport({ project, deps, findings, offline }) {
  const c = counts(findings);
  const lines = [];
  lines.push(paint("1", `dep-vitals 0.0.2-dev — ${project.name}@${project.version}`));
  lines.push(`${deps.length} locked packages${offline ? " (offline: metadata checks skipped)" : ""}`);
  lines.push("");
  if (!findings.length) {
    lines.push(paint("32", "No findings. Note: skeleton checks only — see ROADMAP for coverage."));
  } else {
    for (const f of findings) {
      lines.push(`  ${paint(SEV_COLOR[f.severity] || "0", f.severity.toUpperCase().padEnd(4))}  ${f.package}  [${f.check}] ${f.message}`);
    }
    lines.push("");
    lines.push(`Summary: ${c.high} high, ${c.warn} warn, ${c.info} info`);
  }
  lines.push("");
  lines.push("Local-only: no project data was uploaded. Registry metadata queries only.");
  return lines.join("\n");
}

function markdown({ project, deps, findings }) {
  const c = counts(findings);
  const esc = (s) => String(s).replace(/\|/g, "\\|").replace(/\r?\n/g, " ");
  const lines = [];
  lines.push(`# dep-vitals report — ${project.name}@${project.version}`);
  lines.push("");
  lines.push(`- Locked packages: ${deps.length}`);
  lines.push(`- Findings: ${c.high} high / ${c.warn} warn / ${c.info} info`);
  lines.push(`- Generated: ${new Date().toISOString()}`);
  lines.push("");
  lines.push("| Severity | Package | Check | Message |");
  lines.push("|---|---|---|---|");
  for (const f of findings) {
    lines.push(`| ${f.severity} | ${esc(f.package)} | ${f.check} | ${esc(f.message)} |`);
  }
  return lines.join("\n");
}