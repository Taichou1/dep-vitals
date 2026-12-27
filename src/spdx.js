/**
 * SPDX license expression parser + risk classification.
 *
 * Rules:
 *   A OR B  -> the least risky branch (user may choose)
 *   A AND B -> the most risky branch (all obligations apply)
 *   A WITH exception -> risk of A
 * Risk order: info < warn < high.
 */

const RISK_ORDER = { info: 0, warn: 1, high: 2 };

// id -> { category, risk }
const DB = {};
function add(ids, category, risk) {
  for (const id of ids.split(" ")) DB[id.toLowerCase()] = { category, risk };
}
add("MIT ISC Apache-2.0 0BSD Unlicense CC0-1.0 WTFPL BlueOak-1.0.0 PSF-2.0 Python-2.0 Zlib Artistic-2.0 BSD-2-Clause BSD-3-Clause BSL-1.0 NCSA PostgreSQL X11 HPND MIT-0", "permissive", "info");
add("MPL-2.0 MPL-1.1", "weak-copyleft", "info"); // file-level copyleft, low risk for most use
add("LGPL-2.1-only LGPL-2.1-or-later LGPL-3.0-only LGPL-3.0-or-later LGPL-2.0-only LGPL-2.0-or-later EPL-1.0 EPL-2.0 CDDL-1.0 CDDL-1.1 MS-PL", "weak-copyleft", "warn");
add("GPL-2.0-only GPL-2.0-or-later GPL-3.0-only GPL-3.0-or-later AGPL-3.0-only AGPL-3.0-or-later EUPL-1.1 EUPL-1.2 SSPL-1.0", "strong-copyleft", "warn");
add("CC-BY-3.0 CC-BY-4.0 CC-BY-SA-3.0 CC-BY-SA-4.0 ODbL-1.0 ODC-By-1.0", "data-license", "warn");

// Common non-SPDX spellings seen in registry metadata.
const ALIASES = {
  "apache 2.0": "Apache-2.0",
  "apache-2": "Apache-2.0",
  "apache license 2.0": "Apache-2.0",
  "apache2": "Apache-2.0",
  "bsd": "BSD-3-Clause",
  "bsd-2-clause": "BSD-2-Clause",
  "bsd-3-clause": "BSD-3-Clause",
  "new bsd": "BSD-3-Clause",
  "simplified bsd": "BSD-2-Clause",
  "gpl-3.0": "GPL-3.0-only",
  "agpl-3.0": "AGPL-3.0-only",
  "lgpl-3.0": "LGPL-3.0-only",
  "lgpl-2.1": "LGPL-2.1-only",
  "mpl-2.0": "MPL-2.0",
  "isc": "ISC",
  "unlicensed": "Unlicense",
  "public domain": "CC0-1.0"
};

function lookup(id) {
  const key = id.trim().toLowerCase();
  if (DB[key]) return DB[key];
  if (ALIASES[key]) return DB[ALIASES[key].toLowerCase()];
  if (/^bsd[- ]?\d?/i.test(key)) return { category: "permissive", risk: "info" };
  if (/^lgpl/i.test(key)) return { category: "weak-copyleft", risk: "warn" };
  if (/^mpl/i.test(key)) return { category: "weak-copyleft", risk: "info" };
  if (/^agpl/i.test(key)) return { category: "strong-copyleft", risk: "warn" };
  if (/^gpl/i.test(key)) return { category: "strong-copyleft", risk: "warn" };
  if (/^cc-by/i.test(key)) return { category: "data-license", risk: "warn" };
  return { category: "unknown", risk: "warn" };
}

/* ---- tokenizer + recursive descent ---- */

function tokenize(s) {
  return s.match(/\(|\)|[^\s()]+/g) || [];
}

function parseExpr(tokens, pos) {
  let [left, p] = parseTerm(tokens, pos);
  while (p < tokens.length && tokens[p].toUpperCase() === "OR") {
    const [right, np] = parseTerm(tokens, p + 1);
    left = RISK_ORDER[right.risk] < RISK_ORDER[left.risk] ? right : left;
    p = np;
  }
  return [left, p];
}

function parseTerm(tokens, pos) {
  let [left, p] = parseFactor(tokens, pos);
  while (p < tokens.length && tokens[p].toUpperCase() === "AND") {
    const [right, np] = parseFactor(tokens, p + 1);
    left = RISK_ORDER[right.risk] > RISK_ORDER[left.risk] ? right : left;
    p = np;
  }
  return [left, p];
}

function parseFactor(tokens, pos) {
  if (pos >= tokens.length) return [{ category: "unknown", risk: "warn" }, pos];
  if (tokens[pos] === "(") {
    const [inner, p] = parseExpr(tokens, pos + 1);
    const after = p < tokens.length && tokens[p] === ")" ? p + 1 : p;
    return [inner, after];
  }
  const id = tokens[pos];
  let p = pos + 1;
  if (p < tokens.length && tokens[p].toUpperCase() === "WITH") p += 2; // skip exception id
  return [lookup(id), p];
}

/**
 * Classify a license string (single id or SPDX expression).
 * @param {string|null} license
 * @returns {{category: string, risk: "info"|"warn"|"high"}}
 */
export function classifyLicense(license) {
  if (!license || !String(license).trim()) return { category: "unknown", risk: "high" };
  let s = String(license).trim();
  // Normalize multi-word legacy spellings before tokenizing.
  s = s
    .replace(/apache\s+(license\s+)?2(\.0)?/gi, "Apache-2.0")
    .replace(/public\s+domain/gi, "CC0-1.0")
    .replace(/new\s+bsd/gi, "BSD-3-Clause")
    .replace(/simplified\s+bsd/gi, "BSD-2-Clause");
  try {
    const [result] = parseExpr(tokenize(s), 0);
    return result;
  } catch {
    return { category: "unknown", risk: "warn" };
  }
}