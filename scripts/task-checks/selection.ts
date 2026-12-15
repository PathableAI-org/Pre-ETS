/**
 * Chooses the checks a change needs from its changed paths. Pure: it reads nothing from disk or Git.
 *
 * Always: `pnpm typecheck`, `build`, `lint`, `format:check`, `check:unused`, `check:health` and `check:changes`, and the in-process guide link check (nothing outside `docs/engineering/` links into it). When
 * a changed file under `.agents/` or `.claude/` still exists: `dprint check` of those files. When a path under
 * `scripts/` or `tests/tooling/` changed: `pnpm test:tooling`. For each changed `packages/<dir>/`: its `test`,
 * `test:unit` and `test:integration` scripts, in that order, through `pnpm --filter`. When a `.md` path changed: the
 * link check. Last, each `--extra` command in the order given.
 *
 * Each check carries its `stage` (1 static: formatting, links, lint, typecheck; 2 build: build and the Fallow checks;
 * 3 tests: tooling, package tests and each `--extra`) and its output `keys`: the outputs it writes or reads. Checks of
 * a stage that share a key run one after another in selection order; `exclusive` shares with every key. Typecheck,
 * lint and the Fallow checks read what `pnpm build` writes (package `dist/*.d.ts`, the frontend's `.next/types`),
 * so they carry `package-build`; the Fallow checks also share `fallow-cache`. `stages.ts` names the stages and groups
 * checks into chains; `run.ts` runs the stages. A fix round (`--since`) feeds this same selection the paths changed
 * since a recorded full pass instead of since the merge base.
 */
import { exclusive, type StageNumber } from "./stages.ts"

/** A check to run: a shell command, or an in-process check (`inProcess`) when `command` is undefined. */
export interface CheckSpec {
  readonly command: string | undefined
  /** Which in-process check runs when `command` is undefined. */
  readonly inProcess: InProcessCheck | undefined
  /** The outputs the check writes or reads; checks of a stage sharing a key do not run together. */
  readonly keys: readonly string[]
  readonly name: string
  readonly stage: StageNumber
}

export type InProcessCheck = "guide-links" | "links"

export interface NotRun {
  readonly name: string
  readonly reason: string
}

/** A workspace package as the selection sees it: its directory under `packages/`, name and whether it has scripts. */
export interface PackageInfo {
  readonly dir: string
  readonly name: string
  readonly scripts: readonly string[]
}

export interface Selection {
  readonly checks: readonly CheckSpec[]
  readonly notRun: readonly NotRun[]
}

export interface SelectionInput {
  readonly changed: readonly string[]
  /** Changed paths that still exist in the working tree. */
  readonly existing: readonly string[]
  readonly extras: readonly string[]
  readonly packages: readonly PackageInfo[]
  /** The commands that always run; defaults to `standingChecks`. */
  readonly standing?: readonly StandingCheck[] | undefined
}

/** A check that always runs: its command, stage and output keys. */
export interface StandingCheck {
  readonly command: string
  readonly keys: readonly string[]
  readonly stage: StageNumber
}

export const linkCheckName = "links: changed Markdown and the files linking to it"

export const guideLinkCheckName = "guide links: nothing outside docs/engineering/ links into it"

const packageBuild = "package-build"
const fallowCache = "fallow-cache"

export const standingChecks: readonly StandingCheck[] = [
  { command: "pnpm typecheck", keys: [packageBuild], stage: 1 },
  { command: "pnpm build", keys: [packageBuild], stage: 2 },
  { command: "pnpm lint", keys: [packageBuild], stage: 1 },
  { command: "pnpm format:check", keys: [], stage: 1 },
  { command: "pnpm check:unused", keys: [packageBuild, fallowCache], stage: 2 },
  { command: "pnpm check:health", keys: [packageBuild, fallowCache], stage: 2 },
  { command: "pnpm check:changes", keys: [packageBuild, fallowCache], stage: 2 }
]

const underAny = (paths: readonly string[], prefixes: readonly string[]): boolean =>
  paths.some((path) => prefixes.some((prefix) => path.startsWith(prefix)))

const shellCheck = (command: string, stage: StageNumber, keys: readonly string[]): CheckSpec => ({
  command,
  inProcess: undefined,
  keys,
  name: command,
  stage
})

const quote = (path: string): string => `'${path.replaceAll("'", "'\\''")}'`

const formatCheck = (input: SelectionInput): readonly CheckSpec[] => {
  const files = input.existing.filter((path) => underAny([path], [".agents/", ".claude/"]))
  return files.length === 0
    ? []
    : [shellCheck(`pnpm exec dprint check --allow-no-files ${files.map(quote).join(" ")}`, 1, [])]
}

const testScripts = ["test", "test:unit", "test:integration"]

const moduleChecks = (input: SelectionInput): readonly CheckSpec[] =>
  input.packages.filter((info) => underAny(input.changed, [`packages/${info.dir}/`])).flatMap((info) =>
    testScripts.filter((script) => info.scripts.includes(script)).map((script) =>
      shellCheck(`pnpm --filter ${info.name} run ${script}`, 3, [packageBuild])
    )
  )

const conditional = (selected: boolean, checks: readonly CheckSpec[], notRun: NotRun): Selection =>
  selected ? { checks, notRun: [] } : { checks: [], notRun: [notRun] }

const dprintNotRun: NotRun = {
  name: "dprint check of .agents/ and .claude/",
  reason: "no changed file under .agents/ or .claude/"
}

const toolingNotRun: NotRun = {
  name: "pnpm test:tooling",
  reason: "no change under scripts/ or tests/tooling/"
}

const modulesNotRun: NotRun = { name: "module tests", reason: "no change under packages/" }

const linksNotRun: NotRun = { name: linkCheckName, reason: "no changed Markdown" }

const combine = (parts: readonly Selection[]): Selection => ({
  checks: parts.flatMap((part) => part.checks),
  notRun: parts.flatMap((part) => part.notRun)
})

/** The ordered checks for a change, and the conditional checks it did not select with the reason. */
export const selectChecks = (input: SelectionInput): Selection => {
  const format = formatCheck(input)
  const modules = moduleChecks(input)
  return combine([
    {
      checks: (input.standing ?? standingChecks).map(({ command, keys, stage }) => shellCheck(command, stage, keys)),
      notRun: []
    },
    {
      checks: [{ command: undefined, inProcess: "guide-links", keys: [], name: guideLinkCheckName, stage: 1 }],
      notRun: []
    },
    conditional(format.length > 0, format, dprintNotRun),
    conditional(
      underAny(input.changed, ["scripts/", "tests/tooling/"]),
      [shellCheck("pnpm test:tooling", 3, [])],
      toolingNotRun
    ),
    conditional(modules.length > 0, modules, modulesNotRun),
    conditional(
      input.changed.some((path) => path.endsWith(".md")),
      [{ command: undefined, inProcess: "links", keys: [], name: linkCheckName, stage: 1 }],
      linksNotRun
    ),
    { checks: input.extras.map((command) => shellCheck(command, 3, [exclusive])), notRun: [] }
  ])
}
