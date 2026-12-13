/**
 * The fixed stages of a task check run, fast to slow, and which checks of a stage may run at the same time.
 *
 * 1 static, 2 build, 3 tests. Which stage a check belongs to, and its output keys, are set where the check is chosen
 * (`selection.ts`).
 *
 * Checks of a stage that share an output run one after another in the
 * order the selection gives them; the rest run at the same time. The key `exclusive` shares with every check.
 */
import type { Check } from "./run.ts"

export type StageNumber = 1 | 2 | 3

export const stageNames: Readonly<Record<StageNumber, string>> = {
  1: "static: formatting, lint and typecheck",
  2: "build: build and Fallow checks",
  3: "tests: package tests, tooling tests and extras"
}

export const stageNumbers: readonly StageNumber[] = [1, 2, 3]

/** A check with the stage it belongs to and the outputs it writes or reads. */
export interface StagedCheck {
  readonly check: Check
  readonly keys: readonly string[]
  readonly stage: StageNumber
}

/** The output key that every other key shares: a check carrying it runs alone in its stage. */
export const exclusive = "exclusive"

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
