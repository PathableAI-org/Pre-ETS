/**
 * The fixed stages of a task check run, fast to slow, and which checks of a stage may run at the same time.
 *
 * 1 static: formatting, the link check, lint and typecheck. 2 build: build and the Fallow checks. 3 tests: tooling and
 * package tests, then each `--extra`. Every selected check lands in exactly one stage; a command this module does not
 * know (an `--extra`, or an injected standing check) is a test: stage 3 and exclusive.
 *
 * Each check declares the outputs it writes. Checks of a stage that share an output run one after another in the
 * order the selection gives them; the rest run at the same time. The key `exclusive` shares with every check.
 */
import type { Check } from "./run.ts"
import type { CheckSpec } from "./selection.ts"

export type StageNumber = 1 | 2 | 3

export const stageNames: Readonly<Record<StageNumber, string>> = {
  1: "static: formatting, lint and typecheck",
  2: "build: build and Fallow checks",
  3: "tests: package tests, tooling tests and extras"
}

export const stageNumbers: readonly StageNumber[] = [1, 2, 3]

/** A check with the stage it belongs to and the outputs it writes. */
export interface StagedCheck {
  readonly check: Check
  readonly keys: readonly string[]
  readonly stage: StageNumber
}

const exclusive = "exclusive"
const packageBuild = "package-build"
const fallowCache = "fallow-cache"

interface Placement {
  readonly keys: readonly string[]
  readonly stage: StageNumber
}

const known: Readonly<Record<string, Placement>> = {
  "pnpm build": { keys: [packageBuild], stage: 2 },
  "pnpm check:changes": { keys: [fallowCache], stage: 2 },
  "pnpm check:health": { keys: [fallowCache], stage: 2 },
  "pnpm check:unused": { keys: [fallowCache], stage: 2 },
  "pnpm format:check": { keys: [], stage: 1 },
  "pnpm lint": { keys: [packageBuild], stage: 1 },
  "pnpm test:tooling": { keys: [], stage: 3 },
  "pnpm typecheck": { keys: [packageBuild], stage: 1 }
}

const placementOf = ({ command, extra }: CheckSpec): Placement => {
  if (extra === true) return { keys: [exclusive], stage: 3 }
  if (command === undefined) return { keys: [], stage: 1 }
  const placement = known[command]
  if (placement !== undefined) return placement
  if (command.startsWith("pnpm exec dprint check ")) return { keys: [], stage: 1 }
  if (command.startsWith("pnpm --filter ")) return { keys: [packageBuild], stage: 3 }
  return { keys: [exclusive], stage: 3 }
}

/** The stage and output keys of each spec, paired with its runnable check (same order). */
export const stageChecks = (specs: readonly CheckSpec[], checks: readonly Check[]): readonly StagedCheck[] =>
  checks.flatMap((check, index) => {
    const spec = specs[index]
    return spec === undefined ? [] : [{ check, ...placementOf(spec) }]
  })

const shares = (a: StagedCheck, b: StagedCheck): boolean =>
  a.keys.includes(exclusive) || b.keys.includes(exclusive) || a.keys.some((key) => b.keys.includes(key))

/** Splits a stage into chains of checks that share an output, each in selection order. Chains share nothing. */
export const chainsOf = (items: readonly StagedCheck[]): readonly (readonly StagedCheck[])[] => {
  const chains: (readonly StagedCheck[])[] = []
  for (const item of items) {
    const joined = chains.filter((chain) => chain.some((other) => shares(item, other)))
    const rest = chains.filter((chain) => !joined.includes(chain))
    const merged = [item, ...joined.flat()].sort((a, b) => items.indexOf(a) - items.indexOf(b))
    chains.splice(0, chains.length, ...rest, merged)
  }
  return chains
}
