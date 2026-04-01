import { execSync } from "child_process";
import * as fs from "fs";
import * as path from "path";

// ── Types ──────────────────────────────────────────────────────────────────

export type Severity = "critical" | "warning" | "info" | "pass";

export interface CheckResult {
  name: string;
  severity: Severity;
  message: string;
  fix?: string;
}

// ── Helpers ────────────────────────────────────────────────────────────────

function readTsConfig(projectDir: string): any | null {
  const configPath = path.join(projectDir, "tsconfig.json");
  if (!fs.existsSync(configPath)) return null;
  try {
    const raw = fs.readFileSync(configPath, "utf-8");
    // Strip comments (single-line // and multi-line /* */) for JSON.parse
    const stripped = raw
      .replace(/\/\/.*$/gm, "")
      .replace(/\/\*[\s\S]*?\*\//g, "")
      .replace(/,\s*([\]}])/g, "$1"); // trailing commas
    return JSON.parse(stripped);
  } catch {
    return undefined; // exists but invalid
  }
}

function findTsFiles(dir: string): string[] {
  const results: string[] = [];
  const ignore = new Set(["node_modules", "dist", "build", ".next", ".nuxt", "coverage", ".git"]);

  function walk(d: string): void {
    let entries: fs.Dirent[];
    try {
      entries = fs.readdirSync(d, { withFileTypes: true });
    } catch {
      return;
    }
    for (const entry of entries) {
      if (ignore.has(entry.name)) continue;
      const full = path.join(d, entry.name);
      if (entry.isDirectory()) {
        walk(full);
      } else if (/\.(ts|tsx)$/.test(entry.name) && !entry.name.endsWith(".d.ts")) {
        results.push(full);
      }
    }
  }

  walk(dir);
  return results;
}

// ── Checks ─────────────────────────────────────────────────────────────────

export function checkTsConfigExists(projectDir: string): CheckResult {
  const configPath = path.join(projectDir, "tsconfig.json");
  if (!fs.existsSync(configPath)) {
    return {
      name: "tsconfig.json exists",
      severity: "critical",
      message: "No tsconfig.json found in the project root.",
      fix: 'Run "npx tsc --init" to generate a tsconfig.json.',
    };
  }
  const config = readTsConfig(projectDir);
  if (config === undefined) {
    return {
      name: "tsconfig.json valid",
      severity: "critical",
      message: "tsconfig.json exists but contains invalid JSON.",
      fix: "Fix the JSON syntax errors in tsconfig.json.",
    };
  }
  return {
    name: "tsconfig.json exists",
    severity: "pass",
    message: "tsconfig.json found and valid.",
  };
}

export function checkStrictMode(projectDir: string): CheckResult[] {
  const config = readTsConfig(projectDir);
  if (!config) return [];

  const co = config.compilerOptions || {};
  const results: CheckResult[] = [];

  if (co.strict === true) {
    results.push({
      name: "Strict mode",
      severity: "pass",
      message: '"strict": true is enabled.',
    });
  } else {
    results.push({
      name: "Strict mode",
      severity: "critical",
      message: '"strict" is not enabled — many type safety checks are off.',
      fix: 'Add "strict": true to compilerOptions in tsconfig.json.',
    });
  }

  if (!co.strict) {
    if (!co.noImplicitAny) {
      results.push({
        name: "noImplicitAny",
        severity: "warning",
        message: '"noImplicitAny" is not enabled.',
        fix: 'Add "noImplicitAny": true to compilerOptions.',
      });
    }
    if (!co.strictNullChecks) {
      results.push({
        name: "strictNullChecks",
        severity: "warning",
        message: '"strictNullChecks" is not enabled.',
        fix: 'Add "strictNullChecks": true to compilerOptions.',
      });
    }
  }

  return results;
}

