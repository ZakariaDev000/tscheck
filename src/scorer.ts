import { CheckResult, Severity } from "./checks";

export interface Score {
  total: number;
  grade: string;
  breakdown: {
    critical: number;
    warning: number;
    info: number;
    pass: number;
  };
}

const PENALTY: Record<Severity, number> = {
  critical: 20,
  warning: 8,
  info: 2,
  pass: 0,
};

export function computeScore(results: CheckResult[]): Score {
  const breakdown = { critical: 0, warning: 0, info: 0, pass: 0 };

  let penalty = 0;
  for (const r of results) {
    breakdown[r.severity]++;
    penalty += PENALTY[r.severity];
  }

  const total = Math.max(0, Math.min(100, 100 - penalty));

  let grade: string;
  if (total >= 90) grade = "A";
  else if (total >= 80) grade = "B";
  else if (total >= 65) grade = "C";
  else if (total >= 50) grade = "D";
  else grade = "F";

  return { total, grade, breakdown };
}
