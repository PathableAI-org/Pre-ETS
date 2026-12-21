/** Fetches the pinned Alloy jar on first use and reads the summary lines of `alloy exec`. */
import { createHash } from "node:crypto"
import { existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from "node:fs"
import { homedir } from "node:os"
import { dirname, join } from "node:path"

const alloyVersion = "6.2.0"
/** The pinned jar digest; part of every Alloy pass key. */
export const sha256 = "6b8c1cb5bc93bedfc7c61435c4e1ab6e688a242dc702a394628d9a9801edb78d"
const url =
  `https://github.com/AlloyTools/org.alloytools.alloy/releases/download/v${alloyVersion}/org.alloytools.alloy.dist.jar`

/** The folder for everything the check caches: the Alloy jar and the pass markers. */
export const specCache = join(process.env.XDG_CACHE_HOME ?? join(homedir(), ".cache"), "pre-ets-spec")

/** Where the jar is cached; CI caches this folder except the pass markers. */
const alloyJar = join(specCache, `alloy-${alloyVersion}.jar`)

const digest = (path: string): string => createHash("sha256").update(readFileSync(path)).digest("hex")

/** Returns the path of the verified jar, downloading it when it is missing or does not match the pinned digest. */
export const ensureAlloyJar = async (): Promise<string> => {
  if (existsSync(alloyJar) && digest(alloyJar) === sha256) {
    return alloyJar
  }
  process.stdout.write(`Fetching Alloy ${alloyVersion} to ${alloyJar}\n`)
  const response = await fetch(url)
  if (!response.ok) {
    throw new Error(`Alloy download failed: ${String(response.status)} ${url}`)
  }
  mkdirSync(dirname(alloyJar), { recursive: true })
  const partial = `${alloyJar}.partial`
  writeFileSync(partial, Buffer.from(await response.arrayBuffer()))
  if (digest(partial) !== sha256) {
    throw new Error(`Alloy jar from ${url} does not match the pinned SHA-256`)
  }
  renameSync(partial, alloyJar)
  return alloyJar
}

/** A command's summary line, such as `00. check exactlyOneOutcome  0  UNSAT`. */
export interface Outcome {
  readonly line: string
  readonly name: string
  readonly sat: boolean
  readonly verb: "check" | "run"
}

const summary = /^\d+\.\s+(check|run)\s+(\S+)\s+.*\b(SAT|UNSAT)\s*$/

export const outcomes = (output: string): readonly Outcome[] =>
  output.split("\n").flatMap((raw) => {
    const line = raw.trim()
    const match = summary.exec(line)
    const verb = match?.[1]
    const name = match?.[2]
    return match === null || (verb !== "check" && verb !== "run") || name === undefined
      ? []
      : [{ line, name, sat: match[3] === "SAT", verb }]
  })

/** A check passes when it is UNSAT (no counterexample); a witness run passes when it is SAT. */
export const failed = (outcome: Outcome): boolean => outcome.verb === "check" ? outcome.sat : !outcome.sat