export function checkCompileErrors(projectDir: string): CheckResult {
  try {
    // Try project-local tsc first, then global npx
    let tscCmd = "npx tsc";
    const localTsc = path.join(projectDir, "node_modules", ".bin", "tsc");
    if (fs.existsSync(localTsc)) {
      tscCmd = localTsc;
    }

    execSync(`${tscCmd} --noEmit --pretty false 2>&1`, {
      cwd: projectDir,
      encoding: "utf-8",
      timeout: 60000,
    });

    return {
      name: "Compile errors",
      severity: "pass",
      message: "No compile errors found.",
    };
  } catch (err: any) {
    const output: string = err.stdout || err.stderr || "";
    const errorLines = output.split("\n").filter((l: string) => /error TS\d+/.test(l));
    const count = errorLines.length;

    if (count === 0) {
      return {
        name: "Compile errors",
        severity: "pass",
        message: "No compile errors found.",
      };
    }

    const severity: Severity = count > 10 ? "critical" : count > 0 ? "warning" : "pass";
    const top5 = errorLines.slice(0, 5).map((l: string) => "  " + l.trim()).join("\n");

    return {
      name: "Compile errors",
      severity,
      message: `${count} compile error(s) found.\n${top5}${count > 5 ? "\n  ..." : ""}`,
      fix: "Run `npx tsc --noEmit` and fix the reported errors.",
    };
  }
}

export function checkUnusedVariables(projectDir: string): CheckResult {
  const config = readTsConfig(projectDir);
  const co = config?.compilerOptions || {};

  const issues: string[] = [];
  if (!co.noUnusedLocals) issues.push("noUnusedLocals");
  if (!co.noUnusedParameters) issues.push("noUnusedParameters");

  if (issues.length === 0) {
    return {
      name: "Unused variable detection",
      severity: "pass",
      message: "noUnusedLocals and noUnusedParameters are enabled.",
    };
  }

  return {
    name: "Unused variable detection",
    severity: "warning",
    message: `${issues.join(" and ")} not enabled — unused code won't be flagged.`,
    fix: `Add ${issues.map((i) => `"${i}": true`).join(" and ")} to compilerOptions.`,
  };
}

export function checkAnyUsage(projectDir: string): CheckResult {
  const files = findTsFiles(projectDir);
  let totalAny = 0;
  const fileHits: { file: string; count: number }[] = [];

  for (const file of files) {
    let content: string;
    try {
      content = fs.readFileSync(file, "utf-8");
    } catch {
      continue;
    }
    // Match `: any`, `as any`, `<any>`, but skip comments
    const lines = content.split("\n");
    let count = 0;
    for (const line of lines) {
      const trimmed = line.trim();
      if (trimmed.startsWith("//") || trimmed.startsWith("*")) continue;
      const matches = trimmed.match(/:\s*any\b|as\s+any\b|<any>/g);
      if (matches) count += matches.length;
    }
    if (count > 0) {
      totalAny += count;
      fileHits.push({ file: path.relative(projectDir, file), count });
    }
  }

  if (totalAny === 0) {
    return {
      name: "Any type usage",
      severity: "pass",
      message: 'No excessive "any" usage detected.',
    };
  }

  fileHits.sort((a, b) => b.count - a.count);
  const top = fileHits.slice(0, 5);
  const detail = top.map((f) => `  ${f.file} (${f.count})`).join("\n");
  const severity: Severity = totalAny > 20 ? "critical" : totalAny > 5 ? "warning" : "info";

  return {
    name: "Any type usage",
    severity,
    message: `${totalAny} "any" usage(s) across ${fileHits.length} file(s).\n${detail}${fileHits.length > 5 ? "\n  ..." : ""}`,
    fix: "Replace 'any' with proper types. Use 'unknown' when the type is truly unknown.",
  };
}

