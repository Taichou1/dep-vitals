#!/usr/bin/env node
import { run } from "../src/cli.js";

run(process.argv.slice(2)).catch((err) => {
  console.error("dep-vitals: " + (err && err.message ? err.message : err));
  process.exit(2);
});