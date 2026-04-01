#!/usr/bin/env node

import * as path from "path";
import { analyze } from "./analyzer";
import { computeScore } from "./scorer";
import { formatText, formatJson } from "./formatter";

// ── Parse args ─────────────────────────────────────────────────────────────

const args = process.argv.slice(2);
let projectDir = process.cwd();
let jsonOutput = false;
let showFixes = false;

for (const arg of args) {
  if (arg === "--json") {
    jsonOutput = true;
  } else if (arg === "--fix") {
    showFixes = true;
  } else if (arg === "--help" || arg === "-h") {
    console.log(`
  tscheck — TypeScript Project Health Checker

  Usage:
    tscheck                   Analyze current directory
    tscheck /path/to/project  Analyze specific project
    tscheck --json            Output as JSON
    tscheck --fix             Show suggested fixes
    tscheck --help            Show this help

  Checks:
    - tsconfig.json exists and is valid
    - Strict mode (strict, noImplicitAny, strictNullChecks)
    - Compile errors (tsc --noEmit)
    - Unused variable detection settings
    - Excessive "any" usage
    - Missing @types packages
    - Source map configuration
    - outDir configuration
    - Target/module settings
    - Incremental builds
`);
    process.exit(0);
  } else if (!arg.startsWith("-")) {
    projectDir = path.resolve(arg);
  }
}

// ── Run ────────────────────────────────────────────────────────────────────

const results = analyze(projectDir);
const score = computeScore(results);

if (jsonOutput) {
  console.log(formatJson(results, score, projectDir));
} else {
  console.log(formatText(results, score, projectDir, showFixes));
}

// Exit code based on grade
if (score.grade === "F") process.exit(2);
if (score.grade === "D") process.exit(1);
process.exit(0);