export function checkMissingTypes(projectDir: string): CheckResult {
  const pkgPath = path.join(projectDir, "package.json");
  if (!fs.existsSync(pkgPath)) {
    return {
      name: "Missing @types packages",
      severity: "info",
      message: "No package.json found — cannot check for missing @types.",
    };
  }

  let pkg: any;
  try {
    pkg = JSON.parse(fs.readFileSync(pkgPath, "utf-8"));
  } catch {
    return {
      name: "Missing @types packages",
      severity: "info",
      message: "Could not parse package.json.",
    };
  }

  const allDeps = {
    ...pkg.dependencies,
    ...pkg.devDependencies,
  };

  const depNames = Object.keys(allDeps);
  const hasTypes = new Set(
    depNames.filter((d) => d.startsWith("@types/")).map((d) => d.replace("@types/", ""))
  );

  // Packages that typically need @types (not exhaustive, common ones)
  const commonNeedTypes = [
    "express",
    "lodash",
    "node",
    "jest",
    "mocha",
    "chai",
    "cors",
    "helmet",
    "morgan",
    "compression",
    "cookie-parser",
    "supertest",
    "pg",
    "redis",
    "uuid",
    "jsonwebtoken",
    "bcrypt",
    "multer",
    "nodemailer",
    "ws",
    "cheerio",
    "d3",
    "jquery",
    "react",
    "react-dom",
    "styled-components",
  ];

  const missing: string[] = [];
  for (const dep of depNames) {
    if (dep.startsWith("@types/")) continue;
    const simpleName = dep.startsWith("@") ? dep.replace("/", "__") : dep;
    if (commonNeedTypes.includes(dep) && !hasTypes.has(simpleName) && !hasTypes.has(dep)) {
      missing.push(dep);
    }
  }

  if (missing.length === 0) {
    return {
      name: "Missing @types packages",
      severity: "pass",
      message: "No obviously missing @types packages detected.",
    };
  }

  return {
    name: "Missing @types packages",
    severity: "warning",
    message: `Potentially missing type definitions for: ${missing.join(", ")}`,
    fix: `Run: npm i -D ${missing.map((m) => `@types/${m}`).join(" ")}`,
  };
}

export function checkSourceMaps(projectDir: string): CheckResult {
  const config = readTsConfig(projectDir);
  const co = config?.compilerOptions || {};

  if (co.sourceMap || co.inlineSourceMap) {
    return {
      name: "Source maps",
      severity: "pass",
      message: "Source map generation is configured.",
    };
  }

  return {
    name: "Source maps",
    severity: "info",
    message: "Source map generation is not configured.",
    fix: 'Add "sourceMap": true to compilerOptions for easier debugging.',
  };
}

export function checkOutDir(projectDir: string): CheckResult {
  const config = readTsConfig(projectDir);
  const co = config?.compilerOptions || {};

  if (co.outDir) {
    return {
      name: "outDir configured",
      severity: "pass",
      message: `outDir is set to "${co.outDir}".`,
    };
  }

  return {
    name: "outDir configured",
    severity: "warning",
    message: "No outDir configured — compiled JS files will mix with source TS files.",
    fix: 'Add "outDir": "./dist" to compilerOptions.',
  };
}

export function checkTargetModule(projectDir: string): CheckResult[] {
  const config = readTsConfig(projectDir);
  const co = config?.compilerOptions || {};
  const results: CheckResult[] = [];

  const target = (co.target || "").toLowerCase();
  const oldTargets = ["es3", "es5", "es6", "es2015", "es2016"];
  if (target && oldTargets.includes(target)) {
    results.push({
      name: "Target version",
      severity: "info",
      message: `Target is "${co.target}" — consider upgrading to ES2020+ for modern features.`,
      fix: 'Set "target": "ES2020" or higher in compilerOptions.',
    });
  } else if (target) {
    results.push({
      name: "Target version",
      severity: "pass",
      message: `Target is "${co.target}".`,
    });
  } else {
    results.push({
      name: "Target version",
      severity: "info",
      message: "No target specified — TypeScript defaults to ES3.",
      fix: 'Add "target": "ES2020" to compilerOptions.',
    });
  }

  if (!co.module) {
    results.push({
      name: "Module system",
      severity: "info",
      message: "No module system specified.",
      fix: 'Add "module": "commonjs" (Node) or "ESNext" (bundler) to compilerOptions.',
    });
  } else {
    results.push({
      name: "Module system",
      severity: "pass",
      message: `Module system is "${co.module}".`,
    });
  }

  return results;
}

export function checkIncremental(projectDir: string): CheckResult {
  const config = readTsConfig(projectDir);
  const co = config?.compilerOptions || {};

  if (co.incremental || co.composite) {
    return {
      name: "Incremental builds",
      severity: "pass",
      message: "Incremental/composite builds enabled — faster recompilation.",
    };
  }

  return {
    name: "Incremental builds",
    severity: "info",
    message: "Incremental builds not enabled.",
    fix: 'Add "incremental": true to compilerOptions for faster rebuilds.',
  };
}
