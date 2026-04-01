import { CheckResult, Severity } from "./checks";
import { Score } from "./scorer";

// ── ANSI Colors ────────────────────────────────────────────────────────────

const c = {
  reset: "\x1b[0m",
  bold: "\x1b[1m",
  dim: "\x1b[2m",
  red: "\x1b[31m",
  green: "\x1b[32m",
  yellow: "\x1b[33m",
  blue: "\x1b[34m",
  cyan: "\x1b[36m",
  white: "\x1b[37m",
  bgRed: "\x1b[41m",
  bgGreen: "\x1b[42m",
  bgYellow: "\x1b[43m",
  bgBlue: "\x1b[44m",
};

const SEVERITY_STYLE: Record<Severity, { icon: string; color: string; label: string }> = {
  critical: { icon: "✗", color: c.red, label: "CRITICAL" },
  warning: { icon: "!", color: c.yellow, label: "WARNING" },
  info: { icon: "i", color: c.blue, label: "INFO" },
  pass: { icon: "✓", color: c.green, label: "PASS" },
};

function gradeColor(grade: string): string {
  if (grade === "A") return c.green;
  if (grade === "B") return c.green;
  if (grade === "C") return c.yellow;
  if (grade === "D") return c.yellow;
  return c.red;
}

// ── Text output ────────────────────────────────────────────────────────────

export function formatText(
  results: CheckResult[],
  score: Score,
  projectDir: string,
  showFixes: boolean
): string {
  const lines: string[] = [];

  lines.push("");
  lines.push(`${c.bold}${c.cyan}  tscheck${c.reset}  TypeScript Health Report`);
  lines.push(`${c.dim}  ${projectDir}${c.reset}`);
  lines.push("");

  // Score bar
  const gc = gradeColor(score.grade);
  lines.push(
    `  ${c.bold}Score: ${gc}${score.total}/100${c.reset}  ${c.bold}Grade: ${gc}${score.grade}${c.reset}`
  );
  lines.push(
    `  ${c.green}${score.breakdown.pass} pass${c.reset}  ${c.red}${score.breakdown.critical} critical${c.reset}  ${c.yellow}${score.breakdown.warning} warning${c.reset}  ${c.blue}${score.breakdown.info} info${c.reset}`
  );
  lines.push("");

  // Group by severity
  const order: Severity[] = ["critical", "warning", "info", "pass"];
  for (const sev of order) {
    const items = results.filter((r) => r.severity === sev);
    if (items.length === 0) continue;

    const style = SEVERITY_STYLE[sev];
    lines.push(`  ${style.color}${c.bold}── ${style.label} ──${c.reset}`);

    for (const item of items) {
      lines.push(`  ${style.color}${style.icon}${c.reset} ${item.name}`);
      for (const msgLine of item.message.split("\n")) {
        lines.push(`    ${c.dim}${msgLine}${c.reset}`);
      }
      if (showFixes && item.fix) {
        lines.push(`    ${c.cyan}Fix: ${item.fix}${c.reset}`);
      }
    }
    lines.push("");
  }

  return lines.join("\n");
}

// ── JSON output ────────────────────────────────────────────────────────────

export interface JsonReport {
  project: string;
  score: number;
  grade: string;
  breakdown: Score["breakdown"];
  results: Array<{
    name: string;
    severity: string;
    message: string;
    fix?: string;
  }>;
}

export function formatJson(
  results: CheckResult[],
  score: Score,
  projectDir: string
): string {
  const report: JsonReport = {
    project: projectDir,
    score: score.total,
    grade: score.grade,
    breakdown: score.breakdown,
    results: results.map((r) => ({
      name: r.name,
      severity: r.severity,
      message: r.message,
      ...(r.fix ? { fix: r.fix } : {}),
    })),
  };
  return JSON.stringify(report, null, 2);
}
