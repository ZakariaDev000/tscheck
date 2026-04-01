import {
  CheckResult,
  checkTsConfigExists,
  checkStrictMode,
  checkCompileErrors,
  checkUnusedVariables,
  checkAnyUsage,
  checkMissingTypes,
  checkSourceMaps,
  checkOutDir,
  checkTargetModule,
  checkIncremental,
} from "./checks";

export function analyze(projectDir: string): CheckResult[] {
  const results: CheckResult[] = [];

  // 1. tsconfig exists & valid
  const configCheck = checkTsConfigExists(projectDir);
  results.push(configCheck);

  // If no valid tsconfig, most other checks are pointless
  if (configCheck.severity === "critical") {
    return results;
  }

  // 2. Strict mode
  results.push(...checkStrictMode(projectDir));

  // 3. Compile errors
  results.push(checkCompileErrors(projectDir));

  // 4. Unused variable detection
  results.push(checkUnusedVariables(projectDir));

  // 5. Any type usage
  results.push(checkAnyUsage(projectDir));

  // 6. Missing @types
  results.push(checkMissingTypes(projectDir));

  // 7. Source maps
  results.push(checkSourceMaps(projectDir));

  // 8. outDir
  results.push(checkOutDir(projectDir));

  // 9. Target/module settings
  results.push(...checkTargetModule(projectDir));

  // 10. Incremental builds
  results.push(checkIncremental(projectDir));

  return results;
}
