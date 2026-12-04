import { spawnSync } from "node:child_process"

import { fail, type GateResult, pass } from "./report.ts"

const requiredMajor = 21

/** Fails unless `java -version` reports JDK 21 or later. TLC is never skipped. */
export const checkJdk = (path: string): GateResult => {
  const result = spawnSync("java", ["-version"], { encoding: "utf8" })
  const major = Number(/version "(\d+)/.exec(`${result.stderr}${result.stdout}`)?.[1])
  return major >= requiredMajor
    ? pass("jdk", path)
    : fail("jdk", path, `JDK ${String(requiredMajor)} or later is required`)
}
