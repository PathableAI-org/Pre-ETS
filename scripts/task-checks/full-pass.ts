/**
 * The record of a full pass, which a fix round (`check:task --since <commit>`) relies on. A full pass whose checks all
 * passed and changed nothing writes `<git dir>/check-task/<tree>.json`, keyed by the tree it checked (the working tree
 * with untracked files). It holds the merge base, the names of the checks it ran and a fingerprint of the stage and
 * selection source. A fix round finds the record by the tree of the commit it is given.
 */
import { execFileSync } from "node:child_process"
import { createHash } from "node:crypto"
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs"
import { tmpdir } from "node:os"
import { dirname, join, resolve } from "node:path"

import { git } from "../git-access.ts"

export interface FullPassRecord {
  readonly checks: readonly string[]
  readonly fingerprint: string
  readonly mergeBase: string
}

const sourceFiles = ["stages.ts", "selection.ts"]

/** A hash of the source that defines the stages and the selection. */
export const definitionFingerprint = (): string =>
  createHash("sha256").update(sourceFiles.map((file) => readFileSync(join(import.meta.dirname, file))).join("\0"))
    .digest("hex")

/** The tree hash of the working tree, untracked files included and ignored files left out. */
export const workingTree = (cwd: string): string => {
  const directory = mkdtempSync(join(tmpdir(), "check-task-index-"))
  const env = { ...process.env, GIT_INDEX_FILE: join(directory, "index") }
  const run = (args: readonly string[]): string =>
    execFileSync("git", args, { cwd, encoding: "utf8", env, maxBuffer: 64 * 1024 * 1024, stdio: "pipe" })
  try {
    run(["read-tree", "HEAD"])
    run(["add", "--all"])
    return run(["write-tree"]).trim()
  } finally {
    rmSync(directory, { force: true, recursive: true })
  }
}

export const commitTree = (cwd: string, commit: string): string =>
  git(cwd, ["rev-parse", "--verify", `${commit}^{tree}`]).trim()

/** The paths that differ between two trees, deletions included. */
export const pathsBetween = (cwd: string, from: string, to: string): readonly string[] =>
  git(cwd, ["diff-tree", "-r", "--name-only", "--no-renames", "-z", from, to]).split("\0").filter((path) =>
    path.length > 0
  ).sort()

const recordFile = (cwd: string, tree: string): string =>
  join(resolve(cwd, git(cwd, ["rev-parse", "--git-path", "check-task"]).trim()), `${tree}.json`)

export const writeRecord = (cwd: string, tree: string, record: FullPassRecord): void => {
  const file = recordFile(cwd, tree)
  mkdirSync(dirname(file), { recursive: true })
  writeFileSync(file, JSON.stringify(record))
}

const reject = (reason: string): never => {
  throw new Error(`${reason}; run a full pass (pnpm check:task without --since)`)
}

/** The record for `tree`, or an error saying to run a full pass when it is missing or no longer applies. */
export const readRecord = (cwd: string, tree: string, current: Omit<FullPassRecord, "checks">): FullPassRecord => {
  const file = recordFile(cwd, tree)
  if (!existsSync(file)) return reject("no passing full pass is recorded for that commit")
  const record = JSON.parse(readFileSync(file, "utf8")) as FullPassRecord
  if (record.mergeBase !== current.mergeBase) return reject("the merge base changed since that full pass")
  if (record.fingerprint !== current.fingerprint) return reject("the stage or selection definition changed")
  return record
}
